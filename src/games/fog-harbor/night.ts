/**
 * 짙은 안개 밤. 화요일과 금요일 밤(한국 시각)에 안개 짐승이 세 물결로 마을에 몰려온다.
 * 그날 NIGHT.hour시부터 자정까지는 직접 지킬 수 있고, 그때까지 하지 않은 밤은 다음에 마을의 시간을 흘릴 때 저절로 치른다.
 * 물결을 놓쳐도 주민 몇이 앓아누울 뿐, 쌓아 둔 것도 건물도 잃지 않는다.
 */
import { rankDayOf, rankDayStart } from '../../online/protocol';
import { finishFight, startFight, type FightSetup } from './battle';
import { GUARD, NIGHT, RESOURCES, SICK, type Cost } from './data';
import { NIGHT_PACKS, type Reward, type SeaId } from './hero-data';
import { heroPower, relicBonus, townBonus } from './heroes';
import { countQuest, crewRate, isDark, isThickDay, makerOf, slotsOf, studied, type Village } from './rules';
import { canForge, huntHero, partyOf, take, teamPower } from './voyage';

export const WAVES = NIGHT.waves.length;

// ───────── 때 ─────────

/**
 * none: 오늘은 밤이 오지 않는다. later: 오늘 밤에 온다. open: 지금 직접 지킬 수 있다. done: 오늘 밤을 이미 치렀다.
 */
export type NightPhase = 'none' | 'later' | 'open' | 'done';

const opensAt = (day: number): number => rankDayStart(day) + NIGHT.hour * 3_600_000;

export function nightPhase(village: Village, now: number): NightPhase {
  const day = rankDayOf(now);
  if (village.levels.light < NIGHT.from || village.voyage.party.length === 0 || !isThickDay(day) || day <= village.founded) return 'none';
  if (village.night.done >= day) return 'done';
  return now >= opensAt(day) ? 'open' : 'later';
}

/** 다음 밤(지금 열려 있으면 그 밤)이 시작되기까지 남은 시간(초) */
export function untilNight(village: Village, now: number): number {
  let day = Math.max(rankDayOf(now), village.night.done + 1, village.founded + 1);
  while (!isThickDay(day)) day += 1;
  return Math.max(0, (opensAt(day) - now) / 1000);
}

// ───────── 지키는 힘 ─────────

export interface Guard {
  party: number;
  /** 편성에 들지 않은 영웅이 거드는 힘 */
  rest: number;
  wall: number;
  lamp: number;
  total: number;
}

export const wallPower = (village: Village, level = village.levels.wall): number =>
  level < 1 ? 0 : Math.round(GUARD.wall * GUARD.growth ** (level - 1) * (1 + studied(village, 'mortar') + townBonus(village.voyage, 'wall') + relicBonus(village.voyage, 'key')));

export function guardOf(village: Village): Guard {
  const { voyage } = village;
  const party = teamPower(village);
  const resting = voyage.joined.filter((id) => !voyage.party.includes(id)).reduce((sum, id) => sum + heroPower(voyage.heroes[id]), 0);
  const rest = Math.round(resting * GUARD.rest * (1 + studied(village, 'drill')));
  const wall = wallPower(village);
  const lamp = isDark(village) ? GUARD.dark : GUARD.lamp[village.lamp];
  return { party, rest, wall, lamp, total: Math.round((party + rest + wall) * lamp) };
}

/** 그 물결의 세기. 지키는 힘이 이만큼이면 저절로도 막는다. */
export const waveNeed = (village: Village, wave: number): number => {
  const { light } = village.levels;
  const raw = NIGHT.need * NIGHT.growth ** (Math.min(light, NIGHT.late.from) - NIGHT.from) * NIGHT.late.growth ** Math.max(0, light - NIGHT.late.from) * NIGHT.waves[wave];
  return Math.round(raw / 50) * 50;
};

/** 등대가 자란 만큼 먼 바다의 무리가 온다. */
export const packOf = ({ levels }: Village): SeaId => (levels.light >= 16 ? 4 : levels.light >= 12 ? 3 : levels.light >= 9 ? 2 : 1);

/** 그 물결과의 전투. 방벽과 등불이 거드는 만큼 짐승이 약해져서, 지키는 힘과 물결의 세기의 비가 그대로 전투가 된다. */
export function waveSetup(village: Village, wave: number): FightSetup {
  const guard = guardOf(village);
  const beasts = NIGHT_PACKS[packOf(village)][wave];
  return { ...partyOf(village), beasts, need: (waveNeed(village, wave) * guard.party) / guard.total };
}

// ───────── 밤을 치른다 ─────────

export interface NightReport {
  day: number;
  held: number;
  byHand: boolean;
  /** 앓아누운 주민 */
  sick: number;
  reward: Reward;
}

export function nightReward(village: Village, held: number, now: number): Reward {
  const goods: Cost = {};
  if (held > 0) {
    for (const resource of RESOURCES) {
      const id = makerOf(resource);
      const amount = Math.round(slotsOf(village.levels[id]) * crewRate(village, id) * NIGHT.minutes[held]);
      if (resource !== 'oil' && amount > 0) goods[resource] = amount;
    }
  }
  const reward: Reward = { goods, shells: NIGHT.shells[held] };
  if (held === 0) return reward;
  const shards = { hero: huntHero(village.voyage, now), count: NIGHT.shards[held] };
  return canForge(village.voyage) ? { ...reward, shards, iron: NIGHT.iron[held] } : { ...reward, shards };
}

function closeNight(village: Village, day: number, held: number, byHand: boolean): NightReport {
  const reward = nightReward(village, held, rankDayStart(day));
  take(village, reward);
  if (held > 0) countQuest(village, 'hunt', held);
  const before = village.sick;
  const fallen = Math.ceil(village.people * NIGHT.sick * (WAVES - held));
  village.sick = Math.max(before, Math.min(Math.floor(village.people * SICK.most), before + fallen));
  village.night = { done: day, held, fighting: null };
  return { day, held, byHand, sick: village.sick - before, reward };
}

/** 이미 막은 물결부터 저절로 이어서 막는다. 하나를 놓치면 거기서 끝난다. */
function holdAlone(village: Village, from: number): number {
  let held = from;
  while (held < WAVES && finishFight(startFight(waveSetup(village, held)))) held += 1;
  return held;
}

/**
 * 직접 하지 않고 지나간 밤을 치른다. 마을의 시간을 흘린 뒤에 부른다.
 * 처음 부른 날보다 앞선 밤은 치르지 않고, 오래 비웠으면 가장 가까운 밤 몇 번만 치른다.
 */
export function settleNights(village: Village, now: number): NightReport[] {
  if (village.levels.light < NIGHT.from || village.voyage.party.length === 0) return [];
  const today = rankDayOf(now);
  if (village.night.done === 0) {
    village.night.done = Math.max(1, today - 1);
    return [];
  }
  const nights: number[] = [];
  for (let day = Math.max(village.night.done + 1, today - 14); day < today; day += 1) if (isThickDay(day) && day > village.founded) nights.push(day);
  return nights.slice(-NIGHT.most).map((day) => {
    const { fighting } = village.night;
    const from = fighting?.day === day ? fighting.held : 0;
    return closeNight(village, day, holdAlone(village, from), from > 0);
  });
}

/** 직접 지키는 중이면 지금까지 막은 물결 */
export const heldSoFar = (village: Village, now: number): number => (village.night.fighting?.day === rankDayOf(now) ? village.night.fighting.held : 0);

/** 직접 치른 물결의 결과를 적는다. 밤이 끝났으면 결과를 돌려주고, 물결이 남았으면 null */
export function finishWave(village: Village, won: boolean, now: number): NightReport | null {
  if (nightPhase(village, now) !== 'open') return null;
  const day = rankDayOf(now);
  const held = heldSoFar(village, now) + (won ? 1 : 0);
  if (won && held < WAVES) {
    village.night.fighting = { day, held };
    return null;
  }
  return closeNight(village, day, held, true);
}

/** 남은 물결을 저절로 막게 두고 밤을 끝낸다. */
export function holdNow(village: Village, now: number): NightReport | null {
  if (nightPhase(village, now) !== 'open') return null;
  return closeNight(village, rankDayOf(now), holdAlone(village, heldSoFar(village, now)), false);
}
