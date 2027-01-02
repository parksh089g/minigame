/**
 * 아기 용 비행대의 숫자와 단계표. 화면과 떨어져 있어서 여기만 고치면 난이도가 바뀐다.
 * 길이는 3D 세계의 단위(용 한 마리의 몸집이 1쯤), 시간은 초다.
 * 가로(x)는 가운데가 0이고 오른쪽이 +, 앞(z)은 날아가는 쪽이 +다.
 */

export const DRAGON_GAME_ID = 'dragon-flock';
export const DRAGON_SCENE = 'DragonFlock';

/** 용의 갈래. 바위 용은 버티고, 불꽃 용은 넓게, 번개 용은 곧고 멀리 쏜다. */
export const KINDS = ['rock', 'fire', 'bolt'] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_NAME: Readonly<Record<Kind, string>> = { rock: '바위', fire: '불꽃', bolt: '번개' };

export type Flock = Record<Kind, number>;

export const START_FLOCK: Readonly<Flock> = { rock: 2, fire: 2, bolt: 1 };
/** 한 갈래가 이보다 많아지지 않는다. */
export const MAX_KIND = 200;

// ───────── 하늘길 ─────────

/** 비행대의 가운데가 갈 수 있는 가로 끝 */
export const EDGE = 3.5;
export const FLY_SPEED = 8;
/** 손가락을 따라붙는 빠르기. 0.2초쯤이면 거의 다 간다. */
export const STEER_RATE = 13;

/** 한 구간의 길이. 앞쪽에 관문이 서고 그 뒤로 적이 온다. */
export const SEGMENT = 80;
/** 출발해서 첫 관문까지의 거리 */
export const FIRST_GATE = 26;
/** 관문에서 그 구간의 첫 적까지의 거리 */
export const WAVE_AHEAD = 24;
/** 적이 나타나는(움직이기 시작하는) 거리 */
export const SIGHT = 44;

// ───────── 쏘기 ─────────

export interface Weapon {
  /** 쏘는 간격 */
  every: number;
  /** 용 한 마리가 한 번에 주는 피해 */
  damage: number;
  speed: number;
  range: number;
  /** 맞는 폭(반지름) */
  radius: number;
}

export const WEAPON: Readonly<Record<Kind, Weapon>> = {
  rock: { every: 1.5, damage: 1.7, speed: 17, range: 17, radius: 0.55 },
  fire: { every: 0.5, damage: 0.62, speed: 20, range: 17, radius: 0.42 },
  bolt: { every: 0.62, damage: 1.15, speed: 38, range: 32, radius: 0.34 },
};

/** 불꽃은 부채꼴로 많아야 이만큼 갈라지고, 번개는 많아야 이만큼 나란히 나간다. */
export const FIRE_FAN = { max: 8, spread: 0.62 } as const;
export const BOLT_ROWS = { max: 5, gap: 0.5 } as const;
/** 바위가 터지는 넓이 */
export const ROCK_SPLASH = 1.5;

/** 바위 용의 방패: 한 마리마다 이만큼 막고, 이 시간마다 하나씩 다시 찬다. */
export const SHIELD = { perRock: 0.3, regen: 2.2 } as const;

/** 무지개 숨결: 세 갈래가 모두 need마리 이상이면 every초마다 앞의 모두를 친다. */
export const RAINBOW = { need: 5, every: 8, damage: 7, perDragon: 0.35, range: 34 } as const;

// ───────── 쏘아서 키우는 관문 ─────────

/**
 * 관문의 수와 자라는 빠르기. 뒤 구간일수록 비행대가 크므로 함께 커진다.
 * plain은 자라지 않는 관문이 주는 수, grow는 자라는 관문이 처음 적힌 수, red는 빨간 관문이 처음 데려가는 수,
 * cap은 자라는 관문의 끝, need는 1이 오르는 데 드는 피해다.
 */
export const GATE_NUMBERS = {
  plain: (index: number): number => 6 + index * 5,
  grow: (index: number): number => 2 + index * 2,
  red: (index: number): number => -(4 + index * 4),
  cap: (index: number): number => 14 + index * 12,
  need: (index: number): number => 1.5 + index * 1.1,
} as const;

// ───────── 선물 구름 ─────────

/** 선물 구름에서 얻어 그 판 동안 쓰는 숨결 */
export const PERKS = ['pierce', 'spread', 'quick'] as const;
export type Perk = (typeof PERKS)[number];
export const PERK_NAME: Readonly<Record<Perk, string>> = { pierce: '꿰뚫기', spread: '세 갈래', quick: '빠르게' };
/** 같은 숨결은 이만큼까지 겹친다. 더 얻으면 대신 용이 합류한다. */
export const PERK_MAX = 3;
/** 레벨마다: 꿰뚫는 적의 수, 양옆으로 나가는 숨결의 힘과 벌어진 각도, 쏘는 간격에 곱하는 값 */
export const PERK_STEP = { pierce: 1, spread: 0.3, angle: 0.2, quick: 0.84 } as const;

// ───────── 적 ─────────

export type FoeKind = 'cloud' | 'stone' | 'egg' | 'gift' | 'ice' | 'twister' | 'wisp';

export const FOE: Readonly<Record<FoeKind, { hp: number; radius: number; bite: number }>> = {
  /** 먹구름: 떼로 몰려와 닿으면 한 마리를 데려간다. */
  cloud: { hp: 2.2, radius: 0.62, bite: 1 },
  /** 돌섬: 단단하고 길을 막는다. */
  stone: { hp: 26, radius: 1.15, bite: 3 },
  /** 알: 쏘아서 깨면 아기 용이 태어나 합류한다. 닿아도 다치지 않는다. */
  egg: { hp: 9, radius: 0.8, bite: 0 },
  /** 선물 구름: 둘이 나란히 오고, 하나를 터뜨리면 다른 하나는 날아가 버린다. */
  gift: { hp: 12, radius: 0.95, bite: 0 },
  /** 얼음 덩이: 다섯이 나란히 길을 다 막는다. 어디든 깨서 틈을 내야 지나간다. */
  ice: { hp: 17, radius: 0.8, bite: 2 },
  /** 서리 회오리: 좌우로 크게 오가며 다가와서 곧게 쏘는 숨결은 자주 빗나간다. */
  twister: { hp: 9, radius: 0.7, bite: 2 },
  /** 도깨비불: 멀리서는 흔들흔들 떠 있다가, 가까워지면 비행대 쪽으로 휙 달려든다. 달려들기 전에 맞혀야 한다. */
  wisp: { hp: 7, radius: 0.6, bite: 2 },
};

/** 잘 듣는 갈래가 한 배 넘게 다치게 하는 적 */
export const WEAK: Readonly<Partial<Record<FoeKind, { kind: Kind; times: number }>>> = {
  ice: { kind: 'rock', times: 2.2 },
  twister: { kind: 'fire', times: 2.6 },
  wisp: { kind: 'bolt', times: 2.5 },
};

/** 얼음벽 한 줄의 덩이 수와 사이. 끝에서 끝까지 틈이 없다. */
export const ICE_WALL = { count: 5, gap: 1.65 } as const;
/** 회오리가 다가오는 빠르기, 좌우로 오가는 폭과 빠르기 */
export const TWISTER_MOVE = { forward: 1.6, sway: 1.9, rate: 1.7 } as const;

/** 도깨비불이 떠 있을 때 흔들리는 폭과 빠르기, 달려드는 거리와 빠르기, 달려들며 비행대 쪽으로 꺾는 빠르기 */
export const WISP_MOVE = { sway: 0.9, rate: 2.3, reach: 15, dash: 6, turn: 2.4 } as const;

/** 용암 분수: 길의 세 자리(LAVA_LANES) 가운데 두 곳에서 벼락처럼 표시가 뜬 뒤 솟는다. 남은 한 곳으로 빠져나간다. */
export const LAVA_LANES = [-2.9, 0, 2.9] as const;

/** 떼가 이만큼 늘 때마다 부딪힐 때 다치는 용도 한 배씩 는다. 큰 떼도 피하는 보람이 있게 한다. */
export const BITE_PER = 20;

/** 뒤 구간일수록 비행대가 커지는 만큼, 적의 체력도 구간마다 이만큼씩 단단해진다. */
export const TOUGHER = 0.85;

/** 먹구름이 다가오는 빠르기와, 비행대 쪽으로 옆걸음하는 빠르기 */
export const CLOUD_MOVE = { forward: 2.2, side: 0.9 } as const;

/** 벼락: 바닥에 표시가 먼저 뜨고 warn초 뒤에 떨어진다. */
export const STRIKE = { warn: 1.1, radius: 1.25, bite: 2 } as const;

// ───────── 단계 ─────────

/** 한 구간에 오는 것. 관문을 고를 때 미리 보여 준다. */
export type WaveKind = 'clouds' | 'stones' | 'storm' | 'ice' | 'twisters' | 'wisps' | 'lava';

export const WAVE_LABEL: Readonly<Record<WaveKind, string>> = {
  clouds: '먹구름 떼',
  stones: '돌섬 무리',
  storm: '벼락 구름',
  ice: '얼음벽',
  twisters: '서리 회오리',
  wisps: '도깨비불',
  lava: '용암 분수',
};

/** 그 무리에 잘 듣는 갈래 */
export const WAVE_COUNTER: Readonly<Record<WaveKind, Kind>> = {
  clouds: 'fire',
  stones: 'bolt',
  storm: 'rock',
  ice: 'rock',
  twisters: 'fire',
  wisps: 'bolt',
  lava: 'rock',
};

export interface StageDef {
  waves: readonly WaveKind[];
  /** 적의 체력과 수에 곱하는 힘 */
  power: number;
  boss: { hp: number; king: boolean };
  /** 별 둘, 별 셋을 받는 남은 용의 수 */
  stars: readonly [number, number];
}

export const STAGES: readonly StageDef[] = [
  { waves: ['clouds', 'stones'], power: 0.62, boss: { hp: 480, king: false }, stars: [28, 42] },
  { waves: ['clouds', 'stones', 'clouds'], power: 0.82, boss: { hp: 900, king: false }, stars: [45, 75] },
  { waves: ['clouds', 'storm', 'stones'], power: 1, boss: { hp: 1300, king: false }, stars: [48, 72] },
  { waves: ['stones', 'storm', 'clouds', 'stones', 'clouds'], power: 1.35, boss: { hp: 2400, king: false }, stars: [100, 160] },
  { waves: ['clouds', 'storm', 'clouds', 'stones', 'storm'], power: 1.6, boss: { hp: 3200, king: false }, stars: [110, 155] },
  { waves: ['storm', 'clouds', 'stones', 'storm', 'clouds'], power: 1.5, boss: { hp: 3300, king: false }, stars: [100, 150] },
  { waves: ['clouds', 'stones', 'storm', 'stones', 'clouds', 'storm'], power: 1.7, boss: { hp: 4400, king: false }, stars: [110, 155] },
  { waves: ['stones', 'clouds', 'storm', 'clouds', 'stones', 'storm'], power: 1.55, boss: { hp: 3900, king: true }, stars: [100, 150] },
  // 서리 하늘
  { waves: ['clouds', 'ice', 'storm', 'ice', 'clouds'], power: 1.7, boss: { hp: 4000, king: false }, stars: [95, 145] },
  { waves: ['ice', 'clouds', 'storm', 'ice', 'stones'], power: 1.8, boss: { hp: 4300, king: false }, stars: [95, 145] },
  { waves: ['clouds', 'twisters', 'ice', 'clouds', 'twisters'], power: 1.9, boss: { hp: 4600, king: false }, stars: [95, 145] },
  { waves: ['twisters', 'stones', 'ice', 'storm', 'twisters'], power: 1.7, boss: { hp: 4400, king: false }, stars: [60, 95] },
  { waves: ['ice', 'twisters', 'clouds', 'stones', 'ice', 'twisters'], power: 1.9, boss: { hp: 5600, king: false }, stars: [110, 190] },
  { waves: ['storm', 'ice', 'twisters', 'stones', 'storm', 'ice'], power: 1.75, boss: { hp: 5200, king: false }, stars: [100, 145] },
  { waves: ['twisters', 'clouds', 'ice', 'storm', 'twisters', 'stones'], power: 1.95, boss: { hp: 5800, king: false }, stars: [130, 215] },
  { waves: ['ice', 'storm', 'twisters', 'clouds', 'ice', 'twisters'], power: 1.95, boss: { hp: 6200, king: true }, stars: [110, 170] },
  // 노을 화산
  { waves: ['clouds', 'wisps', 'stones', 'lava', 'clouds'], power: 1.75, boss: { hp: 4600, king: false }, stars: [70, 110] },
  { waves: ['wisps', 'storm', 'clouds', 'lava', 'wisps'], power: 1.8, boss: { hp: 4800, king: false }, stars: [80, 130] },
  { waves: ['lava', 'clouds', 'wisps', 'ice', 'stones'], power: 1.85, boss: { hp: 5000, king: false }, stars: [85, 140] },
  { waves: ['wisps', 'twisters', 'lava', 'clouds', 'wisps'], power: 1.8, boss: { hp: 5000, king: false }, stars: [95, 150] },
  { waves: ['stones', 'wisps', 'lava', 'storm', 'clouds', 'wisps'], power: 1.9, boss: { hp: 5800, king: false }, stars: [130, 200] },
  { waves: ['lava', 'wisps', 'ice', 'clouds', 'lava', 'stones'], power: 1.8, boss: { hp: 5600, king: false }, stars: [120, 190] },
  { waves: ['wisps', 'clouds', 'lava', 'twisters', 'wisps', 'storm'], power: 1.95, boss: { hp: 6200, king: false }, stars: [80, 120] },
  { waves: ['lava', 'wisps', 'stones', 'ice', 'wisps', 'lava'], power: 1.9, boss: { hp: 5600, king: true }, stars: [45, 80] },
];

/** 지역 하나의 단계 수. 준비 화면과 하늘섬은 지역마다 한 쪽이다. */
export const REGION_SIZE = 8;

export interface Region {
  name: string;
  /** 대장과, 지역의 끝에 있는 큰 대장 */
  boss: string;
  king: string;
}
export const REGIONS: readonly Region[] = [
  { name: '먹구름 하늘', boss: '큰 먹구름', king: '먹구름 대왕' },
  { name: '서리 하늘', boss: '큰 눈구름', king: '서리 고래' },
  { name: '노을 화산', boss: '큰 잿빛구름', king: '용암 거북' },
];
/** 그 단계의 지역(0부터) */
export const regionOf = (stage: number): number => Math.min(REGIONS.length - 1, Math.floor((stage - 1) / REGION_SIZE));

// ───────── 끝없는 비행 ─────────

/** 이만큼 깨면 끝없는 비행과 오늘의 비행이 열린다. */
export const ENDLESS_OPEN = 4;
/** 끝없는 비행의 힘. 구간마다 적이 단단해져서 언젠가는 끝난다. 구간의 차례는 지나는 하늘마다 ENDLESS_WAVES를 따른다. */
export const ENDLESS: StageDef = {
  waves: ['clouds', 'stones', 'storm', 'clouds', 'storm', 'stones'],
  power: 1.35,
  boss: { hp: 1, king: false },
  stars: [1, 1],
};
/** 한 지역의 하늘을 나는 구간 수. 이만큼 날면 다음 지역의 하늘로 넘어간다. */
export const ENDLESS_LEG = 4;
/** 지역마다 끝없는 비행에서 되풀이되는 무리. 그 지역의 단계에 나오는 것이 나온다. */
export const ENDLESS_WAVES: readonly (readonly WaveKind[])[] = [
  ['clouds', 'stones', 'storm', 'clouds'],
  ['ice', 'clouds', 'twisters', 'storm'],
  ['lava', 'wisps', 'clouds', 'wisps'],
];
/** 끝없는 비행에서 index번째 구간(0부터)이 지나는 지역 */
export const endlessRegion = (index: number): number => Math.floor(Math.max(0, index) / ENDLESS_LEG) % ENDLESS_WAVES.length;

// ───────── 오늘의 비행 ─────────

/**
 * 오늘의 비행은 누구나 같은 조건으로 난다. 용 마을의 강화 대신 모두 이 레벨로 치고(받는 별사탕은 그대로 내 것을 쓴다),
 * 길은 그날의 씨앗으로 정해진다.
 */
export const DAILY_NEST_LEVEL = 3;

// ───────── 코인 ─────────

/**
 * 앱의 코인. 처음 깬 단계는 단계마다 5코인, 다시 깨면 5~10코인(뒤 단계일수록 조금 더)이고,
 * 못 깬 판은 나아간 만큼 많아야 lost코인이다. 다시 깨는 판으로 상점을 채우지 못하게 한다.
 */
export const STAGE_COINS = {
  first: (stage: number): number => stage * 5,
  again: (stage: number): number => Math.min(10, 5 + Math.floor((stage - 1) / 4)),
  lost: 3,
  /** 끝없는 비행과 오늘의 비행: 구간마다 2코인, 한 판에 많아야 이만큼 */
  flightPer: 2,
  flightMax: 20,
} as const;

// ───────── 용 마을 ─────────

/** 용 마을의 건물. 별사탕으로 올리고, 올린 만큼 다음 판부터 비행대가 강해진다. */
export const NESTS = ['rock', 'fire', 'bolt', 'hatch', 'candy'] as const;
export type Nest = (typeof NESTS)[number];
export type NestLevels = Readonly<Record<Nest, number>>;

/** 건물의 끝. 첫 지역을 다 깨면 두 레벨이, 둘째 지역까지 다 깨면 세 레벨이 더 열린다(10레벨까지). */
export const NEST_MAX = 5;
export const NEST_MORE = 2;
export const NEST_MORE_FROST = 3;
/** 건물을 level로 올리는 값 */
export const nestCost = (level: number): number => 40 * level;

export const NO_NESTS: NestLevels = { rock: 0, fire: 0, bolt: 0, hatch: 0, candy: 0 };

/** 레벨마다의 효과: 방패 하나, 불꽃과 번개의 힘 8%, 출발하는 용 한 마리, 받는 별사탕 10% */
export const NEST_STEP = { shield: 1, power: 0.08, dragons: 1, candy: 0.1 } as const;
/** 알 품는 곳이 더해 주는 용의 차례 */
export const HATCH_ORDER: readonly Kind[] = ['bolt', 'fire', 'rock', 'bolt', 'fire', 'rock', 'bolt', 'fire', 'rock', 'bolt'];

// ───────── 하늘섬 ─────────

/** 하늘섬에 돌아오는 주민. 단계 하나가 섬 한 조각이고, 그 섬의 집을 고치면 주민이 돌아온다. */
export interface Resident {
  name: string;
  /** 섬을 누르면 하는 말 */
  words: string;
}
export const RESIDENTS: readonly Resident[] = [
  { name: '토끼 토리', words: '돌아왔어요!' },
  { name: '오리 뽀동', words: '물이 맑아요' },
  { name: '고양이 나비', words: '햇볕이 좋아요' },
  { name: '곰 두리', words: '꿀이 가득해요' },
  { name: '여우 단풍', words: '바람이 시원해요' },
  { name: '펭귄 포포', words: '눈사람 만들래요?' },
  { name: '양 몽실', words: '구름이 하얘요' },
  { name: '너구리 도담', words: '별이 잘 보여요' },
  { name: '북극곰 설이', words: '하나도 안 추워요' },
  { name: '사슴 별이', words: '썰매 탈래요?' },
  { name: '물개 퐁당', words: '얼음이 미끌미끌' },
  { name: '부엉이 소복', words: '밤눈이 밝아요' },
  { name: '다람쥐 알밤', words: '도토리 나눠요' },
  { name: '강아지 보들', words: '눈이다, 눈!' },
  { name: '판다 동글', words: '차 한잔해요' },
  { name: '고래 하늬', words: '이젠 친구예요' },
  { name: '도마뱀 따끈', words: '돌이 따뜻해요' },
  { name: '거북 느릿', words: '천천히 가요' },
  { name: '홍학 분홍', words: '노을이 예뻐요' },
  { name: '낙타 사뿐', words: '모래가 폭신해요' },
  { name: '미어캣 쫑긋', words: '저기 봐요!' },
  { name: '공작 반짝', words: '깃털 보세요' },
  { name: '코끼리 뿌우', words: '물 뿌려 줄게요' },
  { name: '아기 용 불씨', words: '나도 날래요!' },
];

/** index번째 섬의 집을 고치는 값 */
export const homeCost = (index: number): number => {
  const region = Math.floor(index / REGION_SIZE);
  const k = index % REGION_SIZE;
  return region === 0 ? 20 * (k + 1) : 160 + 90 * (region - 1) + 10 * (k + 1);
};
/** 돌아온 주민 한 명이 판마다 더해 주는 별사탕 */
export const RESIDENT_CANDY = 3;

/** 대장: 앞에서 좌우로 떠다니며 천천히 다가온다. 끝까지 다가오면 비행대가 계속 다친다. */
export const BOSS = {
  far: 17,
  near: 5,
  /** 다 다가오는 데 걸리는 시간 */
  approach: 34,
  radius: 2.2,
  sway: 2.2,
  strikeEvery: 2.7,
  cloudEvery: 4.6,
  biteEvery: 0.8,
  /** 서리 고래가 얼음벽을 뱉는 간격과, 그럴 수 있는 가장 가까운 거리 */
  wallEvery: 5.5,
  wallFrom: 12,
  /** 용암 거북이 용암 분수 한 줄을 솟게 하는 간격 */
  lavaEvery: 4.4,
} as const;
