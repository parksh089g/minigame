import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { renderScale } from '../../core/hidpi';
import { homeScene } from '../../core/home';
import { sfx } from '../../core/sfx';
import { StartGate } from '../../core/start-gate';
import { addText, drawPanel, fadeToScene, PixelButton } from '../../core/ui';
import { floatText, showBanner } from '../../scenes/GameHud';
import { MiniGameScene, type ResultStat } from '../../scenes/MiniGameScene';
import { DRAGON_GAME_ID, DRAGON_SCENE, KIND_NAME, KINDS, RAINBOW, STAGES, WAVE_COUNTER, WAVE_LABEL, type Kind } from './data';
import { createRun, flockSize, maxShield, progressOf, rainbowReady, scoreOf, starsOf, step, type RunState, type SimEvent } from './sim';
import { dragonStore, openStage } from './store';
import type { View3d } from './view3d';

type Phase = 'loading' | 'broken' | 'lobby' | 'run' | 'over';

const TEXTURE_KEY = 'dragon-flock-view';
const STEP = 1 / 60;
/** 손가락이 1px 움직일 때 비행대가 가는 거리. 화면 폭의 3분의 2쯤을 끌면 끝에서 끝까지 간다. */
const DRAG = 0.046;
const DEPTH = { view: 0, hud: 10, float: 14, banner: 20 } as const;
const PANEL = { height: 46, gap: 8 } as const;

/** 화질 단계: 그리는 캔버스를 화면의 몇 배로 할지. 프레임이 밀리면 한 칸씩 내린다. */
const QUALITY = [1, 0.75, 0.55] as const;
/** 한 프레임이 평균 이보다(ms) 오래 걸리면 느린 것으로 본다. */
const SLOW_FRAME = 23;
const SAMPLE_FRAMES = 50;

// 3D 화면은 한 번 만들면 앱을 닫을 때까지 다시 쓴다. 판마다 새로 만들면 그래픽 자원이 쌓인다.
let shared: View3d | null = null;
let quality = 0;
/** 다음에 준비 화면을 열 때 골라 둘 단계. 깼으면 다음 단계, 못 깼으면 그 단계다. */
let nextPick: number | null = null;

/**
 * 아기 용 비행대: 아기 용 떼를 이끌고 하늘길을 날며 관문에서 용을 모으고, 끝에서 먹구름 대장을 걷어 내는 3D 게임.
 * 규칙은 sim.ts, 3D 그림은 view3d.ts가 맡고, 이 씬은 준비 화면, 조작, HUD와 앱의 나머지를 잇는다.
 */
export class DragonFlockScene extends MiniGameScene {
  protected readonly gameId = DRAGON_GAME_ID;

  phase: Phase = 'loading';
  /** 하고 있는 판. 자동 점검이 들여다본다. */
  run: RunState | null = null;
  private view: View3d | null = null;
  private stage = 1;
  private gate = new StartGate();
  private target = 0;
  private drag: { id: number; x: number; from: number } | null = null;
  private spare = 0;
  private lobbyTime = 0;
  private lobby: Array<{ destroy(): void }> = [];
  private hint: Phaser.GameObjects.Text[] = [];
  private frames = { count: 0, total: 0 };
  private popSoundAt = 0;
  private sawRainbow = false;

  private bar!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private next!: { panel: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; row: number };
  private panel!: Phaser.GameObjects.Graphics;
  private counts!: Record<Kind, Phaser.GameObjects.Text>;
  private rainbowText!: Phaser.GameObjects.Text;
  private picture: Phaser.GameObjects.Image | null = null;

  constructor() {
    super(DRAGON_SCENE);
  }

  create(): void {
    this.beginMiniGame();
    this.phase = 'loading';
    this.run = null;
    this.view = null;
    this.picture = null;
    this.lobby = [];
    this.hint = [];
    this.drag = null;
    this.cameras.main.setBackgroundColor('#bfe8ff');
    const { height } = this.scale;
    const wait = addText(this, GAME_WIDTH / 2, height / 2, '하늘길을 여는 중…', { originX: 0.5, originY: 0.5 });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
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
        view.setQuietMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        this.fitView();
        const open = openStage(dragonStore.data);
        this.stage = Math.min(open, nextPick ?? open);
        this.openLobby();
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
    const scale = renderScale() * QUALITY[quality];
    view.resize(GAME_WIDTH * scale, height * scale);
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
    return new PixelButton(this, {
      x: 8,
      y: 8,
      width: 26,
      height: 26,
      icon: 'icon-back',
      hitPadding: 6,
      onTap: () => fadeToScene(this, homeScene()),
    }).setDepth(DEPTH.hud);
  }

  // ───────── 준비 화면 ─────────

  private openLobby(): void {
    this.phase = 'lobby';
    this.view?.reset(this.stage);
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
    keep(
      addText(this, GAME_WIDTH / 2, 70, '용을 모아 먹구름을 걷어 내요', {
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.hud),
    );

    const cell = { width: 48, height: 40, gap: 6 };
    const left = (GAME_WIDTH - cell.width * 4 - cell.gap * 3) / 2;
    const top = height - 58 - (cell.height + 9) * 2;
    const card = keep(this.add.graphics().setDepth(DEPTH.hud));
    const labels = STAGES.map((_, i) => {
      const x = left + (i % 4) * (cell.width + cell.gap);
      const y = top + Math.floor(i / 4) * (cell.height + 9);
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
      labels.forEach(({ x, y, locked }, i) => {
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
        x: 32,
        y: height - 50,
        width: GAME_WIDTH - 64,
        height: 36,
        label: `${this.stage}단계 출발!`,
        style: 'green',
        onTap: () => this.startRun(),
      }).setDepth(DEPTH.hud),
    );
  }

  override onBackRequest(): void {
    if (this.phase === 'run') this.pauseGame();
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

  private startRun(): void {
    if (this.phase !== 'lobby') return;
    for (const item of this.lobby) item.destroy();
    this.lobby = [];
    this.phase = 'run';
    this.playing = true;
    this.run = createRun(this.stage);
    this.gate = new StartGate();
    this.target = 0;
    this.drag = null;
    this.spare = 0;
    this.sawRainbow = false;
    this.frames = { count: 0, total: 0 };
    this.view?.reset(this.stage);
    this.buildHud();
    const { height } = this.scale;
    this.hint = [
      addText(this, GAME_WIDTH / 2, height * 0.44, '좌우로 끌어서 날아요', {
        size: 18,
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.banner),
      addText(this, GAME_WIDTH / 2, height * 0.44 + 25, '불꽃과 번개는 저절로 나가요', {
        color: THEME_CSS.ink,
        originX: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.banner),
    ];
  }

  private buildHud(): void {
    const { height } = this.scale;
    this.addPauseButton().setDepth(DEPTH.hud);
    this.title = addText(this, GAME_WIDTH / 2, 9, `${this.stage}단계`, {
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
    this.rainbowText = addText(this, 192, top + 15, '무지개', { size: 11, originX: 0.5, originY: 0.5 }).setDepth(DEPTH.hud + 1);
  }

  private drawHud(state: RunState): void {
    const { height } = this.scale;
    this.bar.clear();
    const boss = state.boss;
    const ratio = boss ? boss.hp / boss.max : Math.min(1, state.z / state.bossAt);
    drawBar(this.bar, 50, 34, GAME_WIDTH - 100, 8, ratio, boss ? THEME.coral : THEME.gold);
    this.title.setText(boss ? (boss.king ? '먹구름 대왕' : '큰 먹구름') : `${state.stage}단계`);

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

    const top = height - PANEL.height - PANEL.gap;
    const g = this.panel;
    g.clear();
    drawPanel(g, 10, top, GAME_WIDTH - 20, PANEL.height, { radius: 14 });
    KINDS.forEach((kind, i) => {
      const x = 18 + i * 46;
      const count = state.flock[kind];
      drawKindIcon(g, kind, x + 9, top + 15);
      this.counts[kind].setText(String(count));
      drawBar(g, x, top + 31, 38, 6, count / RAINBOW.need, count >= RAINBOW.need ? THEME.mintDeep : THEME.lilacDeep);
    });
    // 바위 아이콘 둘레의 하늘색 점은 남은 방패다.
    const shields = maxShield(state.flock);
    for (let i = 0; i < Math.min(6, shields); i += 1) {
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
    const dt = Math.min(0.1, delta / 1000);
    this.watchSpeed(delta);
    if (this.phase === 'lobby') {
      this.lobbyTime += dt;
      view.renderLobby(this.lobbyTime, this.stage);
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
    view.render(state, dt);
    this.showView();
    this.drawHud(state);
    if (this.phase === 'run' && (state.phase === 'won' || state.phase === 'lost')) this.endRun(state);
  }

  /** 프레임이 계속 밀리면 화질을 한 칸 내린다. 앱을 닫을 때까지 그 화질을 쓴다. */
  private watchSpeed(delta: number): void {
    // 화면이 가려졌다 돌아온 프레임은 세지 않는다.
    if (delta > 250) return;
    this.frames.count += 1;
    this.frames.total += delta;
    if (this.frames.count < SAMPLE_FRAMES) return;
    const average = this.frames.total / this.frames.count;
    this.frames = { count: 0, total: 0 };
    if (average <= SLOW_FRAME || quality >= QUALITY.length - 1) return;
    quality += 1;
    this.fitView();
  }

  private react(state: RunState, events: readonly SimEvent[]): void {
    const { height } = this.scale;
    const bounds = new Phaser.Geom.Rectangle(0, 72, GAME_WIDTH, height - 72);
    const x = GAME_WIDTH / 2 + state.x * 17;
    const y = height * 0.6;
    for (const event of events) {
      if (event.type === 'gate') {
        const gain = event.after - event.before;
        sfx.gold();
        vibrate(12);
        floatText(this, x, y, gain >= 0 ? `+${gain}` : String(gain), gain >= 0 ? THEME_CSS.good : THEME_CSS.bad, bounds, DEPTH.float);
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
        showBanner(this, height * 0.2, state.def.boss.king ? '먹구름 대왕!' : '큰 먹구름!', THEME_CSS.bad, 1200, DEPTH.banner, FONT_SIZE.large);
      }
    }
  }

  private endRun(state: RunState): void {
    this.phase = 'over';
    this.drag = null;
    const { height } = this.scale;
    const won = state.phase === 'won';
    const stars = starsOf(state);
    nextPick = won ? Math.min(STAGES.length, state.stage + 1) : state.stage;
    if (won) {
      dragonStore.clear(state.stage, stars);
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
          ['걷어 낸 먹구름', `${state.popped}개`],
        ]
      : [
          ['날아간 거리', `${Math.floor(progressOf(state) * 100)}%`],
          ['걷어 낸 먹구름', `${state.popped}개`],
        ];
    this.finishMiniGame(scoreOf(state), stats, won ? 1900 : 1300);
  }

  protected override playFinishSound(): void {
    if (this.run?.phase === 'won') sfx.fanfare();
    else sfx.finish();
  }
}

// ───────── 작은 그림 ─────────

function drawBar(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number, ratio: number, color: number): void {
  g.fillStyle(THEME.shadow, 1);
  g.fillRoundedRect(x, y, width, height, height / 2);
  const filled = Phaser.Math.Clamp(ratio, 0, 1) * width;
  if (filled < 1) return;
  g.fillStyle(color, 1);
  g.fillRoundedRect(x, y, Math.max(height, filled), height, height / 2);
}

function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, color: number): void {
  const points: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.5;
    points.push(new Phaser.Math.Vector2(x + Math.cos(angle) * r, y + Math.sin(angle) * r));
  }
  g.fillStyle(color, 1);
  g.fillPoints(points, true);
}

/** 갈래의 표: 바위는 각진 돌, 불꽃은 물방울 모양, 번개는 꺾인 줄. 색을 못 가려도 모양으로 안다. */
function drawKindIcon(g: Phaser.GameObjects.Graphics, kind: Kind, x: number, y: number): void {
  const at = (points: ReadonlyArray<readonly [number, number]>): Phaser.Math.Vector2[] =>
    points.map(([px, py]) => new Phaser.Math.Vector2(x + px, y + py));
  if (kind === 'rock') {
    g.fillStyle(0x8f83b3, 1);
    g.fillPoints(at([[-8, 5], [-7, -3], [-2, -7], [5, -5], [8, 1], [6, 6], [-3, 7]]), true);
    g.fillStyle(0xc4bbdc, 1);
    g.fillPoints(at([[-5, -2], [-1, -5], [3, -3], [-1, 0]]), true);
  } else if (kind === 'fire') {
    g.fillStyle(0xf0603a, 1);
    g.fillCircle(x, y + 2, 6);
    g.fillPoints(at([[-6, 1], [-1, -9], [2, -4], [4, -6], [6, 1]]), true);
    g.fillStyle(0xffd95e, 1);
    g.fillCircle(x, y + 4, 3);
  } else {
    g.fillStyle(0xd99a12, 1);
    g.fillPoints(at([[3, -9], [-7, 2], [-1, 2], [-3, 9], [7, -2], [1, -2]]), true);
    g.fillStyle(0xffd23f, 1);
    g.fillPoints(at([[1, -6], [-4, 1], [1, 1], [-1, 6], [4.5, -1], [0, -1]]), true);
  }
}
