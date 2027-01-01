/**
 * 안개섬 등대마을의 내용: 자원, 건물, 연구, 등대의 빛, 날씨, 짙은 안개 밤, 의뢰.
 * 수를 고칠 때는 여기 표만 고친다. 계산(rules.ts)과 화면은 표를 읽어서 움직이고, 자동 플레이(bot.ts)의 테스트가 걸리는 날수를 지킨다.
 * 세이브에는 여기 적힌 id와 레벨만 남으므로, id는 한 번 정하면 바꾸지 않는다.
 */

export const FOG_GAME_ID = 'fog-harbor';
export const FOG_SCENE = 'FogHarbor';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

// ───────── 자원 ─────────

export const RESOURCES = ['wood', 'fish', 'stone', 'oil'] as const;
export type Resource = (typeof RESOURCES)[number];

export const RESOURCE_NAME: Readonly<Record<Resource, string>> = {
  wood: '나무',
  fish: '물고기',
  stone: '돌',
  oil: '기름',
};

// ───────── 건물 ─────────

export const BUILDINGS = ['light', 'hut', 'lumber', 'fisher', 'oil', 'quarry', 'herb', 'dock', 'bench', 'wall'] as const;
export type BuildingId = (typeof BUILDINGS)[number];

/** 주민이 일하는 건물 */
export const JOBS = ['lumber', 'fisher', 'oil', 'quarry', 'herb'] as const;
export type JobId = (typeof JOBS)[number];

/** 지금까지 만든 가장 높은 레벨. 다음 섬이 나오면 올린다. */
export const TOP_LEVEL = 20;

export type Cost = Partial<Record<Resource, number>>;

export interface BuildingDef {
  name: string;
  /** 무엇을 하는 곳인지 건물 창에 적는 한 줄 */
  about: string;
  /** 이 등대 레벨부터 지을 수 있다. */
  unlock: number;
  /** 1레벨로 짓는 값. 레벨마다 COST_GROWTH배가 된다. */
  cost: Cost;
  /** 일하는 주민이 만드는 자원 */
  makes?: Resource;
  /** 주민 한 명이 1레벨에서 1분에 만드는 양 */
  rate?: number;
}

export const BUILDING: Readonly<Record<BuildingId, BuildingDef>> = {
  light: { name: '등대', about: '빛이 닿는 곳에만 마을을 세울 수 있어요', unlock: 1, cost: { wood: 34, stone: 20, oil: 7 } },
  hut: { name: '오두막', about: '주민이 사는 집이에요', unlock: 1, cost: { wood: 20, fish: 16 } },
  lumber: { name: '벌목장', about: '나무를 해 와요', unlock: 1, cost: { wood: 20, stone: 8 }, makes: 'wood', rate: 9 },
  fisher: { name: '어부집', about: '주민이 먹을 물고기를 잡아요', unlock: 1, cost: { wood: 22, stone: 8 }, makes: 'fish', rate: 6 },
  oil: { name: '기름집', about: '동백 열매로 등대 기름을 짜요', unlock: 2, cost: { wood: 20, stone: 10 }, makes: 'oil', rate: 4 },
  quarry: { name: '채석장', about: '돌을 캐요', unlock: 3, cost: { wood: 24, fish: 10 }, makes: 'stone', rate: 5 },
  herb: { name: '약초집', about: '안개에 앓는 주민을 낫게 해요', unlock: 4, cost: { wood: 16, stone: 8 } },
  dock: { name: '선착장', about: '영웅들이 모여 안개 바다로 나가요', unlock: 3, cost: { wood: 18, fish: 10 } },
  bench: { name: '작업대', about: '마을 솜씨를 하나씩 갈고닦아요', unlock: 6, cost: { wood: 18, stone: 9 } },
  wall: { name: '방벽', about: '짙은 안개 밤에 몰려오는 짐승을 막아요', unlock: 7, cost: { wood: 12, stone: 14 } },
};

/** 레벨마다 짓는 값이 이만큼 곱해진다. 첫 바다를 지난 LATE.from레벨 뒤로는 LATE.growth배로, LAST.from레벨 뒤로는 LAST.growth배로 천천히 는다. */
export const COST_GROWTH = 2.25;
export const LATE = { from: 10, growth: 1.8 } as const;
export const LAST = { from: 15, growth: 1.4 } as const;
/** 돌과 기름은 이 레벨로 올릴 때부터 든다. 채석장과 기름집을 짓기 전에 막히지 않게 한다. */
export const COST_FROM: Readonly<Partial<Record<Resource, number>>> = { stone: 4, oil: 6, fish: 2 };
/** 레벨마다 한 사람이 만드는 양이 이만큼 곱해진다. */
export const RATE_GROWTH = 1.2;

/** 등대를 그 레벨로 올리는 데 걸리는 시간(초). 첫 칸이 1레벨이다. */
export const LIGHT_SECONDS = [0, 15, 60, 3 * MINUTE, 7 * MINUTE, 20 * MINUTE, 45 * MINUTE, 80 * MINUTE, 2 * HOUR, 3 * HOUR, 3 * HOUR, 3.5 * HOUR, 4 * HOUR, 4 * HOUR, 4.5 * HOUR, 5 * HOUR, 5 * HOUR, 5.5 * HOUR, 5.5 * HOUR, 6 * HOUR] as const;
/** 다른 건물은 등대의 이만큼이 걸린다. 새로 짓는 것은 FOUND_SECONDS다. */
export const OTHER_SECONDS = 0.5;
export const FOUND_SECONDS = 6;
/** 한꺼번에 공사할 수 있는 곳 */
export const WORK_SLOTS = 2;

/** 등대를 다음 레벨로 올리려면 갖춰야 하는 건물. 첫 칸이 1레벨에서 2레벨로 올릴 때다. */
export const LIGHT_NEEDS: ReadonlyArray<Readonly<Partial<Record<BuildingId, number>>>> = [
  { lumber: 1, fisher: 1 },
  { hut: 2, oil: 1 },
  { fisher: 2, quarry: 2 },
  { lumber: 4, herb: 1, dock: 1 },
  { hut: 5, oil: 4 },
  { quarry: 6, fisher: 6, bench: 1 },
  { lumber: 7, herb: 5, wall: 1 },
  { hut: 8, oil: 8 },
  { quarry: 9, fisher: 9 },
  { lumber: 10, wall: 8 },
  { hut: 11, bench: 9 },
  { quarry: 12, herb: 10 },
  { oil: 13, wall: 12 },
  { hut: 14, fisher: 14, bench: 13 },
  { quarry: 15, dock: 15 },
  { lumber: 16, wall: 15 },
  { hut: 17, herb: 15 },
  { quarry: 18, oil: 17, bench: 17 },
  { hut: 19, fisher: 19, wall: 18 },
];

// ───────── 초반 길잡이 ─────────

/** 길잡이의 걸음. 세이브에 남으므로 이름을 바꾸지 않는다(guide.ts). */
export const GUIDE_STEPS = ['lumber', 'fisher', 'collect', 'light', 'oil', 'people', 'gift', 'dock', 'sail'] as const;
export type GuideId = (typeof GUIDE_STEPS)[number] | 'done';
/** 첫 길잡이를 마치면 주는 별조개 */
export const GUIDE_GIFT = 3;

// ───────── 주민 ─────────

export const PEOPLE = {
  start: 4,
  /** 오두막 레벨마다 살 수 있는 사람: base + level × each */
  base: 2,
  each: 2,
  /** 한 명이 1분에 먹는 물고기(등대 1레벨). 등대 레벨마다 RATE_GROWTH배가 된다. */
  eats: 0.7,
  /** 새 주민이 오는 데 걸리는 시간: first에서 한 명 늘 때마다 growth배, most까지 */
  arrive: { first: 35, growth: 1.25, most: 20 * MINUTE },
  /** 기분이 이보다 낮으면 새 주민이 오지 않는다. */
  arriveMood: 40,
} as const;

/** 건물 레벨마다의 일자리: 1레벨 2칸에서 두 레벨마다 한 칸씩 는다. */
export const SLOTS = { base: 2, every: 2 } as const;

export const MOOD = {
  start: 65,
  base: 60,
  /** 기분이 1만큼 바뀌는 데 걸리는 시간(초) */
  step: 15,
  hungry: -35,
  dark: -30,
  /** 모두가 앓을 때. 앓는 사람의 비율만큼 준다. */
  sick: -30,
  /** 오두막이 등대보다 두 레벨 넘게 뒤처지면 그 뒤로 한 레벨마다 */
  shabby: -4,
  /** 앓는 사람이 없을 때 약초집에서 일하는 사람마다(차를 끓인다), 여기까지 */
  tea: { each: 2, most: 8 },
  /** 만드는 양에 곱하는 값: 기분 0이면 least, 100이면 most이고 그 사이는 고르게 는다. */
  work: { least: 0.75, most: 1.25 },
} as const;

// ───────── 등대의 빛 ─────────

export const LAMPS = ['save', 'normal', 'bright'] as const;
export type Lamp = (typeof LAMPS)[number];

export const LAMP: Readonly<Record<Lamp, { name: string; about: string; burn: number; mood: number; rate: number }>> = {
  save: { name: '아낌', about: '기름을 절반만 쓰고 모두 10% 덜 만들어요', burn: 0.5, mood: -15, rate: 0.9 },
  normal: { name: '보통', about: '기름도 기분도 고르게 가요', burn: 1, mood: 0, rate: 1 },
  bright: { name: '환하게', about: '기름을 2.5배 쓰고 모두 20% 더 만들어요', burn: 2.5, mood: 18, rate: 1.2 },
};

export const OIL = {
  /** 처음 등대는 장작으로 타다가 이 레벨부터 기름을 쓴다. */
  from: 2,
  /** 보통 빛이 쓰는 기름: 그 레벨의 오두막에 다 찬 주민 가운데 이만큼이 짜야 하는 양 */
  share: 0.1,
  /** 기름이 떨어져 불이 꺼진 동안 만드는 양 */
  darkRate: 0.6,
} as const;

/** 하루 한 번 여는 등대 축제: 이만큼 동안 모두가 rate배로 만든다. */
export const FESTIVAL = { seconds: HOUR, rate: 2 } as const;

// ───────── 작업대의 연구 ─────────

export const RESEARCHES = ['craft', 'wick', 'frame', 'drill', 'mortar'] as const;
export type ResearchId = (typeof RESEARCHES)[number];

/** each는 한 단계마다 더해지는 비율, cost는 건물 값처럼 RESEARCH_WORTH의 레벨을 따라 곱해진다. */
export const RESEARCH: Readonly<Record<ResearchId, { name: string; about: string; each: number; cost: Cost }>> = {
  craft: { name: '손에 익은 연장', about: '모두가 더 많이 만들어요', each: 0.03, cost: { wood: 16, fish: 8 } },
  wick: { name: '알뜰한 심지', about: '등대가 기름을 덜 써요', each: 0.04, cost: { wood: 9, stone: 6 } },
  frame: { name: '튼튼한 비계', about: '공사가 빨리 끝나요', each: 0.03, cost: { wood: 14, stone: 7 } },
  drill: { name: '바닷가 훈련', about: '영웅의 체력과 공격이 올라요', each: 0.025, cost: { fish: 12, stone: 8 } },
  mortar: { name: '조개 반죽', about: '방벽이 더 단단해져요', each: 0.08, cost: { stone: 12, oil: 3 } },
};
/** 연구마다 1단계부터 필요한 작업대 레벨 */
export const RESEARCH_NEEDS = [1, 2, 4, 5, 7, 8, 10, 11, 13, 15, 17, 19] as const;
export const RESEARCH_TOP = RESEARCH_NEEDS.length;
/** 단계마다의 값과 시간은 이 레벨의 건물을 따른다. 시간은 그 레벨의 등대 공사에 RESEARCH_TIME을 곱한다. */
export const RESEARCH_WORTH = [5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 19] as const;
export const RESEARCH_TIME = 0.5;

// ───────── 날씨 ─────────

export const WEATHERS = ['clear', 'haze', 'thick'] as const;
export type Weather = (typeof WEATHERS)[number];

/**
 * sick은 그 날씨에 등대의 빛마다 여덟 명 가운데 한 시간에 앓아눕는 사람 수. 환하게 켜면 아무도 앓지 않는다.
 * 앓는 사람은 늘 전체의 SICK.most를 넘지 않고, 떠나거나 죽지 않는다.
 */
export const WEATHER: Readonly<Record<Weather, { name: string; about: string; mood: number; sick: Readonly<Record<Lamp, number>> }>> = {
  clear: { name: '맑음', about: '안개가 얇아요', mood: 6, sick: { save: 0, normal: 0, bright: 0 } },
  haze: { name: '안개', about: '빛을 아끼면 앓을 수 있어요', mood: 0, sick: { save: 0.3, normal: 0, bright: 0 } },
  thick: { name: '짙은 안개', about: '환하게 켜야 아무도 앓지 않아요', mood: -12, sick: { save: 1.5, normal: 0.6, bright: 0 } },
};
/** 짙은 안개가 오는 요일(0이 일요일, 한국 시각). 등대가 NIGHT.from레벨이면 그날 밤에 짐승이 몰려온다. */
export const THICK_DAYS: readonly number[] = [2, 5];
/** 다른 날이 맑을 확률 */
export const CLEAR_ODDS = 0.49;

export const SICK = {
  /** 불이 꺼진 동안 여덟 명 가운데 한 시간에 앓는 사람 */
  dark: 1.5,
  most: 1 / 3,
  /** 한 시간에 저절로 낫는 사람 */
  rest: 0.4,
  /** 약초집에서 일하는 한 사람이 한 시간에 낫게 하는 사람(1레벨) */
  care: 2,
} as const;

// ───────── 짙은 안개 밤 ─────────

export const NIGHT = {
  /** 이 등대 레벨부터 짐승이 몰려온다 */
  from: 6,
  /** 밤이 시작되는 시각(한국 시각). 자정까지 직접 지킬 수 있고, 그때까지 안 했으면 저절로 치른다. */
  hour: 21,
  /** 등대가 from레벨일 때의 세기와, 레벨마다 곱해지는 값. late.from레벨 뒤로는 late.growth배다. */
  need: 1700,
  growth: 1.42,
  late: { from: 15, growth: 1.34 },
  /** 물결마다의 세기. 하나를 놓치면 그 밤은 거기서 끝난다. */
  waves: [0.75, 1, 1.4],
  /** 막은 물결 수마다 받는 별조개와 조각, 그리고 자원(일터를 다 채우고 이만큼(분) 만드는 양) */
  shells: [1, 2, 4, 6],
  shards: [0, 2, 4, 6],
  /** 장비를 벼릴 수 있게 되면 함께 받는 무쇠 */
  iron: [0, 3, 6, 12],
  minutes: [0, 6, 12, 20],
  /** 놓친 물결마다 앓아눕는 주민의 비율 */
  sick: 0.08,
  /** 자정 전에 나선 밤은 자정이 지나고도 이만큼(초)은 이어서 지킬 수 있다 */
  grace: 30 * MINUTE,
  /** 오래 비웠으면 가장 가까운 이만큼의 밤만 치른다 */
  most: 2,
} as const;

/** 지키는 힘: 편성한 영웅에 쉬는 영웅의 rest만큼과 방벽을 더하고, 등대의 빛에 따라 곱한다. */
export const GUARD = {
  rest: 0.3,
  /** 방벽 1레벨의 힘과 레벨마다 곱해지는 값 */
  wall: 210,
  growth: 1.33,
  lamp: { save: 0.9, normal: 1, bright: 1.15 } as Readonly<Record<Lamp, number>>,
  dark: 0.75,
} as const;

// ───────── 닫아 둔 동안 ─────────

/** 건물에 쌓이는 자원도, 닫아 둔 동안 흐르는 마을의 시간도 여기까지다. 공사는 끝까지 간다. */
export const AWAY_SECONDS = 8 * HOUR;

/** 공사 하나가 끝날 때마다 받는 코인. 레벨은 다시 내려가지 않아서 한 마을에서 받는 것은 정해져 있다. */
export const BUILD_COINS = { light: 5, other: 1 } as const;

// ───────── 별조개, 표류 상자, 의뢰 ─────────

/** 별조개 하나로 줄이는 공사 시간(초) */
export const SHELL_SECONDS = 5 * MINUTE;

export const CRATE = {
  /** 마을을 열어 둔 동안 상자가 떠내려오는 간격(초) */
  every: [28, 50],
  /** 바다에 한꺼번에 떠 있는 상자 */
  most: 2,
  /** 상자에 든 것: 그 건물에서 두 사람이 이만큼(초) 만드는 양 */
  worth: 60,
  /** 별조개가 함께 들어 있을 확률 */
  shell: 0.12,
} as const;

export const QUESTS = {
  harvest: { text: '쌓인 자원 거두기', goal: 10 },
  build: { text: '건물 짓거나 올리기', goal: 2 },
  crate: { text: '표류 상자 건지기', goal: 5 },
  bright: { text: '등대를 환하게 켜 두기', goal: 30 },
  festival: { text: '등대 축제 열기', goal: 1 },
  tap: { text: '주민과 인사하기', goal: 5 },
  hunt: { text: '안개 짐승 이기기', goal: 2 },
} as const;
export type QuestId = keyof typeof QUESTS;
export const QUEST_IDS = Object.keys(QUESTS) as QuestId[];
export const QUESTS_A_DAY = 3;
export const QUEST_SHELLS = 4;

// ───────── 남는 것을 쓰는 곳 ─────────

/** 별조개 교환소: 하루에 몇 번, 한 번에 몇 개를 주는지. 처음 값은 일터를 다 채우고 minutes분 만드는 양이고, 그날 바꿀 때마다 두 배가 된다. */
export const TRADE = {
  from: 6,
  aDay: 4,
  shells: 2,
  minutes: 60,
  /** 일터를 일부러 낮게 두어도 값은 등대보다 이만큼 낮은 레벨 아래로 싸지지 않는다. */
  behind: 3,
} as const;

/** 별을 다 단 영웅의 조각은 each개마다 무쇠나 별조개로 바꿀 수 있다. */
export const SPARE = { each: 5, iron: 3, shells: 1 } as const;

export const DECORS = ['flowers', 'lamps', 'seat', 'fountain', 'whale', 'boat'] as const;
export type DecorId = (typeof DECORS)[number];

/** 마을 꾸미기. 값은 그 등대 레벨의 건물 하나쯤이고, 놓을 때마다 주민의 기분이 DECOR_MOOD만큼 오른다. */
export const DECOR: Readonly<Record<DecorId, { name: string; about: string; unlock: number; cost: Cost }>> = {
  flowers: { name: '꽃밭', about: '바닷바람에도 잘 피는 꽃이에요', unlock: 5, cost: { wood: 12, fish: 14 } },
  lamps: { name: '가로등', about: '밤길이 무섭지 않아요', unlock: 7, cost: { stone: 12, oil: 4 } },
  seat: { name: '쉼터 벤치', about: '나무 그늘에서 쉬어 가요', unlock: 9, cost: { wood: 24, fish: 8 } },
  fountain: { name: '분수대', about: '물소리가 시원해요', unlock: 12, cost: { stone: 16, fish: 12 } },
  whale: { name: '고래 조각상', about: '바닷가 바위에서 배들을 반겨요', unlock: 15, cost: { stone: 20, wood: 12 } },
  boat: { name: '소원 등불배', about: '소원을 적은 등불이 바다에 떠 있어요', unlock: 18, cost: { wood: 22, oil: 7 } },
};
export const DECOR_MOOD = 2;

// ───────── 이번 주 활약 ─────────

/** 주간 랭킹에 오르는 점수. 월요일(한국 시각)에 새로 시작한다. */
export const DEEDS = { tile: 10, wave: 20, hunt: 5, quest: 5 } as const;
