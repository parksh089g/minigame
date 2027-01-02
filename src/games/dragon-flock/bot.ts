/**
 * 자동 플레이. 단계가 풀리는지, 되는대로 하면 어디서 막히는지를 숫자로 확인한다.
 * keen은 다음에 올 것을 보고 관문을 고르고 벼락과 돌섬을 피하고, casual은 큰 수만 보고 고르며 늦게 피하고,
 * idle은 가운데에 가만히 있는다.
 */
import { EDGE, FLY_SPEED, KINDS, PERK_MAX, RAINBOW, STRIKE, WAVE_COUNTER, WEAPON, WISP_MOVE, type Flock, type NestLevels } from './data';
import { applyGate, canGrow, createEndless, createRun, flockHalfWidth, flockSize, seeded, step, type Gate, type GateRow, type RunState, type Side } from './sim';

export type BotStyle = 'keen' | 'casual' | 'idle';

const STEP = 1 / 60;

function worth(flock: Flock, row: GateRow): number {
  const counter = WAVE_COUNTER[row.next];
  let value = 0;
  for (const kind of KINDS) value += flock[kind] * (kind === counter ? 1.25 : 1) * (WEAPON[kind].damage / WEAPON[kind].every > 1.5 ? 1.1 : 0.95);
  // 무지개 숨결은 세 갈래를 고루 모아야 나온다.
  const low = Math.min(...KINDS.map((kind) => Math.min(RAINBOW.need, flock[kind])));
  return value + low * 1.4;
}

/** 지금부터 관문에 닿을 때까지 한쪽만 쏘면 어디까지 자랄지 어림한다. */
function grown(state: RunState, gate: Gate, ahead: number): Gate {
  if (!canGrow(gate)) return gate;
  let damage = 0;
  for (const kind of KINDS) {
    const time = Math.min(ahead, WEAPON[kind].range) / FLY_SPEED;
    damage += ((state.flock[kind] * WEAPON[kind].damage) / WEAPON[kind].every) * (kind === 'fire' ? 1.1 : 0.9) * time;
  }
  return { ...gate, value: Math.min(gate.grow.cap, gate.value + Math.floor(damage / gate.grow.need)) };
}

function pickSide(state: RunState, row: GateRow, style: BotStyle): Side {
  if (style === 'casual') {
    return flockSize(applyGate(state.flock, row.left)) >= flockSize(applyGate(state.flock, row.right)) ? 'left' : 'right';
  }
  const ahead = row.z - state.z;
  const left = applyGate(state.flock, grown(state, row.left, ahead));
  const right = applyGate(state.flock, grown(state, row.right, ahead));
  return worth(left, row) >= worth(right, row) ? 'left' : 'right';
}

/** 이번에 가려는 가로 자리 */
export function botTarget(state: RunState, style: BotStyle): number {
  if (style === 'idle') return 0;
  const row = state.gates.find((item) => !item.passed);
  // 잘하는 사람은 앞이 비면 일찍부터 한쪽 관문을 쏘아 키운다.
  const busy = state.foes.some((foe) => foe.z > state.z && foe.z < state.z + 12 && foe.kind !== 'egg');
  if (row && row.z - state.z < (style === 'keen' && !busy ? 32 : 14)) return pickSide(state, row, style) === 'left' ? -1.8 : 1.8;

  const half = flockHalfWidth(flockSize(state.flock));
  const look = style === 'keen' ? FLY_SPEED * STRIKE.warn : FLY_SPEED * 0.55;
  // 아래의 셈은 24보다 가까운 적만 본다.
  const near = state.foes.filter((foe) => foe.z < state.z + 24);
  let best = state.x;
  let bestCost = Infinity;
  const prey = state.boss ? state.boss.x : null;
  for (let x = -EDGE; x <= EDGE + 0.01; x += 0.5) {
    let cost = Math.abs(x - state.x) * 0.25;
    for (const strike of state.strikes) {
      if (strike.wait === Infinity) continue;
      if (Math.abs(strike.z - state.z) < look + 1 && Math.abs(strike.x - x) < STRIKE.radius + half * 0.6 + 0.2) cost += 20;
    }
    for (const foe of near) {
      const ahead = foe.z - state.z;
      if (ahead < -1) continue;
      if (foe.kind === 'stone' && ahead < look * 1.6 && Math.abs(foe.x - x) < half * 0.8 + foe.radius + 0.1) cost += 6 + foe.hp * 0.1;
      // 얼음벽은 피할 틈이 없으니 가장 약한 덩이를 노린다.
      if (foe.kind === 'ice' && ahead < 20 && Math.abs(foe.x - x) < half * 0.8 + foe.radius) cost += foe.hp / Math.max(1, foe.max) + (ahead < look ? 1.5 : 0);
      // 도깨비불은 달려들기 전에 비켜 둔다.
      if (foe.kind === 'wisp' && ahead < WISP_MOVE.reach + 3 && Math.abs(foe.x - x) < half * 0.8 + foe.radius + 0.3) cost += style === 'keen' ? 2.5 : 1;
      if (foe.kind === 'twister' && ahead < look && Math.abs(foe.x - x) < half * 0.8 + foe.radius + 0.2) cost += 1.5;
      if (foe.kind === 'egg' && ahead < 24) cost += Math.min(3, Math.abs(foe.x - x)) * (style === 'keen' ? 0.9 : 0.3);
      if (foe.kind === 'gift' && ahead < 24 && foe.perk && state.perks[foe.perk] < PERK_MAX) {
        // 둘 가운데 가까운 쪽 하나만 노린다.
        if (Math.sign(foe.x) === (state.x < 0 ? -1 : 1)) cost += Math.min(3, Math.abs(foe.x - x)) * (style === 'keen' ? 0.8 : 0.3);
      }
      if (foe.kind === 'cloud' && ahead < 14) cost += Math.min(3, Math.abs(foe.x - x)) * 0.12;
    }
    if (prey !== null) cost += Math.abs(prey - x) * 0.5;
    if (cost < bestCost) {
      bestCost = cost;
      best = x;
    }
  }
  return best;
}

/** seed를 바꾸면 손이 조금씩 다르게 흔들린다. 같은 단계를 여러 사람이 하는 셈이다. */
export function playStage(stage: number, style: BotStyle, seed = 1, limit = 240, nests?: NestLevels): RunState {
  return play(createRun(stage, nests), style, seed, limit);
}

/** 끝없는 비행을 지칠 때까지 한다. */
export function playEndless(style: BotStyle, seed = 1, limit = 900, nests?: NestLevels): RunState {
  return play(createEndless(seed, nests), style, seed, limit);
}

function play(state: RunState, style: BotStyle, seed: number, limit: number): RunState {
  const hand = seeded(seed);
  const shake = style === 'keen' ? 0.35 : style === 'casual' ? 1.1 : 0;
  let target = 0;
  // 사람은 한 프레임마다 마음을 바꾸지 못한다.
  const react = style === 'keen' ? 6 : 16;
  for (let i = 0; i < limit / STEP && (state.phase === 'fly' || state.phase === 'boss'); i += 1) {
    if (i % react === 0) target = botTarget(state, style) + (hand() * 2 - 1) * shake;
    step(state, { target }, STEP);
  }
  return state;
}
