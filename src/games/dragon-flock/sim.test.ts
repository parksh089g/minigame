import { describe, expect, it } from 'vitest';
import { playEndless, playStage } from './bot';
import { homeCost, KINDS, MAX_KIND, NEST_MAX, nestCost, NESTS, NO_NESTS, RAINBOW, RESIDENT_CANDY, RESIDENTS, STAGES } from './data';
import { applyGate, canGrow, candyOf, createRun, feedGate, flockSize, progressOf, rainbowReady, scoreOf, segmentsOf, starsOf, step, type Gate } from './sim';
import {
  buyNest,
  canBuy,
  canFix,
  createMeta,
  endlessOpen,
  fixHome,
  normalizeMeta,
  openStage,
  residentsOf,
  villageReady,
  withStars,
} from './store';

const stages = STAGES.map((_, i) => i + 1);

describe('관문', () => {
  const flock = { rock: 4, fire: 3, bolt: 2 };

  it('더하기와 곱하기는 그 갈래만 늘리고, 한 갈래의 끝을 넘지 않는다', () => {
    expect(applyGate(flock, { kind: 'fire', op: 'add', value: 5 })).toEqual({ rock: 4, fire: 8, bolt: 2 });
    expect(applyGate(flock, { kind: 'rock', op: 'mul', value: 2 })).toEqual({ rock: 8, fire: 3, bolt: 2 });
    expect(applyGate({ ...flock, bolt: MAX_KIND - 1 }, { kind: 'bolt', op: 'add', value: 9 }).bolt).toBe(MAX_KIND);
  });

  it('빨간 관문은 데려가지만, 마지막 한 마리는 남긴다', () => {
    expect(applyGate(flock, { kind: 'fire', op: 'add', value: -2 })).toEqual({ rock: 4, fire: 1, bolt: 2 });
    expect(applyGate(flock, { kind: 'fire', op: 'add', value: -9 })).toEqual({ rock: 4, fire: 0, bolt: 2 });
    expect(flockSize(applyGate({ rock: 0, fire: 3, bolt: 0 }, { kind: 'fire', op: 'add', value: -9 }))).toBe(1);
  });

  it('쏠수록 자라고, 빨간 관문은 이득으로 뒤집히고, 끝에서 멈춘다', () => {
    const gate: Gate = { op: 'add', kind: 'fire', value: -2, grow: { need: 2, cap: 5, got: 0 } };
    expect(feedGate(gate, 1)).toBe(false);
    expect(gate.value).toBe(-2);
    expect(feedGate(gate, 1)).toBe(false);
    expect(gate.value).toBe(-1);
    // 0은 건너뛴다
    expect(feedGate(gate, 2)).toBe(true);
    expect(gate.value).toBe(1);
    feedGate(gate, 999);
    expect(gate.value).toBe(5);
    expect(canGrow(gate)).toBe(false);
  });

  it('날아가며 쏘면 앞에 있는 쪽 관문이 자란다', () => {
    const run = createRun(1);
    const row = run.gates[0];
    const before = [row.left, row.right].map((gate) => gate.value);
    while (!row.passed) step(run, { target: 2.2 }, 1 / 60);
    expect(row.chosen).toBe('right');
    // 가운데에서 출발하므로 처음 몇 발은 왼쪽에도 맞는다.
    expect(row.right.value - before[1]).toBeGreaterThan(3 + row.left.value - before[0]);
  });
});

describe('선물 구름', () => {
  it('하나를 터뜨리면 그 숨결을 얻고, 나란히 온 다른 하나는 날아간다', () => {
    const run = createRun(1);
    const gifts = run.foes.filter((foe) => foe.kind === 'gift');
    expect(gifts).toHaveLength(2);
    expect(gifts[0].perk).not.toBe(gifts[1].perk);
    // 바로 앞에 갖다 놓고 왼쪽만 쏜다
    run.foes = gifts;
    run.flock = { rock: 0, fire: 0, bolt: 40 };
    for (const gift of gifts) gift.z = 10;
    for (let i = 0; i < 60; i += 1) step(run, { target: -2.3 }, 1 / 60);
    const [left] = gifts;
    if (!left.perk) throw new Error('숨결이 없다');
    expect(run.perks[left.perk]).toBe(1);
    expect(Object.values(run.perks).reduce((sum, level) => sum + level, 0)).toBe(1);
    expect(run.foes).toHaveLength(0);
  });

  it.each([
    [0, 1],
    [1, 2],
  ])('꿰뚫기 %i레벨의 숨결은 줄 선 적 가운데 %i마리를 맞힌다', (level, hits) => {
    const run = createRun(1);
    run.flock = { rock: 0, fire: 0, bolt: 1 };
    run.perks.pierce = level;
    run.cooldown.bolt = 0;
    const line = run.foes.filter((foe) => foe.kind === 'cloud').slice(0, 3);
    run.foes = line;
    run.gates = [];
    line.forEach((foe, i) => Object.assign(foe, { x: 0, z: 6 + i * 3, hp: 99 }));
    // 한 번만 쏘게 하고 다 날아갈 때까지 본다.
    step(run, { target: 0 }, 1 / 60);
    run.cooldown.bolt = 99;
    for (let i = 0; i < 30; i += 1) step(run, { target: 0 }, 1 / 60);
    expect(line.filter((foe) => foe.hp < 99)).toHaveLength(hits);
  });
});

describe('판', () => {
  it('같은 단계를 같은 손놀림으로 하면 언제나 똑같이 흘러간다', () => {
    // 난수 함수까지 든 상태라 값만 글로 옮겨 견준다.
    expect(JSON.stringify(playStage(3, 'casual'))).toBe(JSON.stringify(playStage(3, 'casual')));
  });

  it.each(stages)('%i단계는 잘 고르고 잘 피하면 깰 수 있다', (stage) => {
    const run = playStage(stage, 'keen');
    expect(run.phase).toBe('won');
    expect(starsOf(run)).toBeGreaterThanOrEqual(1);
    expect(scoreOf(run)).toBe(stage * 100);
    expect(flockSize(run.flock)).toBeGreaterThan(0);
    // 휴대폰으로 잠깐 하는 게임이라 한 판이 2분 반을 넘지 않는다.
    expect(run.t).toBeLessThan(150);
  });

  it.each([1, 2, 3])('%i단계는 잘하면 45초 안에 끝나는 짧은 판이다', (stage) => {
    expect(playStage(stage, 'keen').t).toBeLessThan(45);
  });

  it('뒤 단계에서는 용이 백 마리 넘게 불어난다', () => {
    const run = playStage(7, 'keen');
    expect(flockSize(run.flock)).toBeGreaterThan(100);
    expect(KINDS.every((kind) => run.flock[kind] <= MAX_KIND)).toBe(true);
  });

  it.each(stages.slice(2))('%i단계는 가만히 있으면 깰 수 없다', (stage) => {
    const run = playStage(stage, 'idle');
    expect(run.phase).toBe('lost');
    expect(starsOf(run)).toBe(0);
    expect(scoreOf(run)).toBeGreaterThanOrEqual((stage - 1) * 100);
    expect(scoreOf(run)).toBeLessThan(stage * 100);
    expect(progressOf(run)).toBeLessThan(1);
  });

  it('비행대는 길 밖으로 나가지 않는다', () => {
    const run = createRun(1);
    for (let i = 0; i < 120; i += 1) step(run, { target: 99 }, 1 / 60);
    expect(run.x).toBeLessThanOrEqual(3.5);
    expect(run.z).toBeGreaterThan(10);
  });

  it('세 갈래가 모두 모여야 무지개 숨결이 찬다', () => {
    const need = RAINBOW.need;
    expect(rainbowReady({ rock: need, fire: need, bolt: need })).toBe(true);
    expect(rainbowReady({ rock: 40, fire: 40, bolt: need - 1 })).toBe(false);
  });
});

describe('끝없는 비행', () => {
  it('구간이 계속 이어지고, 아무리 잘해도 언젠가는 끝난다', () => {
    const run = playEndless('keen', 1);
    expect(run.phase).toBe('lost');
    expect(run.boss).toBeNull();
    expect(segmentsOf(run)).toBeGreaterThan(STAGES[0].waves.length);
    expect(run.gates.length).toBeGreaterThan(segmentsOf(run));
    expect(progressOf(run)).toBeLessThan(1);
    expect(candyOf(run, false)).toBe(segmentsOf(run) * 10);
  });

  it('용 마을을 다 올리면 더 멀리 간다', () => {
    const full = { rock: NEST_MAX, fire: NEST_MAX, bolt: NEST_MAX, hatch: NEST_MAX, candy: NEST_MAX };
    const total = (nests: typeof full): number => [1, 2, 3].reduce((sum, seed) => sum + segmentsOf(playEndless('casual', seed, 900, nests)), 0);
    expect(total(full)).toBeGreaterThan(total({ ...NO_NESTS }));
  });
});

describe('용 마을', () => {
  it('출발하는 용과 방패, 받는 별사탕이 레벨만큼 늘어난다', () => {
    const plain = createRun(1);
    const strong = createRun(1, { rock: 2, fire: 0, bolt: 0, hatch: 3, candy: 5 });
    expect(flockSize(strong.flock)).toBe(flockSize(plain.flock) + 3);
    expect(strong.shield).toBeGreaterThanOrEqual(plain.shield + 2);
    plain.phase = 'won';
    strong.phase = 'won';
    expect([candyOf(plain, true), candyOf(plain, false), candyOf(strong, true)]).toEqual([50, 25, 75]);
  });

  it('별사탕이 모자라거나 다 올린 건물은 살 수 없고, 사면 값만큼 줄어든다', () => {
    const poor = { ...createMeta(), candy: nestCost(1) - 1 };
    expect(buyNest(poor, 'fire')).toBe(poor);
    const bought = buyNest({ ...createMeta(), candy: nestCost(1) + 5 }, 'fire');
    expect(bought.candy).toBe(5);
    expect(bought.nests.fire).toBe(1);
    const full = { ...createMeta(), candy: 9999, nests: { rock: 5, fire: 5, bolt: 5, hatch: 5, candy: 5 } };
    expect(NESTS.some((nest) => canBuy(full, nest))).toBe(false);
  });
});

describe('하늘섬', () => {
  it('깬 단계의 섬에서만 집을 고칠 수 있고, 고치면 값만큼 줄고 주민이 돌아온다', () => {
    const covered = { ...createMeta(), candy: 999 };
    expect(canFix(covered, 0)).toBe(false);
    const open = withStars({ ...covered, candy: homeCost(0) }, 1, 1);
    expect(canFix(open, 1)).toBe(false);
    const fixed = fixHome(open, 0);
    expect([fixed.candy, fixed.homes[0], residentsOf(fixed)]).toEqual([0, 1, 1]);
    // 이미 고친 집은 다시 고치지 않는다.
    expect(fixHome({ ...fixed, candy: 999 }, 0).candy).toBe(999);
  });

  it('고칠 집만 있어도 허브가 알린다', () => {
    const meta = withStars({ ...createMeta(), candy: homeCost(0) }, 1, 1);
    expect(villageReady({ ...meta, stars: createMeta().stars })).toBe(false);
    expect(villageReady(meta)).toBe(true);
    expect(villageReady(fixHome(meta, 0))).toBe(false);
  });

  it('주민은 판마다 별사탕을 더해 주지만, 바로 진 판에서는 주지 않는다', () => {
    const run = createRun(1);
    expect(candyOf(run, false, 8)).toBe(0);
    run.phase = 'won';
    expect(candyOf(run, false, 2) - candyOf(run, false)).toBe(2 * RESIDENT_CANDY);
  });

  it('단계마다 주민이 한 명씩 있다', () => {
    expect(RESIDENTS).toHaveLength(STAGES.length);
    expect(new Set(RESIDENTS.map(({ name }) => name)).size).toBe(STAGES.length);
  });

  it('저장을 읽을 때 먹구름이 덮인 섬의 집은 고치지 않은 것으로 본다', () => {
    const meta = normalizeMeta({ stars: [3, 1], homes: [1, 0, 1], seen: 9 });
    expect(meta.homes).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    expect(meta.seen).toBe(2);
  });
});

describe('저장', () => {
  it('별만 있던 예전 저장도 그대로 읽고, 넘치는 값은 잘라 낸다', () => {
    expect(normalizeMeta({ stars: [3, 2] })).toEqual({ ...createMeta(), stars: [3, 2, 0, 0, 0, 0, 0, 0] });
    const odd = normalizeMeta({ stars: [], candy: -5, endless: '9', nests: { rock: 99, fire: 2.7, bolt: null } });
    expect(odd).toEqual({ ...createMeta(), nests: { rock: 5, fire: 2, bolt: 0, hatch: 0, candy: 0 } });
  });

  it('4단계를 깨면 끝없는 비행이 열린다', () => {
    expect(endlessOpen(normalizeMeta({ stars: [1, 1, 1] }))).toBe(false);
    expect(endlessOpen(normalizeMeta({ stars: [1, 1, 1, 1] }))).toBe(true);
  });

  it('깬 다음 단계까지만 열리고, 별은 더 많이 받았을 때만 바뀐다', () => {
    let meta = createMeta();
    expect(openStage(meta)).toBe(1);
    expect(withStars(meta, 2, 3)).toEqual(meta);
    meta = withStars(meta, 1, 2);
    expect(openStage(meta)).toBe(2);
    expect(withStars(meta, 1, 1).stars[0]).toBe(2);
    expect(withStars(meta, 1, 3).stars[0]).toBe(3);
  });

  it('마지막 단계까지 깨도 없는 단계는 열리지 않는다', () => {
    expect(openStage({ ...createMeta(), stars: STAGES.map(() => 3) })).toBe(STAGES.length);
  });

  it('망가진 값은 처음 상태나 맞는 데까지만 읽는다', () => {
    expect(normalizeMeta(undefined)).toEqual(createMeta());
    expect(normalizeMeta({ stars: 'x' })).toEqual(createMeta());
    expect(normalizeMeta({ stars: [9, 1.5, 0, 3] }).stars.slice(0, 4)).toEqual([3, 1, 0, 0]);
    expect(normalizeMeta({ stars: [Number.NaN, 2] })).toEqual(createMeta());
  });
});
