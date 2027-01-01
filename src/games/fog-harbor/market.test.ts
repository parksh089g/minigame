import { describe, expect, it } from 'vitest';
import { rankDayOf } from '../../online/protocol';
import { BUILDINGS, DECOR, DECORS, DECOR_MOOD, DEEDS, RESOURCES, SPARE, TRADE } from './data';
import { bossOf, TILES, TOP_STAR } from './hero-data';
import { joinFirst } from './heroes';
import { decorate, decorBlock, decorCost, easyDecor, spareLots, trade, tradeBlock, tradePrice, tradesLeft, tradeSpare } from './market';
import { settleNights } from './night';
import { addDeed, claimQuest, createVillage, moodTarget, normalizeVillage, rollQuests, rollWeek, weekOf, type Village } from './rules';
import { clearTile, tileOf, winHunt } from './voyage';

/** 2027년 1월 4일은 월요일이다. */
const MONDAY = Date.parse('2027-01-04T12:00:00+09:00');
const DAY = 24 * 3_600_000;

function grown(light: number, now = MONDAY): Village {
  const village = createVillage(now - 30 * DAY);
  for (const id of BUILDINGS) village.levels[id] = light;
  village.people = 20;
  joinFirst(village.voyage);
  for (const resource of RESOURCES) village.stock[resource] = 1e9;
  village.savedAt = now;
  rollWeek(village, now);
  rollQuests(village, now);
  return village;
}
const reread = (village: Village): Village | null => normalizeVillage(JSON.parse(JSON.stringify(village)));

describe('별조개 교환소', () => {
  it('하루에 정해진 만큼만 바꾸고, 바꿀 때마다 값이 두 배가 되며, 다음 날 처음으로 돌아온다', () => {
    const village = grown(10);
    const first = tradePrice(village, 'wood', MONDAY);
    const { shells } = village;
    for (let index = 0; index < TRADE.aDay; index += 1) {
      const price = tradePrice(village, 'wood', MONDAY);
      expect(price / (first * 2 ** index)).toBeCloseTo(1, 1);
      const before = village.stock.wood;
      expect(trade(village, 'wood', MONDAY)).toBe(TRADE.shells);
      expect(before - village.stock.wood).toBe(price);
    }
    expect(village.shells).toBe(shells + TRADE.aDay * TRADE.shells);
    expect(tradeBlock(village, 'fish', MONDAY)).toBe('done');
    expect(trade(village, 'fish', MONDAY)).toBe(0);
    // 시계를 뒤로 돌려도 다시 바꿀 수 없다.
    expect(tradesLeft(village, MONDAY - DAY)).toBe(0);
    expect(reread(village)?.trades).toEqual(village.trades);
    expect(tradesLeft(village, MONDAY + DAY)).toBe(TRADE.aDay);
    expect(tradePrice(village, 'wood', MONDAY + DAY)).toBe(first);
  });

  it('등대가 어리거나 자원이 모자라면 바꾸지 못한다', () => {
    expect(tradeBlock(grown(TRADE.from - 1), 'wood', MONDAY)).toBe('locked');
    const village = grown(TRADE.from);
    village.stock.wood = tradePrice(village, 'wood', MONDAY) - 1;
    expect(tradeBlock(village, 'wood', MONDAY)).toBe('cost');
    expect(trade(village, 'wood', MONDAY)).toBe(0);
  });

  it('일터를 낮게 두어도 값이 등대를 따라온다', () => {
    const low = grown(15);
    low.levels.quarry = 1;
    const fair = grown(15);
    fair.levels.quarry = 15 - TRADE.behind;
    expect(tradePrice(low, 'stone', MONDAY)).toBe(tradePrice(fair, 'stone', MONDAY));
  });
});

describe('남는 조각', () => {
  it('별을 다 단 영웅의 조각만 묶음째 바꾸고, 나머지는 남긴다', () => {
    const village = grown(10);
    const { heroes } = village.voyage;
    Object.assign(heroes.haram, { star: TOP_STAR, shards: SPARE.each * 2 + 1 });
    Object.assign(heroes.maru, { star: TOP_STAR, shards: SPARE.each });
    heroes.nari.shards = SPARE.each * 4;
    expect(spareLots(village)).toBe(3);
    // 장비를 벼리기 전에는 무쇠로 바꾸지 못한다.
    expect(tradeSpare(village, 'iron')).toBe(0);
    const { shells } = village;
    expect(tradeSpare(village, 'shells')).toBe(3 * SPARE.shells);
    expect(village.shells).toBe(shells + 3 * SPARE.shells);
    expect([heroes.haram.shards, heroes.maru.shards, heroes.nari.shards]).toEqual([1, 0, SPARE.each * 4]);
    expect(tradeSpare(village, 'shells')).toBe(0);
    village.voyage.cleared = [bossOf(1), bossOf(2), bossOf(3)];
    heroes.haram.shards = SPARE.each;
    expect(tradeSpare(village, 'iron')).toBe(SPARE.iron);
    expect(village.voyage.iron).toBe(SPARE.iron);
  });
});

describe('마을 꾸미기', () => {
  it('자원을 내고 하나씩 놓으며, 놓을 때마다 기분이 오르고 저장에 남는다', () => {
    const village = grown(DECOR.boat.unlock);
    village.lamp = 'save';
    const calm = moodTarget(village, 'haze');
    DECORS.forEach((id, index) => {
      const cost = decorCost(id);
      const before = { ...village.stock };
      expect(decorate(village, id)).toBe(true);
      for (const resource of RESOURCES) expect(before[resource] - village.stock[resource]).toBe(cost[resource] ?? 0);
      expect(moodTarget(village, 'haze')).toBe(calm + DECOR_MOOD * (index + 1));
      expect(decorate(village, id)).toBe(false);
    });
    expect(reread(village)?.decor).toEqual([...DECORS]);
    expect(normalizeVillage({ ...village, decor: ['flowers', 'nope', 'flowers'] })?.decor).toEqual(['flowers']);
    expect(easyDecor(village)).toBe(false);
  });

  it('등대가 자라야 열리고, 넉넉할 때만 권한다', () => {
    const village = grown(DECOR.lamps.unlock);
    expect(decorBlock(village, 'lamps')).toBeNull();
    expect(decorBlock(village, 'seat')).toBe('locked');
    expect(easyDecor(village)).toBe(true);
    for (const resource of RESOURCES) village.stock[resource] = Math.max(...DECORS.slice(0, 2).map((id) => decorCost(id)[resource] ?? 0));
    expect(decorBlock(village, 'lamps')).toBeNull();
    expect(easyDecor(village)).toBe(false);
    village.stock.oil = 0;
    expect(decorBlock(village, 'lamps')).toBe('cost');
  });
});

describe('이번 주 활약', () => {
  it('걷은 안개, 이긴 짐승, 마친 의뢰를 세고 월요일에 새로 시작한다', () => {
    const village = grown(10);
    expect(village.deeds).toEqual({ week: rankDayOf(MONDAY), points: 0 });
    for (const tile of TILES.filter(({ id }) => id.startsWith('1:6:'))) clearTile(village, tileOf(tile.id) ?? tile);
    const tiles = village.voyage.cleared.length;
    expect(tiles).toBeGreaterThan(0);
    winHunt(village, MONDAY);
    const quest = village.quests.list[0];
    quest.done = 1e9;
    claimQuest(village, 0);
    const points = tiles * DEEDS.tile + DEEDS.hunt + DEEDS.quest;
    expect(village.deeds.points).toBe(points);
    expect(reread(village)?.deeds).toEqual(village.deeds);
    rollWeek(village, MONDAY + 6 * DAY);
    expect(village.deeds.points).toBe(points);
    rollWeek(village, MONDAY + 7 * DAY);
    expect(village.deeds).toEqual({ week: rankDayOf(MONDAY) + 7, points: 0 });
    // 시계를 뒤로 돌려도 지난주로 돌아가지 않는다.
    rollWeek(village, MONDAY);
    expect(village.deeds.week).toBe(rankDayOf(MONDAY) + 7);
  });

  it('지난주의 밤을 나중에 치르면 이번 주에 세지 않는다', () => {
    const late = grown(10);
    late.levels.wall = 20;
    late.night.done = rankDayOf(MONDAY);
    const next = MONDAY + 7 * DAY;
    rollWeek(late, next);
    const reports = settleNights(late, next);
    expect(reports.some(({ held }) => held > 0)).toBe(true);
    expect(late.deeds.points).toBe(0);
    const soon = grown(10);
    soon.levels.wall = 20;
    soon.night.done = rankDayOf(MONDAY);
    const [report] = settleNights(soon, MONDAY + 2 * DAY);
    expect(soon.deeds.points).toBe(report.held * DEEDS.wave);
    addDeed(soon, 'wave', 1, rankDayOf(MONDAY) - 1);
    expect(soon.deeds.points).toBe(report.held * DEEDS.wave);
    expect(weekOf(rankDayOf(MONDAY) + 6)).toBe(rankDayOf(MONDAY));
  });
});
