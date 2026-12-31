/**
 * 안개섬 등대마을의 내용: 자원, 건물, 등대의 빛, 날씨, 의뢰.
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

export const BUILDINGS = ['light', 'hut', 'lumber', 'fisher', 'oil', 'quarry', 'herb', 'dock'] as const;
export type BuildingId = (typeof BUILDINGS)[number];

/** 주민이 일하는 건물 */
export const JOBS = ['lumber', 'fisher', 'oil', 'quarry', 'herb'] as const;
export type JobId = (typeof JOBS)[number];

/** 지금까지 만든 가장 높은 레벨. 다음 섬이 나오면 올린다. */
export const TOP_LEVEL = 10;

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
};

/** 레벨마다 짓는 값이 이만큼 곱해진다. */
export const COST_GROWTH = 2.25;
/** 돌과 기름은 이 레벨로 올릴 때부터 든다. 채석장과 기름집을 짓기 전에 막히지 않게 한다. */
export const COST_FROM: Readonly<Partial<Record<Resource, number>>> = { stone: 4, oil: 6, fish: 2 };
/** 레벨마다 한 사람이 만드는 양이 이만큼 곱해진다. */
export const RATE_GROWTH = 1.2;

/** 등대를 그 레벨로 올리는 데 걸리는 시간(초). 첫 칸이 1레벨이다. */
export const LIGHT_SECONDS = [0, 15, 60, 3 * MINUTE, 7 * MINUTE, 20 * MINUTE, 45 * MINUTE, 80 * MINUTE, 2 * HOUR, 3 * HOUR] as const;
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
  { quarry: 6, fisher: 6 },
  { lumber: 7, herb: 5 },
  { hut: 8, oil: 8 },
  { quarry: 9, fisher: 9 },
];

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
/** 날씨의 확률. 짙은 안개는 이틀 잇달아 오지 않는다. */
export const WEATHER_ODDS = { thick: 0.28, clear: 0.35 } as const;

export const SICK = {
  /** 불이 꺼진 동안 여덟 명 가운데 한 시간에 앓는 사람 */
  dark: 1.5,
  most: 1 / 3,
  /** 한 시간에 저절로 낫는 사람 */
  rest: 0.4,
  /** 약초집에서 일하는 한 사람이 한 시간에 낫게 하는 사람(1레벨) */
  care: 2,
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
