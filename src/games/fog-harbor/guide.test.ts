import { describe, expect, it } from 'vitest';
import { GUIDE_GIFT, GUIDE_STEPS, WORK_SLOTS } from './data';
import { guideLine, HANDBOOK, passGuide, skipGuide, syncGuide } from './guide';
import { advance, autoAssign, build, createVillage, harvest, idle, normalizeVillage, openSlots, weatherOf, type Village } from './rules';
import { rankDayOf } from '../../online/protocol';

const START = Date.UTC(2027, 0, 1, 3);

/** 길잡이가 짚는 대로만 하는 사람. 짚는 것이 없으면 기다린다. 한 걸음은 1초다. */
function follow(village: Village, seconds: number): { seen: string[]; now: number } {
  const seen: string[] = [];
  let now = START;
  for (let step = 0; step < seconds && village.guide !== 'done'; step += 1) {
    now += 1000;
    advance(village, 1, now);
    syncGuide(village);
    const line = guideLine(village);
    if (!line) continue;
    if (seen.at(-1) !== line.id) seen.push(line.id);
    if (line.next) passGuide(village, line.id);
    else if (line.spot?.kind === 'plot') expect(build(village, line.spot.id), `${line.id}: 짚은 건물은 바로 지을 수 있다`).toBe(true);
    else if (line.spot?.name === 'collect') {
      for (const resource of ['wood', 'fish'] as const) if (harvest(village, resource) > 0) passGuide(village, 'collect');
    } else if (line.spot?.name === 'people') autoAssign(village, weatherOf(village, rankDayOf(now)));
    else if (line.spot?.name === 'dock') village.voyage.cleared.push('1:5:0.5');
  }
  return { seen, now };
}

describe('초반 길잡이', () => {
  it('새 마을에서 첫 걸음은 벌목장이고, 짓기 시작하면 바로 어부집으로 넘어간다', () => {
    const village = createVillage(START);
    expect(guideLine(village)).toMatchObject({ id: 'lumber', spot: { kind: 'plot', id: 'lumber' }, mark: 'build' });
    build(village, 'lumber');
    expect(syncGuide(village)).toBe(true);
    expect(guideLine(village)).toMatchObject({ id: 'fisher', spot: { kind: 'plot', id: 'fisher' } });
    expect(village.works).toHaveLength(1);
    expect(WORK_SLOTS).toBeGreaterThan(1);
  });

  it('짚는 대로만 해도 5분 안에 등대 2레벨과 기름집에 닿아 선물을 받는다', () => {
    const village = createVillage(START);
    const shells = village.shells;
    const { seen } = follow(village, 300);
    expect(seen.slice(0, 5)).toEqual(['lumber', 'fisher', 'collect', 'light', 'oil']);
    expect(seen).toContain('gift');
    expect(village.shells).toBe(shells + GUIDE_GIFT);
    expect(village.levels.light).toBeGreaterThanOrEqual(2);
  });

  it('길잡이 다음에는 등대가 3레벨이 될 때까지 말없이 기다렸다가 선착장과 첫 항해를 짚는다', () => {
    const village = createVillage(START);
    village.guide = 'dock';
    expect(guideLine(village)).toBeNull();
    village.levels.light = 3;
    village.stock = { wood: 900, fish: 900, stone: 900, oil: 900 };
    expect(guideLine(village)).toMatchObject({ spot: { kind: 'plot', id: 'dock' } });
    follow(village, 120);
    expect(village.guide).toBe('done');
  });

  it('자원이 모자라면 몇 개가 더 있어야 하는지 말하고, 쌓인 것이 있을 때만 거두기를 짚는다', () => {
    const village = createVillage(START);
    village.stock.wood = 0;
    expect(guideLine(village)).toMatchObject({ spot: null });
    expect(guideLine(village)?.text).toContain('나무 20개만 더');
    village.piles.wood = 9;
    expect(guideLine(village)?.spot).toEqual({ kind: 'button', name: 'collect' });
  });

  it('이미 해낸 걸음은 건너뛰고, 그만 보면 다시 나오지 않는다', () => {
    const village = createVillage(START);
    village.levels.lumber = 1;
    village.levels.fisher = 1;
    syncGuide(village);
    expect(village.guide).toBe('collect');
    skipGuide(village);
    expect(guideLine(village)).toBeNull();
    expect(syncGuide(village)).toBe(false);
    expect(passGuide(village, 'done')).toBe(0);
  });

  it('쉬는 주민이 없거나 일자리가 없으면 맡기라고 하지 않는다', () => {
    const village = createVillage(START);
    village.levels.oil = 1;
    village.guide = 'people';
    expect(idle(village) > 0 && openSlots(village) > 0).toBe(true);
    expect(guideLine(village)?.spot).toEqual({ kind: 'button', name: 'people' });
    autoAssign(village, 'clear');
    syncGuide(village);
    expect(village.guide).toBe('gift');
  });

  it('저장했다 읽어도 걸음이 남고, 길잡이가 없던 때의 마을은 마친 것으로 본다', () => {
    const village = createVillage(START);
    village.guide = 'oil';
    expect(normalizeVillage(JSON.parse(JSON.stringify(village)))?.guide).toBe('oil');
    const { guide: _, ...old } = village;
    expect(normalizeVillage(old)?.guide).toBe('done');
    expect(normalizeVillage({ ...village, guide: '없는 걸음' })?.guide).toBe('done');
    expect(new Set(GUIDE_STEPS).size).toBe(GUIDE_STEPS.length);
  });

  it('길잡이 책은 쪽마다 제목과 두 줄 넘는 설명이 있다', () => {
    for (const { title, lines } of HANDBOOK) {
      expect(title.length).toBeGreaterThan(0);
      expect(lines.length).toBeGreaterThan(2);
    }
  });
});
