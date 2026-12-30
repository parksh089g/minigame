/**
 * 안개 지도의 규칙: 갈 수 있는 칸, 전투를 준비하는 일, 보상, 영웅 키우기. 화면에 기대지 않는 함수들이고 받은 마을을 그대로 고친다.
 */
import { rankDayOf } from '../../online/protocol';
import { RESOURCES, type Cost, type Resource } from './data';
import type { FightSetup } from './battle';
import { HUNT, SEA_NAME, TILES, type HeroId, type Reward, type TileDef } from './hero-data';
import { huntsLeft, join, levelCap, levelCost, partyPower, type Voyage } from './heroes';
import { countQuest, crewRate, goalOf, lacking, makerOf, slotsOf, type Goal, type Village } from './rules';

export type FightTile = Extract<TileDef, { kind: 'battle' | 'boss' }>;

const TILE_OF = new Map(TILES.map((tile) => [tile.id, tile]));
export const tileOf = (id: string): TileDef | undefined => TILE_OF.get(id);

export const isFight = (tile: TileDef): tile is FightTile => tile.kind === 'battle' || tile.kind === 'boss';

/** 육각 칸이 맞닿아 있는지: 같은 줄의 옆 칸이거나, 위아래 줄에서 반 칸 어긋난 칸 */
export const touches = (a: TileDef, b: TileDef): boolean =>
  (a.row === b.row && Math.abs(a.x - b.x) === 1) || (Math.abs(a.row - b.row) === 1 && Math.abs(a.x - b.x) === 0.5);

export const isCleared = (voyage: Voyage, tile: TileDef): boolean => tile.kind === 'home' || voyage.cleared.includes(tile.id);

/**
 * cleared: 안개를 걷었다. open: 지금 갈 수 있다. dim: 길은 이어졌는데 등대 빛이 아직 닿지 않는다. far: 이어진 길이 없다.
 */
export type TileState = 'cleared' | 'open' | 'dim' | 'far';

export function tileState(village: Village, tile: TileDef): TileState {
  const { voyage } = village;
  if (isCleared(voyage, tile)) return 'cleared';
  if (!TILES.some((other) => touches(tile, other) && isCleared(voyage, other))) return 'far';
  return village.levels.light >= tile.light ? 'open' : 'dim';
}

// ───────── 전투 준비 ─────────

const partyOf = ({ party, heroes }: Voyage): FightSetup['party'] => party.map((id) => ({ id, level: heroes[id].level, star: heroes[id].star }));

export const setupFor = (voyage: Voyage, tile: FightTile): FightSetup => ({ party: partyOf(voyage), beasts: tile.beasts, need: tile.need });

/** 지금까지 이긴 가장 센 칸의 힘 */
export const strongestWin = (voyage: Voyage): number =>
  TILES.reduce((most, tile) => (isFight(tile) && voyage.cleared.includes(tile.id) ? Math.max(most, tile.need) : most), 0);

/** 떠도는 안개 짐승. 한 칸이라도 이긴 뒤에 나오고, 이길 때마다 다른 무리가 온다. */
export function huntOf(voyage: Voyage, now: number): FightSetup | null {
  const left = huntsLeft(voyage, now);
  const need = Math.round(strongestWin(voyage) * HUNT.need);
  if (left === 0 || need === 0) return null;
  const beasts = HUNT.packs[(rankDayOf(now) + left) % HUNT.packs.length];
  return { party: partyOf(voyage), beasts, need };
}

/** 이번 떠도는 짐승이 주는 조각의 영웅. 별을 다 달지 않은 영웅이 돌아가며 나온다. */
export function huntHero(voyage: Voyage, now: number): HeroId {
  const wanting = voyage.joined.filter((id) => voyage.heroes[id].star < 3);
  const list = wanting.length > 0 ? wanting : voyage.joined;
  return list[(rankDayOf(now) * HUNT.aDay + huntsLeft(voyage, now)) % list.length];
}

// ───────── 보상 ─────────

function take(village: Village, reward: Reward): void {
  for (const resource of RESOURCES) village.stock[resource] += reward.goods?.[resource] ?? 0;
  village.shells += reward.shells ?? 0;
  if (reward.shards) village.voyage.heroes[reward.shards.hero].shards += reward.shards.count;
}

/** 칸의 안개를 걷고 보상을 받는다. 이야기 칸은 고른 것(choice)의 보상을 받는다. 갈 수 없는 칸이면 null */
export function clearTile(village: Village, tile: TileDef, choice = 0): Reward | null {
  if (tileState(village, tile) !== 'open' || tile.kind === 'home') return null;
  village.voyage.cleared.push(tile.id);
  if (tile.kind === 'friend') {
    join(village.voyage, tile.hero);
    return {};
  }
  const reward = tile.kind === 'story' ? tile.choices[choice === 1 ? 1 : 0].reward : tile.reward;
  take(village, reward);
  if (isFight(tile)) countQuest(village, 'hunt', 1);
  return reward;
}

/** 떠도는 짐승을 이겼을 때의 보상. 자원은 마을이 만들 수 있는 만큼을 따른다. */
export function huntReward(village: Village, now: number): Reward {
  const goods: Cost = {};
  const kinds = RESOURCES.filter((resource) => village.levels[makerOf(resource)] > 0);
  const day = rankDayOf(now) + huntsLeft(village.voyage, now);
  for (let index = 0; index < Math.min(2, kinds.length); index += 1) {
    const resource: Resource = kinds[(day + index) % kinds.length];
    const id = makerOf(resource);
    goods[resource] = Math.round(slotsOf(village.levels[id]) * crewRate(village, id) * HUNT.minutes);
  }
  return { goods, shards: { hero: huntHero(village.voyage, now), count: HUNT.shards } };
}

export function winHunt(village: Village, now: number): Reward | null {
  const { voyage } = village;
  if (!huntOf(voyage, now)) return null;
  const reward = huntReward(village, now);
  const day = rankDayOf(now);
  voyage.hunts = day > voyage.hunts.day ? { day, won: 1 } : { day: voyage.hunts.day, won: voyage.hunts.won + 1 };
  take(village, reward);
  countQuest(village, 'hunt', 1);
  return reward;
}

// ───────── 영웅 키우기 ─────────

export type TrainBlock = 'cap' | 'cost';

export function trainBlock(village: Village, id: HeroId): TrainBlock | null {
  const { level } = village.voyage.heroes[id];
  if (level >= levelCap(village.levels.dock)) return 'cap';
  return Object.keys(lacking(village, levelCost(level))).length > 0 ? 'cost' : null;
}

export function train(village: Village, id: HeroId): boolean {
  if (!village.voyage.joined.includes(id) || trainBlock(village, id)) return false;
  const hero = village.voyage.heroes[id];
  const cost = levelCost(hero.level);
  for (const resource of RESOURCES) village.stock[resource] -= cost[resource] ?? 0;
  hero.level += 1;
  return true;
}

// ───────── 다음 할 일 ─────────

/** 지금 가면 좋은 칸: 싸우지 않는 칸이 먼저이고, 다음은 자동으로도 이길 만한 가장 쉬운 칸 */
export function nextTile(village: Village): TileDef | null {
  if (village.levels.dock < 1) return null;
  const open = TILES.filter((tile) => tileState(village, tile) === 'open');
  const free = open.find((tile) => !isFight(tile));
  if (free) return free;
  const power = partyPower(village.voyage);
  return open.filter(isFight).sort((a, b) => a.need - b.need).find((tile) => tile.need <= power) ?? null;
}

/** 할 일 줄에 적을 것. 마을에서 바로 할 일이 없고 기다려야 할 때는 탐험을 권한다. */
export function harborGoal(village: Village): Goal {
  const goal = goalOf(village);
  return goal.waiting && nextTile(village) ? { text: `${SEA_NAME}에 갈 수 있는 곳이 있어요`, target: 'map' } : goal;
}
