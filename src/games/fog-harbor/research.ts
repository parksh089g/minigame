/**
 * 작업대의 연구. 한 번에 하나씩 하고, 공사처럼 마을을 닫아 두어도 이어진다(rules.ts의 advance와 catchUp).
 */
import { LIGHT_SECONDS, RESEARCH, RESEARCH_NEEDS, RESEARCH_TIME, RESEARCH_TOP, RESEARCH_WORTH, RESEARCHES, RESOURCES, type Cost, type ResearchId } from './data';
import { townBonus } from './heroes';
import { advance, costAt, lacking, rushCost, type Village, type VillageEvent } from './rules';

/** 그 단계를 연구하는 데 필요한 작업대 레벨 */
export const benchFor = (level: number): number => RESEARCH_NEEDS[level - 1];

/** 그 작업대로 할 수 있는 가장 높은 단계 */
export const studySteps = (bench: number): number => RESEARCH_NEEDS.filter((need) => need <= bench).length;

export const studyCost = (id: ResearchId, level: number): Cost => costAt(RESEARCH[id].cost, RESEARCH_WORTH[level - 1]);

/** 그 단계를 지금 시작하면 걸리는 시간. 작업대를 돕는 영웅이 있으면 줄어든다. */
export function studySeconds(village: Village, level: number): number {
  const base = LIGHT_SECONDS[RESEARCH_WORTH[level - 1] - 1] * RESEARCH_TIME;
  return Math.round(base * (1 - townBonus(village.voyage, 'bench')));
}

export type StudyBlock = 'top' | 'bench' | 'busy' | 'cost';

export function studyBlock(village: Village, id: ResearchId): StudyBlock | null {
  const level = village.research.levels[id];
  if (level >= RESEARCH_TOP) return 'top';
  if (village.levels.bench < benchFor(level + 1)) return 'bench';
  if (village.research.work) return 'busy';
  return Object.keys(lacking(village, studyCost(id, level + 1))).length > 0 ? 'cost' : null;
}

export function startStudy(village: Village, id: ResearchId): boolean {
  if (studyBlock(village, id)) return false;
  const level = village.research.levels[id] + 1;
  const cost = studyCost(id, level);
  for (const resource of RESOURCES) village.stock[resource] -= cost[resource] ?? 0;
  const total = studySeconds(village, level);
  village.research.work = { id, left: total, total };
  return true;
}

/** 별조개로 연구를 바로 끝낸다. */
export function rushStudy(village: Village): VillageEvent[] {
  const { work } = village.research;
  if (!work || village.shells < rushCost(work)) return [];
  village.shells -= rushCost(work);
  work.left = 0;
  return advance(village, 0.001, village.savedAt);
}

/** 지금 바로 시작할 수 있는 연구가 있는지 */
export const canStudy = (village: Village): boolean => RESEARCHES.some((id) => studyBlock(village, id) === null);
