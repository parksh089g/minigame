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
import { addDeed, countQuest, crewRate, isDark, isThickDay, makerOf, slotsOf, studied, type Village } from './rules';
import { canForge, huntHero, partyOf, take, teamPower } from './voyage';

export const WAVES = NIGHT.waves.length;

// ───────── 때 ─────────

/**
 * none: 오늘은 밤이 오지 않는다. later: 오늘 밤에 온다. open: 지금 직접 지킬 수 있다. done: 오늘 밤을 이미 치렀다.
 */
export type NightPhase = 'none' | 'later' | 'open' | 'done';

const opensAt = (day: number): number => rankDayStart(day) + NIGHT.hour * 3_600_000;

/** 지금 지키는 밤의 날. 자정 전에 나섰으면 자정이 조금 지나도 어제의 밤이다. */
function nightDay(village: Village, now: number): number {
  const day = rankDayOf(now);
  const late = village.night.fighting?.day === day - 1 && village.night.done < day - 1 && now - rankDayStart(day) < NIGHT.grace * 1000;
  return late ? day - 1 : day;
}

export function nightPhase(village: Village, now: number): NightPhase {
  const day = nightDay(village, now);
  if (village.levels.light < NIGHT.from || village.voyage.party.length === 0 || !isThickDay(day) || day <= village.founded) return 'none';
  if (village.night.done >= day) return 'done';
  return now >= opensAt(day) ? 'open' : 'later';
}

/** 다음 밤(지금 열려 있으면 그 밤)이 시작되기까지 남은 시간(초) */
export function untilNight(village: Village, now: number): number {
  let day = Math.max(nightDay(village, now), village.night.done + 1, village.founded + 1);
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
  /** 앓아누운 주민. 다시 막아서 나았으면 나은 만큼 0보다 작다. */
  sick: number;
  reward: Reward;
  /** 놓친 밤을 다음 날 다시 막은 것인지 */
  again?: boolean;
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
  addDeed(village, 'wave', held, day);
  if (held > 0) countQuest(village, 'hunt', held);
  const before = village.sick;
  const fallen = Math.ceil(village.people * NIGHT.sick * (WAVES - held));
  village.sick = Math.max(before, Math.min(Math.floor(village.people * SICK.most), before + fallen));
  const sick = village.sick - before;
  village.night = { done: day, held, fighting: null, again: null };
  return { day, held, byHand, sick, reward };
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
  // 자정 전에 나서서 아직 싸우는 밤은 기다린다.
  const today = nightDay(village, now);
  if (village.night.done === 0) {
    village.night.done = Math.max(1, rankDayOf(now) - 1);
    return [];
  }
  const nights: number[] = [];
  for (let day = Math.max(village.night.done + 1, today - 14); day < today; day += 1) if (isThickDay(day) && day > village.founded) nights.push(day);
  return nights.slice(-NIGHT.most).map((day) => {
    const { fighting } = village.night;
    const begun = fighting?.day === day;
    const from = begun ? fighting.held : 0;
    const report = closeNight(village, day, holdAlone(village, from), from > 0);
    // 어젯밤을 아예 놓쳤으면 오늘 한 번 다시 막아 볼 수 있다.
    if (!begun && day === rankDayOf(now) - 1 && report.held < WAVES) village.night.again = { day, held: report.held, now: report.held, sick: report.sick };
    return report;
  });
}

/** 직접 지키는 중이면 지금까지 막은 물결 */
export const heldSoFar = (village: Village, now: number): number => (village.night.fighting?.day === nightDay(village, now) ? village.night.fighting.held : 0);

/** 직접 지키러 나선다. 나선 것을 적어 두어서, 자정을 넘겨도 그 밤을 이어서 지킬 수 있다. */
export function beginNight(village: Village, now: number): boolean {
  if (nightPhase(village, now) !== 'open') return false;
  village.night.fighting = { day: nightDay(village, now), held: heldSoFar(village, now) };
  return true;
}

/** 직접 치른 물결의 결과를 적는다. 밤이 끝났으면 결과를 돌려주고, 물결이 남았으면 null */
export function finishWave(village: Village, won: boolean, now: number): NightReport | null {
  if (nightPhase(village, now) !== 'open') return null;
  const day = nightDay(village, now);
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
  return closeNight(village, nightDay(village, now), holdAlone(village, heldSoFar(village, now)), false);
}

// ───────── 놓친 밤을 다시 막는다 ─────────

/** 오늘 다시 막아 볼 수 있는 어젯밤. 없으면 null */
export const missedNight = (village: Village, now: number): Village['night']['again'] => (village.night.again?.day === rankDayOf(now) - 1 ? village.night.again : null);

const less = (more: Reward, already: Reward): Reward => {
  const goods: Cost = {};
  for (const resource of RESOURCES) {
    const extra = (more.goods?.[resource] ?? 0) - (already.goods?.[resource] ?? 0);
    if (extra > 0) goods[resource] = extra;
  }
  const count = (more.shards?.count ?? 0) - (already.shards?.count ?? 0);
  const iron = (more.iron ?? 0) - (already.iron ?? 0);
  return { goods, shells: (more.shells ?? 0) - (already.shells ?? 0), ...(more.shards && count > 0 ? { shards: { ...more.shards, count } } : {}), ...(iron > 0 ? { iron } : {}) };
};

/** 다시 막은 물결의 결과를 적는다. 더 막은 만큼의 보상을 받고 그만큼 주민이 낫는다. 물결이 남았으면 null */
export function finishAgain(village: Village, won: boolean, now: number): NightReport | null {
  const again = missedNight(village, now);
  if (!again) return null;
  if (won) again.now += 1;
  if (won && again.now < WAVES) return null;
  const { day, held, now: best, sick } = again;
  const reward = less(nightReward(village, best, rankDayStart(day)), nightReward(village, held, rankDayStart(day)));
  take(village, reward);
  addDeed(village, 'wave', best - held, day);
  if (best > held) countQuest(village, 'hunt', best - held);
  const healed = Math.min(village.sick, Math.round((sick * (best - held)) / (WAVES - held)));
  village.sick -= healed;
  village.night.held = best;
  village.night.again = null;
  return { day, held: best, byHand: true, sick: healed > 0 ? -healed : 0, reward, again: true };
}
