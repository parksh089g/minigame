/**
 * 아기 용 비행대의 판. 화면과 떨어진 순수한 규칙이라, 화면에서 하는 판과 자동 플레이(bot.ts)가 같은 step을 돌린다.
 * 같은 단계는 언제나 같은 길이 나온다(단계 번호가 씨앗이다).
 */
import {
  BITE_PER,
  BOLT_ROWS,
  BOSS,
  CLOUD_MOVE,
  EDGE,
  DAILY_NEST_LEVEL,
  ENDLESS,
  ENDLESS_LEG,
  ENDLESS_WAVES,
  endlessRegion,
  FIRE_FAN,
  FIRST_GATE,
  FLY_SPEED,
  FOE,
  GATE_NUMBERS,
  HATCH_ORDER,
  ICE_WALL,
  LAVA_LANES,
  KINDS,
  MAX_KIND,
  NEST_STEP,
  NO_NESTS,
  PERK_MAX,
  PERK_STEP,
  PERKS,
  RAINBOW,
  regionOf,
  RESIDENT_CANDY,
  ROCK_SPLASH,
  SEGMENT,
  SHIELD,
  SIGHT,
  STAGE_COINS,
  STAGES,
  START_FLOCK,
  STEER_RATE,
  STRIKE,
  TOUGHER,
  TWISTER_MOVE,
  WAVE_AHEAD,
  WAVE_COUNTER,
  WEAK,
  WEAPON,
  WISP_MOVE,
  type Flock,
  type FoeKind,
  type Kind,
  type NestLevels,
  type Perk,
  type StageDef,
  type WaveKind,
} from './data';

// ───────── 관문 ─────────

/**
 * add: 그 갈래를 더하기(빨간 관문은 값이 음수라 데려간다), mul: 그 갈래를 곱하기,
 * swap: from을 모두 kind로 바꾸고 몇 마리 더하기
 */
export type Gate =
  | { op: 'add'; kind: Kind; value: number; grow?: Growth }
  | { op: 'mul'; kind: Kind; value: number }
  | { op: 'swap'; from: Kind; kind: Kind; value: number };

/** 쏘면 자라는 관문. need만큼 맞을 때마다 1이 오르고 cap에서 멈춘다. */
export interface Growth {
  need: number;
  cap: number;
  got: number;
}

export type Side = 'left' | 'right';

export interface GateRow {
  z: number;
  left: Gate;
  right: Gate;
  /** 이 관문 뒤에 오는 것 */
  next: WaveKind;
  passed: boolean;
  chosen: Side | null;
}

export function applyGate(flock: Flock, gate: Gate): Flock {
  const next = { ...flock };
  if (gate.op === 'add') next[gate.kind] = Math.max(0, next[gate.kind] + gate.value);
  else if (gate.op === 'mul') next[gate.kind] *= gate.value;
  else {
    next[gate.kind] += next[gate.from] + gate.value;
    next[gate.from] = 0;
  }
  next[gate.kind] = Math.min(MAX_KIND, next[gate.kind]);
  // 관문만으로 판이 끝나지는 않는다. 마지막 한 마리는 남는다.
  if (flockSize(next) === 0) next[gate.kind] = 1;
  return next;
}

/** 아직 더 자랄 수 있는 관문인지. 다 자랐거나 자라지 않는 관문은 숨결이 그냥 지나간다. */
export function canGrow(gate: Gate): gate is Gate & { op: 'add'; grow: Growth } {
  return gate.op === 'add' && gate.grow !== undefined && gate.value < gate.grow.cap;
}

/** 관문을 damage만큼 쏜다. 빨간 관문이 이득으로 뒤집히면 true를 돌려준다. */
export function feedGate(gate: Gate, damage: number): boolean {
  if (!canGrow(gate)) return false;
  const wasRed = gate.value < 0;
  gate.grow.got += damage;
  const up = Math.floor(gate.grow.got / gate.grow.need);
  gate.grow.got -= up * gate.grow.need;
  gate.value = Math.min(gate.grow.cap, gate.value + up);
  // 0은 이득도 손해도 아니라 읽기 어렵다. 바로 +1로 넘어간다.
  if (gate.value === 0) gate.value = 1;
  return wasRed && gate.value > 0;
}

export function flockSize(flock: Flock): number {
  return flock.rock + flock.fire + flock.bolt;
}

/** 관문이 가로로 닿는 끝. 이보다 바깥으로 나간 숨결은 관문을 키우지 않는다. */
const GATE_REACH = 4.2;
/** 숨결이 닿을 수 있는 가장 먼 거리(번개의 사거리에 여유를 더한 것) */
const SHOT_REACH = WEAPON.bolt.range + 6;

// ───────── 판 ─────────

export interface Foe {
  id: number;
  kind: FoeKind;
  x: number;
  z: number;
  hp: number;
  max: number;
  radius: number;
  /** 알에서 태어나는 용 */
  gift?: { kind: Kind; value: number };
  /** 선물 구름에 든 숨결과, 나란히 온 짝의 id */
  perk?: Perk;
  pair?: number;
  /** 회오리가 오가는 가운데 자리 */
  home?: number;
  /** 대장이 부른 것인지. 그런 먹구름은 처음부터 움직인다. */
  awake: boolean;
}

export interface Shot {
  id: number;
  kind: Kind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  /** 더 날아갈 거리 */
  left: number;
  /** 더 꿰뚫을 수 있는 적의 수와, 이미 맞힌 적들 */
  pierce: number;
  seen: number[];
}

export interface Strike {
  id: number;
  x: number;
  z: number;
  /** 떨어지기까지 남은 시간 */
  wait: number;
}

export interface Boss {
  hp: number;
  max: number;
  king: boolean;
  x: number;
  z: number;
  /** 나타난 뒤 지난 시간 */
  t: number;
  strikeIn: number;
  cloudIn: number;
  wallIn: number;
  biteIn: number;
}

/** 이번 걸음에 일어난 일. 화면과 소리가 쓴다. */
export type SimEvent =
  | { type: 'shoot'; kind: Kind }
  | { type: 'hit'; x: number; z: number; kind: Kind }
  | { type: 'pop'; foe: FoeKind; x: number; z: number }
  | { type: 'feed'; side: Side; x: number; z: number; kind: Kind; flipped: boolean }
  | { type: 'perk'; perk: Perk; x: number; z: number }
  | { type: 'gate'; side: Side; gate: Gate; before: number; after: number }
  | { type: 'hatch'; kind: Kind; value: number; x: number; z: number }
  | { type: 'shield'; x: number }
  | { type: 'lose'; count: number; x: number }
  | { type: 'warn'; x: number; z: number }
  | { type: 'strike'; x: number; z: number }
  | { type: 'rainbow' }
  | { type: 'boss' }
  | { type: 'wall'; x: number; z: number }
  | { type: 'win' }
  | { type: 'fail' };

export type Phase = 'fly' | 'boss' | 'won' | 'lost';

export interface RunState {
  stage: number;
  def: StageDef;
  /** 끝없는 비행인지. 대장 없이 구간이 이어진다. 오늘의 비행도 끝없는 비행의 길을 난다. */
  endless: boolean;
  /** 오늘의 비행이면 그 날(daily.ts의 dayIndexOf), 아니면 null */
  daily: number | null;
  /** 끝없는 비행에서 지역마다 되풀이되는 무리의 차례(data.ts의 ENDLESS_WAVES). 오늘의 비행은 그날마다 섞는다. */
  plan: readonly (readonly WaveKind[])[];
  /** 용 마을에서 올려 둔 강화 */
  nests: NestLevels;
  phase: Phase;
  t: number;
  /** 지금까지 날아온 거리. 비행대의 z다. */
  z: number;
  x: number;
  flock: Flock;
  shield: number;
  shieldIn: number;
  cooldown: Record<Kind, number>;
  /** 선물 구름에서 얻은 숨결의 레벨 */
  perks: Record<Perk, number>;
  /** 무지개 숨결까지 남은 시간. 세 갈래가 모자라면 every에서 서 있다. */
  rainbowIn: number;
  gates: GateRow[];
  foes: Foe[];
  shots: Shot[];
  strikes: Strike[];
  boss: Boss | null;
  bossAt: number;
  popped: number;
  hatched: number;
  nextId: number;
  random: () => number;
  events: SimEvent[];
}

/** mulberry32. 씨앗 하나로 늘 같은 차례의 난수를 준다. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 비행대가 차지하는 가로 폭의 절반. 많아질수록 커져서 피하기는 어려워진다. */
export function flockHalfWidth(size: number): number {
  return Math.min(2, 0.55 + 0.17 * Math.sqrt(Math.max(0, size)));
}

export function maxShield(flock: Flock, nests: NestLevels = NO_NESTS): number {
  return Math.ceil(flock.rock * SHIELD.perRock) + nests.rock * NEST_STEP.shield;
}

export function rainbowReady(flock: Flock): boolean {
  return KINDS.every((kind) => flock[kind] >= RAINBOW.need);
}

/**
 * 관문 두 짝. 한쪽은 다음에 오는 것에 잘 듣고, 다른 쪽은 다른 갈래를 채워 준다.
 * 쏘면 자라는 관문과 자라지 않는 관문, 빨간 관문을 섞어서 어느 쪽을 얼마나 쏠지 고르게 한다.
 */
function makeGates(random: () => number, index: number, next: WaveKind, hard: boolean): { left: Gate; right: Gate } {
  const good = WAVE_COUNTER[next];
  const others = KINDS.filter((kind) => kind !== good);
  const other = others[Math.floor(random() * others.length)];
  const plain = GATE_NUMBERS.plain(index);
  const growing = (kind: Kind, value: number, cap: number): Gate => ({
    op: 'add',
    kind,
    value,
    grow: { need: GATE_NUMBERS.need(index), cap: Math.round(cap), got: 0 },
  });
  const cap = GATE_NUMBERS.cap(index);
  const roll = random();
  let a: Gate;
  let b: Gate;
  if (index === 0) {
    // 첫 관문은 어느 쪽이든 쏘면 자란다. 쏘는 재미부터 배운다.
    a = growing(good, GATE_NUMBERS.grow(index), cap);
    b = growing(other, GATE_NUMBERS.grow(index) + 1, cap);
  } else if (index === 1 || roll < 0.4) {
    // 빨간 관문은 끝까지 쏘면 가장 크다. 그냥 지나가도 되는 쪽이 옆에 있다.
    a = growing(good, GATE_NUMBERS.red(index), cap * 1.3);
    b = { op: 'add', kind: other, value: plain };
  } else if (roll < 0.62) {
    a = { op: 'mul', kind: good, value: 2 };
    b = growing(other, GATE_NUMBERS.grow(index), cap);
  } else if (roll < 0.78) {
    a = { op: 'swap', from: other, kind: good, value: Math.round(plain * 0.6) };
    b = growing(others.find((kind) => kind !== other) ?? other, GATE_NUMBERS.grow(index), cap);
  } else if (hard) {
    a = growing(good, GATE_NUMBERS.red(index), cap * 1.2);
    b = growing(other, Math.round(GATE_NUMBERS.red(index) * 0.6), cap * 0.8);
  } else {
    a = growing(good, GATE_NUMBERS.grow(index), cap);
    b = { op: 'add', kind: other, value: plain };
  }
  return random() < 0.5 ? { left: a, right: b } : { left: b, right: a };
}

/** 출발하는 비행대. 알 품는 곳의 레벨만큼 용이 더 있다. */
export function startFlock(nests: NestLevels): Flock {
  const flock = { ...START_FLOCK };
  for (const kind of HATCH_ORDER.slice(0, nests.hatch * NEST_STEP.dragons)) flock[kind] += 1;
  return flock;
}

export function createRun(stage: number, nests: NestLevels = NO_NESTS): RunState {
  const def = STAGES[stage - 1];
  if (!def) throw new Error(`없는 단계: ${stage}`);
  const state = emptyRun(stage, def, seeded(stage * 7919 + 17), nests);
  def.waves.forEach(() => addSegment(state));
  return state;
}

/**
 * 끝없는 비행. 길은 seed로 정해지고, 날아가는 만큼 앞의 구간이 이어서 놓인다.
 * ENDLESS_LEG 구간마다 다음 지역의 하늘로 넘어가고, 그 지역의 무리(ENDLESS_WAVES)가 나온다.
 */
export function createEndless(seed: number, nests: NestLevels = NO_NESTS, plan: readonly (readonly WaveKind[])[] = ENDLESS_WAVES): RunState {
  const state = emptyRun(STAGES.length, ENDLESS, seeded(seed), nests);
  state.endless = true;
  state.plan = plan;
  state.bossAt = Infinity;
  addSegment(state);
  addSegment(state);
  return state;
}

/** 모두가 같은 강화로 나는 오늘의 비행의 용 마을. 받는 별사탕만은 내 것을 쓴다(점수와 상관없다). */
export function dailyNests(candy = 0): NestLevels {
  return { rock: DAILY_NEST_LEVEL, fire: DAILY_NEST_LEVEL, bolt: DAILY_NEST_LEVEL, hatch: DAILY_NEST_LEVEL, candy };
}

/**
 * 오늘의 비행: 그날(day)의 씨앗으로 놓인 끝없는 비행의 길을 누구나 같은 강화로 난다.
 * 지역마다 무리의 차례도 그날마다 섞여서, 날마다 다른 길이 된다. candy는 내 "받는 별사탕" 둥지의 레벨이다.
 */
export function createDaily(day: number, candy = 0): RunState {
  const seed = daySeed(day);
  const mix = seeded(seed ^ 0x5bd1e995);
  const plan = ENDLESS_WAVES.map((waves) => {
    const list = [...waves];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(mix() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  });
  const state = createEndless(seed, dailyNests(candy), plan);
  state.daily = day;
  return state;
}

/** 그날의 씨앗. 게임과 날로만 정해져서(FNV-1a) 같은 날에는 누구에게나 같다. */
export function daySeed(day: number): number {
  const text = `dragon-flock:daily:${Math.max(0, Math.floor(day))}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function emptyRun(stage: number, def: StageDef, random: () => number, nests: NestLevels): RunState {
  const flock = startFlock(nests);
  return {
    stage,
    def,
    endless: false,
    daily: null,
    plan: ENDLESS_WAVES,
    nests,
    phase: 'fly',
    t: 0,
    z: 0,
    x: 0,
    flock,
    shield: maxShield(flock, nests),
    shieldIn: SHIELD.regen,
    cooldown: { rock: 0.4, fire: 0.1, bolt: 0.25 },
    perks: { pierce: 0, spread: 0, quick: 0 },
    rainbowIn: RAINBOW.every,
    gates: [],
    foes: [],
    shots: [],
    strikes: [],
    boss: null,
    bossAt: FIRST_GATE + def.waves.length * SEGMENT,
    popped: 0,
    hatched: 0,
    nextId: 1,
    random,
    events: [],
  };
}

/** 마지막 구간 뒤에 한 구간을 잇는다: 관문 하나와 그 뒤의 적들 */
function addSegment(state: RunState): void {
  const index = state.gates.length;
  const wave = state.endless ? endlessWave(state.plan, index) : state.def.waves[index % state.def.waves.length];
  const z = FIRST_GATE + index * SEGMENT;
  state.gates.push({ z, ...makeGates(state.random, index, wave, state.def.power > 0.9), next: wave, passed: false, chosen: null });
  placeWave(state, wave, index, z + WAVE_AHEAD);
}

/** 끝없는 비행의 index번째 구간의 무리. 지역을 한 바퀴 돌 때마다 차례가 하나씩 밀려서 같은 길이 되풀이되지 않는다. */
export function endlessWave(plan: readonly (readonly WaveKind[])[], index: number): WaveKind {
  const waves = plan[endlessRegion(index)];
  const lap = Math.floor(index / (ENDLESS_LEG * plan.length));
  return waves[(index % ENDLESS_LEG + lap) % waves.length];
}

/** 지나온 구간 수. 끝없는 비행의 기록이다. */
export function segmentsOf(state: RunState): number {
  return Math.max(0, Math.floor((state.z - FIRST_GATE) / SEGMENT));
}

function addFoe(state: RunState, kind: FoeKind, x: number, z: number, scale: number, awake = false): Foe {
  const spec = FOE[kind];
  const hp = spec.hp * scale;
  const foe: Foe = { id: state.nextId++, kind, x, z, hp, max: hp, radius: spec.radius, awake };
  state.foes.push(foe);
  return foe;
}

/** 한 구간의 적을 놓는다. 뒤 구간일수록 비행대가 커져 있으므로 수와 체력을 함께 올린다. */
function placeWave(state: RunState, wave: WaveKind, index: number, z: number): void {
  const { random, def } = state;
  // 첫 구간은 어느 단계나 다섯 마리로 맞으므로 비슷하게 두고, 단계의 힘은 셋째 구간까지 차츰 드러난다.
  const power = Math.min(def.power, 0.62 + (def.power - 0.62) * Math.min(1, (index + 1) / 3));
  // 끝없는 비행에서는 용의 수가 끝에 닿은 뒤에도 적이 계속 단단해진다.
  const tough = power * (1 + index * TOUGHER) * (state.endless ? 1.2 ** index : 1);
  // 구간이 늘어도 한 화면에 그릴 수 있는 만큼만 몰려온다.
  const crowd = Math.min(index, 8);
  const across = (): number => (random() * 2 - 1) * (EDGE + 0.3);
  const swarm = (at: number, count: number, scale: number): void => {
    const middle = across() * 0.7;
    for (let i = 0; i < count; i += 1) {
      const x = Math.max(-EDGE - 0.6, Math.min(EDGE + 0.6, middle + (random() * 2 - 1) * 2.4));
      addFoe(state, 'cloud', x, at + random() * 6, scale);
    }
  };
  if (wave === 'clouds') {
    for (let group = 0; group < 4; group += 1) {
      swarm(z + group * 12, Math.round((7 + crowd * 2) * (0.6 + 0.4 * power)), tough);
    }
  } else if (wave === 'stones') {
    for (let row = 0; row < 4; row += 1) {
      const at = z + row * 12;
      // 두 줄마다 한 번은 길을 다 막아서 깨고 지나가야 한다. 나머지는 옆으로 피할 수 있다.
      const spots = row % 2 === 1 ? [-2.9, 0, 2.9] : random() < 0.5 ? [-2.9, -0.6] : [0.6, 2.9];
      for (const x of spots) addFoe(state, 'stone', x, at, tough * (spots.length === 3 ? 0.72 : 1));
    }
  } else if (wave === 'ice') {
    // 벽 사이로 먹구름이 조금씩 와서, 벽만 쏘고 있을 수 없다.
    for (let row = 0; row < 3; row += 1) {
      iceWall(state, z + 2 + row * 17, tough);
      swarm(z + 8 + row * 17, Math.round((3 + crowd * 0.9) * (0.6 + 0.4 * power)), tough);
    }
  } else if (wave === 'wisps') {
    // 도깨비불은 가운데로 몰리지 않고 길 전체에 흩어져 온다. 달려들기 전에 멀리서 잡아야 한다.
    for (let group = 0; group < 4; group += 1) {
      const count = Math.round((3 + crowd * 0.75) * (0.6 + 0.4 * power));
      for (let i = 0; i < count; i += 1) wisp(state, across() * 0.85, z + group * 12 + random() * 8, tough);
    }
  } else if (wave === 'lava') {
    // 용암 분수가 줄마다 빠져나갈 자리를 바꿔 가며 솟고, 사이로 먹구름과 돌섬이 조금 온다.
    let gap = Math.floor(random() * LAVA_LANES.length);
    for (let row = 0; row < 6; row += 1) {
      lavaRow(state, z + 3 + row * 8, gap);
      gap = (gap + 1 + Math.floor(random() * (LAVA_LANES.length - 1))) % LAVA_LANES.length;
    }
    for (let group = 0; group < 2; group += 1) swarm(z + 6 + group * 22, Math.round((4 + crowd * 1.1) * (0.6 + 0.4 * power)), tough);
    addFoe(state, 'stone', random() < 0.5 ? -2.9 : 2.9, z + 30, tough * 0.8);
  } else if (wave === 'twisters') {
    for (let group = 0; group < 4; group += 1) {
      const count = Math.round((3 + crowd * 0.7) * (0.6 + 0.4 * power));
      for (let i = 0; i < count; i += 1) twister(state, across() * 0.6, z + group * 12 + random() * 7, tough);
    }
  } else {
    for (let group = 0; group < 3; group += 1) {
      swarm(z + 3 + group * 15, Math.round((5 + crowd * 1.4) * (0.6 + 0.4 * power)), tough);
    }
    for (let row = 0; row < 5; row += 1) {
      const at = z + 5 + row * 9;
      const first = across();
      state.strikes.push({ id: state.nextId++, x: first, z: at, wait: Infinity });
      if (def.power > 0.9) {
        state.strikes.push({ id: state.nextId++, x: first > 0 ? first - 3.4 : first + 3.4, z: at, wait: Infinity });
      }
    }
  }
  // 길에는 선물 구름 한 쌍과 알이 번갈아 놓인다. 적을 먼저 쏠지, 이것부터 터뜨릴지를 고르게 된다.
  if (index % 2 === 0) {
    const first = Math.floor(random() * PERKS.length);
    const second = (first + 1 + Math.floor(random() * (PERKS.length - 1))) % PERKS.length;
    const at = z + 18;
    const left = addFoe(state, 'gift', -2.3, at, tough);
    const right = addFoe(state, 'gift', 2.3, at, tough);
    left.perk = PERKS[first];
    right.perk = PERKS[second];
    left.pair = right.id;
    right.pair = left.id;
    return;
  }
  const egg = addFoe(state, 'egg', random() < 0.5 ? -2.7 : 2.7, z + 14 + random() * 18, tough);
  egg.gift = { kind: KINDS[Math.floor(random() * KINDS.length)], value: eggGift(index) };
}

/** 길을 다 막는 얼음 한 줄. 한 덩이는 금이 가 있어서 먼저 깨진다. */
function iceWall(state: RunState, z: number, scale: number): void {
  const cracked = Math.floor(state.random() * ICE_WALL.count);
  for (let i = 0; i < ICE_WALL.count; i += 1) {
    addFoe(state, 'ice', (i - (ICE_WALL.count - 1) / 2) * ICE_WALL.gap, z, scale * (i === cracked ? 0.45 : 1));
  }
}

function twister(state: RunState, x: number, z: number, scale: number, awake = false): void {
  addFoe(state, 'twister', x, z, scale, awake).home = x;
}

function wisp(state: RunState, x: number, z: number, scale: number, awake = false): void {
  addFoe(state, 'wisp', x, z, scale, awake).home = x;
}

/**
 * 용암 분수 한 줄: 세 자리 가운데 gap을 뺀 두 곳에서 솟는다. wait이 없으면 길에 놓인 벼락처럼
 * 비행대가 닿을 때에 맞춰 표시가 뜨고, 있으면(대장이 부른 것) 그 시간 뒤에 솟는다.
 */
function lavaRow(state: RunState, z: number, gap: number, wait = Infinity): void {
  LAVA_LANES.forEach((x, lane) => {
    if (lane === gap) return;
    state.strikes.push({ id: state.nextId++, x, z, wait });
    if (wait !== Infinity) state.events.push({ type: 'warn', x, z });
  });
}

/** 알에서 태어나는 용의 수 */
function eggGift(index: number): number {
  return 3 + index * 2;
}

// ───────── 한 걸음 ─────────

export interface Input {
  /** 가려는 가로 자리 */
  target: number;
}

/** dt초를 나아간다. 이번 걸음에 일어난 일은 state.events에 담긴다. */
export function step(state: RunState, input: Input, dt: number): void {
  state.events = [];
  if (state.phase === 'won' || state.phase === 'lost') return;
  state.t += dt;
  const goal = Math.max(-EDGE, Math.min(EDGE, input.target));
  state.x = goal + (state.x - goal) * Math.exp(-STEER_RATE * dt);
  // 대장과 겨루는 동안에도 앞으로 날아간다. 대장이 같은 빠르기로 물러나며 앞에 떠 있다.
  state.z += FLY_SPEED * dt;

  passGates(state);
  if (state.endless && state.z > state.gates[state.gates.length - 1].z - SEGMENT) addSegment(state);
  if (state.phase === 'fly' && state.z >= state.bossAt) startBoss(state);
  regenShield(state, dt);
  shoot(state, dt);
  rainbow(state, dt);
  moveShots(state, dt);
  moveFoes(state, dt);
  moveStrikes(state, dt);
  if (state.boss) stepBoss(state, state.boss, dt);
  sweep(state);
}

function passGates(state: RunState): void {
  for (const row of state.gates) {
    if (row.passed || state.z < row.z) continue;
    row.passed = true;
    row.chosen = state.x < 0 ? 'left' : 'right';
    const gate = row[row.chosen];
    const before = flockSize(state.flock);
    state.flock = applyGate(state.flock, gate);
    // 새로 온 바위 용의 방패는 바로 찬다.
    state.shield = Math.max(state.shield, Math.min(maxShield(state.flock, state.nests), state.shield + 1));
    state.events.push({ type: 'gate', side: row.chosen, gate, before, after: flockSize(state.flock) });
  }
}

function regenShield(state: RunState, dt: number): void {
  const cap = maxShield(state.flock, state.nests);
  if (state.shield >= cap) {
    state.shield = cap;
    state.shieldIn = SHIELD.regen;
    return;
  }
  state.shieldIn -= dt;
  if (state.shieldIn > 0) return;
  state.shieldIn = SHIELD.regen;
  state.shield += 1;
}

function shoot(state: RunState, dt: number): void {
  for (const kind of KINDS) {
    state.cooldown[kind] -= dt;
    const count = state.flock[kind];
    if (state.cooldown[kind] > 0) continue;
    const weapon = WEAPON[kind];
    state.cooldown[kind] += weapon.every * PERK_STEP.quick ** state.perks.quick;
    if (state.cooldown[kind] < 0) state.cooldown[kind] = 0;
    if (count <= 0) continue;
    const total = count * weapon.damage * (kind === 'rock' ? 1 : 1 + state.nests[kind] * NEST_STEP.power);
    const fire = (x: number, angle: number, damage: number): void => {
      state.shots.push({
        id: state.nextId++,
        kind,
        x,
        z: state.z + 0.8,
        vx: Math.sin(angle) * weapon.speed,
        vz: Math.cos(angle) * weapon.speed + FLY_SPEED,
        damage,
        radius: weapon.radius,
        left: weapon.range,
        pierce: state.perks.pierce * PERK_STEP.pierce,
        seen: [],
      });
    };
    if (kind === 'fire') {
      const rays = Math.min(FIRE_FAN.max, 2 + Math.floor(count / 2));
      for (let i = 0; i < rays; i += 1) {
        const at = rays === 1 ? 0 : i / (rays - 1) - 0.5;
        fire(state.x + at * 0.8, at * FIRE_FAN.spread, (total * 1.5) / rays);
      }
    } else if (kind === 'bolt') {
      const rows = Math.min(BOLT_ROWS.max, 1 + Math.floor(count / 4));
      for (let i = 0; i < rows; i += 1) fire(state.x + (i - (rows - 1) / 2) * BOLT_ROWS.gap, 0, total / rows);
    } else {
      fire(state.x, 0, total);
    }
    if (state.perks.spread > 0) {
      for (const side of [-1, 1]) fire(state.x + side * 0.5, side * PERK_STEP.angle, total * PERK_STEP.spread * state.perks.spread);
    }
    state.events.push({ type: 'shoot', kind });
  }
}

function rainbow(state: RunState, dt: number): void {
  if (!rainbowReady(state.flock)) {
    state.rainbowIn = RAINBOW.every;
    return;
  }
  state.rainbowIn -= dt;
  if (state.rainbowIn > 0) return;
  // 앞에 아무도 없으면 모아 두었다가, 적이 보일 때 터뜨린다.
  const near = state.foes.some((foe) => FOE[foe.kind].bite > 0 && foe.z > state.z && foe.z < state.z + RAINBOW.range * 0.6);
  if (!near && !state.boss) {
    state.rainbowIn = 0;
    return;
  }
  state.rainbowIn = RAINBOW.every;
  const damage = RAINBOW.damage + flockSize(state.flock) * RAINBOW.perDragon;
  state.events.push({ type: 'rainbow' });
  for (const foe of state.foes) {
    if (foe.z > state.z - 1 && foe.z < state.z + RAINBOW.range) hurt(state, foe, damage);
  }
  if (state.boss) hurtBoss(state, state.boss, damage * 2);
}

function hurt(state: RunState, foe: Foe, damage: number, by?: Kind): void {
  if (foe.hp <= 0) return;
  const weak = WEAK[foe.kind];
  foe.hp -= damage * (weak && weak.kind === by ? weak.times : 1);
  if (foe.hp > 0) return;
  if (foe.kind === 'egg' && foe.gift) {
    const { kind, value } = foe.gift;
    state.flock[kind] = Math.min(MAX_KIND, state.flock[kind] + value);
    state.hatched += 1;
    state.events.push({ type: 'hatch', kind, value, x: foe.x, z: foe.z });
    return;
  }
  if (foe.kind === 'gift' && foe.perk) {
    const other = state.foes.find((item) => item.id === foe.pair);
    if (other) other.hp = 0;
    if (state.perks[foe.perk] < PERK_MAX) {
      state.perks[foe.perk] += 1;
      state.events.push({ type: 'perk', perk: foe.perk, x: foe.x, z: foe.z });
      return;
    }
    // 이미 다 모은 숨결이면 그만큼 용이 합류한다.
    const kind = KINDS.reduce((a, b) => (state.flock[b] < state.flock[a] ? b : a));
    const value = eggGift(segmentsOf(state));
    state.flock[kind] = Math.min(MAX_KIND, state.flock[kind] + value);
    state.events.push({ type: 'hatch', kind, value, x: foe.x, z: foe.z });
    return;
  }
  state.popped += 1;
  state.events.push({ type: 'pop', foe: foe.kind, x: foe.x, z: foe.z });
}

function hurtBoss(state: RunState, boss: Boss, damage: number): void {
  if (boss.hp <= 0) return;
  boss.hp = Math.max(0, boss.hp - damage);
  if (boss.hp > 0 || state.phase !== 'boss') return;
  state.phase = 'won';
  state.foes = [];
  state.strikes = [];
  state.events.push({ type: 'win' });
}

function moveShots(state: RunState, dt: number): void {
  if (state.shots.length === 0) return;
  // 숨결이 많아지면 모든 적과 견주는 값이 커진다. 숨결이 닿을 수 있는 거리의 적과, 다음 관문만 본다.
  const near = state.foes.filter((foe) => foe.z < state.z + SHOT_REACH);
  const row = state.gates.find((item) => !item.passed);
  for (const shot of state.shots) {
    const fromZ = shot.z;
    shot.x += shot.vx * dt;
    shot.z += shot.vz * dt;
    shot.left -= (shot.vz - FLY_SPEED) * dt;
    // 빠른 번개가 한 걸음에 적을 건너뛰지 않게, 지나온 길 전체로 맞았는지 본다.
    let target: Foe | null = null;
    for (const foe of near) {
      if (foe.hp <= 0) continue;
      const reach = foe.radius + shot.radius;
      if (Math.abs(foe.x - shot.x) > reach || foe.z < fromZ - reach || foe.z > shot.z + reach) continue;
      if ((!target || foe.z < target.z) && !shot.seen.includes(foe.id)) target = foe;
    }
    if (row && row.z > fromZ && row.z <= shot.z && (!target || row.z < target.z) && Math.abs(shot.x) < GATE_REACH) {
      const side: Side = shot.x < 0 ? 'left' : 'right';
      if (canGrow(row[side])) {
        shot.left = 0;
        const flipped = feedGate(row[side], shot.damage);
        state.events.push({ type: 'feed', side, x: shot.x, z: row.z, kind: shot.kind, flipped });
        continue;
      }
    }
    if (target) {
      shot.seen.push(target.id);
      shot.pierce -= 1;
      if (shot.pierce < 0) shot.left = 0;
      state.events.push({ type: 'hit', x: shot.x, z: target.z - target.radius * 0.6, kind: shot.kind });
      if (shot.kind === 'rock') {
        for (const foe of state.foes) {
          if (Math.hypot(foe.x - target.x, foe.z - target.z) <= ROCK_SPLASH + foe.radius) hurt(state, foe, shot.damage, shot.kind);
        }
      } else hurt(state, target, shot.damage, shot.kind);
      continue;
    }
    const boss = state.boss;
    if (boss && boss.hp > 0 && Math.abs(boss.x - shot.x) < BOSS.radius + shot.radius && shot.z >= boss.z - BOSS.radius * 0.6) {
      shot.left = 0;
      state.events.push({ type: 'hit', x: shot.x, z: boss.z - BOSS.radius * 0.8, kind: shot.kind });
      hurtBoss(state, boss, shot.damage);
      // 대장이 걷히면 남은 적도 함께 사라진다.
      if (boss.hp <= 0) near.length = 0;
    }
  }
}

function moveFoes(state: RunState, dt: number): void {
  const half = flockHalfWidth(flockSize(state.flock));
  for (const foe of state.foes) {
    if (foe.hp <= 0) continue;
    if (foe.kind === 'cloud' && (foe.awake || foe.z < state.z + SIGHT)) {
      foe.z -= CLOUD_MOVE.forward * dt;
      const gap = state.x - foe.x;
      if (Math.abs(gap) > 0.1) foe.x += Math.sign(gap) * Math.min(Math.abs(gap), CLOUD_MOVE.side * dt);
    }
    if (foe.kind === 'twister' && (foe.awake || foe.z < state.z + SIGHT)) {
      foe.z -= TWISTER_MOVE.forward * dt;
      foe.x = (foe.home ?? 0) + Math.sin(state.t * TWISTER_MOVE.rate + foe.id * 2.1) * TWISTER_MOVE.sway;
    }
    if (foe.kind === 'wisp' && (foe.awake || foe.z < state.z + SIGHT)) {
      const ahead = foe.z - state.z;
      if (ahead < WISP_MOVE.reach && ahead > 0) {
        // 달려든다: 빠르게 다가오며 비행대가 있는 쪽으로 꺾는다. 비켜 날면 지나쳐 간다.
        foe.z -= WISP_MOVE.dash * dt;
        const gap = state.x - foe.x;
        foe.x += Math.sign(gap) * Math.min(Math.abs(gap), WISP_MOVE.turn * dt);
        foe.home = foe.x;
      } else if (ahead > 0) {
        foe.z -= CLOUD_MOVE.forward * 0.5 * dt;
        foe.x = (foe.home ?? 0) + Math.sin(state.t * WISP_MOVE.rate + foe.id * 1.7) * WISP_MOVE.sway;
      }
    }
    const bite = FOE[foe.kind].bite;
    if (bite === 0) continue;
    // 돌섬은 보이는 것보다 조금 너그럽게 부딪힌다.
    const reach = half * 0.8 + foe.radius * (foe.kind === 'stone' || foe.kind === 'ice' ? 0.85 : 1);
    if (Math.abs(foe.x - state.x) > reach || Math.abs(foe.z - state.z) > foe.radius + 0.5) continue;
    foe.hp = 0;
    state.events.push({ type: 'pop', foe: foe.kind, x: foe.x, z: foe.z });
    wound(state, bite, foe.x);
    if (state.phase === 'lost') return;
  }
}

/** 비행대가 다친다. 방패가 먼저 막고, 남은 만큼 가장 많은 갈래부터 한 마리씩 지쳐 떨어진다. */
function wound(state: RunState, bite: number, x: number): void {
  const hurtBy = bite * (1 + Math.floor(flockSize(state.flock) / BITE_PER));
  const blocked = Math.min(state.shield, hurtBy);
  if (blocked > 0) {
    state.shield -= blocked;
    state.events.push({ type: 'shield', x });
  }
  let left = hurtBy - blocked;
  let lost = 0;
  while (left > 0 && flockSize(state.flock) > 0) {
    const most = KINDS.reduce((a, b) => (state.flock[b] > state.flock[a] ? b : a));
    state.flock[most] -= 1;
    left -= 1;
    lost += 1;
  }
  if (lost > 0) state.events.push({ type: 'lose', count: lost, x });
  if (flockSize(state.flock) === 0) {
    state.phase = 'lost';
    state.events.push({ type: 'fail' });
  }
}

function moveStrikes(state: RunState, dt: number): void {
  const half = flockHalfWidth(flockSize(state.flock));
  for (const strike of state.strikes) {
    if (strike.wait === Infinity) {
      // 길에 놓인 벼락은 비행대가 닿을 때에 맞춰 표시가 뜬다.
      if (strike.z - state.z > FLY_SPEED * STRIKE.warn) continue;
      strike.wait = STRIKE.warn;
      state.events.push({ type: 'warn', x: strike.x, z: strike.z });
      continue;
    }
    strike.wait -= dt;
    if (strike.wait > 0) continue;
    state.events.push({ type: 'strike', x: strike.x, z: strike.z });
    if (Math.abs(strike.x - state.x) < STRIKE.radius + half * 0.55 && Math.abs(strike.z - state.z) < STRIKE.radius + 0.6) {
      wound(state, STRIKE.bite, strike.x);
      if (state.phase === 'lost') return;
    }
  }
}

function startBoss(state: RunState): void {
  state.phase = 'boss';
  const { hp, king } = state.def.boss;
  state.boss = { hp, max: hp, king, x: 0, z: state.z + BOSS.far, t: 0, strikeIn: 2, cloudIn: 3, wallIn: 4.5, biteIn: 0 };
  state.events.push({ type: 'boss' });
}

function stepBoss(state: RunState, boss: Boss, dt: number): void {
  if (state.phase !== 'boss') return;
  boss.t += dt;
  const near = Math.min(1, boss.t / BOSS.approach);
  boss.z = state.z + BOSS.far + (BOSS.near - BOSS.far) * near * near;
  boss.x = Math.sin(boss.t * 0.7) * BOSS.sway;

  boss.strikeIn -= dt;
  if (boss.strikeIn <= 0) {
    boss.strikeIn = BOSS.strikeEvery * (boss.king ? 0.8 : 1);
    // 떨어질 때 비행대가 있을 자리의 앞뒤 거리에, 지금 있는 줄과 그 옆줄을 노린다.
    const z = state.z + FLY_SPEED * STRIKE.warn;
    const xs = [state.x];
    if (boss.king || state.def.power > 0.9) xs.push(state.x > 0 ? state.x - 3.2 : state.x + 3.2);
    for (const x of xs) {
      state.strikes.push({ id: state.nextId++, x, z, wait: STRIKE.warn });
      state.events.push({ type: 'warn', x, z });
    }
  }
  boss.cloudIn -= dt;
  if (boss.cloudIn <= 0) {
    boss.cloudIn = BOSS.cloudEvery;
    const region = regionOf(state.stage);
    const frost = region === 1;
    const ember = region === 2;
    const count = boss.king && region === 0 ? 6 : 4;
    const scale = bossScale(state);
    // 서리 하늘의 대장은 회오리를, 노을 화산의 대장은 도깨비불을 함께 부른다.
    for (let i = 0; frost && i < 2; i += 1) twister(state, (state.random() * 2 - 1) * 1.6, boss.z - 2 + state.random() * 3, scale, true);
    for (let i = 0; ember && i < 2; i += 1) wisp(state, (state.random() * 2 - 1) * 2.4, boss.z - 2 + state.random() * 3, scale * 0.8, true);
    for (let i = 0; i < count; i += 1) {
      addFoe(state, 'cloud', (state.random() * 2 - 1) * EDGE, boss.z - 2 + state.random() * 3, scale, true);
    }
  }
  // 서리 고래는 물을 뿜어 얼음벽을 세운다. 고래 앞에 서므로, 깨지 않으면 숨결이 고래까지 닿지 않는다.
  if (boss.king && regionOf(state.stage) === 1) {
    boss.wallIn -= dt;
    // 가까이 다가온 뒤에는 깰 틈이 없으므로 세우지 않는다.
    if (boss.wallIn <= 0 && boss.z - state.z > BOSS.wallFrom) {
      boss.wallIn = BOSS.wallEvery;
      iceWall(state, boss.z - 2.6, bossScale(state) * 0.55);
      state.events.push({ type: 'wall', x: boss.x, z: boss.z });
    }
  }
  // 용암 거북은 등의 화산에서 용암을 뿜어, 길에 용암 분수 한 줄을 솟게 한다. 남은 한 자리로 빠져나간다.
  if (boss.king && regionOf(state.stage) === 2) {
    boss.wallIn -= dt;
    if (boss.wallIn <= 0) {
      boss.wallIn = BOSS.lavaEvery;
      // 빠져나갈 자리는 지금 있는 곳에서 가장 먼 곳이라, 늘 옆으로 비켜 날아야 한다.
      let gap = 0;
      LAVA_LANES.forEach((x, lane) => {
        if (Math.abs(x - state.x) > Math.abs(LAVA_LANES[gap] - state.x)) gap = lane;
      });
      lavaRow(state, state.z + FLY_SPEED * STRIKE.warn, gap, STRIKE.warn);
      state.events.push({ type: 'wall', x: boss.x, z: boss.z });
    }
  }
  if (near >= 1) {
    boss.biteIn -= dt;
    if (boss.biteIn <= 0) {
      boss.biteIn = BOSS.biteEvery;
      wound(state, 1, state.x);
    }
  }
}

/** 대장이 부르는 적의 단단하기 */
const bossScale = (state: RunState): number => state.def.power * (1 + state.def.waves.length * TOUGHER);

function sweep(state: RunState): void {
  state.foes = state.foes.filter((foe) => foe.hp > 0 && foe.z > state.z - 6);
  state.shots = state.shots.filter((shot) => shot.left > 0);
  state.strikes = state.strikes.filter((strike) => strike.wait > 0 && strike.z > state.z - 6);
}

// ───────── 끝난 뒤 ─────────

/** 판이 얼마나 나아갔는지(0~1). 대장은 마지막 4분의 1이다. 끝없는 비행에서는 지금 구간에서 나아간 만큼이다. */
export function progressOf(state: RunState): number {
  if (state.endless) return Math.max(0, (state.z - FIRST_GATE) / SEGMENT - segmentsOf(state));
  if (state.phase === 'won') return 1;
  if (!state.boss) return Math.min(0.75, (state.z / state.bossAt) * 0.75);
  return 0.75 + 0.25 * (1 - state.boss.hp / state.boss.max);
}

export function starsOf(state: RunState): number {
  if (state.phase !== 'won') return 0;
  const left = flockSize(state.flock);
  return left >= state.def.stars[1] ? 3 : left >= state.def.stars[0] ? 2 : 1;
}

/** 점수: 깬 단계마다 100점. 못 깬 판은 앞 단계까지의 점수에 나아간 만큼(99점까지)을 더한다. */
export function scoreOf(state: RunState): number {
  if (state.phase === 'won') return state.stage * 100;
  return (state.stage - 1) * 100 + Math.floor(progressOf(state) * 99);
}

/**
 * 오늘의 비행의 점수: 날아온 거리(m). 구간 수만으로는 같은 점수가 너무 많아서 랭킹이 갈리지 않는다.
 */
export function flightScore(state: RunState): number {
  return Math.max(1, Math.floor(state.z));
}

/**
 * 이 판에서 받는 앱의 코인(data.ts의 STAGE_COINS). first는 이 단계를 처음 깼는지다.
 * 끝없는 비행과 오늘의 비행은 지나온 구간마다 받고 한 판에 받는 끝이 있다.
 */
export function coinsOf(state: RunState, first: boolean): number {
  if (state.endless) return Math.min(STAGE_COINS.flightMax, segmentsOf(state) * STAGE_COINS.flightPer);
  if (state.phase === 'won') return first ? STAGE_COINS.first(state.stage) : STAGE_COINS.again(state.stage);
  return Math.floor(progressOf(state) * (STAGE_COINS.lost + 1) * 0.999);
}

/** 이 판에서 받는 별사탕. first는 이 단계를 처음 깼는지, residents는 하늘섬에 돌아온 주민의 수이고, 못 깬 판도 나아간 만큼 받는다. */
export function candyOf(state: RunState, first: boolean, residents = 0): number {
  const full = 40 + state.stage * 10;
  const base = state.endless
    ? segmentsOf(state) * 10
    : state.phase === 'won'
      ? first
        ? full
        : full / 2
      : (full / 4) * progressOf(state);
  // 주민의 별사탕은 바로 지는 것으로 모을 수 없게, 못 깬 판에서는 나아간 만큼만 준다.
  const share = state.endless ? Math.min(1, segmentsOf(state) / 3) : progressOf(state);
  return Math.round(base * (1 + state.nests.candy * NEST_STEP.candy) + residents * RESIDENT_CANDY * share);
}
