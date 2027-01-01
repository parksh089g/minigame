/**
 * 안개섬 등대마을의 영웅과 안개 짐승, 안개 지도의 표.
 * 수를 고칠 때는 여기 표만 고친다. 전투는 battle.ts, 성장은 heroes.ts, 지도는 voyage.ts가 셈한다.
 * 세이브에는 영웅과 칸의 id만 남으므로, id는 한 번 정하면 바꾸지 않는다.
 */
import { BUILDING, RATE_GROWTH, SLOTS, type Cost, type JobId } from './data';

// ───────── 영웅 ─────────

export const HEROES = ['haram', 'maru', 'nari', 'dodam', 'yeoul', 'chorong', 'sora', 'bau', 'danbi', 'mir'] as const;
export type HeroId = (typeof HEROES)[number];

/** 방패는 앞줄에, 작살과 등불은 뒷줄에 선다. */
export type Role = 'shield' | 'harpoon' | 'lantern';

export const ROLE: Readonly<Record<Role, { name: string; hp: number; attack: number; every: number }>> = {
  shield: { name: '방패', hp: 450, attack: 13, every: 1.6 },
  harpoon: { name: '작살', hp: 195, attack: 26, every: 1.5 },
  lantern: { name: '등불', hp: 240, attack: 15, every: 1.7 },
};

export const FRONT_MOST = 2;
export const BACK_MOST = 3;

/** 영웅의 기술. 세기는 모두 그 영웅의 공격력에 곱하는 값이다. */
export type SkillEffect =
  /** 아군 모두의 체력을 채운다 */
  | { kind: 'heal'; amount: number }
  /** 자기에게 보호막을 두르고 seconds 동안 적의 공격을 끌어온다 */
  | { kind: 'guard'; amount: number; seconds: number }
  /** 맨 앞의 적을 세게, 그 뒤의 적을 약하게 친다 */
  | { kind: 'pierce'; amount: number; behind: number }
  /** 아군 모두에게 보호막을 두른다 */
  | { kind: 'fence'; amount: number }
  /** 적 모두를 친다 */
  | { kind: 'swirl'; amount: number }
  /** seconds 동안 아군 모두의 공격이 rate배가 되고, 가장 다친 아군의 체력을 채운다 */
  | { kind: 'cheer'; rate: number; seconds: number; amount: number }
  /** 적 모두를 약하게 치고 seconds 동안 멈춰 세운다 */
  | { kind: 'daze'; amount: number; seconds: number }
  /** 맨 앞의 적을 세게 치고 자기에게 보호막을 두른다 */
  | { kind: 'forge'; amount: number; shield: number }
  /** 가장 약해진 적부터 shots번 쏜다 */
  | { kind: 'volley'; amount: number; shots: number }
  /** 쓰러진 아군 하나를 체력 share만큼으로 일으킨다. 없으면 아군 모두를 amount만큼 낫게 한다 */
  | { kind: 'wake'; share: number; amount: number };

export interface HeroDef {
  name: string;
  job: string;
  role: Role;
  skill: { name: string; about: string; cool: number; first: number; effect: SkillEffect };
  /** 마을 특기: 맡은 일터의 양을 늘린다. lamp는 등대가 쓰는 기름을, bench는 연구 시간을 줄이고 wall은 방벽의 힘을 늘린다. */
  town: JobId | 'lamp' | 'bench' | 'wall';
}

export const HERO: Readonly<Record<HeroId, HeroDef>> = {
  haram: {
    name: '하람',
    job: '등대지기',
    role: 'lantern',
    skill: { name: '새벽', about: '모두의 체력을 채워요', cool: 10, first: 6, effect: { kind: 'heal', amount: 4.5 } },
    town: 'lamp',
  },
  maru: {
    name: '마루',
    job: '석공',
    role: 'shield',
    skill: { name: '바위 버티기', about: '단단해져서 적의 공격을 혼자 받아요', cool: 11, first: 4, effect: { kind: 'guard', amount: 13, seconds: 4 } },
    town: 'quarry',
  },
  nari: {
    name: '나리',
    job: '작살꾼',
    role: 'harpoon',
    skill: { name: '꿰뚫는 작살', about: '맨 앞의 적과 그 뒤를 꿰뚫어요', cool: 8, first: 5, effect: { kind: 'pierce', amount: 4, behind: 2 } },
    town: 'fisher',
  },
  dodam: {
    name: '도담',
    job: '나무꾼',
    role: 'shield',
    skill: { name: '나무 울타리', about: '모두에게 보호막을 둘러요', cool: 12, first: 7, effect: { kind: 'fence', amount: 4.8 } },
    town: 'lumber',
  },
  yeoul: {
    name: '여울',
    job: '잠수부',
    role: 'harpoon',
    skill: { name: '소용돌이', about: '모든 적을 휩쓸어요', cool: 10, first: 7, effect: { kind: 'swirl', amount: 1.7 } },
    town: 'oil',
  },
  chorong: {
    name: '초롱',
    job: '약초꾼',
    role: 'lantern',
    skill: { name: '반딧불 춤', about: '모두의 공격이 세지고 다친 친구가 나아요', cool: 11, first: 5, effect: { kind: 'cheer', rate: 1.35, seconds: 5, amount: 7.5 } },
    town: 'herb',
  },
  sora: {
    name: '소라',
    job: '나팔수',
    role: 'lantern',
    skill: { name: '고둥 나팔', about: '적을 모두 잠깐 멈춰 세워요', cool: 11, first: 6, effect: { kind: 'daze', amount: 1.5, seconds: 2 } },
    town: 'bench',
  },
  bau: {
    name: '바우',
    job: '대장장이',
    role: 'shield',
    skill: { name: '달군 망치', about: '맨 앞의 적을 내리치고 몸을 지켜요', cool: 9, first: 5, effect: { kind: 'forge', amount: 6, shield: 9 } },
    town: 'wall',
  },
  danbi: {
    name: '단비',
    job: '폭죽 장인',
    role: 'harpoon',
    skill: { name: '별똥 폭죽', about: '약해진 적부터 여섯 번 쏘아요', cool: 9, first: 6, effect: { kind: 'volley', amount: 1.05, shots: 6 } },
    town: 'oil',
  },
  mir: {
    name: '미르',
    job: '별지기',
    role: 'lantern',
    skill: { name: '길잡이 별', about: '쓰러진 친구를 일으키거나 모두를 낫게 해요', cool: 12, first: 7, effect: { kind: 'wake', share: 0.5, amount: 4 } },
    town: 'lumber',
  },
};

/** 선착장을 지으면 바로 함께하는 영웅. 나머지는 안개 속에서 만난다. */
export const FIRST_HEROES: readonly HeroId[] = ['haram', 'maru', 'nari'];

export const GROW = {
  /** 레벨마다 체력과 공격이 이만큼 곱해진다 */
  level: 1.1,
  /** 별 하나마다 더해지는 비율 */
  star: 0.2,
  /** 선착장 한 레벨마다 오르는 레벨의 끝 */
  capEach: 3,
  /** 별 하나를 더 다는 데 드는 조각. 첫 칸이 별 하나에서 둘로 갈 때다. */
  shards: [10, 25],
  /** 1레벨에서 2레벨로 올리는 값. 레벨마다 costGrowth배가 되고, 돌은 stoneFrom레벨로 올릴 때부터 든다. */
  cost: { fish: 18, stone: 12 },
  costGrowth: 1.31,
  /** 이 레벨 뒤로는 lateGrowth배로 천천히 는다. 건물 값의 LATE와 짝이다. */
  lateFrom: 30,
  lateGrowth: 1.17,
  stoneFrom: 5,
} as const;
export const TOP_STAR = GROW.shards.length + 1;

/** 마을 특기의 크기: 처음 base, 레벨마다 level, 별마다 star를 더하고 most를 넘지 않는다. */
export const TOWN_SKILL = { base: 0.05, level: 0.005, star: 0.05, most: 0.3 } as const;
/** 안개를 걷은 칸마다 모두가 더 만드는 비율 */
export const TILE_BOOST = 0.01;

// ───────── 전투 ─────────

export const FIGHT = {
  /** 이만큼(초) 안에 끝나지 않으면 물러난다 */
  limit: 60,
  /** 기술이 차고 나서 저절로 쓰기까지(초). 그 전에 직접 누를 수 있다. */
  autoWait: 2,
  /** 직접 누른 기술에 곱하는 값 */
  byHand: 1.15,
  /** 큰 공격을 끊긴 적이 멈춰 있는 시간(초) */
  stun: 1.5,
} as const;

export const BEASTS = ['crab', 'jelly', 'gull', 'puffer', 'squid', 'turtle', 'hermit', 'eel', 'ray', 'queen', 'lizard', 'moth', 'boulder', 'drake'] as const;
export type BeastId = (typeof BEASTS)[number];

/** 적이 힘을 모았다가 치는 큰 공격. smash는 맨 앞의 하나를, wave는 모두를 친다. */
export interface BigMove {
  name: string;
  kind: 'smash' | 'wave';
  amount: number;
  first: number;
  every: number;
  /** 힘을 모으는 시간(초). 이때 기술을 직접 누르면 끊긴다. */
  wind: number;
}

export interface BeastDef {
  name: string;
  row: 'front' | 'back';
  hp: number;
  attack: number;
  every: number;
  /** 뒷줄부터 노린다 */
  sneaky?: boolean;
  big?: BigMove;
}

export const BEAST: Readonly<Record<BeastId, BeastDef>> = {
  crab: { name: '안개 게', row: 'front', hp: 390, attack: 13, every: 1.7 },
  jelly: { name: '보라 해파리', row: 'back', hp: 195, attack: 20, every: 1.6 },
  gull: { name: '그림자 갈매기', row: 'back', hp: 165, attack: 13, every: 1.2, sneaky: true },
  puffer: { name: '가시 복어', row: 'front', hp: 345, attack: 12, every: 1.8, big: { name: '가시 터뜨리기', kind: 'wave', amount: 2.6, first: 7, every: 10, wind: 2.2 } },
  squid: { name: '먹물 오징어', row: 'back', hp: 255, attack: 17, every: 1.7, big: { name: '먹물 대포', kind: 'smash', amount: 5, first: 6, every: 9, wind: 2.2 } },
  turtle: { name: '안개 거북', row: 'front', hp: 1350, attack: 26, every: 1.8, big: { name: '해일 부르기', kind: 'wave', amount: 1.7, first: 6, every: 9, wind: 2.4 } },
  hermit: { name: '산호 소라게', row: 'front', hp: 480, attack: 11, every: 1.8 },
  eel: { name: '번개 장어', row: 'back', hp: 210, attack: 18, every: 1.5, big: { name: '번개 물기', kind: 'smash', amount: 4.6, first: 5, every: 9, wind: 2 } },
  ray: { name: '그늘 가오리', row: 'back', hp: 240, attack: 14, every: 1.5, sneaky: true },
  queen: { name: '보랏빛 해파리 여왕', row: 'front', hp: 1500, attack: 22, every: 1.6, big: { name: '별빛 촉수', kind: 'wave', amount: 2.1, first: 6, every: 8.5, wind: 2.2 } },
  lizard: { name: '불씨 도마뱀', row: 'front', hp: 330, attack: 17, every: 1.4 },
  moth: { name: '재 나방', row: 'back', hp: 180, attack: 14, every: 1.2, sneaky: true },
  boulder: { name: '용암 바위', row: 'front', hp: 540, attack: 13, every: 2, big: { name: '굴러 부딪기', kind: 'smash', amount: 6, first: 7, every: 10, wind: 2.4 } },
  drake: { name: '불꽃 도롱뇽', row: 'front', hp: 1450, attack: 25, every: 1.7, big: { name: '불꽃 숨', kind: 'wave', amount: 1.9, first: 5.5, every: 8, wind: 2.2 } },
};

// ───────── 안개 지도 ─────────

export interface Reward {
  goods?: Cost;
  shells?: number;
  shards?: { hero: HeroId; count: number };
}

export interface StoryChoice {
  label: string;
  result: string;
  reward: Reward;
}

export type TileContent =
  | { kind: 'home' }
  | { kind: 'battle' | 'boss'; beasts: readonly BeastId[]; need: number; reward: Reward }
  | { kind: 'chest'; reward: Reward }
  | { kind: 'friend'; hero: HeroId; story: string }
  | { kind: 'story'; title: string; text: string; choices: readonly [StoryChoice, StoryChoice] };

export type SeaId = 1 | 2 | 3;

export type TileDef = TileContent & {
  id: string;
  sea: SeaId;
  /** 위에서부터의 줄과, 가운데에서 옆으로 떨어진 칸(반 칸씩 어긋난다) */
  row: number;
  x: number;
  /** 등대가 이 레벨이 되어야 빛이 닿는다 */
  light: number;
};

/** 줄마다의 등대 레벨은 첫 칸이 맨 위의 우두머리 줄이다. 앞 바다의 우두머리를 이겨야 다음 바다로 간다. */
export const SEAS = [
  { id: 1, name: '등대섬 앞바다', light: [8, 7, 6, 5, 4, 3, 3], won: '안개 거북이 길을 비켜 주었어요' },
  { id: 2, name: '안개 산호 바다', light: [11, 10, 10, 9, 9, 8, 8], won: '해파리 여왕이 보랏빛 등을 켜 주었어요' },
  { id: 3, name: '불꽃 바위 섬', light: [15, 14, 13, 13, 12, 12, 11], won: '불꽃 도롱뇽이 안개를 불어 날려 주었어요' },
] as const satisfies readonly { id: SeaId; name: string; light: readonly number[]; won: string }[];

export const bossOf = (sea: SeaId): string => `${sea}:0:0`;

const sea =
  (id: SeaId) =>
  (row: number, x: number, content: TileContent): TileDef => ({ id: `${id}:${row}:${x}`, sea: id, row, x, light: SEAS[id - 1].light[row], ...content });
const at = sea(1);
const coral = sea(2);
const ember = sea(3);
const shards = (hero: HeroId, count: number): Reward['shards'] => ({ hero, count });

/** 그 등대 레벨의 일터를 다 채우고 적힌 만큼(분) 만드는 양 */
function goods(light: number, minutes: Partial<Record<'wood' | 'fish' | 'stone' | 'oil', number>>): Cost {
  const crew = (SLOTS.base + Math.floor((light - 1) / SLOTS.every)) * RATE_GROWTH ** (light - 1);
  const makers = { wood: 'lumber', fish: 'fisher', stone: 'quarry', oil: 'oil' } as const;
  const cost: Cost = {};
  for (const key of ['wood', 'fish', 'stone', 'oil'] as const) {
    const time = minutes[key];
    if (time) cost[key] = Math.round((crew * (BUILDING[makers[key]].rate ?? 0) * time) / 50) * 50;
  }
  return cost;
}

export const TILES: readonly TileDef[] = [
  at(6, 0, { kind: 'home' }),
  at(6, 1, { kind: 'battle', beasts: ['crab', 'jelly'], need: 240, reward: { goods: { wood: 70, fish: 25 }, shells: 1 } }),
  at(6, -1, { kind: 'chest', reward: { goods: { wood: 55, stone: 20 }, shells: 1 } }),

  at(5, -0.5, { kind: 'battle', beasts: ['crab', 'gull'], need: 270, reward: { goods: { fish: 70, stone: 25 }, shards: shards('maru', 3) } }),
  at(5, 0.5, { kind: 'battle', beasts: ['crab', 'jelly', 'gull'], need: 320, reward: { goods: { wood: 90, stone: 25 }, shards: shards('haram', 3) } }),
  at(5, -1.5, {
    kind: 'story',
    title: '기울어진 돛배',
    text: '모래톱에 걸린 돛배가 있어요. 물이 차오르기 전에 한 곳만 살필 수 있어요.',
    choices: [
      { label: '돛과 널빤지 챙기기', result: '쓸 만한 나무를 잔뜩 실었어요', reward: { goods: { wood: 200 } } },
      { label: '선실 열어 보기', result: '서랍에서 별조개가 나왔어요', reward: { shells: 2 } },
    ],
  }),
  at(5, 1.5, { kind: 'chest', reward: { goods: { fish: 120, oil: 55 }, shards: shards('nari', 4) } }),

  at(4, -1, { kind: 'friend', hero: 'dodam', story: '뗏목을 엮던 나무꾼 도담을 만났어요. 등대 불빛을 보고 노를 저어 왔대요.' }),
  at(4, 0, { kind: 'battle', beasts: ['puffer', 'jelly', 'jelly'], need: 600, reward: { goods: { wood: 160, stone: 80 }, shards: shards('nari', 4) } }),
  at(4, 1, { kind: 'battle', beasts: ['crab', 'crab', 'gull'], need: 680, reward: { goods: { fish: 170, stone: 90 }, shards: shards('maru', 4) } }),
  at(4, -2, { kind: 'battle', beasts: ['crab', 'gull', 'gull'], need: 640, reward: { goods: { wood: 180, fish: 90 }, shells: 1 } }),
  at(4, 2, {
    kind: 'story',
    title: '노래하는 부표',
    text: '안개 속에서 부표가 낮게 노래해요. 줄 끝에 무언가 묶여 있어요.',
    choices: [
      { label: '줄을 당겨 보기', result: '하람의 옛 등불 조각이 올라왔어요', reward: { shards: shards('haram', 5) } },
      { label: '물고기 떼 따라가기', result: '그물이 묵직해졌어요', reward: { goods: { fish: 320 } } },
    ],
  }),

  at(3, 0.5, { kind: 'friend', hero: 'yeoul', story: '물속에서 여울이 불쑥 올라왔어요. 가라앉은 배를 살피던 잠수부래요.' }),
  at(3, -0.5, { kind: 'battle', beasts: ['puffer', 'squid', 'gull'], need: 1000, reward: { goods: { wood: 360, stone: 190 }, shards: shards('dodam', 5) } }),
  at(3, 1.5, { kind: 'battle', beasts: ['crab', 'puffer', 'jelly', 'jelly'], need: 1120, reward: { goods: { fish: 360, stone: 200 }, shards: shards('haram', 5) } }),
  at(3, -1.5, { kind: 'chest', reward: { goods: { stone: 270, oil: 180 }, shells: 1 } }),

  at(2, 2, { kind: 'friend', hero: 'chorong', story: '반딧불을 따라가니 약초꾼 초롱이 있었어요. 안개병을 고치는 풀을 찾고 있었대요.' }),
  at(2, 1, { kind: 'battle', beasts: ['crab', 'puffer', 'gull', 'gull'], need: 1500, reward: { goods: { wood: 810, stone: 450 }, shards: shards('yeoul', 6) } }),
  at(2, -1, { kind: 'battle', beasts: ['crab', 'crab', 'squid', 'jelly'], need: 1650, reward: { goods: { fish: 760, stone: 450 }, shards: shards('maru', 6) } }),
  at(2, 0, { kind: 'chest', reward: { goods: { wood: 680, oil: 400 }, shards: shards('dodam', 6) } }),
  at(2, -2, {
    kind: 'story',
    title: '꺼진 작은 등대',
    text: '이끼 낀 작은 등대가 서 있어요. 기름통에는 아직 기름이 남아 있어요.',
    choices: [
      { label: '기름 나눠 싣기', result: '등대에 쓸 기름을 가득 실었어요', reward: { goods: { oil: 990 } } },
      { label: '불을 켜 주고 가기', result: '고마운 듯 불빛이 반짝여요. 바닥에 별조개가 있었어요', reward: { shells: 3 } },
    ],
  }),

  at(1, 0.5, { kind: 'battle', beasts: ['puffer', 'crab', 'squid', 'jelly', 'gull'], need: 2250, reward: { goods: { wood: 1800, stone: 1100 }, shards: shards('nari', 8) } }),
  at(1, -0.5, { kind: 'battle', beasts: ['crab', 'crab', 'squid', 'squid', 'jelly'], need: 2500, reward: { goods: { fish: 1800, stone: 1100 }, shards: shards('chorong', 8) } }),
  at(1, -1.5, { kind: 'battle', beasts: ['puffer', 'puffer', 'gull', 'gull', 'gull'], need: 2350, reward: { goods: { wood: 1600, oil: 900 }, shards: shards('yeoul', 8) } }),
  at(1, 1.5, { kind: 'chest', reward: { goods: { stone: 1400, oil: 680 }, shells: 2, shards: shards('chorong', 6) } }),

  at(0, 0, { kind: 'boss', beasts: ['turtle', 'jelly', 'squid'], need: 3700, reward: { goods: { wood: 5400, fish: 3600, stone: 3600 }, shells: 6, shards: shards('haram', 15) } }),

  // ── 안개 산호 바다 ──
  coral(6, 0, { kind: 'home' }),
  coral(6, 1, { kind: 'battle', beasts: ['hermit', 'jelly', 'jelly'], need: 4000, reward: { goods: goods(8, { wood: 14, stone: 14 }), shards: shards('maru', 6) } }),
  coral(6, -1, {
    kind: 'story',
    title: '산호 숲의 종소리',
    text: '산호 가지마다 작은 종이 매달려 있어요. 물살이 바뀌기 전에 한 가지만 살필 수 있어요.',
    choices: [
      { label: '종을 따라가기', result: '종 밑에 별조개가 모여 있었어요', reward: { shells: 4 } },
      { label: '산호 틈 살피기', result: '매끈한 돌이 잔뜩 끼어 있었어요', reward: { goods: goods(8, { stone: 40 }) } },
    ],
  }),
  coral(5, -0.5, { kind: 'battle', beasts: ['crab', 'hermit', 'ray'], need: 4300, reward: { goods: goods(8, { fish: 15, stone: 15 }), shards: shards('nari', 6) } }),
  coral(5, 0.5, { kind: 'battle', beasts: ['puffer', 'eel', 'jelly'], need: 4600, reward: { goods: goods(8, { wood: 16, stone: 14 }), shards: shards('dodam', 6) } }),
  coral(5, 1.5, { kind: 'chest', reward: { goods: goods(8, { oil: 30, fish: 15 }), shells: 2 } }),
  coral(5, -1.5, { kind: 'chest', reward: { goods: goods(8, { wood: 25 }), shards: shards('yeoul', 6) } }),
  coral(4, 0, { kind: 'friend', hero: 'sora', story: '안개 너머에서 고둥 나팔 소리가 들려요. 길 잃은 배를 부르던 나팔수 소라가 손을 흔들어요.' }),
  coral(4, -1, { kind: 'battle', beasts: ['hermit', 'eel', 'ray'], need: 5600, reward: { goods: goods(9, { wood: 16, stone: 16 }), shards: shards('haram', 7) } }),
  coral(4, 1, { kind: 'battle', beasts: ['hermit', 'hermit', 'jelly', 'jelly'], need: 5900, reward: { goods: goods(9, { fish: 16, stone: 16 }), shards: shards('chorong', 7) } }),
  coral(4, -2, { kind: 'battle', beasts: ['crab', 'puffer', 'ray', 'ray'], need: 6100, reward: { goods: goods(9, { wood: 20, oil: 14 }), shells: 3 } }),
  coral(4, 2, { kind: 'chest', reward: { goods: goods(9, { stone: 22 }), shards: shards('maru', 7) } }),
  coral(3, 1.5, { kind: 'friend', hero: 'bau', story: '산호섬 바위 틈에서 망치 소리가 나요. 부서진 닻을 고치던 대장장이 바우가 함께 가자고 해요.' }),
  coral(3, -0.5, { kind: 'battle', beasts: ['hermit', 'puffer', 'eel', 'jelly'], need: 6800, reward: { goods: goods(9, { wood: 18, stone: 18 }), shards: shards('sora', 7) } }),
  coral(3, 0.5, { kind: 'battle', beasts: ['crab', 'hermit', 'squid', 'ray'], need: 7100, reward: { goods: goods(9, { fish: 18, stone: 18 }), shards: shards('yeoul', 7) } }),
  coral(3, -1.5, {
    kind: 'story',
    title: '가라앉은 도서관',
    text: '물에 잠긴 탑 안에 책이 가득해요. 젖지 않은 것은 두 권뿐이에요.',
    choices: [
      { label: '나팔 악보 챙기기', result: '소라가 찾던 악보였어요', reward: { shards: shards('sora', 10) } },
      { label: '배 그림 책 챙기기', result: '책갈피에 별조개가 끼어 있었어요', reward: { shells: 5 } },
    ],
  }),
  coral(2, -1, { kind: 'battle', beasts: ['hermit', 'hermit', 'eel', 'ray'], need: 8300, reward: { goods: goods(10, { wood: 18, stone: 18 }), shards: shards('nari', 8) } }),
  coral(2, 0, { kind: 'battle', beasts: ['puffer', 'puffer', 'eel', 'jelly', 'jelly'], need: 8700, reward: { goods: goods(10, { fish: 20, stone: 18 }), shards: shards('bau', 8) } }),
  coral(2, 2, { kind: 'battle', beasts: ['hermit', 'crab', 'ray', 'ray', 'ray'], need: 9000, reward: { goods: goods(10, { wood: 24, oil: 18 }), shells: 4 } }),
  coral(2, 1, { kind: 'chest', reward: { goods: goods(10, { stone: 26 }), shards: shards('chorong', 8) } }),
  coral(2, -2, { kind: 'chest', reward: { goods: goods(10, { oil: 40 }), shells: 3 } }),
  coral(1, -0.5, { kind: 'battle', beasts: ['hermit', 'puffer', 'eel', 'eel', 'jelly'], need: 9600, reward: { goods: goods(10, { wood: 24, stone: 24 }), shards: shards('sora', 9) } }),
  coral(1, 0.5, { kind: 'battle', beasts: ['hermit', 'hermit', 'squid', 'eel', 'ray'], need: 10000, reward: { goods: goods(10, { fish: 24, stone: 24 }), shards: shards('bau', 9) } }),
  coral(1, -1.5, { kind: 'battle', beasts: ['crab', 'hermit', 'ray', 'ray', 'squid'], need: 9800, reward: { goods: goods(10, { wood: 24, oil: 20 }), shards: shards('dodam', 9) } }),
  coral(1, 1.5, { kind: 'chest', reward: { goods: goods(10, { fish: 20, stone: 26 }), shells: 4 } }),
  coral(0, 0, { kind: 'boss', beasts: ['queen', 'jelly', 'eel', 'jelly'], need: 12500, reward: { goods: goods(11, { wood: 40, fish: 40, stone: 40 }), shells: 12, shards: shards('sora', 15) } }),

  // ── 불꽃 바위 섬 ──
  ember(6, 0, { kind: 'home' }),
  ember(6, -1, { kind: 'battle', beasts: ['lizard', 'moth', 'moth'], need: 14200, reward: { goods: goods(11, { wood: 18, stone: 18 }), shards: shards('haram', 8) } }),
  ember(6, 1, { kind: 'chest', reward: { goods: goods(11, { oil: 40, wood: 15 }), shells: 3 } }),
  ember(5, -0.5, { kind: 'battle', beasts: ['lizard', 'lizard', 'eel'], need: 16000, reward: { goods: goods(12, { fish: 18, stone: 18 }), shards: shards('maru', 8) } }),
  ember(5, 0.5, { kind: 'battle', beasts: ['boulder', 'moth', 'jelly'], need: 17000, reward: { goods: goods(12, { wood: 18, stone: 18 }), shards: shards('nari', 8) } }),
  ember(5, -1.5, { kind: 'chest', reward: { goods: goods(12, { stone: 30 }), shards: shards('bau', 8) } }),
  ember(5, 1.5, {
    kind: 'story',
    title: '따뜻한 모래톱',
    text: '모래 밑에서 온기가 올라와요. 바다 거북의 알과 반짝이는 돌이 함께 묻혀 있어요.',
    choices: [
      { label: '알에 모래를 덮어 주기', result: '어미 거북이 별조개를 물어다 주었어요', reward: { shells: 7 } },
      { label: '반짝이는 돌 캐기', result: '단단한 돌을 배에 가득 실었어요', reward: { goods: goods(12, { stone: 60 }) } },
    ],
  }),
  ember(4, 0, { kind: 'battle', beasts: ['lizard', 'boulder', 'squid', 'moth'], need: 18500, reward: { goods: goods(12, { wood: 20, stone: 20 }), shards: shards('yeoul', 8) } }),
  ember(4, -1, { kind: 'friend', hero: 'danbi', story: '밤하늘에 별똥 같은 불꽃이 터졌어요. 안개를 걷어 보려던 폭죽 장인 단비가 재투성이로 웃어요.' }),
  ember(4, 1, { kind: 'battle', beasts: ['hermit', 'lizard', 'ray', 'moth'], need: 19000, reward: { goods: goods(12, { fish: 20, stone: 20 }), shards: shards('chorong', 8) } }),
  ember(4, 2, { kind: 'battle', beasts: ['boulder', 'boulder', 'eel'], need: 19500, reward: { goods: goods(12, { wood: 26, oil: 20 }), shells: 5 } }),
  ember(4, -2, { kind: 'chest', reward: { goods: goods(12, { fish: 30 }), shards: shards('sora', 8) } }),
  ember(3, 0.5, { kind: 'friend', hero: 'mir', story: '식은 용암 언덕에서 별지기 미르를 만났어요. 안개 위로 뜬 별을 세며 길을 그리고 있었대요.' }),
  ember(3, -0.5, { kind: 'battle', beasts: ['lizard', 'lizard', 'moth', 'eel', 'jelly'], need: 22500, reward: { goods: goods(13, { wood: 20, stone: 20 }), shards: shards('danbi', 9) } }),
  ember(3, 1.5, { kind: 'battle', beasts: ['boulder', 'hermit', 'squid', 'moth'], need: 23500, reward: { goods: goods(13, { fish: 20, stone: 20 }), shards: shards('bau', 9) } }),
  ember(3, -1.5, { kind: 'chest', reward: { goods: goods(13, { oil: 45 }), shells: 5 } }),
  ember(2, 0, { kind: 'battle', beasts: ['boulder', 'lizard', 'eel', 'eel', 'moth'], need: 25500, reward: { goods: goods(13, { wood: 24, stone: 24 }), shards: shards('mir', 9) } }),
  ember(2, 1, { kind: 'battle', beasts: ['boulder', 'puffer', 'moth', 'moth', 'squid'], need: 26500, reward: { goods: goods(13, { fish: 24, stone: 24 }), shards: shards('danbi', 9) } }),
  ember(2, -1, {
    kind: 'story',
    title: '잠든 불의 샘',
    text: '바위 사이에서 붉은 빛이 숨을 쉬듯 깜박여요. 가까이 가면 깰지도 몰라요.',
    choices: [
      { label: '불씨 하나 얻어 오기', result: '단비가 가장 좋아하는 불씨였어요', reward: { shards: shards('danbi', 12) } },
      { label: '별자리 그려 두기', result: '미르가 찾던 별자리였어요', reward: { shards: shards('mir', 12) } },
    ],
  }),
  ember(2, -2, { kind: 'battle', beasts: ['lizard', 'lizard', 'ray', 'moth', 'moth'], need: 26000, reward: { goods: goods(13, { wood: 30, oil: 24 }), shells: 6 } }),
  ember(2, 2, { kind: 'chest', reward: { goods: goods(13, { stone: 35 }), shards: shards('haram', 9) } }),
  ember(1, 0.5, { kind: 'battle', beasts: ['boulder', 'lizard', 'squid', 'eel', 'moth'], need: 30000, reward: { goods: goods(14, { wood: 28, stone: 28 }), shards: shards('mir', 10) } }),
  ember(1, -0.5, { kind: 'battle', beasts: ['boulder', 'boulder', 'eel', 'ray', 'jelly'], need: 31000, reward: { goods: goods(14, { fish: 28, stone: 28 }), shards: shards('danbi', 10) } }),
  ember(1, 1.5, { kind: 'battle', beasts: ['hermit', 'lizard', 'moth', 'moth', 'moth'], need: 30500, reward: { goods: goods(14, { wood: 28, oil: 28 }), shards: shards('sora', 10) } }),
  ember(1, -1.5, { kind: 'chest', reward: { goods: goods(14, { fish: 30, stone: 30 }), shells: 8 } }),
  ember(0, 0, { kind: 'boss', beasts: ['drake', 'moth', 'eel', 'moth'], need: 42000, reward: { goods: goods(15, { wood: 60, fish: 60, stone: 60 }), shells: 25, shards: shards('mir', 20) } }),
];

/** 떠도는 안개 짐승: 날마다 이만큼 겨룰 수 있다. 세기는 지금까지 이긴 가장 센 칸을 따른다. */
export const HUNT = {
  aDay: 3,
  need: 0.95,
  shards: 3,
  /** 받는 자원: 그 일터를 다 채우고 이만큼(분) 만드는 양 */
  minutes: 6,
  /** 지금까지 이긴 가장 먼 바다의 무리가 온다 */
  packs: {
    1: [
      ['crab', 'jelly', 'gull'],
      ['puffer', 'jelly', 'gull'],
      ['crab', 'squid', 'jelly'],
      ['crab', 'gull', 'gull'],
    ],
    2: [
      ['hermit', 'jelly', 'ray'],
      ['hermit', 'eel', 'jelly'],
      ['puffer', 'hermit', 'ray'],
      ['crab', 'eel', 'ray'],
    ],
    3: [
      ['lizard', 'moth', 'eel'],
      ['boulder', 'moth', 'jelly'],
      ['lizard', 'lizard', 'moth'],
      ['boulder', 'eel', 'ray'],
    ],
  } as Readonly<Record<SeaId, readonly (readonly BeastId[])[]>>,
} as const;

/** 짙은 안개 밤에 몰려오는 무리. 바다마다 세 물결이다. */
export const NIGHT_PACKS: Readonly<Record<SeaId, readonly (readonly BeastId[])[]>> = {
  1: [
    ['crab', 'jelly', 'gull'],
    ['crab', 'puffer', 'gull'],
    ['puffer', 'crab', 'squid', 'jelly'],
  ],
  2: [
    ['hermit', 'jelly', 'ray'],
    ['hermit', 'puffer', 'eel', 'ray'],
    ['hermit', 'hermit', 'eel', 'squid', 'jelly'],
  ],
  3: [
    ['lizard', 'moth', 'moth'],
    ['boulder', 'lizard', 'eel', 'moth'],
    ['boulder', 'boulder', 'squid', 'moth', 'ray'],
  ],
};
