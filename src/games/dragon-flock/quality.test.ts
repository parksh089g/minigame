import { describe, expect, it } from 'vitest';
import { QUALITY, QualityWatch } from './quality';

const LAST = QUALITY.length - 1;
const run = (watch: QualityWatch, count: number, ms: number): void => {
  for (let i = 0; i < count; i += 1) watch.frame(ms);
};

describe('아기 용 비행대의 화질', () => {
  it('제때 그리면 그대로 둔다', () => {
    const watch = new QualityWatch();
    run(watch, 500, 16.7);
    expect(watch.level).toBe(0);
  });

  it('조금 밀리면 한 칸씩 내린다', () => {
    const watch = new QualityWatch();
    run(watch, 50, 40);
    expect(watch.level).toBe(1);
    run(watch, 50, 30);
    expect(watch.level).toBe(LAST);
  });

  it('내려도 나아지지 않으면 되돌리고 더 바꾸지 않는다', () => {
    const watch = new QualityWatch();
    run(watch, 100, 33.3);
    expect(watch.level).toBe(0);
    run(watch, 500, 33.3);
    expect(watch.level).toBe(0);
  });

  it('한 장에 0.3초씩 걸리는 기기에서는 두 번째 초 안에 가장 가벼운 화질로 간다', () => {
    const watch = new QualityWatch();
    run(watch, 5, 300);
    expect(watch.level).toBe(LAST);
    run(watch, 50, 300);
    expect(watch.level).toBe(LAST);
  });

  it('처음 한두 번 멈칫하거나 화면이 가려졌다 돌아온 것은 느린 것으로 보지 않는다', () => {
    const watch = new QualityWatch();
    run(watch, 2, 700);
    run(watch, 100, 16.7);
    watch.frame(60_000);
    run(watch, 100, 16.7);
    expect(watch.level).toBe(0);
  });
});
