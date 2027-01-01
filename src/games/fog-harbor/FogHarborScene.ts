import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, SCENE, THEME, THEME_CSS } from '../../config';
import type { BackAware, RefitAware } from '../../core/app-events';
import { floatCenter } from '../../core/float';
import { vibrate } from '../../core/haptics';
import { setHome } from '../../core/home';
import { wantsReducedMotion } from '../../core/motion';
import { music } from '../../core/music';
import { sfx } from '../../core/sfx';
import { store } from '../../core/store';
import { holdToasts } from '../../core/toast';
import { addTapZone, addText, drawPanel, fadeIn, fadeToScene, PixelButton } from '../../core/ui';
import { noteWeekScore, syncScores } from '../../online/online';
import { MAX_SCORE, rankDayOf, rankDayStart } from '../../online/protocol';
import { showBanner } from '../../scenes/GameHud';
import { announceLastWeek } from '../../scenes/weekly-settle';
import { thisWeek } from '../registry';
import {
  beamTexture,
  BUILDING_SIZE,
  buildingTexture,
  crateTexture,
  DECOR_SIZE,
  decorTexture,
  duskTexture,
  FOLK_KINDS,
  fogTexture,
  folkTexture,
  glowTexture,
  iconTexture,
  lampHeight,
  LIGHT_SIZE,
  lightTexture,
  FOLK_SIZE,
  islandPage,
  PLOT_SIZE,
  plotTexture,
  SCAFFOLD_SIZE,
  scaffoldTexture,
  standing,
  worldTexture,
  type WorldLayout,
} from './art';
import { harborGoal } from './goal';
import { passGuide, skipGuide, syncGuide, type GuideSpot } from './guide';
import { GuideView } from './guide-view';
import {
  BUILD_COINS,
  BUILDING,
  CRATE,
  DECORS,
  FOG_GAME_ID,
  FOG_SCENE,
  LAMP,
  RESEARCH,
  RESOURCE_NAME,
  RESOURCES,
  WEATHER,
  type BuildingId,
  type DecorId,
  type Resource,
} from './data';
import { BATTLE_SONG, HARBOR_SONG } from './music';
import { nightPhase, settleNights, type NightReport } from './night';
import { HarborPanels, panelButton, type PanelKind } from './panels';
import { canStudy } from './research';
import {
  advance,
  buildBlock,
  burnsOil,
  catchUp,
  countQuest,
  createVillage,
  formatAmount,
  formatTime,
  harvest,
  housing,
  idle,
  isDark,
  isHungry,
  madePerMinute,
  openCrate,
  openSlots,
  pileCap,
  questReady,
  reputationOf,
  rollQuests,
  weatherOf,
  type Away,
  type Village,
  type VillageEvent,
} from './rules';
import { loadArt } from './sheet';
import { villageStore } from './store';
import { nextTile } from './voyage';
import { VoyageView, type VoyageStart } from './voyage-view';

type Container = Phaser.GameObjects.Container;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;
type PlotId = Exclude<BuildingId, 'light'>;

const W = GAME_WIDTH;
const MARGIN = 8;
/** 가운데 줄의 자리: 방벽은 섬 북쪽 끝에서 이만큼 안쪽, 작업대와 선착장은 남쪽 바닷가의 왼쪽과 오른쪽 */
const COAST = { wall: 26, bench: { x: -34, y: -7 }, dock: { x: 35, y: 1 } } as const;

/** 섬의 터마다 놓이는 건물: 왼쪽과 오른쪽, 위에서 아래로. 처음 짓는 것들이 등대와 가깝다. */
const PLOTS: readonly { id: PlotId; side: -1 | 0 | 1; row: number }[] = [
  { id: 'wall', side: 0, row: -1 },
  { id: 'herb', side: -1, row: 0 },
  { id: 'quarry', side: 1, row: 0 },
  { id: 'lumber', side: -1, row: 1 },
  { id: 'fisher', side: 1, row: 1 },
  { id: 'hut', side: -1, row: 2 },
  { id: 'oil', side: 1, row: 2 },
  { id: 'bench', side: 0, row: 3 },
  { id: 'dock', side: 0, row: 3 },
];

/** 터의 줄 사이(섬 반지름에 대한 비율)와, 가운데 줄이 섬 한가운데에서 내려온 만큼 */
const ROW_GAP = 0.64;
const ROW_MIDDLE = 14;

/** 위쪽의 표시줄 둘과 아래쪽의 할 일, 버튼의 자리 */
const TOP = { row1: 8, row2: 39, chip: 20 } as const;
const BOTTOM = { buttons: 32, goal: 26, gap: 6 } as const;

/** 아래쪽 단추. 거두기(null)만 조금 넓다. */
const BUTTONS: readonly { label: string; kind: 'people' | 'lamp' | 'quests' | 'dock' | null }[] = [
  { label: '주민', kind: 'people' },
  { label: '등불', kind: 'lamp' },
  { label: '의뢰', kind: 'quests' },
  { label: '탐험', kind: 'dock' },
  { label: '거두기', kind: null },
];
const WIDE = { other: 40, collect: 48 } as const;

const DEPTH = { ground: 1, town: 5, dusk: 10, glow: 11, fog: 12, sign: 14, hud: 30, fx: 40, guide: 50, panel: 60, guidePanel: 65, voyage: 70, banner: 80 } as const;

/** 꾸밈이 놓이는 자리. 섬의 것은 등대 양옆의 빈 풀밭(side, 줄 사이에서의 높이), 바다의 것은 아래쪽 두 귀퉁이다. */
const DECOR_SPOTS: Readonly<Record<DecorId, { side: -1 | 1; row: number } | { sea: number; drop: number }>> = {
  flowers: { side: -1, row: 0.84 },
  lamps: { side: 1, row: 0.84 },
  seat: { side: 1, row: 0.34 },
  fountain: { side: -1, row: 0.34 },
  whale: { sea: 22, drop: 12 },
  boat: { sea: W - 23, drop: 10 },
};

/** 섬을 걸어 다니는 주민은 많아도 이만큼만 그린다. */
const MOST_FOLK = 9;
/** 주민 그림에서 발이 닿는 높이(그림 높이에 대한 비율) */
const FOLK_FOOT = standing(FOLK_SIZE);
/** 저장하는 간격(초). 짓거나 거둘 때는 바로 저장한다. */
const SAVE_EVERY = 10;
/** 한 프레임에 주민과 상자가 움직이는 가장 긴 시간(초). 화면이 잠깐 멈췄다 이어져도 멀리 건너뛰지 않는다. */
const MAX_STEP = 0.5;
/** 화면을 켜 둔 채 한 프레임에 마을이 흐르는 가장 긴 시간(초). 가려져 있던 동안은 돌아올 때 따로 센다(welcomeBack). */
const MAX_LIVED = 60;
/** 이만큼(초)보다 오래 닫아 두었을 때만 그동안의 일을 창으로 알린다. */
const AWAY_NOTICE = 120;

/** 화면 크기가 바뀌어 다시 열 때 넘겨받는 것 */
export interface HarborStart {
  panel?: PanelKind;
  voyage?: VoyageStart;
  dawns?: NightReport[];
}

interface PlotView {
  id: BuildingId;
  x: number;
  y: number;
  body: Image;
  sign: Container;
  signBack: Phaser.GameObjects.Graphics;
  signText: Text;
  up: Image;
  scaffold: Image | null;
  fog: Image[];
  /** 쌓인 자원을 거두는 말풍선 */
  bubble: Container | null;
  bubbleFace: Image | null;
  shown: string;
}

interface Folk {
  image: Image;
  zone: Phaser.GameObjects.Zone;
  kind: number;
  sick: boolean;
  tx: number;
  ty: number;
  wait: number;
  step: number;
}

interface CrateView {
  image: Image;
  zone: Phaser.GameObjects.Zone;
  x: number;
  y: number;
  speed: number;
}

const GREETINGS = ['안녕하세요!', '등대가 참 밝아요', '오늘도 힘내요', '바다 냄새가 좋아요', '이 섬이 좋아요', '같이 키워 가요'] as const;

/**
 * 안개섬 등대마을: 등대의 빛을 키워 안개를 걷고, 주민에게 일을 맡겨 마을을 가꾼다.
 * 판이 끝나지 않고 이어지며, 진행은 따로 저장된다(store.ts). 규칙은 rules.ts, 겹쳐 뜨는 창은 panels.ts에 있다.
 */
export class FogHarborScene extends Phaser.Scene implements BackAware, RefitAware {
  private state!: Village;
  private built = false;
  /** 같은 기기의 다른 곳에 마을을 넘겨주고 기다리는 중이면 true. 이때는 시간을 흘리지도 저장하지도 않는다. */
  private waiting = false;
  /** 마을의 시간을 어디까지 흘렸는지(performance.now) */
  private livedAt = 0;
  private resuming = false;
  private yieldView: Container | null = null;
  /** create가 불린 횟수. 저장을 읽는 사이에 화면이 다시 만들어졌는지 알아본다. */
  private opened = 0;
  private restore: HarborStart = {};
  private calm = false;

  private panels!: HarborPanels;
  private voyage!: VoyageView;
  private guide!: GuideView;
  private away: Away | null = null;
  /** 아직 알리지 않은 밤의 결과 */
  private dawns: NightReport[] = [];
  private layout!: WorldLayout;
  private seaTop = 0;
  private views: PlotView[] = [];
  private folk: Folk[] = [];
  private decor: Partial<Record<DecorId, Image>> = {};
  /** 마지막으로 랭킹에 적어 둔 이번 주 활약 */
  private noted = '';
  private crates: CrateView[] = [];
  private crateIn = 0;
  private dusk: Image | null = null;
  private duskKey = '';
  /** 안개 낀 날 섬 가장자리를 떠다니는 안개 */
  private haze: Image[] = [];
  private glow!: Image;
  private beams: Image[] = [];
  private stockTexts!: Record<Resource, Text>;
  private stockX!: Record<Resource, number>;
  private weatherIcon!: Image;
  private weatherText!: Text;
  private moodIcon!: Image;
  private moodText!: Text;
  private peopleText!: Text;
  private shellText!: Text;
  private festivalPill!: Container;
  private festivalText!: Text;
  private goalText!: Text;
  private dots: Partial<Record<PanelKind, Image>> = {};
  private notice: Container | null = null;
  private clock = 0;
  private slowTick = 0;
  private saveIn = SAVE_EVERY;

  constructor() {
    super(FOG_SCENE);
  }

  create(data?: HarborStart): void {
    this.built = false;
    this.restore = { panel: data?.panel, voyage: data?.voyage };
    this.dawns = data?.dawns ?? [];
    // Phaser는 데이터 없이 다시 시작하면 앞에 받은 데이터를 그대로 넘긴다. 다음에 허브에서 열 때 창이 뜨지 않게 지운다.
    this.sys.settings.data = {};
    this.waiting = false;
    this.resuming = false;
    this.yieldView = null;
    this.notice = null;
    this.views = [];
    this.folk = [];
    this.decor = {};
    this.noted = '';
    this.crates = [];
    this.beams = [];
    this.haze = [];
    this.dots = {};
    this.dusk = null;
    this.duskKey = '';
    this.clock = 0;
    this.slowTick = 0;
    this.saveIn = SAVE_EVERY;
    this.crateIn = 8;
    this.calm = wantsReducedMotion((query) => window.matchMedia(query));
    this.panels = new HarborPanels(
      this,
      {
        village: () => this.state,
        away: () => this.away,
        dawn: () => this.dawns[0] ?? null,
        dawnSeen: () => {
          this.dawns.shift();
        },
        defend: (again) => {
          this.panels.close();
          this.voyage.defend(again);
        },
        settled: (report) => {
          this.panels.close();
          this.showDawn(report);
        },
        changed: (events) => this.changed(events),
        explore: (kind) => {
          this.panels.close();
          this.voyage.open(kind);
        },
        greeted: (skip) => {
          if (skip) skipGuide(this.state);
          this.changed([]);
        },
      },
      DEPTH.panel,
    );
    this.voyage = new VoyageView(
      this,
      {
        village: () => this.state,
        changed: () => this.changed([]),
        dawn: (report) => this.showDawn(report),
        battling: (on) => music.play(on ? BATTLE_SONG : HARBOR_SONG),
        calm: this.calm,
      },
      DEPTH.voyage,
    );
    setHome(null);
    this.layWorld();
    this.guide = new GuideView(
      this,
      this.panels,
      {
        village: () => this.state,
        spotOf: (spot) => this.guideSpot(spot),
        pass: (line) => {
          const gift = passGuide(this.state, line.id);
          if (gift > 0) {
            sfx.gold();
            this.tell(`별조개 ${gift}개를 받았어요`);
          }
          this.changed([]);
        },
        skip: () => {
          skipGuide(this.state);
          this.changed([]);
          this.tell('등대를 누르면 길잡이 책을 다시 볼 수 있어요');
        },
        busy: () => this.voyage.kind !== null || this.waiting,
        calm: this.calm,
      },
      { top: TOP.row2 + TOP.chip + 6, bottom: this.scale.height - MARGIN - BOTTOM.buttons - BOTTOM.gap - BOTTOM.goal - 4 },
      { town: DEPTH.guide, panel: DEPTH.guidePanel },
    );
    new PixelButton(this, { x: MARGIN, y: TOP.row1, width: 26, height: 26, icon: 'icon-back', hitPadding: 6, onTap: () => this.onBackRequest() }).setDepth(DEPTH.hud);

    // 안내 문구는 화면 아래쪽의 버튼을 덮으므로 여기서는 띄우지 않는다.
    holdToasts(true);
    const onHidden = (): void => this.save();
    const onVisible = (): void => this.resume();
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    const unwatch = villageStore.onChange(() => this.onStoreChange());
    music.hush(false);
    const rest = (): void => music.rest();
    this.events.on(Phaser.Scenes.Events.PAUSE, rest);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, rest);
      rest();
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
      unwatch();
      holdToasts(false);
      this.save();
      this.built = false;
    });
    fadeIn(this);

    // 다른 곳에서 그사이 저장한 것이 있으면 그것을 읽어 와서 연다. 읽지 못해도 가진 것으로 연다.
    this.opened += 1;
    this.bringWorld();
  }

  /** 그림과 저장된 마을을 받아 와서 연다. 그림을 못 받으면 알리고, 누르면 다시 받는다. */
  private bringWorld(): void {
    const token = this.opened;
    const here = (): boolean => token === this.opened && this.sys.isActive();
    const note = this.loadingNote('등대에 불을 켜는 중이에요', '');
    // 이미 받아 둔 그림이면 글이 깜빡이지 않게 잠깐 뒤에 보인다.
    note.setVisible(false);
    this.time.delayedCall(250, () => note.setVisible(note.active));
    const art = loadArt(islandPage(this.layout.ry)).then(
      () => true,
      () => false,
    );
    void Promise.all([art, villageStore.refresh().catch(() => undefined)]).then(([ready]) => {
      if (!here()) return;
      note.destroy(true);
      if (!ready) {
        const retry = this.loadingNote('그림을 받지 못했어요', '인터넷을 확인하고 눌러 주세요');
        retry.add(
          addTapZone(this, 20, this.scale.height / 2 - 50, W - 40, 100, () => undefined, () => {
            sfx.click();
            retry.destroy(true);
            this.bringWorld();
          }),
        );
        return;
      }
      this.add.image(0, 0, worldTexture(this, this.layout)).setOrigin(0, 0).setDepth(DEPTH.ground);
      villageStore.claim();
      this.open();
    });
  }

  private loadingNote(title: string, help: string): Container {
    const middle = this.scale.height / 2;
    const center = { originX: 0.5, originY: 0.5 };
    return this.add
      .container(0, 0, [
        this.add.rectangle(0, 0, W, this.scale.height, 0x2f4f7c).setOrigin(0, 0),
        addText(this, W / 2, middle - 8, title, { color: THEME_CSS.white, ...center }),
        addText(this, W / 2, middle + 14, help, { size: FONT_SIZE.small, color: THEME_CSS.white, ...center }),
      ])
      .setDepth(DEPTH.ground);
  }

  onBackRequest(): void {
    if (this.voyage.back()) return;
    if (this.panels.kind) {
      this.panels.close();
      return;
    }
    this.save();
    fadeToScene(this, SCENE.hub);
  }

  /** 화면 크기가 바뀌어 다시 만들 때(core/refit.ts) 열려 있던 창을 넘긴다. 돌아왔을 때의 알림은 다시 띄우지 않는다. */
  refitData(): HarborStart | undefined {
    const kind = this.panels.kind;
    const voyage = this.voyage.snapshot();
    if (!this.built) return undefined;
    const { dawns } = this;
    if (voyage) return { voyage, dawns };
    return { panel: kind && kind !== 'away' && kind !== 'dawn' ? kind : undefined, dawns };
  }

  override update(_time: number, delta: number): void {
    if (!this.built || this.waiting) return;
    const dt = Math.min(delta / 1000, MAX_STEP);
    this.clock += dt;
    music.tick();
    // 마을의 시간은 실제 시계로 잰다. Phaser의 delta는 초당 5번도 못 그리는 기기에서 잘려서, 그것으로 재면 15초짜리 공사가 더 오래 걸린다.
    const now = performance.now();
    const lived = Math.min((now - this.livedAt) / 1000, MAX_LIVED);
    const events = advance(this.state, lived, Date.now());
    this.livedAt = now;
    if (events.length > 0) this.changed(events);
    this.moveFolk(dt);
    this.moveCrates(dt);
    this.moveAir();
    this.voyage.update(lived);
    this.guide.sync();
    this.guide.move(this.clock);
    this.slowTick -= dt;
    if (this.slowTick <= 0) {
      this.slowTick = 0.3;
      rollQuests(this.state, Date.now());
      this.passNights();
      this.syncAll();
    }
    this.saveIn -= dt;
    if (this.saveIn <= 0) this.save();
  }

  // ───────── 짙은 안개 밤 ─────────

  /** 직접 하지 않고 지나간 밤을 치르고, 창이 비면 그 결과를 알린다. */
  private passNights(): void {
    const reports = settleNights(this.state, Date.now());
    this.dawns.push(...reports);
    if (reports.length > 0) {
      this.noteDeeds();
      this.save();
    }
    if (this.dawns.length > 0 && !this.panels.kind && !this.voyage.kind) this.panels.open('dawn');
  }

  private showDawn(report: NightReport): void {
    this.dawns.push(report);
    if (report.held > 0) sfx.fanfare();
    else sfx.finish();
    this.changed([]);
    this.panels.open('dawn');
  }

  // ───────── 열기와 저장 ─────────

  private open(): void {
    this.livedAt = performance.now();
    const fresh = !villageStore.data;
    if (fresh) villageStore.set(createVillage(Date.now()));
    if (!villageStore.data) return;
    this.state = villageStore.data;
    music.play(HARBOR_SONG);
    this.buildPlots();
    this.buildHud();
    this.built = true;
    if (fresh) this.panels.open('intro');
    else this.welcomeBack();
    this.syncAll();
    // 그사이 다른 창(돌아왔을 때의 알림)이 떴으면 그것을 둔다.
    if (!this.panels.kind) {
      if (this.restore.voyage && this.state.levels.dock > 0) this.voyage.resume(this.restore.voyage);
      else if (this.restore.panel) this.panels.open(this.restore.panel);
    }
    this.restore = {};
  }

  /** 닫아 둔 동안을 흘리고, 오래 비웠으면 그동안의 일을 알린다. */
  private welcomeBack(): void {
    const now = Date.now();
    const away = catchUp(this.state, now);
    this.livedAt = performance.now();
    rollQuests(this.state, now);
    this.recordBuilt(away.events);
    this.save();
    if (away.seconds < AWAY_NOTICE) return;
    this.away = away;
    this.panels.open('away');
  }

  private save(): void {
    this.saveIn = SAVE_EVERY;
    // 다른 곳에 마을을 넘겨준 동안에는 저장하지 않는다. 그 곳의 새 기록을 낡은 것으로 덮지 않도록.
    if (this.built && !this.waiting && villageStore.leading) villageStore.set(this.state);
  }

  private onStoreChange(): void {
    if (!this.built || this.resuming) return;
    if (!villageStore.leading) {
      if (this.waiting) return;
      this.waiting = true;
      this.panels.close();
      // 가려진 채로 넘겨줬으면 다시 보일 때 저절로 이어 맡으므로 알릴 것이 없다.
      if (!document.hidden) this.showYield();
      return;
    }
    // 이 곳이 맡고 있는데 다른 곳에서 마을을 보내왔다(백업 가져오기나 기록 지우기). 받은 마을로 다시 연다.
    if (villageStore.data !== this.state) this.reopen();
  }

  /** 저장된 마을을 다시 읽어 와서 이 곳이 이어 맡는다. */
  private resume(): void {
    if (!this.built || this.resuming) return;
    this.waiting = true;
    this.resuming = true;
    const token = this.opened;
    void villageStore.refresh().catch(() => undefined).then(() => {
      this.resuming = false;
      if (token !== this.opened || !this.built) return;
      villageStore.claim();
      if (villageStore.data !== this.state) {
        this.reopen();
        return;
      }
      this.waiting = false;
      this.yieldView?.destroy(true);
      this.yieldView = null;
      this.welcomeBack();
      this.syncAll();
    });
  }

  private reopen(): void {
    this.built = false;
    this.scene.restart();
  }

  private showYield(): void {
    if (this.yieldView) return;
    const { height } = this.scale;
    const scrim = this.add.rectangle(0, 0, W, height, THEME.inkDeep, 0.45).setOrigin(0, 0).setInteractive();
    scrim.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      sfx.click();
      this.resume();
    });
    const top = Math.round(height / 2 - 32);
    const box = this.add.graphics();
    drawPanel(box, 28, top, W - 56, 64, { radius: 14 });
    const middle = { originX: 0.5, originY: 0.5 };
    const title = addText(this, W / 2, top + 22, '다른 곳에서 마을을 열었어요', { color: THEME_CSS.inkDeep, ...middle });
    const help = addText(this, W / 2, top + 44, '눌러서 여기서 이어 하기', { size: FONT_SIZE.small, color: THEME_CSS.sub, ...middle });
    this.yieldView = this.add.container(0, 0, [scrim, box, title, help]).setDepth(DEPTH.banner + 5);
  }

  // ───────── 섬 ─────────

  /** 섬과 터의 자리를 화면 크기에 맞춰 잡는다. */
  private layWorld(): void {
    const { height } = this.scale;
    const goalTop = height - MARGIN - BOTTOM.buttons - BOTTOM.gap - BOTTOM.goal;
    this.seaTop = goalTop - 40;
    const top = TOP.row2 + TOP.chip + 8;
    const ry = Math.min(152, (this.seaTop - top) / 2);
    const cx = W / 2;
    const cy = top + (this.seaTop - top) / 2;
    const gap = ry * ROW_GAP;
    // 선착장과 작업대는 섬 아래쪽 바닷가에, 방벽은 짐승이 몰려오는 북쪽에 놓인다.
    const plots = PLOTS.map(({ id, side, row }) => {
      if (id === 'wall') return { x: cx, y: cy - ry + COAST.wall };
      if (id === 'bench' || id === 'dock') return { x: cx + COAST[id].x, y: cy + ry + COAST[id].y };
      return { x: cx + side * 72, y: cy + ROW_MIDDLE + (row - 1) * gap };
    });
    this.layout = { width: W, height, cx, cy, rx: 113, ry, light: { x: cx, y: cy + Math.min(42, gap * 0.5) }, plots };
  }

  private footDepth(y: number): number {
    return DEPTH.town + y / 1000;
  }

  private buildPlots(): void {
    const { light, plots } = this.layout;
    this.views = [this.buildPlot('light', light.x, light.y), ...PLOTS.map(({ id }, index) => this.buildPlot(id, plots[index].x, plots[index].y))];
    this.glow = this.add.image(light.x, light.y, glowTexture(this)).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.SCREEN);
    const { cx, cy, rx, ry } = this.layout;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * 2.4 - 1.2;
      const puff = this.add.image(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry * (Math.abs(Math.cos(angle)) < 0.6 ? 1.14 : 0.98), fogTexture(this));
      this.haze.push(puff.setData('x', puff.x).setDepth(DEPTH.fog).setAlpha(0.72).setVisible(false));
    }
    for (let index = 0; index < 2; index += 1) {
      this.beams.push(this.add.image(light.x, light.y, beamTexture(this)).setOrigin(0, 0.5).setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.SCREEN));
    }
  }

  private buildPlot(id: BuildingId, x: number, y: number): PlotView {
    const body = this.add.image(x, y, plotTexture(this)).setDepth(this.footDepth(y));
    const width = id === 'light' ? 46 : 64;
    const tall = id === 'light' ? 96 : 50;
    addTapZone(this, x - width / 2, y - tall, width, tall + 18, (pressed) => {
      if (!this.built) return;
      body.setTint(pressed ? 0xe6dcf5 : 0xffffff);
    }, () => {
      sfx.click();
      this.panels.open(id);
    }).setDepth(DEPTH.sign);
    const signBack = this.add.graphics();
    const signText = addText(this, 0, 0, '', { size: FONT_SIZE.small, color: THEME_CSS.white, originX: 0.5, originY: 0.5 });
    const up = this.add.image(0, 0, iconTexture(this, 'up')).setDisplaySize(13, 13).setVisible(false);
    const sign = this.add.container(x, y + 11, [signBack, signText, up]).setDepth(DEPTH.sign);
    const fog: Image[] = [];
    if (id !== 'light') {
      for (const [dx, dy, scale] of [[-14, -20, 0.8], [15, -10, 0.86], [-2, 2, 0.74]] as const) {
        fog.push(this.add.image(x + dx, y + dy, fogTexture(this)).setScale(scale).setDepth(DEPTH.fog).setVisible(false));
      }
    }
    const view: PlotView = { id, x, y, body, sign, signBack, signText, up, scaffold: null, fog, bubble: null, bubbleFace: null, shown: '' };
    const makes = BUILDING[id].makes;
    if (makes) this.buildBubble(view, makes);
    body.setOrigin(0.5, standing(PLOT_SIZE));
    return view;
  }

  /** 말풍선의 자리. 짧은 화면에서 윗줄 건물의 이름표를 덮지 않도록, 지붕의 등대 쪽 어깨에 얹는다. */
  private bubbleSpot(view: PlotView): { x: number; y: number } {
    return { x: view.x + (view.x < this.layout.cx ? 24 : -24), y: view.y - 37 };
  }

  /** 쌓인 자원의 말풍선. 누르면 거둔다. */
  private buildBubble(view: PlotView, resource: Resource): void {
    const back = this.add.graphics();
    back.fillStyle(THEME.inkDeep, 0.18).fillCircle(0, 1.5, 13);
    back.fillStyle(THEME.white, 1).fillCircle(0, 0, 13).fillTriangle(-4, 11, 4, 11, 0, 17);
    const face = this.add.image(0, 0, iconTexture(this, resource)).setDisplaySize(17, 17);
    const { x, y } = this.bubbleSpot(view);
    const bubble = this.add.container(x, y, [back, face]).setDepth(DEPTH.sign + 1).setVisible(false);
    const zone = addTapZone(this, x - 18, y - 18, 36, 36, (pressed) => bubble.setScale(pressed ? 0.9 : 1), () => {
      if (bubble.visible) this.collect(resource, x, y);
    }).setDepth(DEPTH.sign + 2);
    zone.disableInteractive();
    bubble.setData('zone', zone);
    view.bubble = bubble;
    view.bubbleFace = face;
  }

  private viewOf(id: BuildingId): PlotView | undefined {
    return this.views.find((view) => view.id === id);
  }

  private syncPlot(view: PlotView): void {
    const { state } = this;
    const { id } = view;
    const level = state.levels[id];
    const locked = state.levels.light < BUILDING[id].unlock;
    const work = state.works.find((item) => item.id === id);
    const block = buildBlock(state, id);
    const lit = !isDark(state);
    const study = id === 'bench' ? state.research.work : null;
    const label = locked
      ? `등대 ${BUILDING[id].unlock}레벨`
      : work
        ? formatTime(work.left)
        : study
          ? '연구 중'
          : level === 0
          ? `${BUILDING[id].name} 짓기`
          : `${BUILDING[id].name} ${level}`;
    const ready = block === null || (id === 'bench' && !work && canStudy(state));
    const shown = `${level}|${locked}|${work !== undefined}|${ready}|${label}|${id === 'light' && lit}`;
    if (shown !== view.shown) {
      view.shown = shown;
      if (level === 0) {
        view.body.setTexture(plotTexture(this)).setOrigin(0.5, standing(PLOT_SIZE));
      } else {
        const texture = id === 'light' ? lightTexture(this, level, lit) : buildingTexture(this, id, level);
        view.body.setTexture(texture).setOrigin(0.5, standing(id === 'light' ? LIGHT_SIZE : BUILDING_SIZE));
      }
      for (const puff of view.fog) puff.setVisible(locked);
      // 방벽은 섬 가장자리의 안개 앞에 선다.
      if (id === 'wall') view.body.setDepth(level > 0 ? DEPTH.fog + 0.5 : this.footDepth(view.y));
      if (work && !view.scaffold) {
        view.scaffold = this.add.image(view.x, view.y, scaffoldTexture(this)).setOrigin(0.5, standing(SCAFFOLD_SIZE)).setDepth(this.footDepth(view.y) + 0.0005);
      } else if (!work && view.scaffold) {
        view.scaffold.destroy();
        view.scaffold = null;
      }
      view.signText.setText(label);
      view.up.setVisible(ready && level > 0);
      const width = Math.ceil(view.signText.width) + 12 + (ready && level > 0 ? 12 : 0);
      view.up.setPosition(width / 2 - 8, 0);
      view.signText.setX(ready && level > 0 ? -6 : 0);
      const color = locked ? 0x6a5f9c : work ? 0xb3541e : level === 0 ? 0x2f7d5f : THEME.inkDeep;
      view.signBack.clear();
      view.signBack.fillStyle(color, locked ? 0.75 : 0.88).fillRoundedRect(-width / 2, -7.5, width, 15, 7.5);
    }
    this.syncBubble(view);
  }

  private syncBubble(view: PlotView): void {
    const resource = BUILDING[view.id].makes;
    if (!view.bubble || !resource) return;
    const pile = this.state.piles[resource];
    const ready = pile >= Math.max(5, madePerMinute(this.state, resource) * 0.35);
    if (ready !== view.bubble.visible) {
      const zone = view.bubble.getData('zone') as Phaser.GameObjects.Zone;
      view.bubble.setVisible(ready);
      if (ready) zone.setInteractive();
      else zone.disableInteractive();
    }
    // 가득 차면 더 쌓이지 않으니 눈에 띄게 물들인다.
    view.bubbleFace?.setTint(pile >= pileCap(this.state, resource) ? 0xffb0a0 : 0xffffff);
  }

  /** 놓은 꾸밈을 섬과 바다에 세운다. 누르면 꾸미기 창이 열린다. */
  private syncDecor(): void {
    const { cx, cy, ry } = this.layout;
    for (const id of DECORS) {
      if (this.decor[id] || !this.state.decor.includes(id)) continue;
      const spot = DECOR_SPOTS[id];
      const sea = 'sea' in spot;
      const x = sea ? spot.sea : cx + spot.side * 31;
      const y = sea ? cy + ry + spot.drop : cy + ROW_MIDDLE - spot.row * ry * ROW_GAP;
      const image = this.add.image(x, y, decorTexture(this, id)).setOrigin(0.5, standing(DECOR_SIZE)).setDepth(sea ? DEPTH.ground + 2 : this.footDepth(y));
      if (!sea) image.setScale(image.scale * Math.min(1, 0.55 + ry / 340));
      addTapZone(this, x - 14, y - 26, 28, 32, () => undefined, () => {
        if (!this.built) return;
        sfx.click();
        this.panels.open('decor');
      }).setDepth(DEPTH.sign - 1);
      this.decor[id] = image;
      if (!this.calm && !sea) this.tweens.add({ targets: image, scaleY: { from: image.scaleY * 0.6, to: image.scaleY }, duration: 320, ease: 'Back.Out' });
    }
  }

  /** 이번 주 활약이 달라졌으면 주간 랭킹에 올릴 기록으로 적어 둔다. */
  private noteDeeds(): void {
    const { week, points } = this.state.deeds;
    const key = `${week}:${points}`;
    if (key === this.noted) return;
    const first = this.noted === '';
    this.noted = key;
    if (points > 0 && noteWeekScore(FOG_GAME_ID, points, rankDayStart(week)) && !first) void syncScores();
  }

  /** 빛이 닿는 넓이. 등대가 자라고 빛이 셀수록 넓다. */
  private syncLight(): void {
    const { state, layout } = this;
    const level = state.levels.light;
    const dark = isDark(state);
    const lamp = dark ? 0.45 : state.lamp === 'bright' ? 1.15 : state.lamp === 'save' ? 0.86 : 1;
    const weather = weatherOf(state, rankDayOf(Date.now()));
    // 짐승이 몰려온 밤에는 안개가 빛을 더 덮는다.
    const haze = nightPhase(state, Date.now()) === 'open' ? 0.72 : weather === 'thick' ? 0.86 : 1;
    const puffs = weather === 'thick' ? this.haze.length : weather === 'haze' ? 3 : 0;
    this.haze.forEach((puff, index) => puff.setVisible(index < puffs));
    const radius = Math.round((92 + level * 9) * (layout.ry / 118) * lamp * haze);
    const lampY = layout.light.y - lampHeight(level);
    const key = duskTexture(this, W, layout.height, layout.light.x, layout.light.y - 24, radius);
    if (key !== this.duskKey) {
      const old = this.duskKey;
      this.duskKey = key;
      if (this.dusk) this.dusk.setTexture(key);
      else this.dusk = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH.dusk);
      if (old) this.textures.remove(old);
    }
    this.glow.setPosition(layout.light.x, lampY).setVisible(!dark).setDisplaySize(150 * lamp, 150 * lamp);
    for (const beam of this.beams) beam.setPosition(layout.light.x, lampY).setVisible(!dark);
  }

  /** 빛줄기와 안개, 말풍선이 천천히 움직인다. 움직임을 줄인 기기에서는 멈춰 있다. */
  private moveAir(): void {
    const time = this.calm ? 0.6 : this.clock;
    this.beams.forEach((beam, index) => beam.setRotation(time * 0.35 + index * Math.PI).setAlpha(0.5));
    if (this.calm) return;
    this.haze.forEach((puff, index) => puff.setX((puff.getData('x') as number) + Math.sin(this.clock * 0.25 + index * 1.7) * 16));
    for (const view of this.views) {
      view.fog.forEach((puff, index) => {
        if (puff.visible) puff.setX(view.x + [-14, 15, -2][index] + Math.sin(this.clock * 0.6 + index * 2 + view.x) * 5);
      });
      if (view.bubble?.visible) view.bubble.setY(this.bubbleSpot(view).y + Math.sin(this.clock * 2.4 + view.x) * 1.6);
    }
  }

  // ───────── 주민 ─────────

  /** 섬에 보이는 주민의 수와 앓는 주민의 수를 마을에 맞춘다. */
  private syncFolk(): void {
    const want = Math.min(MOST_FOLK, this.state.people);
    while (this.folk.length < want) this.folk.push(this.spawnFolk(this.folk.length));
    while (this.folk.length > want) {
      const last = this.folk.pop();
      last?.image.destroy();
      last?.zone.destroy();
    }
    const sick = Math.ceil((this.state.sick / Math.max(1, this.state.people)) * want);
    this.folk.forEach((folk, index) => {
      const ill = index < sick;
      if (folk.sick === ill) return;
      folk.sick = ill;
      folk.image.setTexture(folkTexture(this, folk.kind, ill));
    });
  }

  private pickSpot(): { x: number; y: number } {
    const { cx, cy, rx, ry } = this.layout;
    // 건물 사이의 길: 가운데 띠와 줄 사이의 빈 곳을 다닌다.
    const gap = ry * ROW_GAP;
    if (Math.random() < 0.5) return { x: cx + (Math.random() - 0.5) * 70, y: cy + ry * (0.42 + Math.random() * 0.2) };
    const row = Math.floor(Math.random() * 3) - 1;
    return { x: cx + (Math.random() < 0.5 ? -1 : 1) * (26 + Math.random() * (rx - 60)), y: cy + ROW_MIDDLE + row * gap + 22 };
  }

  private spawnFolk(index: number): Folk {
    const kind = index % FOLK_KINDS;
    const from = this.pickSpot();
    const to = this.pickSpot();
    const image = this.add.image(from.x, from.y, folkTexture(this, kind)).setOrigin(0.5, FOLK_FOOT).setDepth(this.footDepth(from.y));
    const folk: Folk = { image, zone: this.add.zone(0, 0, 1, 1), kind, sick: false, tx: to.x, ty: to.y, wait: Math.random() * 3, step: Math.random() * 6 };
    folk.zone.destroy();
    folk.zone = addTapZone(this, from.x - 11, from.y - 22, 22, 26, () => undefined, () => this.greet(folk)).setDepth(DEPTH.sign + 0.5);
    return folk;
  }

  private moveFolk(dt: number): void {
    for (const folk of this.folk) {
      const { image } = folk;
      if (folk.wait > 0) {
        folk.wait -= dt;
        image.setOrigin(0.5, FOLK_FOOT);
        continue;
      }
      const dx = folk.tx - image.x;
      const dy = folk.ty - image.y;
      const distance = Math.hypot(dx, dy);
      const speed = folk.sick ? 5 : 13;
      if (distance < 1.5) {
        const next = this.pickSpot();
        folk.tx = next.x;
        folk.ty = next.y;
        folk.wait = 1 + Math.random() * 4;
        continue;
      }
      const move = Math.min(distance, speed * dt);
      folk.step += dt * 9;
      image.setPosition(image.x + (dx / distance) * move, image.y + (dy / distance) * move);
      image.setFlipX(dx < 0).setDepth(this.footDepth(image.y));
      // 기울이지 않고 통통 튀며 걷는다. 기울인 그림은 Phaser가 여러 그림을 한꺼번에 그릴 때 군데군데 빠지는 기기가 있다.
      if (!this.calm) image.setOrigin(0.5, FOLK_FOOT + Math.abs(Math.sin(folk.step)) * 0.06);
      folk.zone.setPosition(image.x - 11, image.y - 22);
    }
  }

  private greet(folk: Folk): void {
    const { state } = this;
    sfx.pop();
    vibrate(6);
    folk.wait = Math.max(folk.wait, 1.2);
    if (!this.calm) this.tweens.add({ targets: folk.image, scaleY: { from: 0.8, to: 1 }, duration: 260, ease: 'Back.Out' });
    const line = folk.sick
      ? '콜록, 좀 쉴게요'
      : isDark(state)
        ? '어두워서 무서워요'
        : isHungry(state)
          ? '배가 고파요'
          : GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
    this.float(folk.image.x, folk.image.y - 22, line, THEME_CSS.inkDeep, 900);
    countQuest(state, 'tap', 1);
  }

  // ───────── 표류 상자 ─────────

  private moveCrates(dt: number): void {
    this.crateIn -= dt;
    if (this.crateIn <= 0) {
      const [least, most] = CRATE.every;
      this.crateIn = least + Math.random() * (most - least);
      if (this.crates.length < CRATE.most) this.dropCrate();
    }
    for (const crate of [...this.crates]) {
      crate.x += crate.speed * dt;
      const bob = this.calm ? 0 : Math.sin(this.clock * 2 + crate.speed) * 1.8;
      crate.image.setPosition(crate.x, crate.y + bob);
      crate.zone.setPosition(crate.x - 20, crate.y - 18);
      if (crate.x < -24 || crate.x > W + 24) this.removeCrate(crate);
    }
  }

  private dropCrate(): void {
    const left = Math.random() < 0.5;
    const x = left ? -20 : W + 20;
    const y = this.seaTop + 23;
    const image = this.add.image(x, y, crateTexture(this)).setDepth(DEPTH.ground + 1);
    const crate: CrateView = { image, zone: this.add.zone(0, 0, 1, 1), x, y, speed: (left ? 1 : -1) * (8 + Math.random() * 3) };
    crate.zone.destroy();
    crate.zone = addTapZone(this, x - 20, y - 18, 40, 36, (pressed) => image.setScale(pressed ? 0.92 : 1), () => this.takeCrate(crate)).setDepth(DEPTH.sign + 1);
    this.crates.push(crate);
  }

  private removeCrate(crate: CrateView): void {
    crate.image.destroy();
    crate.zone.destroy();
    this.crates = this.crates.filter((item) => item !== crate);
  }

  private takeCrate(crate: CrateView): void {
    const gift = openCrate(this.state, Math.random);
    const x = Phaser.Math.Clamp(crate.x, 30, W - 30);
    this.removeCrate(crate);
    sfx.gold();
    vibrate(12);
    this.float(x, crate.y - 10, `${RESOURCE_NAME[gift.resource]} +${gift.amount}`, THEME_CSS.good, 900);
    this.fly(gift.resource, x, crate.y);
    if (gift.shell) this.float(x, crate.y + 8, '별조개 +1', THEME_CSS.accent, 1200);
    this.changed([]);
  }

  // ───────── 위쪽과 아래쪽 ─────────

  private chip(x: number, y: number, width: number, onTap: () => void): void {
    const back = this.add.graphics().setDepth(DEPTH.hud);
    const draw = (pressed: boolean): void => {
      back.clear();
      back.fillStyle(THEME.inkDeep, 0.2).fillRoundedRect(x, y + 1.5, width, TOP.chip, 10);
      back.fillStyle(pressed ? THEME.dim : THEME.white, 0.95).fillRoundedRect(x, y, width, TOP.chip, 10);
    };
    draw(false);
    addTapZone(this, x, y - 3, width, TOP.chip + 6, draw, () => {
      sfx.click();
      onTap();
    }).setDepth(DEPTH.hud);
  }

  private hudIcon(x: number, y: number, texture: string, size = 14): Image {
    return this.add.image(x, y, texture).setDisplaySize(size, size).setDepth(DEPTH.hud + 1);
  }

  private hudText(x: number, y: number): Text {
    return addText(this, x, y, '', { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, originY: 0.5 }).setDepth(DEPTH.hud + 1);
  }

  private buildHud(): void {
    const middle1 = TOP.row1 + 3 + TOP.chip / 2;
    const row1 = TOP.row1 + 3;
    this.chip(40, row1, 62, () => this.panels.open('lamp'));
    this.weatherIcon = this.hudIcon(50, middle1, iconTexture(this, 'weather-clear'));
    this.weatherText = this.hudText(59, middle1);
    this.chip(106, row1, 40, () => this.panels.open('people'));
    this.moodIcon = this.hudIcon(116, middle1, iconTexture(this, 'mood-soso'));
    this.moodText = this.hudText(125, middle1);
    this.chip(150, row1, 44, () => this.panels.open('people'));
    this.hudIcon(160, middle1, iconTexture(this, 'person'));
    this.peopleText = this.hudText(168, middle1);
    this.chip(198, row1, 34, () => this.panels.open('quests'));
    this.hudIcon(208, middle1, iconTexture(this, 'shell'));
    this.shellText = this.hudText(217, middle1);

    const width = 53;
    const middle2 = TOP.row2 + TOP.chip / 2;
    const texts: Partial<Record<Resource, Text>> = {};
    const spots: Partial<Record<Resource, number>> = {};
    const source: Readonly<Record<Resource, BuildingId>> = { wood: 'lumber', fish: 'fisher', stone: 'quarry', oil: 'oil' };
    RESOURCES.forEach((resource, index) => {
      const x = MARGIN + index * (width + 4);
      this.chip(x, TOP.row2, width, () => this.panels.open(source[resource]));
      this.hudIcon(x + 11, middle2, iconTexture(this, resource));
      texts[resource] = this.hudText(x + 21, middle2);
      spots[resource] = x + 11;
    });
    this.stockTexts = texts as Record<Resource, Text>;
    this.stockX = spots as Record<Resource, number>;

    const pill = this.add.graphics();
    pill.fillStyle(THEME.pinkDeep, 0.95).fillRoundedRect(-52, -8, 104, 16, 8);
    this.festivalText = addText(this, 0, 0, '', { size: FONT_SIZE.small, color: THEME_CSS.white, originX: 0.5, originY: 0.5 });
    this.festivalPill = this.add.container(W / 2, TOP.row2 + TOP.chip + 13, [pill, this.festivalText]).setDepth(DEPTH.hud).setVisible(false);

    const { height } = this.scale;
    const buttonsTop = height - MARGIN - BOTTOM.buttons;
    const goalTop = buttonsTop - BOTTOM.gap - BOTTOM.goal;
    const goalBack = this.add.graphics().setDepth(DEPTH.hud);
    const goalWidth = W - MARGIN * 2;
    const drawGoal = (pressed: boolean): void => {
      goalBack.clear();
      goalBack.fillStyle(THEME.butterDeep, 1).fillRoundedRect(MARGIN, goalTop + 2, goalWidth, BOTTOM.goal - 2, 12);
      goalBack.fillStyle(THEME.butterSoft, 1).fillRoundedRect(MARGIN, goalTop + (pressed ? 1 : 0), goalWidth, BOTTOM.goal - 2, 12);
    };
    drawGoal(false);
    this.goalText = addText(this, W / 2, goalTop + BOTTOM.goal / 2 - 1, '', { color: THEME_CSS.inkDeep, originX: 0.5, originY: 0.5 }).setDepth(DEPTH.hud + 1);
    addTapZone(this, MARGIN, goalTop, goalWidth, BOTTOM.goal, drawGoal, () => {
      const { target } = harborGoal(this.state, Date.now());
      if (!target) return;
      sfx.click();
      if (target === 'map' || target === 'heroes') this.voyage.open(target);
      else this.panels.open(target);
    }).setDepth(DEPTH.hud);

    const bar = this.add.container(0, 0).setDepth(DEPTH.hud);
    let x = MARGIN;
    for (const { label, kind } of BUTTONS) {
      const wide = kind ? WIDE.other : WIDE.collect;
      panelButton(this, bar, x, buttonsTop, wide, BOTTOM.buttons, label, kind ? 'neutral' : 'green', () => {
        // 선착장을 짓기 전에는 무엇을 갖춰야 하는지 보여 준다.
        if (kind === 'dock' && this.state.levels.dock > 0) this.voyage.open('map');
        else if (kind) this.panels.open(kind);
        else this.collectAll();
      });
      if (kind) {
        const dot = this.add.image(x + wide - 3, buttonsTop + 3, iconTexture(this, 'up')).setDisplaySize(12, 12).setDepth(DEPTH.hud + 2).setVisible(false);
        this.dots[kind] = dot;
      }
      x += wide + 4;
    }
  }

  private syncHud(): void {
    const { state } = this;
    const weather = weatherOf(state, rankDayOf(Date.now()));
    this.weatherIcon.setTexture(iconTexture(this, `weather-${weather}`));
    this.weatherText.setText(WEATHER[weather].name);
    this.fit(this.weatherText, 41);
    this.moodIcon.setTexture(iconTexture(this, state.mood >= 65 ? 'mood-good' : state.mood >= 40 ? 'mood-soso' : 'mood-bad'));
    this.moodText.setText(String(Math.round(state.mood)));
    this.peopleText.setText(`${state.people}/${housing(state.levels.hut)}`).setColor(state.sick > 0 ? THEME_CSS.bad : THEME_CSS.inkDeep);
    this.fit(this.peopleText, 24);
    this.shellText.setText(String(state.shells));
    this.fit(this.shellText, 13);
    for (const resource of RESOURCES) {
      const text = this.stockTexts[resource].setText(formatAmount(state.stock[resource]));
      const short = (resource === 'oil' && isDark(state)) || (resource === 'fish' && isHungry(state));
      text.setColor(short ? THEME_CSS.bad : THEME_CSS.inkDeep);
      this.fit(text, 29);
    }
    const party = state.festival.left > 0;
    this.festivalPill.setVisible(party);
    if (party) this.festivalText.setText(`축제 두 배 ${formatTime(state.festival.left)}`);
    this.goalText.setText(harborGoal(state, Date.now()).text);
    this.fit(this.goalText, W - 40);
    this.dots.people?.setVisible(idle(state) > 0 && openSlots(state) > 0);
    this.dots.lamp?.setVisible(burnsOil(state) && state.festival.day < rankDayOf(Date.now()));
    this.dots.quests?.setVisible(state.quests.list.some(questReady));
    this.dots.dock?.setVisible(nextTile(state) !== null);
  }

  /** 글이 room보다 넓으면 그 너비에 차도록 줄인다. */
  private fit(text: Text, room: number): void {
    text.setScale(text.width > room ? room / text.width : 1);
  }

  private syncAll(): void {
    for (const view of this.views) this.syncPlot(view);
    this.syncLight();
    this.syncDecor();
    this.syncFolk();
    this.syncHud();
    this.panels.sync();
    this.voyage.sync();
    if (syncGuide(this.state)) this.save();
  }

  /** 길잡이가 짚는 건물이나 아래쪽 단추의 자리 */
  private guideSpot(spot: GuideSpot): { x: number; y: number; r: number } {
    if (spot.kind === 'plot') {
      const view = this.viewOf(spot.id);
      const tall = spot.id === 'light';
      return { x: view?.x ?? W / 2, y: (view?.y ?? 0) - (tall ? 32 : 8), r: tall ? 48 : 34 };
    }
    const index = BUTTONS.findIndex(({ kind }) => (kind ?? 'collect') === spot.name);
    const wide = spot.name === 'collect' ? WIDE.collect : WIDE.other;
    return { x: MARGIN + index * (WIDE.other + 4) + wide / 2, y: this.scale.height - MARGIN - BOTTOM.buttons / 2, r: 24 };
  }

  // ───────── 거두기와 알림 ─────────

  private collect(resource: Resource, x: number, y: number): void {
    const amount = harvest(this.state, resource);
    if (amount < 1) return;
    passGuide(this.state, 'collect');
    sfx.pop();
    vibrate(8);
    this.float(x, y, `+${formatAmount(amount)}`, THEME_CSS.good, 800);
    this.fly(resource, x, y);
    this.changed([]);
  }

  private collectAll(): void {
    let any = false;
    for (const view of this.views) {
      const resource = BUILDING[view.id].makes;
      // 말풍선이 뜨기 전의 적은 것도 거둔다. 눌렀는데 아무 일도 없으면 고장 난 것 같다.
      if (!resource || !view.bubble || this.state.piles[resource] < 1) continue;
      any = true;
      this.collect(resource, view.bubble.x, view.bubble.y);
    }
    if (!any) this.tell('아직 거둘 것이 없어요');
  }

  /** 자원 그림이 위쪽의 그 자원 칸으로 날아간다. */
  private fly(resource: Resource, x: number, y: number): void {
    if (this.calm) return;
    for (let index = 0; index < 4; index += 1) {
      const image = this.add.image(x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 16, iconTexture(this, resource)).setDisplaySize(13, 13).setDepth(DEPTH.fx);
      this.tweens.add({
        targets: image,
        x: this.stockX[resource],
        y: TOP.row2 + TOP.chip / 2,
        delay: index * 50,
        duration: 420,
        ease: 'Quad.In',
        onComplete: () => image.destroy(),
      });
    }
  }

  /** (x, y)에서 떠오르는 짧은 글. life(ms) 동안 읽을 수 있게 머문다. */
  private float(x: number, y: number, label: string, color: string, life: number): void {
    const text = addText(this, x, y, label, { color, originX: 0.5, originY: 1, stroke: THEME_CSS.white }).setDepth(DEPTH.fx);
    text.setX(Math.round(floatCenter(x, text.width, 4, W - 4)));
    this.tweens.add({ targets: text, y: y - 14, duration: life, ease: 'Quad.Out' });
    this.tweens.add({ targets: text, alpha: 0, delay: life * 0.7, duration: life * 0.3, onComplete: () => text.destroy() });
  }

  /** 마을이 바뀌었다. 일어난 일을 알리고, 저장하고, 화면을 맞춘다. */
  private changed(events: readonly VillageEvent[] = []): void {
    for (const event of events) this.onEvent(event);
    this.recordBuilt(events);
    this.noteDeeds();
    this.save();
    this.syncAll();
  }

  private onEvent(event: VillageEvent): void {
    if (event.kind === 'built') {
      const view = this.viewOf(event.id);
      const name = BUILDING[event.id].name;
      if (event.id === 'light') {
        sfx.fanfare();
        vibrate([20, 40, 20]);
        if (!this.calm) this.cameras.main.flash(260, 255, 236, 180);
        showBanner(this, this.layout.cy - 20, `등대 ${event.level}레벨!`, THEME_CSS.accent, 1500, DEPTH.banner, 28);
      } else {
        sfx.stack();
        vibrate(12);
        if (view) this.float(view.x, view.y - 40, event.level === 1 ? `${name} 완성!` : `${name} ${event.level}레벨!`, THEME_CSS.accent, 1000);
      }
      return;
    }
    if (event.kind === 'studied') {
      sfx.gold();
      this.tell(`${RESEARCH[event.id].name} ${event.level}단계 연구를 마쳤어요`);
    } else if (event.kind === 'arrived') this.tell('새 주민이 배를 타고 왔어요');
    else if (event.kind === 'sick') this.tell(isDark(this.state) ? '기름이 떨어졌어요. 불 꺼진 섬에서 한 명이 앓아누웠어요' : `${LAMP[this.state.lamp].name} 빛으로는 안개를 다 못 막아요. 한 명이 앓아누웠어요`);
    else if (event.kind === 'healed') this.tell('앓던 주민이 다 나았어요');
    else {
      sfx.deny();
      this.tell('기름이 떨어져 등대 불이 꺼졌어요');
    }
  }

  /** 끝난 공사를 허브에 한 판씩 적는다. 카드와 랭킹에는 평판이 남는다. */
  private recordBuilt(events: readonly VillageEvent[]): void {
    let recorded = false;
    for (const event of events) {
      if (event.kind !== 'built') continue;
      recorded = true;
      const coins = event.id === 'light' ? BUILD_COINS.light : BUILD_COINS.other;
      const result = store.recordPlay(FOG_GAME_ID, Math.min(reputationOf(this.state), MAX_SCORE), coins, null, thisWeek(store.data.weekly));
      announceLastWeek(result.lastWeekCoins);
    }
    if (recorded) void syncScores();
  }

  /** 섬 위쪽에 한 줄을 잠깐 띄운다. */
  private tell(message: string): void {
    this.notice?.destroy(true);
    const text = addText(this, 0, 0, message, { size: FONT_SIZE.small, color: THEME_CSS.white, originX: 0.5, originY: 0.5 });
    this.fit(text, W - 44);
    const width = text.displayWidth + 20;
    const back = this.add.graphics();
    back.fillStyle(THEME.inkDeep, 0.9).fillRoundedRect(-width / 2, -10, width, 20, 10);
    const view = this.add.container(W / 2, this.seaTop - 4, [back, text]).setDepth(DEPTH.fx);
    this.notice = view;
    this.tweens.add({
      targets: view,
      alpha: 0,
      delay: 2200,
      duration: 250,
      onComplete: () => {
        if (this.notice === view) this.notice = null;
        view.destroy(true);
      },
    });
  }
}
