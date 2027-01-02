/**
 * 남는 것을 쓰는 곳: 자원을 별조개로 바꾸는 교환소, 별을 다 단 영웅의 남는 조각, 마을 꾸미기.
 */
import { rankDayOf } from '../../online/protocol';
import { DECOR, DECORS, RESOURCES, SPARE, TRADE, type Cost, type DecorId, type Resource } from './data';
import { HEROES, TOP_STAR, type HeroId } from './hero-data';
import { costAt, lacking, makerOf, rateAt, slotsOf, type Village } from './rules';
import { canForge } from './voyage';

// ───────── 별조개 교환소 ─────────

/** 오늘 남은 교환 횟수 */
export const tradesLeft = (village: Village, now: number): number =>
  // 시계가 뒤로 갔으면 이미 센 날로 친다.
  rankDayOf(now) > village.trades.day ? TRADE.aDay : Math.max(0, TRADE.aDay - village.trades.count);

/** 그 자원으로 한 번 바꾸는 값: 일터를 다 채우고 한 시간 만드는 양이 처음 값이고, 그날 바꿀 때마다 두 배가 된다. */
export function tradePrice(village: Village, resource: Resource, now: number): number {
  const id = makerOf(resource);
  const level = Math.max(1, village.levels[id], village.levels.light - TRADE.behind);
  const raw = slotsOf(level) * rateAt(id, level) * TRADE.minutes * 2 ** (TRADE.aDay - tradesLeft(village, now));
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / unit) * unit;
}

export type TradeBlock = 'locked' | 'done' | 'cost';

export function tradeBlock(village: Village, resource: Resource, now: number): TradeBlock | null {
  if (village.levels.light < TRADE.from || village.levels[makerOf(resource)] < 1) return 'locked';
  if (tradesLeft(village, now) === 0) return 'done';
  return village.stock[resource] < tradePrice(village, resource, now) ? 'cost' : null;
}

/** 자원을 별조개로 바꾼다. 받은 별조개 수를 돌려준다. */
export function trade(village: Village, resource: Resource, now: number): number {
  if (tradeBlock(village, resource, now)) return 0;
  village.stock[resource] -= tradePrice(village, resource, now);
  const day = rankDayOf(now);
  village.trades = day > village.trades.day ? { day, count: 1 } : { ...village.trades, count: village.trades.count + 1 };
  village.shells += TRADE.shells;
  return TRADE.shells;
}

// ───────── 남는 조각 ─────────

/** 별을 다 달아서 조각이 더 필요 없는 영웅의 것으로 만들 수 있는 묶음의 수 */
const lotsOf = (village: Village, id: HeroId): number =>
  village.voyage.heroes[id].star < TOP_STAR ? 0 : Math.floor(village.voyage.heroes[id].shards / SPARE.each);

export const spareLots = (village: Village): number => HEROES.reduce((sum, id) => sum + lotsOf(village, id), 0);

/** 남는 조각을 묶음째 모두 무쇠나 별조개로 바꾼다. 받은 수를 돌려준다. */
export function tradeSpare(village: Village, into: 'iron' | 'shells'): number {
  const lots = spareLots(village);
  if (lots === 0 || (into === 'iron' && !canForge(village.voyage))) return 0;
  for (const id of HEROES) village.voyage.heroes[id].shards -= lotsOf(village, id) * SPARE.each;
  const amount = lots * SPARE[into];
  if (into === 'iron') village.voyage.iron += amount;
  else village.shells += amount;
  return amount;
}

// ───────── 마을 꾸미기 ─────────

export const decorCost = (id: DecorId): Cost => costAt(DECOR[id].cost, DECOR[id].unlock);

export type DecorBlock = 'owned' | 'locked' | 'cost';

export function decorBlock(village: Village, id: DecorId): DecorBlock | null {
  if (village.decor.includes(id)) return 'owned';
  if (village.levels.light < DECOR[id].unlock) return 'locked';
  return Object.keys(lacking(village, decorCost(id))).length > 0 ? 'cost' : null;
}

export function decorate(village: Village, id: DecorId): boolean {
  if (decorBlock(village, id)) return false;
  const cost = decorCost(id);
  for (const resource of RESOURCES) village.stock[resource] -= cost[resource] ?? 0;
  village.decor.push(id);
  return true;
}

/** 공사를 늦추지 않고도 놓을 수 있는 꾸밈이 있는지: 값의 세 배를 이미 모아 두었다. */
export const easyDecor = (village: Village): boolean =>
  DECORS.some((id) => decorBlock(village, id) === null && RESOURCES.every((resource) => village.stock[resource] >= 3 * (decorCost(id)[resource] ?? 0)));
