import { describe, expect, it } from 'vitest';
import { playEndless, playStage } from './bot';
import { BOSS, DAILY_NEST_LEVEL, LAVA_LANES, NEST_MORE_FROST, WEAK, ENDLESS_LEG, ENDLESS_WAVES, endlessRegion, homeCost, KINDS, MAX_KIND, NEST_MAX, NEST_MORE, nestCost, NESTS, NO_NESTS, RAINBOW, RESIDENT_CANDY, RESIDENTS, REGION_SIZE, REGIONS, regionOf, STAGES, WAVE_COUNTER } from './data';
import { applyGate, canGrow, candyOf, coinsOf, createDaily, createEndless, createRun, endlessWave, feedGate, flightScore, flockSize, progressOf, rainbowReady, scoreOf, segmentsOf, starsOf, step, type Gate, type RunState } from './sim';
import {
  buyNest,
  canBuy,
  dailyOn,
  canFix,
  createMeta,
  endlessOpen,
  fixHome,
  helpResident,
  nestMax,
  normalizeMeta,
  openStage,
  residentsOf,
  villageReady,
  withDaily,
  withStars,
} from './store';
import { botTarget } from './bot';
import { canHelp, createRequests, normalizeRequests, pickResidents, REQUEST, requestsOn } from './requests';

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

describe('서리 하늘', () => {
  /** 9단계의 길을 비우고 한 갈래의 용만 남긴다. */
  const alone = (kind: 'rock' | 'fire' | 'bolt', count: number): RunState => {
    const run = createRun(9);
    run.flock = { rock: 0, fire: 0, bolt: 0, [kind]: count };
    run.gates = [];
    run.shield = 0;
    return run;
  };

  it('지역마다 단계가 여덟이고, 마지막 단계에만 큰 대장이 온다', () => {
    expect(STAGES).toHaveLength(REGIONS.length * REGION_SIZE);
    expect(STAGES.map(({ boss }) => boss.king)).toEqual(STAGES.map((_, i) => (i + 1) % REGION_SIZE === 0));
    expect([1, 8, 9, 16, 17, 24].map(regionOf)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('얼음벽은 길을 다 막아서, 어디로 가도 부딪히거나 깨야 지나간다', () => {
    for (const target of [-3.5, -1.7, 0, 1.7, 3.5]) {
      const run = alone('bolt', 20);
      const first = Math.min(...run.foes.filter((foe) => foe.kind === 'ice').map((foe) => foe.z));
      run.foes = run.foes.filter((foe) => foe.kind === 'ice' && foe.z === first);
      expect(run.foes).toHaveLength(5);
      for (const foe of run.foes) foe.hp = 9999;
      run.x = target;
      while (run.z < first + 2) {
        // 쏘지 않고 지나가 본다.
        run.cooldown.bolt = 99;
        step(run, { target }, 1 / 60);
      }
      expect(flockSize(run.flock), `x ${target}`).toBeLessThan(20);
    }
  });

  it.each([
    ['ice', 'rock'],
    ['twisters', 'fire'],
  ] as const)('%s에는 %s 용이 다른 갈래보다 강하다', (wave, kind) => {
    expect(WAVE_COUNTER[wave]).toBe(kind);
    const foeKind = wave === 'ice' ? 'ice' : 'twister';
    const left = (by: 'rock' | 'fire' | 'bolt'): number => {
      const run = alone(by, 12);
      const foe = createRun(11).foes.find((one) => one.kind === foeKind);
      if (!foe) throw new Error('적이 없다');
      Object.assign(foe, { x: 0, home: 0, z: 14, hp: 500, max: 500 });
      run.foes = [foe];
      for (let i = 0; i < 90; i += 1) {
        foe.z = run.z + 12;
        step(run, { target: 0 }, 1 / 60);
      }
      return foe.hp;
    };
    const others = (['rock', 'fire', 'bolt'] as const).filter((one) => one !== kind).map(left);
    expect(left(kind)).toBeLessThan(Math.min(...others));
  });

  it('회오리는 좌우로 흔들리며 다가온다', () => {
    const run = createRun(11);
    run.gates = [];
    const foe = run.foes.find((one) => one.kind === 'twister');
    if (!foe) throw new Error('회오리가 없다');
    run.foes = [foe];
    run.flock = { rock: 0, fire: 0, bolt: 1 };
    Object.assign(foe, { z: 25, home: 0, hp: 9999 });
    const xs: number[] = [];
    for (let i = 0; i < 120; i += 1) {
      run.cooldown.bolt = 99;
      step(run, { target: 3.5 }, 1 / 60);
      xs.push(foe.x);
    }
    expect(foe.z).toBeLessThan(25);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
  });

  it('서리 고래는 멀리 있을 때만 얼음벽을 세운다', () => {
    /** 대장이 그만큼 다가온 때(초)에 멈춰 세우고 10초 동안 본다. */
    const walls = (at: number): number => {
      const run = createRun(16);
      run.foes = [];
      run.gates = [];
      while (run.phase === 'fly') {
        run.foes = [];
        run.flock = { rock: 50, fire: 50, bolt: 50 };
        step(run, { target: 0 }, 1 / 60);
      }
      const boss = run.boss;
      if (!boss) throw new Error('대장이 없다');
      let seen = 0;
      for (let i = 0; i < 600; i += 1) {
        boss.t = at;
        boss.hp = boss.max;
        run.flock = { rock: 50, fire: 50, bolt: 50 };
        step(run, { target: 0 }, 1 / 60);
        seen += run.events.filter((event) => event.type === 'wall').length;
      }
      return seen;
    };
    expect(walls(0)).toBeGreaterThan(0);
    expect(walls(BOSS.approach)).toBe(0);
  });
});

describe('노을 화산', () => {
  /** 17단계의 길을 비우고 한 갈래의 용만 남긴다. */
  const alone = (kind: 'rock' | 'fire' | 'bolt', count: number): RunState => {
    const run = createRun(17);
    run.flock = { rock: 0, fire: 0, bolt: 0, [kind]: count };
    run.gates = [];
    run.shield = 0;
    run.foes = [];
    run.strikes = [];
    return run;
  };

  it('도깨비불은 가까워지면 비행대 쪽으로 달려들고, 번개 용에 약하다', () => {
    const run = alone('fire', 1);
    run.x = 3;
    run.foes.push({ id: 999, kind: 'wisp', x: -1, z: run.z + 12, hp: 1e6, max: 1e6, radius: 0.6, awake: true, home: -1 });
    const start = { x: -1, z: run.z + 12 };
    for (let i = 0; i < 30; i += 1) step(run, { target: 3 }, 1 / 60);
    const wisp = run.foes.find((foe) => foe.id === 999);
    expect(wisp?.x).toBeGreaterThan(start.x + 0.5);
    // 0.5초 동안 그냥 떠 있을 때보다 훨씬 빨리 다가온다.
    expect(start.z - (wisp?.z ?? start.z)).toBeGreaterThan(2);
    expect(WEAK.wisp).toEqual({ kind: 'bolt', times: expect.any(Number) });
    expect(WAVE_COUNTER.wisps).toBe('bolt');
  });

  it('용암 분수는 한 줄에 세 자리 가운데 두 곳만 솟아서, 남은 자리로 빠져나갈 수 있다', () => {
    const run = createRun(19);
    const rows = new Map<number, number[]>();
    for (const strike of run.strikes) rows.set(strike.z, [...(rows.get(strike.z) ?? []), strike.x]);
    const lava = [...rows.values()].filter((xs) => xs.length === 2);
    expect(lava.length).toBeGreaterThanOrEqual(6);
    for (const xs of lava) expect(LAVA_LANES.filter((x) => !xs.includes(x))).toHaveLength(1);
  });

  it('마지막 대장 용암 거북은 용암 분수를 솟게 하고, 지금 자리에서 먼 곳을 비워 둔다', () => {
    const run = createRun(24);
    run.foes = [];
    run.gates = [];
    run.strikes = [];
    while (run.phase === 'fly') {
      run.foes = [];
      run.strikes = [];
      run.flock = { rock: 80, fire: 80, bolt: 80 };
      step(run, { target: -3 }, 1 / 60);
    }
    let rows = 0;
    for (let i = 0; i < 600 && run.phase === 'boss'; i += 1) {
      if (run.boss) run.boss.hp = run.boss.max;
      run.flock = { rock: 80, fire: 80, bolt: 80 };
      step(run, { target: -3 }, 1 / 60);
      const warned = run.events.filter((event) => event.type === 'warn');
      if (run.events.some((event) => event.type === 'wall')) {
        rows += 1;
        // 왼쪽 끝에 있으니 오른쪽 끝이 비어 있다.
        expect(warned.map((event) => event.x).sort((a, b) => a - b)).toEqual([LAVA_LANES[0], LAVA_LANES[1]]);
      }
    }
    expect(rows).toBeGreaterThan(0);
  });

  it('둘째 지역까지 다 깨면 둥지를 10레벨까지 올릴 수 있고, 섬의 집값은 지역마다 오른다', () => {
    const seven = { rock: 7, fire: 7, bolt: 7, hatch: 7, candy: 7 };
    const meta = { ...createMeta(), candy: 99_999, nests: seven, stars: STAGES.map((_, i) => (i < REGION_SIZE * 2 - 1 ? 3 : 0)) };
    expect(canBuy(meta, 'fire')).toBe(false);
    const after = withStars(meta, REGION_SIZE * 2, 1);
    expect(nestMax(after)).toBe(NEST_MAX + NEST_MORE + NEST_MORE_FROST);
    expect(nestMax(after)).toBe(10);
    expect(canBuy(after, 'fire')).toBe(true);
    const ten = createRun(1, { rock: 10, fire: 10, bolt: 10, hatch: 10, candy: 10 });
    expect(flockSize(ten.flock)).toBe(flockSize(createRun(1).flock) + 10);
    expect(homeCost(REGION_SIZE * 2)).toBeGreaterThan(homeCost(REGION_SIZE * 2 - 1));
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

describe('끝없는 비행의 지역', () => {
  it('몇 구간마다 다음 지역의 하늘로 넘어가고, 그 지역의 무리가 나온다', () => {
    const waves = Array.from({ length: ENDLESS_LEG * ENDLESS_WAVES.length }, (_, i) => endlessWave(ENDLESS_WAVES, i));
    expect(waves.slice(0, ENDLESS_LEG).every((wave) => ENDLESS_WAVES[0].includes(wave))).toBe(true);
    // 서리 하늘에서는 얼음벽과 회오리가 나온다.
    const frost = waves.slice(ENDLESS_LEG, ENDLESS_LEG * 2);
    expect(frost).toContain('ice');
    expect(frost).toContain('twisters');
    expect([endlessRegion(0), endlessRegion(ENDLESS_LEG), endlessRegion(ENDLESS_LEG * ENDLESS_WAVES.length)]).toEqual([0, 1, 0]);
    // 실제로 날아도 그 무리가 놓인다.
    const run = createEndless(7);
    expect(run.gates.map((row) => row.next)).toEqual(waves.slice(0, run.gates.length));
  });

  it('잘 날면 서리 하늘에 닿아 얼음벽을 만난다', () => {
    const run = playEndless('keen', 2);
    expect(segmentsOf(run)).toBeGreaterThan(ENDLESS_LEG + 1);
    expect(run.gates.some((row) => row.next === 'ice')).toBe(true);
  });

  it('지역을 한 바퀴 돌면 무리의 차례가 밀린다', () => {
    const lap = ENDLESS_LEG * ENDLESS_WAVES.length;
    expect(endlessWave(ENDLESS_WAVES, lap)).toBe(ENDLESS_WAVES[0][1]);
    expect(endlessWave(ENDLESS_WAVES, 0)).toBe(ENDLESS_WAVES[0][0]);
  });
});

describe('오늘의 비행', () => {
  it('같은 날에는 누구나 같은 길과 같은 강화로 날고, 날이 바뀌면 길이 바뀐다', () => {
    const a = createDaily(20_820, 5);
    const b = createDaily(20_820, 0);
    const where = (run: RunState): string => JSON.stringify(run.foes.map((foe) => [foe.kind, foe.x, foe.z]));
    expect(where(a)).toBe(where(b));
    expect(a.flock).toEqual(b.flock);
    expect(a.nests.rock).toBe(DAILY_NEST_LEVEL);
    expect(a.daily).toBe(20_820);
    expect(where(createDaily(20_821))).not.toBe(where(a));
  });

  it('같은 손놀림이면 같은 거리에서 끝나고, 점수는 날아온 거리다', () => {
    const fly = (): RunState => {
      const run = createDaily(20_820);
      for (let i = 0; i < 900 * 60 && run.phase === 'fly'; i += 1) step(run, { target: i % 6 === 0 ? botTarget(run, 'keen') : run.x }, 1 / 60);
      return run;
    };
    const first = fly();
    expect(first.phase).toBe('lost');
    expect(flightScore(first)).toBe(flightScore(fly()));
    expect(flightScore(first)).toBe(Math.floor(first.z));
    // 구간 수보다 훨씬 잘게 갈려서 랭킹에서 순위가 나뉜다.
    expect(flightScore(first)).toBeGreaterThan(segmentsOf(first) * 50);
  });

  it('기록은 그날의 가장 먼 거리와 판 수이고, 날이 바뀌면 새로 센다', () => {
    let meta = withDaily(createMeta(), 100, 420);
    meta = withDaily(meta, 100, 300);
    expect(dailyOn(meta, 100)).toEqual({ day: 100, best: 420, plays: 2 });
    expect(dailyOn(meta, 101)).toEqual({ day: 101, best: 0, plays: 0 });
    expect(withDaily(meta, 101, 50).daily).toEqual({ day: 101, best: 50, plays: 1 });
    expect(normalizeMeta(JSON.parse(JSON.stringify(meta))).daily).toEqual(meta.daily);
    expect(normalizeMeta({ daily: { day: -1, best: 9 } }).daily).toEqual(createMeta().daily);
  });
});

describe('코인', () => {
  it('처음 깬 단계는 단계마다 5코인, 다시 깨면 5~10코인이다', () => {
    const won = (stage: number): RunState => ({ ...createRun(stage), phase: 'won' });
    expect(coinsOf(won(16), true)).toBe(80);
    expect(coinsOf(won(1), false)).toBe(5);
    expect(coinsOf(won(16), false)).toBeLessThanOrEqual(10);
    for (const stage of stages) {
      expect(coinsOf(won(stage), false)).toBeGreaterThanOrEqual(5);
      expect(coinsOf(won(stage), false)).toBeLessThanOrEqual(10);
    }
  });

  it('못 깬 판은 뒤 단계여도 몇 코인뿐이다', () => {
    const lost = playStage(16, 'idle');
    expect(lost.phase).toBe('lost');
    expect(coinsOf(lost, false)).toBeLessThanOrEqual(3);
    expect(coinsOf(createRun(16), false)).toBe(0);
  });

  it('끝없는 비행은 구간마다 2코인이고 한 판에 20까지다', () => {
    const run = playEndless('keen', 1);
    expect(coinsOf(run, false)).toBe(Math.min(20, segmentsOf(run) * 2));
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

  it('첫 지역을 다 깨면 건물을 더 높이 올릴 수 있다', () => {
    const full = { rock: NEST_MAX, fire: NEST_MAX, bolt: NEST_MAX, hatch: NEST_MAX, candy: NEST_MAX };
    const before = { ...createMeta(), candy: 9999, nests: full, stars: STAGES.map((_, i) => (i < REGION_SIZE - 1 ? 3 : 0)) };
    expect([nestMax(before), canBuy(before, 'fire')]).toEqual([NEST_MAX, false]);
    const after = withStars(before, REGION_SIZE, 1);
    expect([nestMax(after), canBuy(after, 'fire')]).toEqual([NEST_MAX + NEST_MORE, true]);
    // 다시 읽어도 올린 것이 깎이지 않는다.
    const raised = buyNest(buyNest(after, 'fire'), 'fire');
    expect(normalizeMeta(raised).nests.fire).toBe(NEST_MAX + NEST_MORE);
    expect(canBuy(raised, 'fire')).toBe(false);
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
    expect(meta.homes).toEqual(STAGES.map((_, i) => (i === 0 ? 1 : 0)));
    expect(meta.seen).toBe(2);
  });
});

describe('저장', () => {
  it('별만 있던 예전 저장도 그대로 읽고, 넘치는 값은 잘라 낸다', () => {
    expect(normalizeMeta({ stars: [3, 2] })).toEqual({ ...createMeta(), stars: STAGES.map((_, i) => [3, 2][i] ?? 0) });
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

describe('주민의 부탁', () => {
  const homes = (count: number): number[] => STAGES.map((_, i) => (i < count ? 1 : 0));

  it('날마다 돌아온 주민 가운데 셋이 부탁하고, 같은 날에는 늘 같다', () => {
    const list = requestsOn(createRequests(), homes(10), 500);
    expect(list).toHaveLength(REQUEST.perDay);
    expect(new Set(list.map((item) => item.resident)).size).toBe(REQUEST.perDay);
    expect(list.every((item) => item.resident < 10 && !item.done && item.candy >= 30)).toBe(true);
    expect(requestsOn(createRequests(), homes(10), 500)).toEqual(list);
    const days = new Set([500, 501, 502, 503, 504].map((day) => JSON.stringify(pickResidents(homes(10), day))));
    expect(days.size).toBeGreaterThan(1);
    expect(requestsOn(createRequests(), homes(0), 500)).toEqual([]);
    expect(requestsOn(createRequests(), homes(2), 500)).toHaveLength(2);
  });

  it('들어주면 별사탕을 내고 코인을 받고, 다 들어주면 덤을 받는다. 같은 부탁은 두 번 들어줄 수 없다', () => {
    const day = 700;
    let meta = { ...createMeta(), stars: STAGES.map(() => 1), homes: homes(24), candy: 1000 };
    const list = requestsOn(meta.requests, meta.homes, day);
    let coins = 0;
    list.forEach((ask, index) => {
      const result = helpResident(meta, day, ask.resident);
      expect(result.meta.candy).toBe(meta.candy - ask.candy);
      expect(result.coins).toBe(REQUEST.coins + (index === list.length - 1 ? REQUEST.bonus : 0));
      expect(result.all).toBe(index === list.length - 1);
      meta = result.meta;
      coins += result.coins;
      expect(helpResident(meta, day, ask.resident).coins).toBe(0);
    });
    expect(coins).toBe(REQUEST.coins * REQUEST.perDay + REQUEST.bonus);
    expect(canHelp(meta.requests, meta.homes, meta.candy, day)).toBe(false);
    // 다음 날에는 새 부탁이 온다.
    expect(canHelp(meta.requests, meta.homes, meta.candy, day + 1)).toBe(true);
    expect(normalizeMeta(JSON.parse(JSON.stringify(meta))).requests).toEqual(meta.requests);
  });

  it('별사탕이 모자라면 들어줄 수 없고, 그날 주민이 늘어도 그날의 부탁은 바뀌지 않는다', () => {
    const day = 900;
    const poor = { ...createMeta(), stars: STAGES.map(() => 1), homes: homes(3), candy: 10 };
    const ask = requestsOn(poor.requests, poor.homes, day)[0];
    expect(helpResident(poor, day, ask.resident).coins).toBe(0);
    const rich = helpResident({ ...poor, candy: 500 }, day, ask.resident).meta;
    const before = requestsOn(rich.requests, rich.homes, day).map((item) => item.resident);
    const more = { ...rich, homes: homes(24) };
    expect(requestsOn(more.requests, more.homes, day).map((item) => item.resident)).toEqual(before);
    expect(normalizeRequests({ day: 900, residents: [1, 1, 99, -1, 2], done: [2, 5] })).toEqual({ day: 900, residents: [1, 2], done: [2] });
    expect(normalizeRequests('x')).toEqual(createRequests());
  });
});
