/**
 * 초반 길잡이: 등대지기 하람이 첫 건물부터 첫 항해까지 할 일을 하나씩 짚어 준다.
 * 걸음은 적힌 차례대로 가고, 이미 해낸 걸음은 건너뛴다. 아직 때가 아닌 걸음(when)에서는 말없이 기다린다.
 * 화면은 guide-view.ts에 있다.
 */
import { DEEDS, GUIDE_GIFT, GUIDE_STEPS, OIL, RESOURCE_NAME, RESOURCES, type BuildingId, type GuideId } from './data';
import { buildBlock, costOf, formatAmount, idle, lacking, missingFor, openSlots, type Village } from './rules';

/** 손가락이 가리키는 곳: 섬의 건물이나 아래쪽 단추 */
export type GuideSpot = { kind: 'plot'; id: BuildingId } | { kind: 'button'; name: 'people' | 'dock' | 'collect' };

export interface GuideLine {
  id: GuideId;
  text: string;
  /** 눌러 볼 곳. 기다리거나 읽기만 하는 걸음이면 null */
  spot: GuideSpot | null;
  /** 눌러서 열린 창에서 이어서 누를 단추 */
  mark: 'build' | 'auto' | null;
  /** 읽고 눌러서 넘기는 걸음이면 단추에 적을 말 */
  next: string | null;
}

interface Step {
  /** 이 걸음을 꺼낼 때가 되었는지. 없으면 바로 꺼낸다. */
  when?(village: Village): boolean;
  /** 해냈는지. 없으면 passGuide로 넘긴다. */
  done?(village: Village): boolean;
  line(village: Village): Omit<GuideLine, 'id'>;
}

const started = (village: Village, id: BuildingId, level: number): boolean => village.levels[id] >= level || village.works.some((work) => work.id === id && village.levels[id] + 1 >= level);

/** 건물 하나를 짓거나 올리게 한다. 자원이 모자라면 얼마나 더 모아야 하는지 알려 주고 거두기를 짚는다. */
function raise(village: Village, id: BuildingId, text: string, wait: string): Omit<GuideLine, 'id'> {
  const lack = lacking(village, costOf(id, village.levels[id] + 1));
  const short = RESOURCES.find((resource) => lack[resource] !== undefined);
  if (!short) return { text, spot: buildBlock(village, id) === null ? { kind: 'plot', id } : null, mark: 'build', next: null };
  const ready = village.piles[short] >= 5;
  return {
    text: `${wait} ${RESOURCE_NAME[short]} ${formatAmount(lack[short] ?? 0)}개만 더 모아요${ready ? '. 쌓인 것을 거둬 볼까요?' : ''}`,
    spot: ready ? { kind: 'button', name: 'collect' } : null,
    mark: null,
    next: null,
  };
}

const STEPS: Readonly<Record<Exclude<GuideId, 'done'>, Step>> = {
  lumber: {
    done: (village) => started(village, 'lumber', 1),
    line: (village) => raise(village, 'lumber', '먼저 나무가 있어야 해요. 벌목장을 지어 볼까요?', '벌목장을 지으려면'),
  },
  fisher: {
    done: (village) => started(village, 'fisher', 1),
    line: (village) => raise(village, 'fisher', '두 곳을 함께 지을 수 있어요. 먹을 것을 구할 어부집도 지어요', '어부집을 지으려면'),
  },
  collect: {
    when: (village) => village.levels.lumber > 0 && village.piles.wood >= 3,
    line: () => ({ text: '주민이 해 온 나무가 쌓였어요. 거두기를 누르면 모두 거둬요', spot: { kind: 'button', name: 'collect' }, mark: null, next: null }),
  },
  light: {
    when: (village) => missingFor(village).length === 0 || village.levels.light > 1,
    done: (village) => started(village, 'light', 2),
    line: (village) => raise(village, 'light', '이제 등대를 키워요. 빛이 멀리 닿을수록 마을이 넓어져요', '등대를 키우려면'),
  },
  oil: {
    when: (village) => village.levels.light >= 2,
    done: (village) => started(village, 'oil', 1),
    line: (village) => raise(village, 'oil', '새 자리가 나왔어요! 이제 등대가 기름을 쓰니 기름집을 지어요', '기름집을 지으려면'),
  },
  people: {
    when: (village) => village.levels.oil > 0,
    done: (village) => idle(village) === 0 || openSlots(village) === 0,
    line: () => ({ text: '쉬는 주민이 있어요. 알아서 맡기기를 누르면 일을 나눠 줘요', spot: { kind: 'button', name: 'people' }, mark: 'auto', next: null }),
  },
  gift: {
    line: () => ({ text: `참 잘했어요! 이제 노란 줄을 따라가요. 별조개 ${GUIDE_GIFT}개를 드릴게요`, spot: null, mark: null, next: '받기' }),
  },
  dock: {
    when: (village) => buildBlock(village, 'dock') !== 'locked',
    done: (village) => started(village, 'dock', 1),
    line: (village) => raise(village, 'dock', '선착장을 지어 주세요! 저와 친구들이 안개 바다로 나갈게요', '선착장을 지으려면'),
  },
  sail: {
    when: (village) => village.levels.dock > 0,
    done: (village) => village.voyage.cleared.length > 0,
    line: () => ({ text: '첫 항해예요! 싸울 때 반짝이는 기술을 직접 누르면 더 세요', spot: { kind: 'button', name: 'dock' }, mark: null, next: null }),
  },
};

function goOn(village: Village): void {
  village.guide = GUIDE_STEPS[GUIDE_STEPS.indexOf(village.guide as (typeof GUIDE_STEPS)[number]) + 1] ?? 'done';
}

/** 해낸 걸음을 넘긴다. 넘긴 것이 있으면 true */
export function syncGuide(village: Village): boolean {
  const from = village.guide;
  while (village.guide !== 'done' && STEPS[village.guide].done?.(village)) goOn(village);
  return village.guide !== from;
}

/** 지금 하람이 할 말. 안내가 끝났거나 아직 때가 아니면 null */
export function guideLine(village: Village): GuideLine | null {
  if (village.guide === 'done') return null;
  const step = STEPS[village.guide];
  if (step.when && !step.when(village)) return null;
  return { id: village.guide, ...step.line(village) };
}

/** 눌러서 넘기는 걸음을 넘긴다. 받은 별조개 수를 돌려준다. */
export function passGuide(village: Village, id: GuideId): number {
  if (village.guide !== id || id === 'done') return 0;
  const gift = id === 'gift' ? GUIDE_GIFT : 0;
  village.shells += gift;
  goOn(village);
  return gift;
}

export function skipGuide(village: Village): void {
  village.guide = 'done';
}

// ───────── 길잡이 책 ─────────

/** 언제든 다시 펼쳐 보는 도움말. 등대 창에서 연다. */
export const HANDBOOK: readonly { title: string; lines: readonly string[] }[] = [
  { title: '등대와 빛', lines: ['등대가 자라면 안개가 걷히고 새 자리가 나와요', '다른 건물은 등대 레벨까지 올릴 수 있어요', '무엇을 할지 모르겠으면 아래 노란 줄을 눌러요'] },
  { title: '주민과 일터', lines: ['일터마다 주민을 맡겨야 자원이 쌓여요', '쌓인 것은 말풍선이나 거두기로 거둬요', '물고기가 떨어지면 배가 고파 기분이 나빠져요', '주민 창의 알아서 맡기기가 가장 쉬워요'] },
  { title: '등불과 기름', lines: [`등대 ${OIL.from}레벨부터 등불이 기름을 써요`, '기름이 떨어지면 불이 꺼지고 주민이 앓아요', '안개가 짙은 날에는 환하게 켜 두면 안전해요', '하루 한 번 등대 축제로 두 배를 모아요'] },
  { title: '안개 바다 탐험', lines: ['선착장을 지으면 영웅들과 바다로 나가요', '싸움은 저절로 하고, 기술은 직접 누르면 더 세요', '적이 힘을 모을 때 기술을 쓰면 끊을 수 있어요', '힘이 모자라면 영웅을 키우고 다시 가요'] },
  { title: '장비와 유물', lines: ['불꽃 바위 섬을 지나면 무쇠로 장비를 벼려요', '무쇠는 잠긴 도시와 떠도는 짐승, 안개 밤에서 나와요', '바다의 안개를 다 걷으면 유물을 찾아요', '유물은 별조개로 닦으면 더 세져요'] },
  { title: '짙은 안개 밤', lines: ['방벽을 지으면 화요일과 금요일 밤에 짐승이 와요', '직접 지켜도 되고 맡겨 두어도 돼요', '놓치면 주민 몇이 앓지만 건물은 그대로예요', '아예 놓친 밤은 다음 날 한 번 다시 막을 수 있어요'] },
  { title: '남는 것과 이번 주 활약', lines: ['의뢰 창의 교환소에서 자원을 별조개로 바꿔요', '오두막에서 마을을 꾸미면 기분이 좋아져요', `안개 한 칸 ${DEEDS.tile}점, 막은 물결 ${DEEDS.wave}점이에요`, `떠도는 짐승과 의뢰는 ${DEEDS.hunt}점씩, 월요일에 새로 세요`] },
];
