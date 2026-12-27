import { describe, expect, it } from 'vitest';
import { playStage } from './bot';
import { MAX_KIND, RAINBOW, STAGES } from './data';
import { applyGate, createRun, flockSize, progressOf, rainbowReady, scoreOf, starsOf, step } from './sim';
import { createMeta, normalizeMeta, openStage, withStars } from './store';

const stages = STAGES.map((_, i) => i + 1);

describe('관문', () => {
  const flock = { rock: 4, fire: 3, bolt: 2 };

  it('더하기와 곱하기는 그 갈래만 늘리고, 한 갈래의 끝을 넘지 않는다', () => {
    expect(applyGate(flock, { kind: 'fire', op: 'add', value: 5 })).toEqual({ rock: 4, fire: 8, bolt: 2 });
    expect(applyGate(flock, { kind: 'rock', op: 'mul', value: 2 })).toEqual({ rock: 8, fire: 3, bolt: 2 });
    expect(applyGate({ ...flock, bolt: 39 }, { kind: 'bolt', op: 'add', value: 9 }).bolt).toBe(MAX_KIND);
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

describe('저장', () => {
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
    expect(openStage({ stars: STAGES.map(() => 3) })).toBe(STAGES.length);
  });

  it('망가진 값은 처음 상태나 맞는 데까지만 읽는다', () => {
    expect(normalizeMeta(undefined)).toEqual(createMeta());
    expect(normalizeMeta({ stars: 'x' })).toEqual(createMeta());
    expect(normalizeMeta({ stars: [9, 1.5, 0, 3] }).stars.slice(0, 4)).toEqual([3, 1, 0, 0]);
    expect(normalizeMeta({ stars: [Number.NaN, 2] })).toEqual(createMeta());
  });
});
