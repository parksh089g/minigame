import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { renderScale } from '../../core/hidpi';
import { homeScene } from '../../core/home';
import { reducedMotion } from '../../core/motion-guard';
import { music } from '../../core/music';
import { sfx } from '../../core/sfx';
import { StartGate } from '../../core/start-gate';
import { addText, drawPanel, fadeToScene, PixelButton } from '../../core/ui';
import { floatText, showBanner } from '../../scenes/GameHud';
import { MiniGameScene, type ResultStat } from '../../scenes/MiniGameScene';
import {
  DRAGON_GAME_ID,
  DRAGON_SCENE,
  KIND_NAME,
  KINDS,
  NESTS,
  PERK_NAME,
  PERKS,
  RAINBOW,
  REGION_SIZE,
  REGIONS,
  regionOf,
  STAGES,
  WAVE_COUNTER,
  WAVE_LABEL,
  type Kind,
} from './data';
import { drawBar, drawCandy, drawKindIcon, drawStar } from './icons';
import { BOSS_SONG, REGION_SONGS } from './music';
import {
  candyOf,
  coinsOf,
  createDaily,
  createEndless,
  flightScore,
  createRun,
  flockSize,
  maxShield,
  progressOf,
  rainbowReady,
  scoreOf,
  segmentsOf,
  starsOf,
  step,
  type RunState,
  type SimEvent,
} from './sim';
import { buildIsle, firstRegion, isleLayout } from './isle';
import { canBuy, dailyOn, dragonStore, endlessOpen, openStage, residentsOf, villageReady, withDaily, withStars } from './store';
import { boardDayOf, DAILY_TEXT, dayIndexOf } from './daily';
import { buildDailyPage } from './daily-page';
import { buildRequests } from './requests-page';
import { noteDayScore, syncScores } from '../../online/online';
import { AWAY, QUALITY, QualityWatch } from './quality';
import type { View3d } from './view3d';
import { buildVillage } from './village';

/** 씬을 열 때 넘기는 값. 없으면 다음에 할 단계를 고른 준비 화면이다. */
export interface DragonStart {
  /** 준비 화면에서 골라 둘 단계 */
  stage?: number;
  /** 준비 화면을 건너뛰고 그 단계를 바로 시작한다(결과 화면의 "다음 단계로"). */
  go?: boolean;
  /** 하늘섬을 바로 연다(허브 카드의 "강화 가능", 새 섬을 되찾은 뒤). 'nests'면 용 마을의 둥지까지 연다. */
  village?: boolean | 'nests';
  /** 오늘의 비행 쪽을 바로 연다(오늘의 비행을 마친 뒤의 "다시 하기"). */
  daily?: boolean;
  /** 주민의 부탁을 바로 연다(허브 카드의 "주민의 부탁"). */
  requests?: boolean;
}

type RunMode = 'stage' | 'endless' | 'daily';

type Phase = 'loading' | 'broken' | 'lobby' | 'isle' | 'village' | 'daily' | 'requests' | 'run' | 'over';

const TEXTURE_KEY = 'dragon-flock-view';
const STEP = 1 / 60;
/** 손가락이 1px 움직일 때 비행대가 가는 거리. 화면 폭의 3분의 2쯤을 끌면 끝에서 끝까지 간다. */
const DRAG = 0.046;
const DEPTH = { view: 0, hud: 10, float: 14, banner: 20 } as const;
const PANEL = { height: 46, gap: 8 } as const;

// 3D 화면은 한 번 만들면 앱을 닫을 때까지 다시 쓴다. 판마다 새로 만들면 그래픽 자원이 쌓인다.
let shared: View3d | null = null;
/** 한 번 내린 화질은 앱을 닫을 때까지 쓴다. */
const quality = new QualityWatch();

function bossName(state: RunState): string {
  const region = REGIONS[regionOf(state.stage)];
  return state.def.boss.king ? region.king : region.boss;
}

/**
 * 아기 용 비행대: 아기 용 떼를 이끌고 하늘길을 날며 관문에서 용을 모으고, 끝에서 먹구름 대장을 걷어 내는 3D 게임.
 * 규칙은 sim.ts, 3D 그림은 view3d.ts가 맡고, 이 씬은 준비 화면, 조작, HUD와 앱의 나머지를 잇는다.
 */
export class DragonFlockScene extends MiniGameScene {
  protected readonly gameId = DRAGON_GAME_ID;

  phase: Phase = 'loading';
  /** 화면 점검이 화질 단계를 들여다보고 고정할 수 있게 연다. */
  readonly quality = quality;
  /** 하고 있는 판. 자동 점검이 들여다본다. */
  run: RunState | null = null;
  private view: View3d | null = null;
  private stage = 1;
  /** 준비 화면과 하늘섬에서 보고 있는 지역 */
  private region = 0;
  /** 방금 끝난 판의 뒤에 이어질 것. 결과 화면의 버튼이 쓴다. */
  private after: { start: DragonStart; label?: string } | null = null;
  private gate = new StartGate();
  private target = 0;
  private drag: { id: number; x: number; from: number } | null = null;
  private spare = 0;
  private lobbyTime = 0;
  private lobby: Array<{ destroy(): void }> = [];
  private hint: Phaser.GameObjects.Text[] = [];
  /** 지난 프레임을 그린 때(performance.now). */
  private drawnAt = 0;
  private popSoundAt = 0;
  private sawRainbow = false;
  /** 방금 끝난 판에서 받는 앱의 코인(sim.ts의 coinsOf). 결과 화면이 점수 대신 이것을 쓴다. */
  private coins = 0;

  private bar!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private next!: { panel: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; row: number };
  private panel!: Phaser.GameObjects.Graphics;
  private counts!: Record<Kind, Phaser.GameObjects.Text>;
  private rainbowText!: Phaser.GameObjects.Text;
  private perkText!: Phaser.GameObjects.Text;
  private feedSoundAt = 0;
  private picture: Phaser.GameObjects.Image | null = null;

  constructor() {
    super(DRAGON_SCENE);
  }

  create(data: DragonStart = {}): void {
    this.beginMiniGame();
    this.phase = 'loading';
    this.run = null;
    this.view = null;
    this.picture = null;
    this.lobby = [];
    this.hint = [];
    this.drag = null;
    this.after = null;
    this.cameras.main.setBackgroundColor('#bfe8ff');
    const { height } = this.scale;
    const wait = addText(this, GAME_WIDTH / 2, height / 2, '하늘길을 여는 중…', { originX: 0.5, originY: 0.5 });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    // 멈추거나 떠나면 음악도 잦아든다.
    const rest = (): void => music.rest();
    this.events.on(Phaser.Scenes.Events.PAUSE, rest);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, rest);
      rest();
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
      this.picture?.destroy();
      this.picture = null;
      if (this.textures.exists(TEXTURE_KEY)) this.textures.remove(TEXTURE_KEY);
    });

    void Promise.all([this.openView(), dragonStore.refresh()])
      .then(([view]) => {
        if (!this.sys.isActive() || this.phase !== 'loading') return;
        wait.destroy();
        this.view = view;
        view.setQuietMotion(reducedMotion());
        this.fitView();
        const open = openStage(dragonStore.data);
        this.stage = Math.max(1, Math.min(open, data.stage ?? open));
        this.region = regionOf(this.stage);
        music.play(REGION_SONGS[regionOf(this.stage)], { resume: true });
        if (data.village === 'nests') this.openVillage();
        else if (data.village) this.openIsle();
        else if (data.daily && endlessOpen(dragonStore.data)) this.openDaily();
        else if (data.requests) this.openRequests();
        else {
          this.openLobby();
          if (data.go) this.startRun();
        }
      })
      .catch(() => {
        if (!this.sys.isActive() || this.phase !== 'loading') return;
        this.phase = 'broken';
        wait.setText('이 기기에서는 3D 화면을 열 수 없어요').setOrigin(0.5, 0.5);
        this.addHomeButton();
      });
  }

  /** three.js가 든 파일은 이 게임을 처음 열 때 읽는다. */
  private async openView(): Promise<View3d> {
    if (shared) return shared;
    const { View3d: Ctor } = await import('./view3d');
    shared ??= new Ctor();
    return shared;
  }

  /** 3D 캔버스의 크기를 화면과 화질에 맞추고, Phaser 그림으로 다시 건다. */
  private fitView(): void {
    const view = this.view;
    if (!view) return;
    const { height } = this.scale;
    const scale = renderScale() * QUALITY[quality.level];
    view.resize(GAME_WIDTH * scale, height * scale);
    view.setCrowd(quality.level);
    this.picture?.destroy();
    if (this.textures.exists(TEXTURE_KEY)) this.textures.remove(TEXTURE_KEY);
    // addCanvas는 2D 캔버스만 받는다. 3D 캔버스는 그림 자원으로 직접 넣고 프레임마다 다시 올린다.
    const { width: w, height: h } = view.canvas;
    this.textures.create(TEXTURE_KEY, view.canvas as unknown as HTMLImageElement, w, h)?.add('__BASE', 0, 0, 0, w, h);
    this.picture = this.add.image(0, 0, TEXTURE_KEY).setOrigin(0, 0).setDepth(DEPTH.view).setDisplaySize(GAME_WIDTH, height);
  }

  private showView(): void {
    this.textures.get(TEXTURE_KEY).source[0].update();
  }

  private addHomeButton(): PixelButton {
    return this.addBackButton(() => fadeToScene(this, homeScene()));
  }

  private addBackButton(onTap: () => void): PixelButton {
    return new PixelButton(this, {
      x: 8,
      y: 8,
      width: 26,
      height: 26,
      icon: 'icon-back',
      hitPadding: 6,
      onTap,
    }).setDepth(DEPTH.hud);
  }

  // ───────── 준비 화면 ─────────

  private clearLobby(): void {
    for (const item of this.lobby) item.destroy();
    this.lobby = [];
  }

  /** 오른쪽 위의 별사탕 수. 고친 뒤에 다시 부를 함수를 돌려준다. */
  private addCandyCount(keep: <T extends { destroy(): void }>(item: T) => T): () => void {
    const g = keep(this.add.graphics().setDepth(DEPTH.hud));
    const text = keep(addText(this, GAME_WIDTH - 18, 20, '', { color: THEME_CSS.inkDeep, originX: 1, originY: 0.5 }).setDepth(DEPTH.hud + 1));
    const draw = (): void => {
      text.setText(String(dragonStore.data.candy));
      const width = Math.ceil(text.width) + 36;
      g.clear();
      drawPanel(g, GAME_WIDTH - 8 - width, 8, width, 24, { radius: 12, depth: 2 });
      drawCandy(g, GAME_WIDTH - 8 - width + 14, 20, 7);
    };
    draw();
    return draw;
  }

  /** 하늘섬. 되찾은 섬을 보고, 집을 고치고, 바로 다음 단계로 떠난다. */
  private openIsle(region = firstRegion(this.region)): void {
    const view = this.view;
    if (!view) return;
    this.clearLobby();
    this.phase = 'isle';
    this.region = region;
    view.reset(this.stage);
    const { height } = this.scale;
    const keep = <T extends { destroy(): void }>(item: T): T => {
      this.lobby.push(item);
      return item;
    };
    keep(this.addBackButton(() => this.openLobby()));
    const refresh = this.addCandyCount(keep);
    const nests = keep(
      new PixelButton(this, {
        x: 14,
        y: height - 50,
        width: 68,
        height: 36,
        label: '용 마을',
        onTap: () => this.openVillage(),
      }).setDepth(DEPTH.hud),
    );
    const draw = (): void => {
      nests.setStyle(NESTS.some((nest) => canBuy(dragonStore.data, nest)) ? 'pink' : 'neutral');
      refresh();
    };
    draw();
    keep(
      new PixelButton(this, {
        x: 88,
        y: height - 50,
        width: GAME_WIDTH - 88 - 14,
        height: 36,
        label: `${this.stage}단계 출발!`,
        style: 'green',
        onTap: () => this.startRun(),
      }).setDepth(DEPTH.hud),
    );
    buildIsle(this, view.isle(region), region, DEPTH.hud, keep, draw, () => this.openRequests());
    this.addRegionArrows(keep, 40, (next) => this.openIsle(next));
  }

  /** 옆 지역으로 넘기는 두 화살표. 갈 곳이 없는 쪽은 놓지 않는다. */
  private addRegionArrows(keep: <T extends { destroy(): void }>(item: T) => T, y: number, onMove: (region: number) => void): void {
    const arrow = (step: number): void => {
      const next = this.region + step;
      if (next < 0 || next >= REGIONS.length) return;
      keep(
        new PixelButton(this, {
          x: step < 0 ? 12 : GAME_WIDTH - 12 - 30,
          y,
          width: 30,
          height: 24,
          hitPadding: 6,
          icon: step < 0 ? 'icon-prev' : 'icon-play',
          onTap: () => onMove(next),
        }).setDepth(DEPTH.hud),
      );
    };
    arrow(-1);
    arrow(1);
  }

  /** 준비 화면에서 다른 지역을 본다. 열린 단계가 있으면 그 가운데 가장 앞선 단계를 고른다. */
  private showRegion(region: number): void {
    this.region = region;
    const open = openStage(dragonStore.data);
    const first = region * REGION_SIZE + 1;
    if (open >= first) this.stage = Math.min(open, first + REGION_SIZE - 1);
    this.openLobby();
  }

  /** 주민의 부탁. 하늘섬에서 연다. */
  private openRequests(): void {
    this.clearLobby();
    this.phase = 'requests';
    this.view?.reset(this.region * REGION_SIZE + 1);
    const keep = <T extends { destroy(): void }>(item: T): T => {
      this.lobby.push(item);
      return item;
    };
    keep(this.addBackButton(() => this.openIsle(this.region)));
    const refresh = this.addCandyCount(keep);
    buildRequests(this, DEPTH.hud, keep, dayIndexOf(new Date()), refresh);
  }

  /** 용 마을. 준비 화면의 하늘은 그대로 두고 위의 것만 바꾼다. */
  private openVillage(): void {
    this.clearLobby();
    this.phase = 'village';
    this.view?.reset(this.stage);
    const keep = <T extends { destroy(): void }>(item: T): T => {
      this.lobby.push(item);
      return item;
    };
    keep(this.addBackButton(() => this.openIsle()));
    const refresh = this.addCandyCount(keep);
    buildVillage(this, DEPTH.hud, keep, refresh);
  }

  private openLobby(): void {
    this.clearLobby();
    this.phase = 'lobby';
    this.view?.reset(this.region * REGION_SIZE + 1);
    const { height } = this.scale;
    const keep = <T extends { destroy(): void }>(item: T): T => {
      this.lobby.push(item);
      return item;
    };
    const meta = dragonStore.data;
    const open = openStage(meta);
    keep(this.addHomeButton());
    keep(
      addText(this, GAME_WIDTH / 2, 38, '아기 용 비행대', {
        size: FONT_SIZE.large,
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.hud),
    );
    // 끝없는 비행과 오늘의 비행이 열리면 소개 자리에 두 버튼을 나란히 둔다. 짧은 화면에서도 용을 가리지 않게 한다.
    if (endlessOpen(meta)) {
      const today = dayIndexOf(new Date());
      const record = dailyOn(meta, today);
      const half = (GAME_WIDTH - 28 - 6) / 2;
      keep(
        new PixelButton(this, {
          x: 14,
          y: 66,
          width: half,
          height: 30,
          label: meta.endless > 0 ? `끝없는 비행 ${meta.endless}` : '끝없는 비행',
          onTap: () => this.startRun('endless'),
        }).setDepth(DEPTH.hud),
      );
      keep(
        new PixelButton(this, {
          x: 14 + half + 6,
          y: 66,
          width: half,
          height: 30,
          label: record.plays > 0 ? `오늘 ${record.best}m` : DAILY_TEXT.name,
          style: record.plays > 0 ? 'neutral' : 'pink',
          onTap: () => this.openDaily(),
        }).setDepth(DEPTH.hud),
      );
    } else {
      keep(
        addText(this, GAME_WIDTH / 2, 70, '용을 모아 먹구름을 걷어 내요', {
          color: THEME_CSS.inkDeep,
          originX: 0.5,
          stroke: THEME_CSS.white,
        }).setDepth(DEPTH.hud),
      );
    }

    this.addCandyCount(keep);

    const cell = { width: 48, height: 40, gap: 6 };
    const left = (GAME_WIDTH - cell.width * 4 - cell.gap * 3) / 2;
    const top = height - 58 - (cell.height + 9) * 2;
    const card = keep(this.add.graphics().setDepth(DEPTH.hud));
    const preview = keep(
      addText(this, GAME_WIDTH / 2, top - 14, '', {
        size: FONT_SIZE.small,
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        originY: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.hud),
    );
    const first = this.region * REGION_SIZE;
    this.addRegionArrows(keep, top - 27, (next) => this.showRegion(next));
    const labels = STAGES.slice(first, first + REGION_SIZE).map((_, k) => {
      const i = first + k;
      const x = left + (k % 4) * (cell.width + cell.gap);
      const y = top + Math.floor(k / 4) * (cell.height + 9);
      const locked = i + 1 > open;
      const label = keep(
        addText(this, x + cell.width / 2, y + (locked ? cell.height / 2 : 14), String(i + 1), {
          size: 16,
          originX: 0.5,
          originY: 0.5,
          color: locked ? THEME_CSS.faint : THEME_CSS.inkDeep,
        }).setDepth(DEPTH.hud + 1),
      );
      if (!locked) {
        const zone = keep(this.add.zone(x, y, cell.width, cell.height).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
        zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
          if (this.stage === i + 1) return;
          sfx.click();
          this.stage = i + 1;
          draw();
          start.setLabel(`${this.stage}단계 출발!`);
        });
      }
      return { x, y, locked, label };
    });
    const draw = (): void => {
      card.clear();
      const { name } = REGIONS[this.region];
      preview.setText(open > first ? `${name}, 별 셋은 ${STAGES[this.stage - 1].stars[1]}마리` : `${name}, ${first}단계를 깨면 열려요`);
      labels.forEach(({ x, y, locked }, k) => {
        const i = first + k;
        const picked = this.stage === i + 1;
        drawPanel(card, x, y, cell.width, cell.height, {
          fill: locked ? THEME.dim : picked ? THEME.butter : THEME.card,
          border: picked ? THEME.accent : undefined,
          radius: 11,
        });
        if (locked) return;
        for (let s = 0; s < 3; s += 1) {
          drawStar(card, x + cell.width / 2 + (s - 1) * 12, y + 29, 5, s < meta.stars[i] ? THEME.gold : THEME.shadow);
        }
      });
    };
    draw();
    const start = keep(
      new PixelButton(this, {
        x: 88,
        y: height - 50,
        width: GAME_WIDTH - 88 - 14,
        height: 36,
        label: `${this.stage}단계 출발!`,
        style: 'green',
        onTap: () => this.startRun(),
      }).setDepth(DEPTH.hud),
    );
    const ready = villageReady(meta);
    keep(
      new PixelButton(this, {
        x: 14,
        y: height - 50,
        width: 68,
        height: 36,
        label: '하늘섬',
        style: ready ? 'pink' : 'neutral',
        onTap: () => this.openIsle(),
      }).setDepth(DEPTH.hud),
    );
  }

  /** 오늘의 비행 쪽: 그날의 기록과 출발 버튼, 오늘의 랭킹 */
  private openDaily(): void {
    this.clearLobby();
    this.phase = 'daily';
    this.view?.reset(1);
    const keep = <T extends { destroy(): void }>(item: T): T => {
      this.lobby.push(item);
      return item;
    };
    buildDailyPage(this, keep, {
      depth: DEPTH.hud,
      today: dayIndexOf(new Date()),
      onStart: () => this.startRun('daily'),
      onBack: () => this.openLobby(),
    });
  }

  override onBackRequest(): void {
    if (this.phase === 'run') this.pauseGame();
    else if (this.phase === 'daily') this.openLobby();
    else if (this.phase === 'requests') this.openIsle(this.region);
    else if (this.phase === 'village') this.openIsle();
    else if (this.phase === 'isle') this.openLobby();
    else if (this.phase !== 'over') fadeToScene(this, homeScene());
  }

  protected override pauseGame(): void {
    if (this.phase !== 'run') return;
    this.drag = null;
    super.pauseGame();
  }

  protected override restartLabel(): string | null {
    return '단계 고르기로';
  }

  // ───────── 판 ─────────

  private startRun(mode: RunMode = 'stage'): void {
    if (this.phase !== 'lobby' && this.phase !== 'isle' && this.phase !== 'daily') return;
    this.clearLobby();
    this.phase = 'run';
    this.playing = true;
    const { nests } = dragonStore.data;
    const endless = mode !== 'stage';
    this.run =
      mode === 'daily'
        ? createDaily(dayIndexOf(new Date()), nests.candy)
        : mode === 'endless'
          ? createEndless(Math.floor(Math.random() * 0x7fffffff), nests)
          : createRun(this.stage, nests);
    this.gate = new StartGate();
    this.target = 0;
    this.drag = null;
    this.spare = 0;
    this.sawRainbow = false;
    // 준비 화면과 판은 그리는 양이 달라서, 화질을 내린 효과는 같은 화면 안에서만 견준다.
    quality.restart();
    this.view?.reset(endless ? 1 : this.stage);
    this.buildHud();
    const { height } = this.scale;
    this.hint = [
      addText(this, GAME_WIDTH / 2, height * 0.44, '좌우로 끌어서 날아요', {
        size: 18,
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.banner),
      addText(this, GAME_WIDTH / 2, height * 0.44 + 25, '관문을 쏘면 숫자가 커져요', {
        color: THEME_CSS.ink,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.banner),
    ];
  }

  private buildHud(): void {
    const { height } = this.scale;
    this.addPauseButton().setDepth(DEPTH.hud);
    this.title = addText(this, GAME_WIDTH / 2, 9, '', {
      size: 18,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(DEPTH.hud);
    this.bar = this.add.graphics().setDepth(DEPTH.hud);
    this.next = {
      panel: this.add.graphics().setDepth(DEPTH.hud),
      text: addText(this, GAME_WIDTH / 2, 59, '', { size: 11, originX: 0.5, originY: 0.5 }).setDepth(DEPTH.hud + 1),
      row: -1,
    };
    this.panel = this.add.graphics().setDepth(DEPTH.hud);
    const top = height - PANEL.height - PANEL.gap;
    const count = (index: number): Phaser.GameObjects.Text =>
      addText(this, 40 + index * 46, top + 15, '0', { size: 14, color: THEME_CSS.inkDeep, originY: 0.5 }).setDepth(DEPTH.hud + 1);
    this.counts = { rock: count(0), fire: count(1), bolt: count(2) };
    this.perkText = addText(this, GAME_WIDTH / 2, top - 9, '', {
      size: 11,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      originY: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(DEPTH.hud + 1);
    this.rainbowText = addText(this, 192, top + 15, '무지개', { size: 11, originX: 0.5, originY: 0.5 }).setDepth(DEPTH.hud + 1);
  }

  private drawHud(state: RunState): void {
    const { height } = this.scale;
    this.bar.clear();
    const boss = state.boss;
    const ratio = boss ? boss.hp / boss.max : state.endless ? progressOf(state) : Math.min(1, state.z / state.bossAt);
    drawBar(this.bar, 50, 34, GAME_WIDTH - 100, 8, ratio, boss ? THEME.coral : THEME.gold);
    this.title.setText(boss ? bossName(state) : state.endless ? `${segmentsOf(state) + 1}번째 구간` : `${state.stage}단계`);

    const index = state.gates.findIndex((row) => !row.passed && row.z - state.z < 52);
    if (index !== this.next.row) {
      this.next.row = index;
      this.next.panel.clear();
      this.next.text.setText('');
      const row = state.gates[index];
      if (row) {
        this.next.text.setText(`다음은 ${WAVE_LABEL[row.next]}, ${KIND_NAME[WAVE_COUNTER[row.next]]} 용이 좋아요`);
        const width = Math.ceil(this.next.text.width) + 20;
        drawPanel(this.next.panel, (GAME_WIDTH - width) / 2, 49, width, 20, { radius: 10, depth: 2 });
      }
    }

    this.perkText.setText(
      PERKS.filter((perk) => state.perks[perk] > 0)
        .map((perk) => (state.perks[perk] > 1 ? `${PERK_NAME[perk]} ${state.perks[perk]}` : PERK_NAME[perk]))
        .join('  '),
    );
    const top = height - PANEL.height - PANEL.gap;
    const g = this.panel;
    g.clear();
    drawPanel(g, 10, top, GAME_WIDTH - 20, PANEL.height, { radius: 14 });
    KINDS.forEach((kind, i) => {
      const x = 18 + i * 46;
      const count = state.flock[kind];
      drawKindIcon(g, kind, x + 9, top + 15);
      // 세 자리가 되면 옆 갈래의 그림에 닿지 않게 조금 작게 적는다.
      this.counts[kind].setText(String(count)).setScale(count >= 100 ? 0.82 : 1);
      drawBar(g, x, top + 31, 38, 6, count / RAINBOW.need, count >= RAINBOW.need ? THEME.mintDeep : THEME.lilacDeep);
    });
    // 바위 아이콘 둘레의 하늘색 점은 남은 방패다.
    const shields = maxShield(state.flock, state.nests);
    for (let i = 0; i < Math.min(8, shields); i += 1) {
      g.fillStyle(i < state.shield ? THEME.skyDeep : THEME.shadow, 1);
      g.fillCircle(20 + i * 5, top + 41.5, 1.7);
    }
    const ready = rainbowReady(state.flock);
    const charge = ready ? 1 - state.rainbowIn / RAINBOW.every : 0;
    g.fillStyle(ready ? THEME.butter : THEME.dim, 1);
    g.fillRoundedRect(160, top + 6, 64, 34, 11);
    drawBar(g, 168, top + 28, 48, 6, charge, THEME.pinkDeep);
    this.rainbowText.setAlpha(ready ? 1 : 0.55);
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (this.phase !== 'run' || pointer.worldY < 40) return;
    this.drag = { id: pointer.id, x: pointer.worldX, from: this.target };
    this.begin();
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || drag.id !== pointer.id || this.phase !== 'run') return;
    const wanted = drag.from + (pointer.worldX - drag.x) * DRAG;
    this.target = Phaser.Math.Clamp(wanted, -3.5, 3.5);
    // 끝에 닿은 채 더 밀었다가 되돌리면 바로 움직이게, 넘친 만큼 기준을 옮긴다.
    if (wanted !== this.target) {
      drag.from = this.target;
      drag.x = pointer.worldX;
    }
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (this.drag?.id === pointer.id) this.drag = null;
  }

  private begin(): void {
    if (!this.gate.start()) return;
    this.clearHint();
  }

  private clearHint(): void {
    for (const text of this.hint) text.destroy();
    this.hint = [];
    sfx.go();
  }

  override update(_time: number, delta: number): void {
    const view = this.view;
    if (!view) return;
    // Phaser가 넘기는 delta는 0.2초를 넘는 프레임을 지난 값으로 바꿔 적어서, 느린 기기에서 판이 기어간다. 실제로 흐른 시간을 잰다.
    const now = performance.now();
    const gap = now - this.drawnAt;
    this.drawnAt = now;
    const dt = Math.min(0.1, (gap > AWAY ? delta : gap) / 1000);
    if (quality.frame(gap)) this.fitView();
    music.tick();
    if (this.phase === 'isle') {
      this.lobbyTime += dt;
      view.renderIsle(this.lobbyTime, dt, isleLayout(this.scale.height), this.region);
      this.showView();
      return;
    }
    if (this.phase === 'lobby' || this.phase === 'village' || this.phase === 'daily' || this.phase === 'requests') {
      this.lobbyTime += dt;
      view.renderLobby(this.lobbyTime, this.phase === 'lobby' && regionOf(this.stage) !== this.region ? this.region * REGION_SIZE + 1 : this.stage);
      this.showView();
      return;
    }
    const state = this.run;
    if (!state || (this.phase !== 'run' && this.phase !== 'over')) return;
    const events: SimEvent[] = [];
    if (this.phase === 'run') {
      if (!this.gate.open && this.gate.wait(dt)) this.clearHint();
      if (this.gate.open) {
        this.spare += dt;
        while (this.spare >= STEP) {
          this.spare -= STEP;
          step(state, { target: this.target }, STEP);
          events.push(...state.events);
        }
      }
    }
    if (events.length > 0) {
      view.react(state, events);
      this.react(state, events);
    }
    // 끝없는 비행에서는 몇 구간마다 다음 지역의 하늘로 넘어가고, 그 지역의 무리가 나온다.
    if (state.endless) view.setEndlessSky(segmentsOf(state));
    view.render(state, dt);
    this.showView();
    this.drawHud(state);
    if (this.phase === 'run' && (state.phase === 'won' || state.phase === 'lost')) this.endRun(state);
  }

  private react(state: RunState, events: readonly SimEvent[]): void {
    const { height } = this.scale;
    const bounds = new Phaser.Geom.Rectangle(0, 72, GAME_WIDTH, height - 72);
    const x = GAME_WIDTH / 2 + state.x * 17;
    const y = height * 0.6;
    for (const event of events) {
      if (event.type === 'gate') {
        const gain = event.after - event.before;
        if (gain >= 0) sfx.gold();
        else sfx.bump();
        vibrate(gain >= 0 ? 12 : 35);
        floatText(this, x, y, gain >= 0 ? `+${gain}` : String(gain), gain >= 0 ? THEME_CSS.good : THEME_CSS.bad, bounds, DEPTH.float);
      } else if (event.type === 'feed') {
        if (event.flipped) {
          sfx.coin();
          vibrate(12);
        } else if (this.time.now - this.feedSoundAt > 110) {
          this.feedSoundAt = this.time.now;
          sfx.tick();
        }
      } else if (event.type === 'perk') {
        sfx.fanfare();
        vibrate(20);
        showBanner(this, height * 0.42, `${PERK_NAME[event.perk]}!`, THEME_CSS.accent, 800, DEPTH.banner, 22);
      } else if (event.type === 'hatch') {
        sfx.coin();
        floatText(this, x, y, `${KIND_NAME[event.kind]} +${event.value}`, THEME_CSS.good, bounds, DEPTH.float);
      } else if (event.type === 'lose') {
        sfx.bump();
        vibrate(35);
        floatText(this, x, y, `-${event.count}`, THEME_CSS.bad, bounds, DEPTH.float);
      } else if (event.type === 'shield') {
        sfx.land();
      } else if (event.type === 'pop') {
        // 한꺼번에 여럿이 걷혀도 소리가 뭉개지지 않게 사이를 둔다.
        if (this.time.now - this.popSoundAt < 70) continue;
        this.popSoundAt = this.time.now;
        sfx.pop();
      } else if (event.type === 'wall') {
        sfx.whoosh();
      } else if (event.type === 'strike') {
        sfx.sizzle();
      } else if (event.type === 'rainbow') {
        sfx.fanfare();
        // 8초마다 나가므로 글은 판에서 처음 나갈 때만 띄운다.
        if (this.sawRainbow) continue;
        this.sawRainbow = true;
        showBanner(this, height * 0.42, '무지개 숨결!', THEME_CSS.accent, 800, DEPTH.banner, 22);
      } else if (event.type === 'boss') {
        sfx.whoosh();
        music.play(BOSS_SONG);
        showBanner(this, height * 0.2, `${bossName(state)}!`, THEME_CSS.bad, 1200, DEPTH.banner, FONT_SIZE.large);
      }
    }
  }

  private endRun(state: RunState): void {
    this.phase = 'over';
    this.drag = null;
    const { height } = this.scale;
    music.stop();
    if (state.endless) {
      this.endEndless(state);
      return;
    }
    const won = state.phase === 'won';
    const stars = starsOf(state);
    const first = won && dragonStore.data.stars[state.stage - 1] === 0;
    const candy = candyOf(state, first, residentsOf(dragonStore.data));
    this.coins = coinsOf(state, first);
    // 처음으로 무언가 올릴 수 있게 된 때 한 번은 용 마을로 이끈다.
    const fresh = NESTS.every((nest) => dragonStore.data.nests[nest] === 0);
    dragonStore.update((meta) => {
      const next = won ? withStars(meta, state.stage, stars) : meta;
      return { ...next, candy: next.candy + candy };
    });
    const last = state.stage >= STAGES.length;
    if (first) {
      // 섬 한 조각을 되찾았으니, 되살아나는 것을 보고 거기서 바로 다음 단계로 떠난다.
      this.after = { start: { village: true, stage: last ? state.stage : state.stage + 1 }, label: '하늘섬으로' };
    } else if (fresh && NESTS.some((nest) => canBuy(dragonStore.data, nest))) {
      this.after = { start: { village: 'nests', stage: state.stage }, label: '용 마을 가기' };
    } else if (won && !last) this.after = { start: { stage: state.stage + 1, go: true }, label: '다음 단계로' };
    else this.after = { start: { stage: state.stage } };
    if (won) {
      showBanner(this, height * 0.36, `${state.stage}단계 성공!`, THEME_CSS.good, 1900, DEPTH.banner, 28);
      const row = this.add.graphics().setDepth(DEPTH.banner);
      for (let i = 0; i < 3; i += 1) {
        drawStar(row, GAME_WIDTH / 2 + (i - 1) * 34, height * 0.36 + 38, 15, THEME.white);
        drawStar(row, GAME_WIDTH / 2 + (i - 1) * 34, height * 0.36 + 38, 12, i < stars ? THEME.gold : THEME.shadow);
      }
    } else {
      showBanner(this, height * 0.36, '모두 지쳤어요', THEME_CSS.bad, 1500, DEPTH.banner, 26);
    }
    const stats: ResultStat[] = won
      ? [
          ['받은 별', `${stars}개`],
          ['남은 용', `${flockSize(state.flock)}마리`],
          ['별사탕', `+${candy}`],
        ]
      : [
          ['날아간 거리', `${Math.floor(progressOf(state) * 100)}%`],
          ['별사탕', `+${candy}`],
        ];
    this.finishMiniGame(scoreOf(state), stats, won ? 1900 : 1300);
  }

  /** 끝없는 비행의 끝. 단계의 점수와 뜻이 달라서 최고 기록과 랭킹에는 넣지 않고, 이 게임 안에만 남긴다. */
  private endEndless(state: RunState): void {
    if (state.daily !== null) {
      this.endDaily(state, state.daily);
      return;
    }
    const far = segmentsOf(state);
    const candy = candyOf(state, false, residentsOf(dragonStore.data));
    this.coins = coinsOf(state, false);
    const best = Math.max(far, dragonStore.data.endless);
    const record = far > dragonStore.data.endless;
    dragonStore.update((meta) => ({ ...meta, candy: meta.candy + candy, endless: Math.max(meta.endless, far) }));
    this.after = { start: { stage: this.stage } };
    showBanner(this, this.scale.height * 0.36, record ? '새 기록!' : '모두 지쳤어요', record ? THEME_CSS.good : THEME_CSS.bad, 1500, DEPTH.banner, 26);
    this.finishMiniGame(far, [
      ['지나온 구간', `${far}개`],
      ['가장 멀리', `${best}개`],
      ['별사탕', `+${candy}`],
    ], 1300);
  }

  /**
   * 오늘의 비행의 끝. 그날의 기록에 보태고, 오늘의 랭킹에 거리를 올린다. 단계의 최고 기록과 전체 랭킹에는 넣지 않으므로
   * (offRecordNote) 판을 마칠 때의 올리기가 없어서 여기서 바로 올린다. 인터넷이 없으면 다음에 올라간다.
   */
  private endDaily(state: RunState, day: number): void {
    const far = flightScore(state);
    const candy = candyOf(state, false, residentsOf(dragonStore.data));
    this.coins = coinsOf(state, false);
    const counted = dayIndexOf(new Date()) === day;
    const before = dailyOn(dragonStore.data, day);
    const record = counted && (before.plays === 0 || far > before.best);
    dragonStore.update((meta) => ({ ...(counted ? withDaily(meta, day, far) : meta), candy: meta.candy + candy }));
    const board = boardDayOf(day, Date.now());
    if (board !== null) {
      noteDayScore(this.gameId, far, board);
      void syncScores();
    }
    this.after = { start: { daily: true }, label: '오늘의 비행으로' };
    showBanner(this, this.scale.height * 0.36, record ? DAILY_TEXT.newBest : '모두 지쳤어요', record ? THEME_CSS.good : THEME_CSS.bad, 1500, DEPTH.banner, 26);
    const stats: ResultStat[] = [[DAILY_TEXT.statFar, `${far}m`]];
    if (counted) stats.push([DAILY_TEXT.statBest, `${Math.max(before.best, far)}m`]);
    stats.push(['지나온 구간', `${segmentsOf(state)}개`], ['별사탕', `+${candy}`]);
    this.finishMiniGame(far, stats, 1300);
  }

  protected override offRecordNote(): string | null {
    const run = this.run;
    if (run?.daily != null) return dayIndexOf(new Date()) === run.daily ? DAILY_TEXT.offToday : DAILY_TEXT.offPast;
    return run?.endless ? '끝없는 비행' : null;
  }

  /**
   * 점수가 아니라 판으로 코인을 센다(sim.ts의 coinsOf): 처음 깬 단계는 많이, 다시 깬 단계는 5~10코인,
   * 끝없는 비행과 오늘의 비행은 구간마다 둘이고 한 판에 20까지다.
   */
  protected override coinsForScore(): number {
    return this.coins;
  }

  protected override retryData(): object | undefined {
    return this.after?.start;
  }

  protected override retryLabel(): string | undefined {
    return this.after?.label;
  }

  protected override playFinishSound(): void {
    if (this.run?.phase === 'won') sfx.fanfare();
    else sfx.finish();
  }
}
