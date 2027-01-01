/**
 * 영웅의 성장과 탐험 기록. 마을(rules.ts)이 이것을 품으므로 여기서는 마을을 알지 못한다.
 */
import { rankDayOf } from '../../online/protocol';
import type { Cost } from './data';
import {
  BACK_MOST,
  CHARM_WORTH,
  FIRST_HEROES,
  FRONT_MOST,
  GEAR,
  GEARS,
  GEAR_TOP,
  GROW,
  HERO,
  HEROES,
  HUNT,
  RELIC,
  RELICS,
  RELIC_TOP,
  ROLE,
  SEAS,
  TILES,
  TOP_STAR,
  TOWN_SKILL,
  bossOf,
  type GearId,
  type HeroDef,
  type HeroId,
  type RelicId,
  type SeaId,
} from './hero-data';

export interface HeroState {
  level: number;
  star: number;
  shards: number;
  /** 장비 세 칸의 단계. 0이면 아직 벼리지 않았다. */
  gear: Record<GearId, number>;
}

/** 힘과 전투를 셈하는 데 필요한 것. 장비를 적지 않으면 아무것도 들지 않은 영웅이다. */
export type Strength = Pick<HeroState, 'level' | 'star'> & { gear?: Readonly<Record<GearId, number>> };

export interface Voyage {
  /** 함께하는 영웅. 아직 만나지 못했어도 조각은 모일 수 있어서 따로 적는다. */
  joined: HeroId[];
  heroes: Record<HeroId, HeroState>;
  /** 탐험에 나서는 영웅 */
  party: HeroId[];
  /** 안개를 걷은 칸 */
  cleared: string[];
  /** 떠도는 안개 짐승과 겨룬 날과 이긴 횟수 */
  hunts: { day: number; won: number };
  /** 장비를 벼리는 무쇠 */
  iron: number;
  /** 유물의 단계. 0이면 아직 찾지 못했다. */
  relics: Record<RelicId, number>;
}

export const noGear = (): Record<GearId, number> => ({ tool: 0, coat: 0, charm: 0 });
const noRelics = (): Record<RelicId, number> => Object.fromEntries(RELICS.map((id) => [id, 0])) as Record<RelicId, number>;

export const createVoyage = (): Voyage => ({
  joined: [],
  heroes: Object.fromEntries(HEROES.map((id) => [id, { level: 1, star: 1, shards: 0, gear: noGear() }])) as Record<HeroId, HeroState>,
  party: [],
  cleared: [],
  hunts: { day: 0, won: 0 },
  iron: 0,
  relics: noRelics(),
});

// ───────── 바다 ─────────

export const tileSea = (id: string): SeaId => SEAS.find((sea) => id.startsWith(`${sea.id}:`))?.id ?? 1;
/** 그 바다로 갈 수 있는지: 앞 바다의 우두머리를 모두 이겼다. */
export const seaOpen = (voyage: Voyage, sea: SeaId): boolean => SEAS.every(({ id }) => id >= sea || voyage.cleared.includes(bossOf(id)));
/** 갈 수 있는 가장 먼 바다 */
/** 그 바다의 안개를 모두 걷었는지 */
export const seaDone = (voyage: Voyage, sea: SeaId): boolean => TILES.every((tile) => tile.sea !== sea || tile.kind === 'home' || voyage.cleared.includes(tile.id));
export const farthestSea = (voyage: Voyage): SeaId => SEAS.reduce<SeaId>((far, { id }) => (seaOpen(voyage, id) ? id : far), 1);

// ───────── 능력 ─────────

/** 레벨과 별이 체력과 공격에 곱해지는 값 */
export const growthOf = ({ level, star }: Pick<HeroState, 'level' | 'star'>): number => GROW.level ** (level - 1) * (1 + GROW.star * (star - 1));

/** 그 장비가 더하는 비율 */
export const gearBonus = ({ gear }: Strength, id: GearId): number => GEAR[id].each * (gear?.[id] ?? 0);

/** skill은 기술의 세기에 곱하는 값이다. */
export function statsOf(id: HeroId, state: Strength): { hp: number; attack: number; every: number; skill: number } {
  const role = ROLE[HERO[id].role];
  const grown = growthOf(state);
  return { hp: role.hp * grown * (1 + gearBonus(state, 'coat')), attack: role.attack * grown * (1 + gearBonus(state, 'tool')), every: role.every, skill: 1 + gearBonus(state, 'charm') };
}

/** 영웅 한 명의 힘. 장비 없는 1레벨 별 하나가 100이다. */
export const heroPower = (state: Strength): number =>
  Math.round(100 * growthOf(state) * Math.sqrt((1 + gearBonus(state, 'tool')) * (1 + gearBonus(state, 'coat'))) * (1 + CHARM_WORTH * gearBonus(state, 'charm')));
export const partyPower = (voyage: Voyage): number => voyage.party.reduce((sum, id) => sum + heroPower(voyage.heroes[id]), 0);

// ───────── 레벨과 별 ─────────

export const levelCap = (dock: number): number => dock * GROW.capEach;

/** level에서 한 레벨 올리는 값 */
export function levelCost(level: number): Cost {
  const grown = GROW.costGrowth ** (Math.min(level, GROW.lateFrom) - 1) * GROW.lateGrowth ** Math.max(0, level - GROW.lateFrom);
  const tidy = (value: number): number => {
    const unit = value >= 10_000 ? 500 : value >= 1_000 ? 50 : value >= 100 ? 5 : 1;
    return Math.round(value / unit) * unit;
  };
  return level + 1 >= GROW.stoneFrom ? { fish: tidy(GROW.cost.fish * grown), stone: tidy(GROW.cost.stone * grown) } : { fish: tidy(GROW.cost.fish * grown) };
}

/** 별을 하나 더 다는 데 드는 조각. 다 달았으면 null */
export const starCost = (star: number): number | null => GROW.shards[star - 1] ?? null;

export function canStar(state: HeroState): boolean {
  const need = starCost(state.star);
  return need !== null && state.shards >= need;
}

export function raiseStar(voyage: Voyage, id: HeroId): boolean {
  const hero = voyage.heroes[id];
  const need = starCost(hero.star);
  if (!voyage.joined.includes(id) || need === null || hero.shards < need) return false;
  hero.shards -= need;
  hero.star += 1;
  return true;
}

// ───────── 함께하기와 편성 ─────────

const isFront = (id: HeroId): boolean => HERO[id].role === 'shield';
const rowRoom = (party: readonly HeroId[], id: HeroId): boolean =>
  party.filter((other) => isFront(other) === isFront(id)).length < (isFront(id) ? FRONT_MOST : BACK_MOST);

/** 영웅이 함께한다. 편성에서 가장 어린 영웅만큼은 자란 채로 와서 바로 쓸 수 있고, 자리가 있으면 바로 편성에 넣는다. */
export function join(voyage: Voyage, id: HeroId): void {
  if (voyage.joined.includes(id)) return;
  if (voyage.party.length > 0) {
    const hero = voyage.heroes[id];
    hero.level = Math.max(hero.level, Math.min(...voyage.party.map((other) => voyage.heroes[other].level)));
  }
  voyage.joined.push(id);
  if (rowRoom(voyage.party, id)) voyage.party.push(id);
}

export function joinFirst(voyage: Voyage): void {
  for (const id of FIRST_HEROES) join(voyage, id);
}

export type PartyBlock = 'full' | 'last';

/** 편성에 넣거나 뺀다. 못 하면 까닭을 돌려준다. */
export function toggleParty(voyage: Voyage, id: HeroId): PartyBlock | null {
  if (voyage.party.includes(id)) {
    if (voyage.party.length === 1) return 'last';
    voyage.party = voyage.party.filter((other) => other !== id);
    return null;
  }
  if (!voyage.joined.includes(id) || !rowRoom(voyage.party, id)) return 'full';
  voyage.party.push(id);
  return null;
}

// ───────── 마을 특기 ─────────

export const townSkill = ({ level, star }: Pick<HeroState, 'level' | 'star'>): number =>
  Math.min(TOWN_SKILL.most, TOWN_SKILL.base + TOWN_SKILL.level * (level - 1) + TOWN_SKILL.star * (star - 1));

/** 그 일터(또는 등대, 작업대, 방벽)를 돕는 영웅의 특기를 더한 비율. 없으면 0 */
export function townBonus(voyage: Voyage, town: HeroDef['town']): number {
  return voyage.joined.reduce((sum, id) => (HERO[id].town === town ? sum + townSkill(voyage.heroes[id]) : sum), 0);
}

// ───────── 유물 ─────────

/** 그 유물이 더하는 크기. 찾지 못했으면 0 */
export const relicBonus = (voyage: Voyage, id: RelicId): number => RELIC[id].each * voyage.relics[id];

/** 유물을 찾는다. 이미 있으면 그대로다. */
export function findRelic(voyage: Voyage, id: RelicId): void {
  voyage.relics[id] = Math.max(1, voyage.relics[id]);
}

// ───────── 떠도는 안개 짐승 ─────────

export const huntsLeft = (voyage: Voyage, now: number): number => {
  const day = rankDayOf(now);
  // 시계가 뒤로 갔으면 이미 센 날로 친다.
  return day > voyage.hunts.day ? HUNT.aDay : Math.max(0, HUNT.aDay - voyage.hunts.won);
};

// ───────── 저장된 값 다듬기 ─────────

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const whole = (value: unknown, least: number, most: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.floor(Math.min(most, Math.max(least, value))) : least;

/** 저장된 탐험 기록을 다듬는다. 2단계 전의 저장에는 아예 없으므로 그때는 처음 상태다. dock은 선착장 레벨이다. */
export function normalizeVoyage(raw: unknown, dock: number, today: number): Voyage {
  const voyage = createVoyage();
  if (dock < 1) return voyage;
  joinFirst(voyage);
  if (!isObject(raw)) return voyage;
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const cleared = new Set(list(raw.cleared));
  for (const tile of TILES) if (tile.kind !== 'home' && cleared.has(tile.id)) voyage.cleared.push(tile.id);
  // 앞 바다의 우두머리를 이기지 않은 바다의 기록은 버린다.
  voyage.cleared = voyage.cleared.filter((id) => seaOpen(voyage, tileSea(id)));
  // 만난 영웅은 걷은 칸을 따른다. 칸은 걷었는데 영웅이 없는 저장이 생기지 않는다.
  for (const tile of TILES) if (tile.kind === 'friend' && voyage.cleared.includes(tile.id)) join(voyage, tile.hero);
  // 유물도 걷은 칸을 따른다. 유물이 생기기 전에 다 밝힌 바다의 유물도 여기서 찾는다.
  for (const tile of TILES) if (tile.kind === 'relic' && voyage.cleared.includes(tile.id)) findRelic(voyage, tile.relic);
  const relics = isObject(raw.relics) ? raw.relics : {};
  for (const id of RELICS) {
    const { sea } = RELIC[id];
    if (sea !== undefined && seaDone(voyage, sea)) findRelic(voyage, id);
    if (voyage.relics[id] > 0) voyage.relics[id] = whole(relics[id], 1, RELIC_TOP);
  }
  voyage.iron = whole(raw.iron, 0, 1e6);
  const heroes = isObject(raw.heroes) ? raw.heroes : {};
  for (const id of HEROES) {
    const hero = heroes[id];
    if (!isObject(hero)) continue;
    const gear = isObject(hero.gear) ? hero.gear : {};
    voyage.heroes[id] = {
      level: whole(hero.level, 1, levelCap(dock)),
      star: whole(hero.star, 1, TOP_STAR),
      shards: whole(hero.shards, 0, 1e6),
      gear: Object.fromEntries(GEARS.map((slot) => [slot, whole(gear[slot], 0, GEAR_TOP)])) as Record<GearId, number>,
    };
  }
  const wanted = list(raw.party);
  const party: HeroId[] = [];
  for (const id of HEROES) if (wanted.includes(id) && voyage.joined.includes(id) && rowRoom(party, id)) party.push(id);
  if (party.length > 0) voyage.party = party;
  const hunts = isObject(raw.hunts) ? raw.hunts : {};
  voyage.hunts = { day: whole(hunts.day, 0, today), won: whole(hunts.won, 0, HUNT.aDay) };
  return voyage;
}
