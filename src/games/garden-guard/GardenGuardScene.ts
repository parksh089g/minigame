import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { homeScene } from '../../core/home';
import { sfx, tone } from '../../core/sfx';
import { addText, fadeToScene, PixelButton } from '../../core/ui';
import { showBanner } from '../../scenes/GameHud';
import { MiniGameScene, type PauseExtra, type ResultStat } from '../../scenes/MiniGameScene';
import { noteDayScore, syncScores } from '../../online/online';
import type { SharedStart, ShareOverride } from '../../share/link';
import { loadGardenArt, LOOK, registerGardenTextures, TEX } from './art';
import {
  addDailyRun,
  boardDayOf,
  DAILY_OFF_RECORD,
  DAILY_TEXT,
  dailyConfig,
  dailyResumed,
  dailyShare,
  dailyVerdict,
  dayIndexOf,
  friendScoreOf,
  friendVerdict,
} from './daily';
import { buildDailyPage } from './daily-page';
import { gardenDailyStore } from './daily-store';
import { DAMAGE_TEXT, damageRows, sharePercent, sourceName } from './damage';
import { ALLIES, ENEMIES, GARDEN_GAME_ID, GARDEN_SCENE, type EnemyKind } from './data';
import { buildLobby } from './lobby';
import { buildRankPage } from './rank-page';
import { openShopPanel, SHOP_TEXT, teamInfo, type ClearedNote, type ShopPanel } from './shop';
import {
  applyRun,
  bankSeeds,
  bankShards,
  bossKind,
  clampStartDay,
  countHoldHint,
  countRun,
  daysKept,
  isBossDay,
  learnHoldHint,
  openedStart,
  raiseBest,
  showsHoldHint,
  type GardenMeta,
} from './rules';
import { settleSavedRun } from './saved-run';
import { createRun, runScore, step, stormReady, type Input, type RunState, type SimEvent } from './sim';
import { gardenStore } from './store';
import { aimDots, FieldView, layoutField, toSim, type FieldLayout } from './view';

/**
 * 이 판에서 새로 열린 출발점(물리친 대장의 다음 날). 다음에 준비 화면을 열 때 한 번 알려 주고 지운다.
 * 판이 끝나면 결과 화면을 거쳐 씬이 새로 시작되므로 씬 밖에 둔다.
 */
let freshStart: number | null = null;

/**
 * 공유받은 주소에 실려 온, 오늘 넘어 볼 친구의 점수(daily.ts의 friendScoreOf). 그날 동안 오늘의 판 쪽과 결과 화면에 보인다.
 * 준비 화면과 판을 오가며 씬이 여러 번 다시 시작되므로 씬 밖에 둔다. 기기에는 남기지 않는다.
 */
let friend: { day: number; score: number } | null = null;
/** 공유받은 주소의 날이 이미 지나서, 다음에 여는 오늘의 판 쪽에 그렇다고 한 번 알릴지 */
let sharedPassed = false;

/** 준비 화면에서 여는 쪽: 오늘의 판 쪽과 오늘의 랭킹 쪽 */
type LobbyPage = 'daily' | 'rank';

/**
 * 씬을 시작할 때 넘기는 값. 없으면 준비 화면부터 연다.
 * 오늘의 판을 공유한 주소로 들어오면 그날(sharedDay)과 보낸 사람의 점수(sharedScore)가 오고, 오늘의 판 쪽이 열린다.
 */
interface StartData extends SharedStart {
  /** run이면 준비 화면을 거치지 않고 바로 새 판을, daily면 오늘의 판을 시작하고, resume이면 두고 간 판을 이어 한다. */
  mode?: 'run' | 'resume' | 'daily';
  /** 준비 화면 대신 열 쪽 */
  lobby?: LobbyPage;
}

type Phase = 'loading' | 'lobby' | 'run' | 'over';

const STEP = 1 / 60;
/** 한 프레임에 따라잡는 가장 긴 시간(초). 탭이 멈췄다 돌아와도 한꺼번에 몰아서 돌리지 않는다. */
const MAX_FRAME = 0.1;
/** 위쪽 HUD의 높이. 이 아래부터 판이다. */
const HUD_HEIGHT = 46;
/** 직접 겨눌 때의 점선: 물총에서 화면으로 잰 길이 from부터 to까지 gap마다 점을 찍는다. */
const AIM_DOTS = { from: 26, to: 150, gap: 12 } as const;
/**
 * 버튼(일시정지, 물벼락)은 층을 따로 정할 수 없어서 0층에 놓인다. 판은 그보다 아래에, HUD의 글자와 알림은 위에 둔다.
 * hudBack은 HUD 뒤를 덮는 바탕으로, 판보다는 위이고 버튼보다는 아래다.
 */
const DEPTH = { field: -20, aim: -12, hudBack: -2, hud: 1, banner: 10, picks: 20 } as const;
/** 그날 쫓아낸 벌레의 비율을 보여 주는 막대 */
const DAY_BAR = { x: 70, y: 31, width: 100, height: 6 } as const;
/** 울타리 체력 막대. 화면 맨 아래, 텃밭의 칸 아래에 놓인다. */
const FENCE_BAR = { x: 10, height: 12, bottom: 8 } as const;
/** 물벼락 버튼. 물총 바로 아래, 텃밭의 두 쪽 사이에 놓인다. top은 울타리에서 버튼 위쪽 끝까지다. */
const STORM_BUTTON = { size: 32, top: 42 } as const;
/** 판이 끝난 뒤 결과 화면이 뜨기까지 무너진 장면을 보여 주는 시간(ms) */
const ENDING_MS = 1500;
/** 판을 시작할 때 화면 아래에 뜨는 조작 안내가 보이는 시간(초)과, 이만큼 해 본 사람에게는 띄우지 않는 판 수 */
const HINT = { seconds: 7, untilRuns: 3 } as const;
/** 새 벌레의 안내는 그 벌레가 나오기 시작한 날에서 이만큼 더 간 사람에게는 띄우지 않는다. */
const BUG_TIP_DAYS = 4;
/** 하던 판을 저장하는 간격(판 안의 초). 멈출 때와 날을 넘길 때도 저장하므로, 이것은 앱이 갑자기 꺼질 때를 위한 것이다. */
const SAVE_EVERY = 10;
/** 이어 할 때 벌레가 움직이기 전에 숨을 고르는 시간(초) */
const RESUME_HOLD = 1.2;
/** 날을 지킨 뒤 동료 가게가 뜨기까지의 시간(초). 마지막 벌레가 쫓겨나는 것을 보여 주고 띄운다. */
const SHOP_DELAY = 0.6;
/**
 * 빠르게 돌리기 버튼. 일시정지 버튼 오른쪽, 날 글자의 왼쪽에 놓인다. 누를 때마다 1배와 2배를 오간다.
 * 고른 빠르기는 이 기기에 남아서 다음 판에도 그대로다.
 */
export const SPEED = { x: 44, y: 8, width: 24, height: 26, fast: 2, key: 'pocket-arcade-garden-speed' } as const;

/** 이 기기에 남긴 빠르기(1 또는 2). 읽을 수 없으면 1이다. */
export function loadSpeed(): number {
  try {
    return localStorage.getItem(SPEED.key) === String(SPEED.fast) ? SPEED.fast : 1;
  } catch {
    return 1;
  }
}

function keepSpeed(speed: number): void {
  try {
    localStorage.setItem(SPEED.key, String(speed));
  } catch {
    // 저장할 곳이 없으면 이번 세션 동안만 유지된다.
  }
}

/** 화면에 적는 글. 글꼴에 들어 있는 글자만 쓰는지 테스트가 확인한다. */
export const TEXT = {
  hint: '화면을 누르고 있으면\n그쪽으로 더 빨리 쏴요',
  /** 대장의 날에 뜨는 이름(대장의 이름 뒤에 느낌표)과, 그 대장을 처음 만나는 날에 뜨는 안내 */
  boss: (name: string) => `${name}!`,
  bossTips: {
    mole: '두더지는 부하를 불러요. 먼저 쫓아내요!',
    rhino: '웅크리면 곧 돌진해요. 찬물로 늦춰요!',
    spider: '거미는 멀리서 줄을 쏴요. 먼저 쫓아내요!',
  } as Partial<Record<EnemyKind, string>>,
  /** 새 벌레가 처음 나올 무렵에 뜨는 안내 */
  bugTips: {
    beetle: '풍뎅이는 단단해요. 크게 맞혀야 통해요',
    mosquito: '모기는 떼로 와요. 물보라가 잘 들어요',
    digger: '땅강아지는 땅속에 숨어요. 나오면 쏴요!',
    aphid: '진딧물은 쫓아내면 둘로 나뉘어요',
  } as Partial<Record<EnemyKind, string>>,
  record: '새 기록!',
  over: '울타리가 무너졌어요',
  fence: '울타리',
  backToLobby: '준비 화면으로',
  /** 빠르기 버튼에 적는 지금의 빠르기 */
  speed: (speed: number) => `×${speed}`,
  resumed: (day: number) => `${day}일째 이어서!`,
  /** 오늘의 판을 하는 동안 HUD의 씨앗 아래에 붙는 표시 */
  daily: DAILY_TEXT.badge,
  /** 대장을 처음 물리친 날에 띄운다. 다음 판은 그다음 날부터 시작한다. */
  nextStart: (day: number) => `다음 판은 ${day}일째부터!`,
  /** 대장의 날을 지켜서 유물 조각을 받았을 때, 받은 씨앗 옆에 적는다. */
  shards: (count: number) => `유물 조각 +${count}`,
  /** 날을 지켜서 받은 열매. 받은 씨앗 옆에 적는다. */
  fruit: (count: number) => `열매 +${count}`,
  /** 동료를 처음 들였을 때와, 합쳐서 별이 올랐을 때 */
  joined: (name: string) => `${name} 합류!`,
  merged: (name: string, star: number) => `${name} ★${star}!`,
  /** 합쳤지만 별은 아직 오르지 않았다. */
  gathered: (name: string) => `${name} 합쳤어요`,
  left: (name: string, fruit: number) => `${name} 보냈어요 · 열매 +${fruit}`,
} as const;

/** 새 출발점이 열린 뒤 처음 여는 준비 화면의 설명 칸에 적는다. */
export function lobbyNotice(day: number): string {
  return `${day}일째가 열려서 거기부터 시작해요.\n더 앞에서 하려면 왼쪽 칸에서 골라요.`;
}

/**
 * 텃밭 지키기: 몰려오는 벌레 떼가 울타리를 넘지 못하게 물총으로 쫓아내는 방어 게임.
 * 물총은 저절로 쏘고, 화면을 누르고 있으면 그쪽을 겨눠 더 빨리 쏜다. 울타리가 무너지면 판이 끝나지만
 * 모은 씨앗과 그것으로 산 강화는 남아서, 다음 판에는 더 멀리 간다.
 * 규칙과 진행은 sim.ts가 맡고, 이 씬은 입력을 넘기고 결과를 그린다.
 */
export class GardenGuardScene extends MiniGameScene {
  protected readonly gameId = GARDEN_GAME_ID;

  private phase: Phase = 'loading';
  /** 준비 화면에서 띄운 쪽. 준비 화면이면 null이다. 뒤로 가기가 한 쪽 앞으로 돌아간다. */
  private lobbyPage: LobbyPage | null = null;
  /** 하고 있는 판. 준비 화면에서는 null이다. 자동 점검이 들여다본다. */
  run: RunState | null = null;
  private view!: FieldView;
  private layout!: FieldLayout;
  private pending = 0;
  /** 이 판에서 번 씨앗 가운데 이미 저장해 둔 양. 날을 넘길 때마다 넣어 둔다. */
  private banked = 0;
  /** 이 판에서 받은 유물 조각 가운데 이미 저장해 둔 양 */
  private bankedShards = 0;
  /** 판의 기록(판 수, 쫓아낸 벌레)을 이미 넣었는지 */
  private settled = false;
  /** 하던 판을 마지막으로 저장한 때(판 안의 초) */
  private savedT = 0;
  /** 이어 할 때 벌레가 움직이기 전까지 남은 시간(초) */
  private hold = 0;
  /** 겨누고 있는 손가락과 그 자리(화면 좌표) */
  private aimPointer: number | null = null;
  private aimAt = { x: 0, y: 0 };
  private stormAsked = false;
  /** 동료 가게 창과, 거기서 누른 것. 누른 것은 다음 걸음에 시뮬레이션으로 넘긴다. */
  private shop: ShopPanel | null = null;
  private shopAsked: Pick<Input, 'buy' | 'reroll' | 'ready' | 'dismiss' | 'move' | 'join' | 'lock'> = {};
  /** 동료 가게를 띄울 때(판 안의 초). 판의 첫날 앞과 이어 한 판은 0이라 바로 뜬다. */
  private shopAt = 0;
  /** 방금 지킨 날의 알림. 가운데에 띄우는 대신 가게 창의 맨 위에 적는다. */
  private cleared: ClearedNote | null = null;
  /** 가게를 닫은 뒤에 띄울 "다음 판은 N일째부터!". 가게 창에 가리지 않게 미뤄 둔다. */
  private nextStartNote: string | null = null;
  private readonly seen = new Set<string>();

  private dayText!: Phaser.GameObjects.Text;
  private seedText!: Phaser.GameObjects.Text;
  private fenceText!: Phaser.GameObjects.Text;
  private bars!: Phaser.GameObjects.Graphics;
  private aimLine!: Phaser.GameObjects.Graphics;
  private stormButton?: PixelButton;
  private stormText?: Phaser.GameObjects.Text;
  /** 판이 흐르는 빠르기(1 또는 SPEED.fast). 벌레, 동료, 물방울과 판 안의 시간이 모두 이만큼 빨리 간다. */
  private speed = 1;
  private speedButton?: PixelButton;
  private hint?: Phaser.GameObjects.Text;
  /** 첫날이 시작되면 조작 안내를 띄울지 */
  private hintPending = false;
  private tip?: Phaser.GameObjects.Text;
  /** 소리가 몰려 나지 않게, 종류마다 마지막으로 낸 때(ms) */
  private readonly lastSound: Record<string, number> = {};

  constructor() {
    super(GARDEN_SCENE);
  }

  create(data: StartData = {}): void {
    const mode = data.mode;
    // Phaser는 값 없이 다시 시작하면 지난번 값을 그대로 넘긴다. "다시 하기"가 준비 화면으로 가도록 비워 둔다.
    this.sys.settings.data = {};
    this.beginMiniGame();
    this.phase = 'loading';
    this.lobbyPage = null;
    this.run = null;
    this.pending = 0;
    this.banked = 0;
    this.bankedShards = 0;
    this.settled = false;
    this.savedT = 0;
    this.hold = 0;
    this.aimPointer = null;
    this.stormAsked = false;
    this.shop = null;
    this.shopAsked = {};
    this.shopAt = 0;
    this.cleared = null;
    this.nextStartNote = null;
    this.seen.clear();
    this.stormButton = undefined;
    this.stormText = undefined;
    this.speed = loadSpeed();
    this.speedButton = undefined;
    this.hint = undefined;
    this.hintPending = false;
    this.tip = undefined;

    // 판을 하다가 나가면(그만하기, 준비 화면으로) 그때까지 번 씨앗을 넣고 판을 저장해 둔다. 준비 화면에서 이어 한다.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.keepRun());

    // 오늘의 판을 공유한 주소로 들어왔으면 오늘의 판 쪽을 연다. 지난 날의 판은 다시 할 수 없어서 오늘의 판을 열고 그렇다고 알린다.
    let page = data.lobby ?? null;
    if (data.sharedDay !== undefined) {
      const today = dayIndexOf(new Date());
      sharedPassed = data.sharedDay !== today;
      const score = friendScoreOf(data.sharedDay, data.sharedScore, today);
      if (score !== null && !(friend?.day === today && friend.score >= score)) friend = { day: today, score };
      page = 'daily';
    }

    // 다른 곳에서 그사이 저장한 것이 있으면 그것을 읽어 와서 연다.
    // 구운 그림도 함께 받는다. 오늘의 판과 랭킹 쪽은 그림을 쓰지 않으니 기다리지 않는다(인터넷이 없어도 곧바로 열린다).
    // 받지 못했으면 그림 없이 연다(바탕색과 빈 자리로 보인다). 앱이 설치되어 있으면 그림은 미리 받아 둔 것을 쓴다.
    const run = mode === 'run' || mode === 'resume' || mode === 'daily';
    const art = run || !page ? loadGardenArt().catch(() => undefined) : undefined;
    void Promise.all([gardenStore.refresh(), gardenDailyStore.refresh(), art]).then(() => {
      // 불러오는 사이에 씬을 떠났으면 아무것도 하지 않는다.
      if (!this.sys.isActive() || this.phase !== 'loading') return;
      registerGardenTextures(this);
      if (run) this.startRun(mode === 'resume', mode === 'daily');
      else if (page) this.openPage(page);
      else this.openLobby();
    });
  }

  // ------------------------------------------------------------ 준비 화면

  private openLobby(): void {
    this.phase = 'lobby';
    const saved = gardenStore.run;
    // 이어 할 판이 있으면 시작하는 날을 고르지 않으므로, 새 출발점의 알림은 그 판을 마친 뒤로 미룬다.
    const opened = saved ? null : freshStart;
    if (!saved) freshStart = null;
    // 준비 화면을 띄워 둔 사이에 다른 곳이 저장한 것을 읽어 왔으면(화면이 다시 보일 때, 사고팔기 직전에) 새 값으로 다시 연다.
    // 나가는 중(입력이 꺼져 있다)에는 그대로 나간다. 다시 열리기 전까지 이 준비 화면에서는 더 사고팔지 않는다.
    let stale = false;
    const unwatch = gardenStore.watch(() => {
      stale = true;
      if (this.phase === 'lobby' && this.input.enabled) this.scene.restart({} satisfies StartData);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unwatch);
    buildLobby(this, {
      notice: opened !== null ? lobbyNotice(opened) : null,
      saved: saved ? { day: saved.state.day, daily: saved.state.daily !== undefined } : null,
      daily: {
        record: gardenDailyStore.data,
        today: dayIndexOf(new Date()),
        onOpen: () => this.scene.restart({ lobby: 'daily' } satisfies StartData),
      },
      getMeta: () => gardenStore.data,
      setMeta: (meta) => gardenStore.set(meta),
      refresh: async () => (await gardenStore.refresh()) || stale,
      onStart: () => this.scene.restart({ mode: 'run' } satisfies StartData),
      onResume: () => this.scene.restart({ mode: 'resume' } satisfies StartData),
      onAbandon: () => {
        this.closeSaved();
        this.scene.restart({} satisfies StartData);
      },
      onBack: () => fadeToScene(this, homeScene()),
    });
  }

  /** 준비 화면 대신 오늘의 판 쪽이나 오늘의 랭킹 쪽을 연다. 돌아가면 한 쪽 앞(준비 화면, 오늘의 판 쪽)이 다시 열린다. */
  private openPage(page: LobbyPage): void {
    this.phase = 'lobby';
    this.lobbyPage = page;
    const today = dayIndexOf(new Date());
    if (page === 'rank') {
      buildRankPage(this, today, () => this.backFromPage());
      return;
    }
    const passed = sharedPassed;
    sharedPassed = false;
    const saved = gardenStore.run;
    buildDailyPage(this, {
      today,
      record: gardenDailyStore.data,
      friend: friend?.day === today ? friend.score : null,
      sharedPassed: passed,
      savedDay: saved ? saved.state.day : null,
      onBack: () => this.backFromPage(),
      onRank: () => this.scene.restart({ lobby: 'rank' } satisfies StartData),
      onStart: () => this.scene.restart({ mode: 'daily' } satisfies StartData),
    });
  }

  /** 띄운 쪽에서 한 쪽 앞으로 돌아간다: 오늘의 랭킹 쪽에서는 오늘의 판 쪽으로, 오늘의 판 쪽에서는 준비 화면으로 */
  private backFromPage(): void {
    this.scene.restart((this.lobbyPage === 'rank' ? { lobby: 'daily' } : {}) satisfies StartData);
  }

  /**
   * 두고 간 판을 이어 하지 않고 마친다. 아직 넣지 않은 씨앗과 판의 기록을 넣고 저장을 지운다.
   * 오늘 시작한 오늘의 판이면 거기까지를 그날의 기록에도 남기고 오늘의 랭킹에 올린다.
   */
  private closeSaved(): void {
    const saved = gardenStore.run;
    if (!saved) return;
    this.save(settleSavedRun(gardenStore.data, saved));
    gardenStore.setRun(null);
    this.recordDaily(saved.state);
  }

  /** 준비 화면에서는 뒤로 가기가 허브로 나가고(띄운 쪽에서는 한 쪽 앞으로), 판을 하는 동안에는 일시정지한다. */
  override onBackRequest(): void {
    if (this.phase === 'lobby' && this.lobbyPage) this.backFromPage();
    else if (this.phase === 'lobby') fadeToScene(this, homeScene());
    else this.pauseGame();
  }

  protected override pauseGame(): void {
    // 준비 화면에는 멈출 판이 없다.
    if (this.phase !== 'run') return;
    this.aimPointer = null;
    // 앱이 가려진 채로 닫혀도 이어 할 수 있게 먼저 저장한다.
    this.keepRun();
    super.pauseGame();
  }

  protected override restartLabel(): string | null {
    return TEXT.backToLobby;
  }

  /** 멈춘 김에 이 판의 동료를 보여 준다. */
  protected override pauseExtra(): PauseExtra | undefined {
    return this.run ? teamInfo(this.run.allies) : undefined;
  }

  protected override canFinishEarly(): boolean {
    return this.phase === 'run';
  }

  protected override finishEarly(): void {
    this.endRun();
  }

  // ------------------------------------------------------------ 판

  /**
   * resume이면 두고 간 판을 이어 하고, 아니면(또는 이어 할 판이 없으면) 새 판을 시작한다.
   * daily면 새 판은 오늘의 판이다: 1일째부터, 영구 강화와 새 밭의 덤과 유물 없이, 그날의 씨앗으로(daily.ts의 dailyConfig).
   */
  private startRun(resume: boolean, daily = false): void {
    const { height } = this.scale;
    const saved = resume ? gardenStore.run : null;
    let state: RunState;
    let events: SimEvent[] = [];
    if (saved) {
      state = structuredClone(saved.state);
      this.banked = saved.banked;
      this.bankedShards = saved.bankedShards;
    } else {
      // 두고 간 판이 남아 있으면 마치고 새로 시작한다.
      this.closeSaved();
      const meta = gardenStore.data;
      ({ state, events } = createRun(
        daily
          ? dailyConfig(dayIndexOf(new Date()))
          : {
              seed: Math.floor(Math.random() * 0x7fffffff),
              startDay: clampStartDay(meta.startDay, meta.best),
              levels: meta.levels,
              bestBefore: meta.best,
              fields: meta.fields,
              relics: meta.relics,
            },
      ));
    }
    this.run = state;
    this.layout = layoutField(height, HUD_HEIGHT);
    this.view = new FieldView(this, this.layout, DEPTH.field);
    this.aimLine = this.add.graphics().setDepth(DEPTH.aim);
    this.buildHud(state);
    this.listenForAim();
    this.phase = 'run';
    this.playing = true;
    // 시작하자마자 저장해 두어서, 첫 저장 전에 앱이 꺼져도 이 판을 이어 할 수 있게 한다.
    this.saveRun();
    if (saved) {
      this.hold = RESUME_HOLD;
      const fieldMiddle = (this.layout.top + this.layout.fenceY) / 2;
      const resumed = state.daily ? dailyResumed(state.day) : TEXT.resumed(state.day);
      showBanner(this, fieldMiddle - 30, resumed, THEME_CSS.good, 1400, DEPTH.banner, FONT_SIZE.large);
      this.view.sync(state, 0);
    } else {
      // 조작 안내는 가게를 닫고 첫날이 시작될 때 띄운다.
      this.hintPending = gardenStore.data.runs < HINT.untilRuns;
    }
    this.react(events);
    this.refreshHud();
  }

  private buildHud(state: RunState): void {
    const { height } = this.scale;
    // HUD 뒤를 바탕색으로 덮어서, 위에서 나타나는 벌레가 HUD 밑에서 걸어 나오게 한다.
    this.add.rectangle(0, 0, GAME_WIDTH, HUD_HEIGHT, THEME.bg).setOrigin(0, 0).setDepth(DEPTH.hudBack);
    this.addPauseButton();
    this.speedButton = new PixelButton(this, {
      x: SPEED.x,
      y: SPEED.y,
      width: SPEED.width,
      height: SPEED.height,
      label: TEXT.speed(this.speed),
      style: this.speed > 1 ? 'pink' : 'neutral',
      hitPadding: 3,
      onTap: () => this.setSpeed(this.speed > 1 ? 1 : SPEED.fast),
    });
    this.bars = this.add.graphics().setDepth(DEPTH.hud);
    this.dayText = addText(this, GAME_WIDTH / 2, 6, '', {
      size: 18,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
    }).setDepth(DEPTH.hud);
    this.add
      .image(GAME_WIDTH - 10, 20, TEX.seed)
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);
    this.seedText = addText(this, GAME_WIDTH - 27, 20, '0', {
      color: THEME_CSS.accent,
      originX: 1,
      originY: 0.5,
    }).setDepth(DEPTH.hud);
    const barWidth = GAME_WIDTH - FENCE_BAR.x * 2;
    this.fenceText = addText(this, FENCE_BAR.x + barWidth / 2, height - FENCE_BAR.bottom - FENCE_BAR.height / 2, '', {
      size: 10,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      originY: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(DEPTH.hud);
    // 오늘의 판이면 씨앗 아래에 작은 표시를 붙여 둔다.
    if (state.daily) {
      addText(this, GAME_WIDTH - 8, 38, TEXT.daily, {
        size: FONT_SIZE.small,
        color: THEME_CSS.good,
        originX: 1,
        originY: 0.5,
      }).setDepth(DEPTH.hud);
    }

    if (state.stats.stormCooldown > 0) {
      const { x, y, size } = this.stormSpot();
      this.stormButton = new PixelButton(this, {
        x,
        y,
        width: size,
        height: size,
        icon: TEX.storm,
        style: 'blue',
        hitPadding: 4,
        onTap: () => {
          this.stormAsked = true;
        },
      });
      this.stormText = addText(this, x + size / 2, y + size / 2 - 1, '', {
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        originY: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(DEPTH.hud);
    }
  }

  /** 판이 흐르는 빠르기를 바꾸고 이 기기에 남긴다. */
  private setSpeed(speed: number): void {
    this.speed = speed;
    keepSpeed(speed);
    this.speedButton?.setLabel(TEXT.speed(speed)).setStyle(speed > 1 ? 'pink' : 'neutral');
  }

  /** 물벼락 버튼이 놓인 자리인지. 그 위를 누른 것은 겨누는 것으로 치지 않는다. */
  private onStormButton(x: number, y: number): boolean {
    if (!this.stormButton) return false;
    const spot = this.stormSpot();
    const pad = 4;
    return x >= spot.x - pad && x <= spot.x + spot.size + pad && y >= spot.y - pad && y <= spot.y + spot.size + pad;
  }

  /** 물벼락 버튼의 왼쪽 위 끝과 크기 */
  private stormSpot(): { x: number; y: number; size: number } {
    const { size, top } = STORM_BUTTON;
    return { x: GAME_WIDTH / 2 - size / 2, y: this.layout.fenceY + top, size };
  }

  private listenForAim(): void {
    const onDown = (pointer: Phaser.Input.Pointer): void => {
      // 가게가 열려 있는 동안에는 누른 것을 겨누는 것으로 치지 않는다.
      if (this.phase !== 'run' || this.aimPointer !== null || this.shop) return;
      if (pointer.worldY < HUD_HEIGHT || this.onStormButton(pointer.worldX, pointer.worldY)) return;
      this.aimPointer = pointer.id;
      this.aimAt = { x: pointer.worldX, y: pointer.worldY };
      this.dropHint();
    };
    const onMove = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.id !== this.aimPointer) return;
      this.aimAt = { x: pointer.worldX, y: pointer.worldY };
    };
    const onUp = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.id === this.aimPointer) this.aimPointer = null;
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, onDown);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, onMove);
    this.input.on(Phaser.Input.Events.POINTER_UP, onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, onDown);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, onMove);
      this.input.off(Phaser.Input.Events.POINTER_UP, onUp);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
    });
  }

  private showHint(): void {
    this.hintPending = false;
    this.hint = addText(this, GAME_WIDTH / 2, this.layout.fenceY - 46, TEXT.hint, {
      color: THEME_CSS.ink,
      originX: 0.5,
      originY: 0.5,
      align: 'center',
      stroke: THEME_CSS.white,
    }).setDepth(DEPTH.banner);
  }

  private dropHint(): void {
    const hint = this.hint;
    if (!hint) return;
    this.hint = undefined;
    this.tweens.add({ targets: hint, alpha: 0, duration: 300, onComplete: () => hint.destroy() });
  }

  /** 화면 아래(울타리 바로 위)에 한 줄 안내를 잠깐 띄운다. 같은 안내는 한 판에 한 번만 뜬다. */
  private showTip(key: string, text: string): void {
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.tip?.destroy();
    const tip = addText(this, GAME_WIDTH / 2, this.layout.fenceY - 22, text, {
      size: 10,
      color: THEME_CSS.ink,
      originX: 0.5,
      originY: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(DEPTH.banner);
    this.tip = tip;
    this.tweens.add({ targets: tip, alpha: 0, delay: 3600, duration: 500, onComplete: () => tip.destroy() });
  }

  override update(_time: number, deltaMs: number): void {
    const state = this.run;
    if (!state) return;
    const frame = Math.min(MAX_FRAME, deltaMs / 1000);
    if (this.phase === 'over') {
      // 판이 끝난 뒤에도 튀던 조각은 마저 사라지게 한다.
      this.view.sync(state, frame);
      return;
    }
    if (this.phase !== 'run') return;
    if (this.hold > 0) {
      // 이어 한 판은 잠깐 멈춘 채로 보여 주고 시작한다.
      this.hold -= frame;
      this.view.sync(state, frame);
      this.refreshHud();
      return;
    }
    // 빠르게 돌리면 한 프레임에 판의 시간이 그만큼 더 흐른다(걸음의 길이는 그대로, 걸음 수가 는다).
    const sim = frame * this.speed;
    this.pending += sim;
    if (this.hint && state.dayTime > HINT.seconds) this.dropHint();

    const input: Input = {
      aim: this.aimPointer === null ? null : toSim(this.layout, this.aimAt.x, this.aimAt.y),
      storm: this.stormAsked,
      ...this.shopAsked,
    };
    let stepped = false;
    while (this.pending >= STEP && state.phase !== 'over') {
      this.pending -= STEP;
      const events = step(state, STEP, input);
      stepped = true;
      // 물벼락과 가게에서 누른 것은 한 번만 넘긴다. 한 프레임에 여러 걸음이 돌아도(초당 30번 그리는 기기) 두 번 들어가지 않는다(11차 검토 G12).
      input.storm = false;
      input.buy = undefined;
      input.reroll = undefined;
      input.ready = undefined;
      input.move = undefined;
      input.join = undefined;
      input.dismiss = undefined;
      input.lock = undefined;
      if (events.length > 0) this.react(events);
    }
    // 화면이 빨리 바뀌는 기기에서는 한 프레임에 한 걸음도 못 갈 때가 있다. 그때 누른 것은 다음 프레임으로 넘긴다.
    if (stepped) {
      this.stormAsked = false;
      this.shopAsked = {};
    }
    if (state.shopping && !this.shop && state.t >= this.shopAt) this.openShop(state);
    this.view.sync(state, sim);
    this.drawAim(state);
    this.refreshHud();
    if (state.phase === 'over') this.endRun();
    else if (state.t - this.savedT >= SAVE_EVERY) this.saveRun();
  }

  /** 직접 겨누는 동안, 물방울이 날아갈 길에 옅은 점선을 찍어 어디를 쏘는지 보여 준다. */
  private drawAim(state: RunState): void {
    const g = this.aimLine;
    g.clear();
    if (!state.manual) return;
    g.fillStyle(LOOK.drop, 0.45);
    for (const dot of aimDots(this.layout, state.aim, AIM_DOTS.from, AIM_DOTS.to, AIM_DOTS.gap)) {
      if (dot.y < HUD_HEIGHT + 4) break;
      g.fillCircle(dot.x, dot.y, 1.6);
    }
  }

  private chirp(key: string, gapMs: number, play: () => void): void {
    const now = this.time.now;
    if (now - (this.lastSound[key] ?? -Infinity) < gapMs) return;
    this.lastSound[key] = now;
    play();
  }

  /** 시뮬레이션에서 일어난 일에 소리와 글자를 붙인다. 판 위의 효과는 view가 그린다. */
  private react(events: readonly SimEvent[]): void {
    this.view.handle(events);
    const fieldMiddle = (this.layout.top + this.layout.fenceY) / 2;
    for (const event of events) {
      switch (event.type) {
        case 'fire':
          if (event.ally === null) this.chirp('fire', 110, () => tone(980, 0.03, { type: 'triangle', slideTo: 720, volume: 0.07 }));
          break;
        case 'hit':
          if (event.crit) this.chirp('crit', 90, () => tone(1320, 0.05, { type: 'triangle', volume: 0.16 }));
          else if (event.shell) this.chirp('shell', 160, () => tone(240, 0.04, { type: 'square', volume: 0.07 }));
          break;
        case 'kill':
          if (ENEMIES[event.kind].boss) {
            sfx.fanfare();
            vibrate([20, 40, 30]);
            this.cameras.main.shake(200, 0.008);
          } else {
            this.chirp('kill', 70, () => tone(620, 0.05, { slideTo: 1040, volume: 0.16 }));
          }
          break;
        case 'bite':
          this.chirp('bite', 220, () => {
            sfx.bump();
            vibrate(12);
          });
          break;
        case 'guard':
          // 울타리 방울이 딸랑 울린다.
          this.chirp('guard', 160, () => tone(1760, 0.09, { type: 'triangle', slideTo: 2090, volume: 0.1 }));
          break;
        case 'storm':
          sfx.whoosh();
          tone(1500, 0.3, { type: 'sawtooth', slideTo: 300, volume: 0.12, delay: 0.05 });
          this.cameras.main.flash(180, 191, 227, 255);
          break;
        case 'shop':
          // 날을 지킨 뒤에는 마지막 벌레가 쫓겨나는 것을 보여 주고 띄운다. 판의 첫날 앞에는 바로 띄운다.
          this.shopAt = (this.run?.t ?? 0) + ((this.run?.lastCleared ?? 0) > 0 ? SHOP_DELAY : 0);
          break;
        case 'buy': {
          const name = ALLIES[event.id].name;
          if (event.star > 1) {
            sfx.fanfare();
            vibrate([10, 30, 10]);
          } else {
            sfx.pop();
          }
          this.shopToast(
            event.mode === 'place' ? TEXT.joined(name) : event.star > 0 ? TEXT.merged(name, event.star) : TEXT.gathered(name),
          );
          this.shop?.refresh(this.run as RunState);
          // 산 것이 저장에 남아야 이어 할 때 열매를 두 번 쓰지 않는다.
          this.saveRun();
          break;
        }
        case 'move':
          sfx.pop();
          this.shop?.refresh(this.run as RunState);
          this.saveRun();
          break;
        case 'join': {
          const name = ALLIES[event.id].name;
          if (event.star > 1) {
            sfx.fanfare();
            vibrate([10, 30, 10]);
          } else {
            sfx.pop();
          }
          this.shopToast(event.star > 0 ? TEXT.merged(name, event.star) : TEXT.gathered(name));
          this.shop?.refresh(this.run as RunState);
          this.saveRun();
          break;
        }
        case 'dismiss':
          sfx.click();
          this.shopToast(TEXT.left(ALLIES[event.id].name, event.refund));
          this.shop?.refresh(this.run as RunState);
          this.saveRun();
          break;
        case 'reroll':
          sfx.click();
          this.shop?.refresh(this.run as RunState);
          this.saveRun();
          break;
        case 'lock':
          sfx.click();
          this.shopToast(event.locked ? SHOP_TEXT.locked : SHOP_TEXT.unlocked);
          this.shop?.refresh(this.run as RunState);
          // 묶은 것이 저장에 남아야 이어 해도 그 카드가 남는다.
          this.saveRun();
          break;
        case 'dayStart': {
          this.closeShop();
          if (this.hintPending) this.showHint();
          if (this.nextStartNote) {
            showBanner(this, fieldMiddle + 16, this.nextStartNote, THEME_CSS.good, 2200, DEPTH.banner, FONT_SIZE.normal);
            this.nextStartNote = null;
          }
          this.bounce(this.dayText);
          const boss = event.boss ? bossKind(event.day) : null;
          if (boss) {
            showBanner(this, fieldMiddle - 30, TEXT.boss(ENEMIES[boss].name), THEME_CSS.bad, 1700, DEPTH.banner, FONT_SIZE.large);
            tone(196, 0.22, { type: 'sawtooth', volume: 0.2 });
            tone(147, 0.3, { type: 'sawtooth', volume: 0.2, delay: 0.24 });
            const tip = TEXT.bossTips[boss];
            if (tip && gardenStore.data.best < event.day) this.showTip('boss', tip);
          }
          // 날이 시작되면 저장한다. 가게를 닫은 것이 저장에 남아야 이어 할 때 가게가 다시 뜨지 않는다.
          this.saveRun();
          break;
        }
        case 'spawn': {
          const tip = TEXT.bugTips[event.kind];
          if (tip && gardenStore.data.best < ENEMIES[event.kind].fromDay + BUG_TIP_DAYS) this.showTip(event.kind, tip);
          break;
        }
        case 'dayClear': {
          sfx.gold();
          const title = `${event.day}일째 지킴!`;
          const shards = event.shards > 0 ? ` · ${TEXT.shards(event.shards)}` : '';
          const bonus = `씨앗 +${Math.floor(event.seeds)} · ${TEXT.fruit(event.fruit)}${shards}${event.record ? ` · ${TEXT.record}` : ''}`;
          // 대장을 처음 물리쳤으면 다음 판은 그다음 날부터라는 것을 알린다.
          const nextStart = event.record && isBossDay(event.day) ? TEXT.nextStart(event.day + 1) : null;
          // 곧 동료 가게가 뜬다. 알림이 창에 가리지 않게, 창의 맨 위에 적고 나머지는 가게를 닫은 뒤에 띄운다.
          this.cleared = { title, detail: bonus };
          this.nextStartNote = nextStart;
          this.bounce(this.seedText);
          this.bankSoFar(event.day);
          // 넣어 둔 씨앗의 양이 바뀌었으니 판도 함께 저장한다. 둘이 어긋나면 이어 할 때 씨앗을 두 번 넣는다.
          this.saveRun();
          break;
        }
        default:
          break;
      }
    }
  }

  /** 동료 가게를 띄운다. 사거나 다시 뽑거나 닫으면 다음 걸음에 시뮬레이션이 그것을 하고 알린다('buy', 'reroll', 'dayStart'). */
  private openShop(state: RunState): void {
    this.aimPointer = null;
    // 꾹 누르면 정보가 뜨는 것을 처음 몇 번의 가게에서 말풍선으로 알린다. 띄운 가게를 세어 두어서 끝없이 띄우지 않는다.
    const holdHint = showsHoldHint(gardenStore.data) && (state.shop.length > 0 || state.allies.length > 0);
    if (holdHint) gardenStore.set(countHoldHint(gardenStore.data));
    this.shop = openShopPanel(
      this,
      { top: this.layout.top, bottom: this.layout.fenceY },
      DEPTH.picks,
      state,
      this.cleared,
      {
        buy: (index, mode, at) => {
          this.shopAsked = { ...this.shopAsked, buy: { card: index, mode, ...at } };
        },
        move: (ally, cell) => {
          this.shopAsked = { ...this.shopAsked, move: { ally, cell } };
        },
        join: (from, to) => {
          this.shopAsked = { ...this.shopAsked, join: { from, to } };
        },
        dismiss: (index) => {
          this.shopAsked = { ...this.shopAsked, dismiss: index };
        },
        reroll: () => {
          this.shopAsked = { ...this.shopAsked, reroll: true };
        },
        lock: (index) => {
          this.shopAsked = { ...this.shopAsked, lock: index };
        },
        ready: () => {
          sfx.click();
          this.shopAsked = { ...this.shopAsked, ready: true };
          // 누르자마자 닫아서 판이 보이게 한다. 날은 다음 걸음에 시작된다.
          this.closeShop();
        },
        held: () => {
          const learned = learnHoldHint(gardenStore.data);
          if (learned !== gardenStore.data) gardenStore.set(learned);
        },
      },
      holdHint,
    );
    this.cleared = null;
  }

  private closeShop(): void {
    this.shop?.destroy();
    this.shop = null;
  }

  /** 가게 창의 아래쪽(울타리 바로 위)에 동료가 오거나 별이 오른 것을 잠깐 띄운다. */
  private shopToast(text: string | null): void {
    if (!text) return;
    showBanner(this, this.layout.fenceY - 14, text, THEME_CSS.good, 1100, DEPTH.picks + 1, 14);
  }

  private bounce(text: Phaser.GameObjects.Text): void {
    this.tweens.killTweensOf(text);
    text.setScale(1);
    this.tweens.add({ targets: text, scale: { from: 1.25, to: 1 }, duration: 220, ease: 'Back.Out' });
  }

  private refreshHud(): void {
    const state = this.run;
    if (!state) return;
    const { height } = this.scale;
    this.dayText.setText(`${state.day}일째`);
    this.seedText.setText(String(Math.floor(state.seeds)));

    const g = this.bars;
    g.clear();
    // 그날 쫓아낸 만큼 차는 막대. 대장의 날에는 색이 다르다.
    const done = state.phase === 'rest' ? 1 : state.dayTotal > 0 ? state.dayKilled / state.dayTotal : 0;
    g.fillStyle(THEME.shadow, 1);
    g.fillRoundedRect(DAY_BAR.x, DAY_BAR.y, DAY_BAR.width, DAY_BAR.height, DAY_BAR.height / 2);
    if (done > 0) {
      g.fillStyle(isBossDay(state.day) ? THEME.coral : THEME.mintDeep, 1);
      g.fillRoundedRect(
        DAY_BAR.x,
        DAY_BAR.y,
        Math.max(DAY_BAR.height, DAY_BAR.width * done),
        DAY_BAR.height,
        DAY_BAR.height / 2,
      );
    }

    // 울타리 체력
    const ratio = Math.max(0, state.fence / state.stats.fenceMax);
    const top = height - FENCE_BAR.bottom - FENCE_BAR.height;
    const width = GAME_WIDTH - FENCE_BAR.x * 2;
    g.fillStyle(LOOK.barBack, 1);
    g.fillRoundedRect(FENCE_BAR.x, top, width, FENCE_BAR.height, FENCE_BAR.height / 2);
    if (ratio > 0) {
      g.fillStyle(ratio > 0.5 ? LOOK.barGood : ratio > 0.25 ? LOOK.barWarn : LOOK.barBad, 1);
      g.fillRoundedRect(
        FENCE_BAR.x,
        top,
        Math.max(FENCE_BAR.height, width * ratio),
        FENCE_BAR.height,
        FENCE_BAR.height / 2,
      );
    }
    this.fenceText.setText(`${TEXT.fence} ${Math.ceil(state.fence)} / ${state.stats.fenceMax}`);

    if (this.stormButton && this.stormText) {
      const ready = stormReady(state);
      const left = Math.ceil(state.stormIn);
      this.stormButton.setEnabled(ready);
      this.stormText.setText(state.stormIn > 0 ? String(left) : '');
    }
  }

  /** 지금까지 번 씨앗과 유물 조각을 저장해 둔다. 날을 넘길 때마다 불러서, 판을 하다가 앱이 꺼져도 남게 한다. */
  private bankSoFar(clearedDay = 0): void {
    const state = this.run;
    if (!state) return;
    const whole = Math.floor(state.seeds);
    const banked = bankShards(bankSeeds(gardenStore.data, whole - this.banked), state.shards - this.bankedShards);
    this.banked = whole;
    this.bankedShards = state.shards;
    // 오늘의 판에서 지킨 날은 이 밭의 기록과 출발점에 들지 않는다(rules.ts의 countRun).
    this.save(state.daily ? banked : raiseBest(banked, clearedDay));
  }

  /** 하던 판을 저장해 둔다. 끝난 판은 저장하지 않는다. */
  private saveRun(): void {
    const state = this.run;
    if (!state || this.phase !== 'run' || state.phase === 'over') return;
    this.savedT = state.t;
    gardenStore.setRun({ state, banked: this.banked, bankedShards: this.bankedShards });
  }

  /** 판을 두고 갈 때(멈출 때, 판을 하다가 나갈 때) 그때까지 번 씨앗을 넣고 판을 저장한다. */
  private keepRun(): void {
    if (this.phase !== 'run' || this.run?.phase === 'over') return;
    this.bankSoFar();
    this.saveRun();
  }

  /** 판이 끝났을 때 판의 기록(판 수, 쫓아낸 벌레, 남은 씨앗)을 한 번만 넣고, 저장해 둔 판을 지운다. */
  private settle(): void {
    const state = this.run;
    if (!state || this.settled) return;
    this.settled = true;
    this.bankSoFar();
    const meta = gardenStore.data;
    this.save(state.daily ? countRun(meta, state.kills) : applyRun(meta, state.lastCleared, state.kills));
    gardenStore.setRun(null);
  }

  /** 판 밖 진행을 저장한다. 새 출발점이 열렸으면 다음 준비 화면에서 알려 주도록 적어 둔다. */
  private save(meta: GardenMeta): void {
    if (meta === gardenStore.data) return;
    const opened = openedStart(gardenStore.data, meta);
    if (opened !== null) freshStart = opened;
    gardenStore.set(meta);
  }

  private endRun(): void {
    const state = this.run;
    if (!state || this.phase !== 'run') return;
    this.phase = 'over';
    this.aimPointer = null;
    this.aimLine.clear();
    // 가게를 열어 둔 채 "기록하고 끝내기"로 끝낸 판이다.
    this.closeShop();
    this.settle();
    if (state.phase === 'over') {
      this.cameras.main.shake(260, 0.012);
      vibrate([30, 50, 60]);
      showBanner(
        this,
        (this.layout.top + this.layout.fenceY) / 2,
        TEXT.over,
        THEME_CSS.bad,
        ENDING_MS,
        DEPTH.banner,
        FONT_SIZE.large - 4,
      );
    }
    // 점수는 이 판에서 지킨 날 수를 센다. 뒤쪽 날에서 시작한 판은 어디까지 갔는지도 함께 적는다.
    const kept = daysKept(state.startDay, state.lastCleared);
    const reached = state.startDay > 1 ? ` (${state.lastCleared}일째까지)` : '';
    const stats: ResultStat[] = [
      ['지킨 날', kept > 0 ? `${kept}일${reached}` : '없음'],
      ['쫓아낸 벌레', `${state.kills}마리`],
      ['받은 씨앗', `${Math.floor(state.seeds)}개`],
    ];
    // 대장을 물리친 판에만 적는다.
    if (state.shards > 0) stats.push(['받은 유물 조각', `${state.shards}개`]);
    // 이 판에서 가장 많이 피해를 준 것과 그 몫. 피해를 주지 못한 판에는 적지 않는다.
    const top = damageRows(state.dealt.run)[0];
    if (top) stats.push([DAMAGE_TEXT.resultLabel, DAMAGE_TEXT.resultValue(sourceName(top.source), sharePercent(top.share))]);
    const daily = this.recordDaily(state);
    this.finishMiniGame(
      runScore(state),
      [...(daily?.stats ?? []), ...stats],
      state.phase === 'over' ? ENDING_MS : 600,
      undefined,
      daily?.share,
    );
  }

  // ------------------------------------------------------------ 오늘의 판

  /**
   * 끝난 판이 오늘 시작한 오늘의 판이면 그날의 기록에 보태고 오늘의 랭킹에 올린 뒤, 결과 화면에 적을 줄과 공유할 것을 돌려준다.
   * 여느 판이나, 날이 넘어간 뒤에 끝낸 오늘의 판이면 null이다(그날의 기록에도, 최고 기록에도 남지 않는다. offRecordNote).
   */
  private recordDaily(state: RunState): { stats: ResultStat[]; share: ShareOverride } | null {
    const today = dayIndexOf(new Date());
    if (state.daily?.day !== today) return null;
    const result = { score: runScore(state), kept: daysKept(state.startDay, state.lastCleared) };
    const outcome = addDailyRun(gardenDailyStore.data, today, result);
    gardenDailyStore.set(outcome.record);
    // 오늘의 판은 최고 기록과 전체 랭킹에 들지 않아서(offRecordNote) 판을 마칠 때의 올리기가 없다. 그래서 여기서 바로 올린다.
    // 인터넷이 없으면 다음에 올라간다.
    const day = boardDayOf(state.daily, Date.now());
    if (day !== null) {
      noteDayScore(this.gameId, result.score, day);
      void syncScores();
    }
    const stats: ResultStat[] = [[DAILY_TEXT.name, dailyVerdict(outcome)]];
    if (friend?.day === today) stats.push([DAILY_TEXT.friend, friendVerdict(friend.score, result.score)]);
    return { stats, share: dailyShare(today, result, outcome.record.streak) };
  }

  /**
   * 벌레 떼와 가게가 정해진 판(오늘의 판)은 최고 기록과 랭킹에 넣지 않는다. 같은 판을 몇 번이든 다시 할 수 있어서 여느 판과 견줄 수 없다.
   * 두었다가 날이 넘어간 뒤에 마친 판도 넣지 않는다.
   */
  protected override offRecordNote(): string | null {
    const day = this.run?.daily?.day;
    if (day === undefined) return null;
    return day === dayIndexOf(new Date()) ? DAILY_OFF_RECORD.today : DAILY_OFF_RECORD.past;
  }

  /** 오늘의 판을 마쳤으면 결과 화면의 "다시 하기"가 오늘의 판 쪽을 다시 연다. 넘어 볼 친구 기록은 그대로 남아 있다. */
  protected override retryData(): StartData | undefined {
    return this.run?.daily ? { lobby: 'daily' } : undefined;
  }
}
