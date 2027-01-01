/**
 * 할 일 줄: 지금 하면 좋은 일 하나. 오늘 밤에 오는 짐승이 먼저이고, 다음은 마을, 연구, 탐험이다.
 */
import { missedNight, nightPhase } from './night';
import { easyDecor } from './market';
import { canStudy } from './research';
import { goalOf, type Goal, type Village } from './rules';
import { anyForge, voyageGoal } from './voyage';

export function harborGoal(village: Village, now: number): Goal {
  const phase = nightPhase(village, now);
  if (phase === 'open') return { text: '짙은 안개가 몰려와요! 마을을 지켜요', target: 'night' };
  const goal = goalOf(village);
  if (!goal.waiting) return goal;
  if (missedNight(village, now)) return { text: '놓친 어젯밤을 한 번 다시 막아 봐요', target: 'night' };
  if (canStudy(village)) return { text: '작업대에서 새 연구를 시작해요', target: 'research' };
  const voyage = voyageGoal(village);
  if (voyage.target === 'map') return voyage;
  if (anyForge(village)) return { text: '무쇠로 영웅의 장비를 벼려요', target: 'heroes' };
  if (phase === 'later') return { text: '오늘 밤 짐승이 몰려와요. 미리 준비해요', target: 'night' };
  return easyDecor(village) ? { text: '넉넉한 자원으로 마을을 꾸며 봐요', target: 'decor' } : goal;
}
