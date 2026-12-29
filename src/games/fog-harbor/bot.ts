/**
 * 자동 플레이. 하루에 몇 번 들르는 사람을 흉내 내어, 등대가 며칠 만에 어디까지 자라는지 센다.
 * 첫날은 firstMinutes 동안 붙어서 하고, 그 뒤로는 hours에 적힌 때마다 visitMinutes씩 들른다.
 */
import { rankDayOf, rankDayStart } from '../../online/protocol';
import { CRATE, JOBS, RESOURCES, TOP_LEVEL, type Lamp } from './data';
import {
  advance,
  autoAssign,
  build,
  canFestival,
  catchUp,
  claimQuest,
  createVillage,
  harvest,
  isDark,
  isHungry,
  nextBuild,
  oilSeconds,
  openCrate,
  openFestival,
  rollQuests,
  rush,
  rushCost,
  weatherOf,
  type Village,
} from './rules';

export interface BotPlan {
  firstMinutes: number;
  /** 들르는 시각(한국 시각, 시) */
  hours: readonly number[];
  visitMinutes: number;
  /** 고를 수 있으면 켜 두는 빛 */
  lamp: Lamp;
  /** 별조개, 축제, 상자를 챙기는지 */
  careful: boolean;
}

export const REGULAR: BotPlan = { firstMinutes: 60, hours: [8, 12.5, 18, 22.5], visitMinutes: 5, lamp: 'normal', careful: true };

export interface BotReport {
  village: Village;
  /** 등대가 그 레벨이 된 때(마을을 세우고 지난 시간, 시). 첫 칸이 1레벨이다. */
  reached: number[];
  darkVisits: number;
  hungryVisits: number;
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function play(plan: BotPlan, days: number, start = Date.parse('2027-01-04T19:00:00+09:00')): BotReport {
  const village = createVillage(start);
  const random = seeded(7);
  const report: BotReport = { village, reached: [0], darkVisits: 0, hungryVisits: 0 };
  let now = start;
  const note = (): void => {
    while (report.reached.length < village.levels.light) report.reached.push((now - start) / 3_600_000);
  };

  const session = (minutes: number): void => {
    catchUp(village, now);
    if (isDark(village)) report.darkVisits += 1;
    if (isHungry(village)) report.hungryVisits += 1;
    let crateIn: number = CRATE.every[0];
    for (let second = 0; second < minutes * 60; second += 5) {
      rollQuests(village, now);
      const weather = weatherOf(village, rankDayOf(now));
      if (second % 30 === 0) {
        for (const resource of RESOURCES) harvest(village, resource);
        village.lamp = plan.careful && weather === 'thick' && oilSeconds(village, 'bright') > 9 * 3600 ? 'bright' : plan.lamp;
        autoAssign(village, weather);
      }
      if (plan.careful) {
        village.quests.list.forEach((_, index) => claimQuest(village, index));
        if (canFestival(village, now)) openFestival(village, now);
        crateIn -= 5;
        if (crateIn <= 0) {
          openCrate(village, random);
          crateIn = CRATE.every[0] + random() * (CRATE.every[1] - CRATE.every[0]);
        }
        for (const work of [...village.works]) if (rushCost(work) <= village.shells && rushCost(work) > 1) rush(village, work.id);
      }
      for (let tries = 0; tries < 2; tries += 1) {
        const next = nextBuild(village);
        if (!next || !build(village, next)) break;
      }
      now += 5000;
      advance(village, 5, now);
      village.savedAt = now;
      note();
    }
  };

  session(plan.firstMinutes);
  for (let day = rankDayOf(start) + 1; day <= rankDayOf(start) + days && village.levels.light < TOP_LEVEL; day += 1) {
    for (const hour of plan.hours) {
      now = rankDayStart(day) + hour * 3_600_000;
      catchUp(village, now);
      note();
      session(plan.visitMinutes);
    }
  }
  return report;
}

/** 일하는 사람 수를 짧게 적는다. 값을 맞출 때 본다. */
export const crewOf = (village: Village): string => JOBS.map((id) => village.workers[id]).join('/');
