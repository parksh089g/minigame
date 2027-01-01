/**
 * 안개섬 등대마을의 규칙. 화면에도 저장소에도 기대지 않는 함수들이다.
 * 마을(Village)은 advance로 시간을 흘리고, 나머지 함수로 짓고 거두고 맡긴다. 함수들은 받은 마을을 그대로 고친다.
 */
import { rankDayOf, rankDayStart, rankWeekStart } from '../../online/protocol';
import {
  AWAY_SECONDS,
  BUILDING,
  BUILDINGS,
  CLEAR_ODDS,
  COST_FROM,
  COST_GROWTH,
  CRATE,
  DECORS,
  DECOR_MOOD,
  DEEDS,
  FESTIVAL,
  FOUND_SECONDS,
  GUIDE_STEPS,
  JOBS,
  LAMP,
  LAMPS,
  LAST,
  LATE,
  LIGHT_NEEDS,
  LIGHT_SECONDS,
  MOOD,
  OIL,
  OTHER_SECONDS,
  PEOPLE,
  QUEST_IDS,
  QUEST_SHELLS,
  QUESTS,
  QUESTS_A_DAY,
  RATE_GROWTH,
  RESEARCH,
  RESEARCHES,
  RESEARCH_TOP,
  RESOURCE_NAME,
  RESOURCES,
  SHELL_SECONDS,
  SICK,
  SLOTS,
  THICK_DAYS,
  TOP_LEVEL,
  TRADE,
  WEATHER,
  WORK_SLOTS,
  type BuildingId,
  type Cost,
  type DecorId,
  type GuideId,
  type JobId,
  type Lamp,
  type QuestId,
  type ResearchId,
  type Resource,
  type Weather,
} from './data';
import { TILE_BOOST } from './hero-data';
import { createVoyage, joinFirst, normalizeVoyage, relicBonus, townBonus, type Voyage } from './heroes';

export interface Work {
  id: BuildingId;
  /** 남은 시간(초) */
  left: number;
  /** 처음 걸리는 시간(초) */
  total: number;
}

export interface Study {
  id: ResearchId;
  left: number;
  total: number;
}

export interface Quest {
  id: QuestId;
  done: number;
  claimed: boolean;
}

export interface Village {
  savedAt: number;
  /** 마을을 세운 날(rankDayOf). 첫날은 늘 맑다. */
  founded: number;
  levels: Record<BuildingId, number>;
  works: Work[];
  stock: Record<Resource, number>;
  /** 건물에 쌓여서 거두기를 기다리는 것 */
  piles: Record<Resource, number>;
  workers: Record<JobId, number>;
  people: number;
  sick: number;
  mood: number;
  lamp: Lamp;
  /** 다음 주민이 오기까지, 앓기까지, 낫기까지 찬 만큼(0~1) */
  arriving: number;
  fever: number;
  care: number;
  shells: number;
  /** 등대 축제: 연 날과 남은 시간 */
  festival: { day: number; left: number };
  quests: { day: number; list: Quest[] };
  /** 영웅과 안개 지도. 선착장을 지으면 시작된다. */
  voyage: Voyage;
  /** 작업대의 연구: 마친 단계와 지금 하는 것 */
  research: { levels: Record<ResearchId, number>; work: Study | null };
  /**
   * 짙은 안개 밤: 마지막으로 치른 날(0이면 아직 시작 전)과 막은 물결, 그리고 직접 지키는 중이면 그 밤에 막은 물결.
   * again은 직접 지키지 못한 밤이다. 다음 날 하루 동안 한 번 다시 막아 볼 수 있다. held는 저절로 막은 것, now는 지금까지 막은 물결이다.
   */
  night: {
    done: number;
    held: number;
    fighting: { day: number; held: number } | null;
    again: { day: number; held: number; now: number; sick: number } | null;
  };
  /** 별조개 교환소에서 바꾼 날과 횟수 */
  trades: { day: number; count: number };
  /** 마을에 놓은 꾸밈 */
  decor: DecorId[];
  /** 이번 주(월요일의 rankDayOf)의 활약 점수. 주간 랭킹에 오른다. */
  deeds: { week: number; points: number };
  /** 초반 길잡이가 어디까지 왔는지(guide.ts) */
  guide: GuideId;
}

export type VillageEvent =
  | { kind: 'built'; id: BuildingId; level: number }
  | { kind: 'studied'; id: ResearchId; level: number }
  | { kind: 'arrived' }
  | { kind: 'sick' }
  | { kind: 'healed' }
  | { kind: 'dark' };

const record = <K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<K, V>;

export function createVillage(now: number): Village {
  const day = rankDayOf(now);
  const village: Village = {
    savedAt: now,
    founded: day,
    levels: { ...record(BUILDINGS, () => 0), light: 1, hut: 1 },
    works: [],
    stock: { wood: 70, fish: 90, stone: 0, oil: 150 },
    piles: record(RESOURCES, () => 0),
    workers: record(JOBS, () => 0),
    people: PEOPLE.start,
    sick: 0,
    mood: MOOD.start,
    lamp: 'normal',
    arriving: 0,
    fever: 0,
    care: 0,
    shells: 3,
    festival: { day: 0, left: 0 },
    quests: { day: 0, list: [] },
    voyage: createVoyage(),
    research: { levels: record(RESEARCHES, () => 0), work: null },
    night: { done: 0, held: 0, fighting: null, again: null },
    trades: { day: 0, count: 0 },
    decor: [],
    deeds: { week: 0, points: 0 },
    guide: GUIDE_STEPS[0],
  };
  rollWeek(village, now);
  rollQuests(village, now);
  return village;
}

// ───────── 날씨 ─────────

/** 날마다 정해진 0~1의 수. 같은 날은 누구에게나 같다. */
function dayRoll(day: number, salt: number): number {
  let t = Math.imul(day ^ (salt * 0x9e3779b1), 0x85ebca6b) >>> 0;
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35) >>> 0;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

/** 짙은 안개가 오는 요일인지(한국 시각) */
export const isThickDay = (day: number): boolean => THICK_DAYS.includes(new Date(rankDayStart(day) + 9 * 3_600_000).getUTCDay());

export function weatherOf(village: Pick<Village, 'founded'>, day: number): Weather {
  if (day <= village.founded) return 'clear';
  if (isThickDay(day)) return 'thick';
  return dayRoll(day, 2) < CLEAR_ODDS ? 'clear' : 'haze';
}

// ───────── 셈 ─────────

export const slotsOf = (level: number): number => (level < 1 ? 0 : SLOTS.base + Math.floor((level - 1) / SLOTS.every));
export const housing = (hut: number): number => PEOPLE.base + hut * PEOPLE.each;
export const employed = (village: Village): number => JOBS.reduce((sum, id) => sum + village.workers[id], 0);
export const idle = (village: Village): number => Math.max(0, village.people - employed(village));
const growth = (level: number): number => RATE_GROWTH ** (level - 1);

/** 쉬는 주민이 앓는 주민의 자리를 채운다. 그래도 모자란 만큼 모두의 일이 준다. */
function healthyShare(village: Village): number {
  const jobs = employed(village);
  return jobs === 0 ? 1 : Math.min(1, (village.people - village.sick) / jobs);
}

/** 그 연구로 더해지는(심지와 비계는 줄어드는) 비율 */
export const studied = (village: Village, id: ResearchId): number => RESEARCH[id].each * village.research.levels[id];

export const burnsOil = (village: Village): boolean => village.levels.light >= OIL.from;
export const isDark = (village: Village): boolean => burnsOil(village) && village.stock.oil + village.piles.oil <= 0;
export const isHungry = (village: Village): boolean => village.stock.fish + village.piles.fish <= 0;

/** 모두가 만드는 양에 곱하는 값 */
export function boostOf(village: Village): number {
  const lamp = isDark(village) ? OIL.darkRate : LAMP[village.lamp].rate;
  const mood = MOOD.work.least + ((MOOD.work.most - MOOD.work.least) * village.mood) / 100;
  return lamp * mood * (1 + TILE_BOOST * village.voyage.cleared.length + studied(village, 'craft') + relicBonus(village.voyage, 'map')) * (village.festival.left > 0 ? FESTIVAL.rate : 1) * healthyShare(village);
}

export const makerOf = (resource: Resource): JobId => JOBS.find((id) => BUILDING[id].makes === resource) ?? 'lumber';

/** 한 사람이 1분에 만드는 양(곱하는 값은 빼고) */
export function rateAt(id: JobId, level: number): number {
  return level < 1 ? 0 : (BUILDING[id].rate ?? 0) * growth(level);
}

/** 그 마을에서 한 사람이 1분에 만드는 양: 일터를 돕는 영웅의 특기까지 */
export const crewRate = (village: Village, id: JobId): number => rateAt(id, village.levels[id]) * (1 + townBonus(village.voyage, id));

/** 그 자원이 1분에 만들어지는 양 */
export function madePerMinute(village: Village, resource: Resource): number {
  const id = makerOf(resource);
  return village.workers[id] * crewRate(village, id) * boostOf(village);
}

/** 그 자원이 1분에 저절로 쓰이는 양: 먹는 물고기와 타는 기름 */
export function usedPerMinute(village: Village, resource: Resource, lamp: Lamp = village.lamp): number {
  const light = village.levels.light;
  if (resource === 'fish') return village.people * PEOPLE.eats * growth(light);
  if (resource === 'oil' && burnsOil(village)) {
    return OIL.share * housing(light) * rateAt('oil', light) * LAMP[lamp].burn * (1 - townBonus(village.voyage, 'lamp')) * (1 - studied(village, 'wick') - relicBonus(village.voyage, 'lens'));
  }
  return 0;
}

/** 건물에 쌓일 수 있는 가장 많은 양: 일자리를 다 채우고 여덟 시간 만든 만큼 */
export function pileCap(village: Village, resource: Resource): number {
  const id = makerOf(resource);
  const level = village.levels[id];
  return Math.floor(slotsOf(level) * rateAt(id, level) * (AWAY_SECONDS / 60));
}

/** 지금대로면 기름이 몇 초 뒤에 떨어지는지. 줄지 않으면 Infinity */
export function oilSeconds(village: Village, lamp: Lamp = village.lamp): number {
  const net = usedPerMinute(village, 'oil', lamp) - madePerMinute(village, 'oil');
  return net <= 0 ? Infinity : ((village.stock.oil + village.piles.oil) / net) * 60;
}

export function moodTarget(village: Village, weather: Weather): number {
  let mood = MOOD.base + WEATHER[weather].mood;
  mood += isDark(village) ? MOOD.dark : LAMP[village.lamp].mood;
  if (isHungry(village)) mood += MOOD.hungry;
  mood += (MOOD.sick * village.sick) / Math.max(1, village.people);
  mood += MOOD.shabby * Math.max(0, village.levels.light - village.levels.hut - 2);
  mood += DECOR_MOOD * village.decor.length;
  if (village.sick === 0) mood += Math.min(MOOD.tea.most, village.workers.herb * MOOD.tea.each);
  return Math.min(100, Math.max(0, mood));
}

// ───────── 시간 ─────────

/** 한 번에 이만큼(초)씩 잘라서 흘린다. 오래 닫아 두었어도 배고픔과 불 꺼짐이 제때 먹힌다. */
const CHUNK = 60;

/** 한 자원을 쌓고 쓴다. 쓰는 것은 건물에 쌓인 것부터 쓰고, 모자라면 창고에서 꺼낸다. */
function flow(village: Village, resource: Resource, minutes: number, boost: number): void {
  const id = makerOf(resource);
  const made = village.workers[id] * crewRate(village, id) * boost * minutes;
  const pile = village.piles[resource] + made - usedPerMinute(village, resource) * minutes;
  if (pile < 0) {
    village.piles[resource] = 0;
    village.stock[resource] = Math.max(0, village.stock[resource] + pile);
    return;
  }
  // 이미 가득 찬 것을 줄이지는 않는다.
  village.piles[resource] = Math.min(pile, Math.max(village.piles[resource], pileCap(village, resource)));
}

function live(village: Village, seconds: number, weather: Weather, events: VillageEvent[]): void {
  const minutes = seconds / 60;
  const wasDark = isDark(village);
  const boost = boostOf(village);
  for (const resource of RESOURCES) flow(village, resource, minutes, boost);
  if (!wasDark && isDark(village)) events.push({ kind: 'dark' });

  const target = moodTarget(village, weather);
  const step = seconds / MOOD.step;
  village.mood += Math.max(-step, Math.min(step, target - village.mood));
  if (village.lamp === 'bright' && burnsOil(village) && !isDark(village)) countQuest(village, 'bright', minutes);
  village.festival.left = Math.max(0, village.festival.left - seconds);

  if (village.people < housing(village.levels.hut) && village.mood >= PEOPLE.arriveMood) {
    village.arriving += seconds / arriveSeconds(village);
    if (village.arriving >= 1) {
      village.arriving = 0;
      village.people += 1;
      events.push({ kind: 'arrived' });
    }
  }

  const hours = seconds / 3600;
  const risk = (isDark(village) ? SICK.dark : WEATHER[weather].sick[village.lamp]) * (1 - relicBonus(village.voyage, 'bell'));
  if (burnsOil(village) && risk > 0 && village.sick < Math.floor(village.people * SICK.most)) {
    village.fever += (risk * hours * village.people) / 8;
    if (village.fever >= 1) {
      village.fever = 0;
      village.sick += 1;
      events.push({ kind: 'sick' });
    }
  }
  if (village.sick > 0) {
    village.care += (SICK.rest + village.workers.herb * SICK.care * growth(Math.max(1, village.levels.herb)) * (1 + townBonus(village.voyage, 'herb'))) * hours;
    if (village.care >= 1) {
      village.care = 0;
      village.sick -= 1;
      events.push({ kind: 'healed' });
    }
  }
}

export function arriveSeconds(village: Village): number {
  const { first, growth: slower, most } = PEOPLE.arrive;
  return Math.min(most, first * slower ** Math.max(0, village.people - PEOPLE.start));
}

/** 공사를 seconds만큼 한다. 끝난 건물은 레벨이 오르고, 새로 지은 일터에는 쉬는 주민이 들어간다. */
function buildOn(village: Village, seconds: number, events: VillageEvent[]): void {
  studyOn(village, seconds, events);
  if (village.works.length === 0) return;
  for (const work of village.works) work.left -= seconds;
  for (const work of village.works.filter((item) => item.left <= 0)) {
    village.levels[work.id] += 1;
    events.push({ kind: 'built', id: work.id, level: village.levels[work.id] });
    if (work.id === 'dock') joinFirst(village.voyage);
    const job = JOBS.find((id) => id === work.id);
    if (job && village.levels[job] === 1) setWorkers(village, job, slotsOf(1));
  }
  village.works = village.works.filter((item) => item.left > 0);
}

function studyOn(village: Village, seconds: number, events: VillageEvent[]): void {
  const { research } = village;
  if (!research.work) return;
  research.work.left -= seconds;
  if (research.work.left > 0) return;
  const { id } = research.work;
  research.work = null;
  research.levels[id] += 1;
  events.push({ kind: 'studied', id, level: research.levels[id] });
}

const workingOn = (village: Village): { left: number }[] => (village.research.work ? [...village.works, village.research.work] : village.works);

/** 마을의 시간을 seconds만큼 흘린다. until은 다 흘린 때(ms)이고, 날씨는 그때그때의 날을 따른다. */
export function advance(village: Village, seconds: number, until: number): VillageEvent[] {
  const events: VillageEvent[] = [];
  let left = Math.max(0, seconds);
  while (left > 0) {
    const next = Math.min(left, CHUNK, ...workingOn(village).map((work) => Math.max(work.left, 0.001)));
    live(village, next, weatherOf(village, rankDayOf(until - left * 1000)), events);
    buildOn(village, next, events);
    left -= next;
  }
  return events;
}

export interface Away {
  seconds: number;
  events: VillageEvent[];
  /** 그동안 늘어난, 거두기를 기다리는 자원 */
  piles: Record<Resource, number>;
}

/** 닫아 둔 동안(savedAt부터 now까지)을 흘린다. 여덟 시간이 넘으면 그 뒤로는 공사만 이어진다. 시계가 뒤로 갔으면 아무 일도 없다. */
export function catchUp(village: Village, now: number): Away {
  const seconds = Math.max(0, (now - village.savedAt) / 1000);
  const lived = Math.min(seconds, AWAY_SECONDS);
  const before = { ...village.piles };
  const events = advance(village, lived, village.savedAt + lived * 1000);
  buildOn(village, seconds - lived, events);
  village.savedAt = now;
  return { seconds, events, piles: record(RESOURCES, (key) => Math.max(0, Math.floor(village.piles[key] - before[key]))) };
}

// ───────── 짓기 ─────────

export const costOf = (id: BuildingId, level: number): Cost => costAt(BUILDING[id].cost, level);

/** 1레벨의 값이 bases일 때 그 레벨의 값 */
export function costAt(bases: Cost, level: number): Cost {
  const cost: Cost = {};
  for (const resource of RESOURCES) {
    const base = bases[resource];
    if (base === undefined || level < (COST_FROM[resource] ?? 1)) continue;
    const value = base * COST_GROWTH ** (Math.min(level, LATE.from) - 1) * LATE.growth ** (Math.min(Math.max(level, LATE.from), LAST.from) - LATE.from) * LAST.growth ** Math.max(0, level - LAST.from);
    const unit = value >= 10_000 ? 500 : value >= 1_000 ? 50 : value >= 100 ? 5 : 1;
    cost[resource] = Math.round(value / unit) * unit;
  }
  return cost;
}

export function secondsFor(id: BuildingId, level: number): number {
  if (id === 'light') return LIGHT_SECONDS[level - 1];
  return level === 1 ? FOUND_SECONDS : Math.round(LIGHT_SECONDS[level - 1] * OTHER_SECONDS);
}

/** 지금 짓기 시작하면 걸리는 시간. 비계 연구와 시계 유물만큼 줄어든다. */
export const buildSeconds = (village: Village, id: BuildingId, level: number): number => Math.round(secondsFor(id, level) * (1 - studied(village, 'frame') - relicBonus(village.voyage, 'clock')));

/** 모자란 자원. 다 있으면 빈 것 */
export function lacking(village: Village, cost: Cost): Cost {
  const lack: Cost = {};
  for (const resource of RESOURCES) {
    const need = (cost[resource] ?? 0) - Math.floor(village.stock[resource]);
    if (need > 0) lack[resource] = need;
  }
  return lack;
}

/** 등대를 올리기 전에 갖춰야 하는데 아직인 건물 */
export function missingFor(village: Village): Array<{ id: BuildingId; level: number }> {
  const needs = LIGHT_NEEDS[village.levels.light - 1] ?? {};
  return BUILDINGS.flatMap((id) => {
    const level = needs[id];
    return level !== undefined && village.levels[id] < level ? [{ id, level }] : [];
  });
}

export type BuildBlock = 'top' | 'locked' | 'working' | 'needs' | 'light' | 'busy' | 'cost';

/** 지금 짓거나 올릴 수 없으면 그 까닭 */
export function buildBlock(village: Village, id: BuildingId): BuildBlock | null {
  const level = village.levels[id];
  if (village.works.some((work) => work.id === id)) return 'working';
  if (level >= TOP_LEVEL) return 'top';
  if (village.levels.light < BUILDING[id].unlock) return 'locked';
  if (id === 'light') {
    if (missingFor(village).length > 0) return 'needs';
  } else if (level >= village.levels.light) return 'light';
  if (village.works.length >= WORK_SLOTS) return 'busy';
  return Object.keys(lacking(village, costOf(id, level + 1))).length > 0 ? 'cost' : null;
}

export function build(village: Village, id: BuildingId): boolean {
  if (buildBlock(village, id)) return false;
  const level = village.levels[id] + 1;
  const cost = costOf(id, level);
  for (const resource of RESOURCES) village.stock[resource] -= cost[resource] ?? 0;
  const total = buildSeconds(village, id, level);
  village.works.push({ id, left: total, total });
  countQuest(village, 'build', 1);
  return true;
}

export const rushCost = (work: { left: number }): number => Math.max(1, Math.ceil(work.left / SHELL_SECONDS));

/** 별조개로 공사를 바로 끝낸다. 끝난 일을 돌려준다. */
export function rush(village: Village, id: BuildingId): VillageEvent[] {
  const work = village.works.find((item) => item.id === id);
  const events: VillageEvent[] = [];
  if (!work || village.shells < rushCost(work)) return events;
  village.shells -= rushCost(work);
  work.left = 0;
  buildOn(village, 0, events);
  return events;
}

/** 마을의 평판: 등대 레벨마다 1000, 다른 건물은 레벨마다 1, 걷은 안개는 칸마다 1. 줄어들지 않는다. */
export function reputationOf(village: Village): number {
  return BUILDINGS.reduce((sum, id) => sum + village.levels[id] * (id === 'light' ? 1000 : 1), village.voyage.cleared.length);
}

// ───────── 거두기와 일자리 ─────────

/** 그 자원을 거둔다. 거둔 양을 돌려준다. */
export function harvest(village: Village, resource: Resource): number {
  const amount = Math.floor(village.piles[resource]);
  if (amount < 1) return 0;
  village.piles[resource] -= amount;
  village.stock[resource] += amount;
  countQuest(village, 'harvest', 1);
  return amount;
}

/** 그 일터의 사람 수를 정한다. 일자리와 쉬는 주민만큼까지만 는다. */
export function setWorkers(village: Village, id: JobId, count: number): void {
  const most = Math.min(slotsOf(village.levels[id]), village.workers[id] + idle(village));
  village.workers[id] = Math.max(0, Math.min(most, Math.floor(count)));
}

export const openSlots = (village: Village): number =>
  JOBS.reduce((sum, id) => sum + slotsOf(village.levels[id]) - village.workers[id], 0);

/** 알아서 맡기기: 먹을 것과 기름을 먼저 채우고, 앓는 사람을 돌보고, 나머지는 다음에 지을 것에 모자란 자원으로 보낸다. */
export function autoAssign(village: Village, weather: Weather): void {
  for (const id of JOBS) village.workers[id] = 0;
  const boost = boostOf(village) / (village.festival.left > 0 ? FESTIVAL.rate : 1);
  const cover = (resource: Resource): void => {
    const id = makerOf(resource);
    const one = crewRate(village, id) * boost;
    if (one > 0) setWorkers(village, id, Math.ceil((usedPerMinute(village, resource) * 1.05) / one));
  };
  cover('fish');
  cover('oil');
  if (village.sick > 0 || (weather === 'thick' && village.lamp !== 'bright')) setWorkers(village, 'herb', 1 + Math.floor(village.sick / 3));

  const goal = nextBuild(village);
  const cost = goal ? costOf(goal, village.levels[goal] + 1) : {};
  const wait = (resource: Resource): number => {
    const id = makerOf(resource);
    if (village.workers[id] >= slotsOf(village.levels[id])) return -1;
    const lack = Math.max(1, (cost[resource] ?? 0) - village.stock[resource] - village.piles[resource]);
    const spare = village.workers[id] * crewRate(village, id) * boost - usedPerMinute(village, resource);
    return lack / Math.max(0.1, spare);
  };
  while (idle(village) > 0) {
    const best = [...RESOURCES].sort((a, b) => wait(b) - wait(a))[0];
    if (wait(best) < 0) break;
    const id = makerOf(best);
    setWorkers(village, id, village.workers[id] + 1);
  }
  setWorkers(village, 'herb', village.workers.herb + idle(village));
}

// ───────── 다음 할 일 ─────────

/** 등대를 올리는 데 다음으로 필요한 건물. 다 갖췄으면 등대이고, 더 올릴 것이 없으면 null */
export function nextBuild(village: Village): BuildingId | null {
  const building = (id: BuildingId): boolean => village.works.some((work) => work.id === id);
  const open = missingFor(village).filter(({ id }) => !building(id));
  if (open.length > 0) return open[0].id;
  if (missingFor(village).length === 0 && village.levels.light < TOP_LEVEL && !building('light')) return 'light';
  const rest = BUILDINGS.filter((id) => id !== 'light' && !building(id) && village.levels.light >= BUILDING[id].unlock && village.levels[id] < village.levels.light);
  return rest.sort((a, b) => village.levels[a] - village.levels[b])[0] ?? null;
}

export interface Goal {
  text: string;
  /** 누르면 여는 창 */
  target: BuildingId | 'people' | 'map' | 'heroes' | 'night' | 'research' | 'decor' | null;
  /** 지금 할 수 있는 일은 없고 모이거나 끝나기를 기다려야 하면 true */
  waiting?: boolean;
}

const topicMark = (word: string): string => ((word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? '을' : '를');

export function goalOf(village: Village): Goal {
  if (burnsOil(village) && oilSeconds(village) < 30 * 60) {
    return village.levels.oil > 0
      ? { text: isDark(village) ? '등대 불이 꺼졌어요! 기름을 짜요' : '기름이 곧 떨어져요', target: 'people' }
      : { text: '기름이 떨어지기 전에 기름집을 지어요', target: 'oil' };
  }
  if (isHungry(village) && village.levels.fisher > 0) return { text: '물고기가 모자라요. 어부를 늘려요', target: 'people' };
  if (idle(village) > 0 && openSlots(village) > 0) return { text: `쉬는 주민 ${idle(village)}명에게 일을 맡겨요`, target: 'people' };
  const next = nextBuild(village);
  if (!next) {
    return village.works.length > 0
      ? { text: '공사가 끝나기를 기다려요', target: village.works[0].id, waiting: true }
      : { text: '지금 있는 등대를 다 키웠어요!', target: null, waiting: true };
  }
  const name = BUILDING[next].name;
  const level = village.levels[next] + 1;
  const lack = lacking(village, costOf(next, level));
  const short = RESOURCES.find((resource) => lack[resource] !== undefined);
  if (short) return { text: `${name} ${level}레벨까지 ${RESOURCE_NAME[short]} ${formatAmount(lack[short] ?? 0)} 더`, target: next, waiting: true };
  return { text: level === 1 ? `${name}${topicMark(name)} 지어요` : `${name}${topicMark(name)} ${level}레벨로 올려요`, target: next };
}

// ───────── 축제, 상자, 의뢰 ─────────

export const canFestival = (village: Village, now: number): boolean => village.festival.day < rankDayOf(now);

export function openFestival(village: Village, now: number): boolean {
  if (!canFestival(village, now)) return false;
  village.festival = { day: rankDayOf(now), left: FESTIVAL.seconds };
  countQuest(village, 'festival', 1);
  return true;
}

export interface CrateGift {
  resource: Resource;
  amount: number;
  shell: boolean;
}

/** 표류 상자를 건진다. 지금 만들 수 있는 자원 가운데 하나가 들어 있다. */
export function openCrate(village: Village, random: () => number): CrateGift {
  const kinds = RESOURCES.filter((resource) => village.levels[makerOf(resource)] > 0);
  const resource = kinds[Math.floor(random() * kinds.length)] ?? 'wood';
  const id = makerOf(resource);
  const amount = Math.max(12, Math.round((2 * rateAt(id, village.levels[id]) * CRATE.worth) / 60));
  const shell = random() < CRATE.shell;
  village.stock[resource] += amount;
  if (shell) village.shells += 1;
  countQuest(village, 'crate', 1);
  return { resource, amount, shell };
}

/** 날이 바뀌었으면 오늘의 의뢰를 새로 정한다. */
export function rollQuests(village: Village, now: number): void {
  const day = rankDayOf(now);
  // 시계가 뒤로 갔으면 받은 의뢰를 다시 내지 않는다.
  if (day <= village.quests.day) return;
  const list = [...QUEST_IDS]
    .filter((id) => (id !== 'bright' || burnsOil(village)) && (id !== 'hunt' || village.levels.dock > 0))
    .sort((a, b) => dayRoll(day, 10 + QUEST_IDS.indexOf(a)) - dayRoll(day, 10 + QUEST_IDS.indexOf(b)))
    .slice(0, QUESTS_A_DAY);
  village.quests = { day, list: list.map((id) => ({ id, done: 0, claimed: false })) };
}

export function countQuest(village: Village, id: QuestId, amount: number): void {
  const quest = village.quests.list.find((item) => item.id === id);
  if (quest) quest.done = Math.min(QUESTS[id].goal, quest.done + amount);
}

export const questReady = (quest: Quest): boolean => !quest.claimed && quest.done >= QUESTS[quest.id].goal;

/** 의뢰 하나에 받는 별조개 */
export const questShells = (village: Village): number => QUEST_SHELLS + relicBonus(village.voyage, 'pouch');

export function claimQuest(village: Village, index: number): number {
  const quest = village.quests.list[index];
  if (!quest || !questReady(quest)) return 0;
  const shells = questShells(village);
  quest.claimed = true;
  village.shells += shells;
  addDeed(village, 'quest');
  return shells;
}

/** 그 날이 든 주의 월요일 */
export const weekOf = (day: number): number => rankDayOf(rankWeekStart(rankDayStart(day)));

/** 주가 바뀌었으면 이번 주의 활약을 새로 센다. 시계가 뒤로 갔으면 그대로 둔다. */
export function rollWeek(village: Village, now: number): void {
  const week = weekOf(rankDayOf(now));
  if (week > village.deeds.week) village.deeds = { week, points: 0 };
}

/** 이번 주의 활약을 더한다. day를 주면(지난 밤을 나중에 치를 때) 그 날이 이번 주일 때만 더한다. */
export function addDeed(village: Village, kind: keyof typeof DEEDS, count = 1, day?: number): void {
  if (day === undefined || weekOf(day) === village.deeds.week) village.deeds.points += DEEDS[kind] * count;
}

/** 다음 날이 시작될 때까지 남은 시간(초) */
export const untilTomorrow = (now: number): number => (rankDayStart(rankDayOf(now) + 1) - now) / 1000;

// ───────── 글 ─────────

/** 1만이 넘으면 "1.2만"으로 줄인다. */
export function formatAmount(value: number): string {
  const whole = Math.floor(value);
  if (whole < 10_000) return String(whole);
  const man = whole / 10_000;
  return `${man < 100 ? Math.floor(man * 10) / 10 : Math.floor(man)}만`;
}

export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  if (whole < 60) return `${whole}초`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return whole % 60 > 0 && minutes < 10 ? `${minutes}분 ${whole % 60}초` : `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 > 0 ? `${hours}시간 ${minutes % 60}분` : `${hours}시간`;
}

// ───────── 저장된 값 다듬기 ─────────

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown, least: number, most: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : fallback;
const whole = (value: unknown, least: number, most: number, fallback: number): number => Math.floor(num(value, least, most, fallback));
const MOST = 1e12;

export function normalizeVillage(raw: unknown): Village | null {
  if (!isObject(raw) || !isObject(raw.levels) || typeof raw.savedAt !== 'number' || !Number.isFinite(raw.savedAt)) return null;
  const savedAt = raw.savedAt;
  const base = createVillage(savedAt);
  const part = (value: unknown): Record<string, unknown> => (isObject(value) ? value : {});
  const levels = part(raw.levels);
  const light = whole(levels.light, 1, TOP_LEVEL, 1);
  const village: Village = {
    ...base,
    founded: whole(raw.founded, 0, base.founded, base.founded),
    levels: record(BUILDINGS, (id) => (id === 'light' ? light : light < BUILDING[id].unlock ? 0 : whole(levels[id], id === 'hut' ? 1 : 0, light, 0))),
    stock: record(RESOURCES, (key) => num(part(raw.stock)[key], 0, MOST, 0)),
    piles: record(RESOURCES, (key) => num(part(raw.piles)[key], 0, MOST, 0)),
    mood: num(raw.mood, 0, 100, MOOD.start),
    lamp: LAMPS.find((lamp) => lamp === raw.lamp) ?? 'normal',
    arriving: num(raw.arriving, 0, 1, 0),
    fever: num(raw.fever, 0, 1, 0),
    care: num(raw.care, 0, 1, 0),
    shells: whole(raw.shells, 0, 1e6, 0),
    // 길잡이가 생기기 전의 마을은 이미 알 만큼 아는 마을이다.
    guide: GUIDE_STEPS.find((id) => id === raw.guide) ?? 'done',
    festival: { day: whole(part(raw.festival).day, 0, base.founded, 0), left: num(part(raw.festival).left, 0, FESTIVAL.seconds, 0) },
  };
  village.voyage = normalizeVoyage(raw.voyage, village.levels.dock, base.founded);
  village.people = whole(raw.people, 1, housing(village.levels.hut), PEOPLE.start);
  village.sick = whole(raw.sick, 0, Math.floor(village.people * SICK.most), 0);
  for (const id of JOBS) setWorkers(village, id, whole(part(raw.workers)[id], 0, 99, 0));
  for (const item of Array.isArray(raw.works) ? raw.works : []) {
    if (!isObject(item) || village.works.length >= WORK_SLOTS) continue;
    const id = BUILDINGS.find((key) => key === item.id);
    if (!id || village.works.some((work) => work.id === id)) continue;
    const level = village.levels[id];
    if (level >= TOP_LEVEL || light < BUILDING[id].unlock || (id !== 'light' && level >= light)) continue;
    const total = secondsFor(id, level + 1);
    village.works.push({ id, total, left: num(item.left, 0, total, total) });
  }
  const research = part(raw.research);
  const benched = village.levels.bench > 0;
  if (benched) village.research.levels = record(RESEARCHES, (id) => whole(part(research.levels)[id], 0, RESEARCH_TOP, 0));
  const study = part(research.work);
  const studying = RESEARCHES.find((id) => id === study.id);
  if (benched && studying && village.research.levels[studying] < RESEARCH_TOP) {
    const total = num(study.total, 1, 24 * 3600, 60);
    village.research.work = { id: studying, total, left: num(study.left, 0, total, total) };
  }
  const night = part(raw.night);
  const fighting = part(night.fighting);
  const again = part(night.again);
  village.night = {
    done: whole(night.done, 0, base.founded, 0),
    held: whole(night.held, 0, 3, 0),
    fighting: typeof fighting.day === 'number' ? { day: whole(fighting.day, 0, base.founded, 0), held: whole(fighting.held, 0, 3, 0) } : null,
    again:
      typeof again.day === 'number'
        ? { day: whole(again.day, 0, base.founded, 0), held: whole(again.held, 0, 2, 0), now: Math.max(whole(again.held, 0, 2, 0), whole(again.now, 0, 2, 0)), sick: whole(again.sick, 0, 99, 0) }
        : null,
  };
  village.trades = { day: whole(part(raw.trades).day, 0, base.founded, 0), count: whole(part(raw.trades).count, 0, TRADE.aDay, 0) };
  village.decor = DECORS.filter((id) => Array.isArray(raw.decor) && raw.decor.includes(id));
  village.deeds = { week: whole(part(raw.deeds).week, 0, base.deeds.week, 0), points: whole(part(raw.deeds).points, 0, 1e5, 0) };
  rollWeek(village, savedAt);
  const quests = part(raw.quests);
  const day = whole(quests.day, 0, base.founded, 0);
  const list = (Array.isArray(quests.list) ? quests.list : []).flatMap((item): Quest[] => {
    const id = isObject(item) ? QUEST_IDS.find((key) => key === item.id) : undefined;
    return isObject(item) && id ? [{ id, done: num(item.done, 0, QUESTS[id].goal, 0), claimed: item.claimed === true }] : [];
  });
  village.quests = { day, list: list.slice(0, QUESTS_A_DAY) };
  rollQuests(village, savedAt);
  return village;
}
