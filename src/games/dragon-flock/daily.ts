/**
 * 아기 용 비행대의 오늘의 비행: 날마다 누구에게나 같은 하늘길(끝없는 비행의 길을 그날의 씨앗으로 놓은 것)을
 * 누구나 같은 용 마을의 강화로 날고, 가장 멀리 난 거리(m)로 오늘의 랭킹에서 겨룬다. 몇 번이든 다시 할 수 있다.
 * 날은 다른 게임의 오늘의 판, 오늘의 랭킹과 같다(online/protocol.ts의 rankDayOf):
 * 기기가 어느 나라에 있든 한국 시각으로 0시에 하루가 넘어간다.
 *
 * 길을 알고 다시 할수록 멀리 가는 판이라 단계의 최고 기록과 전체 랭킹에는 넣지 않는다(씬의 offRecordNote).
 * 한 판으로는 세고 코인도 준다. 이 게임은 오늘의 랭킹이 있는 게임의 목록(protocol.ts의 DAILY_BOARD)에 들어 있다.
 * 판을 만드는 것은 sim.ts의 createDaily, 기록은 store.ts의 DragonMeta.daily가 맡는다.
 */
import { isRankDay, rankDayOf, rankDayStart } from '../../online/protocol';

const DAY_MS = 86_400_000;

/** 그 시각이 며칠째인지(한국 시각, 1970년 1월 1일이 0) */
export function dayIndexOf(date: Date): number {
  return rankDayOf(date.getTime());
}

/** 날짜를 "1월 1일" 꼴로 */
export function dayLabel(day: number): string {
  const date = new Date(day * DAY_MS);
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
}

/** 그날(day)이 끝나고 새 날의 길과 랭킹이 시작되는 때를 이 기기의 시각으로 적는다. 한국에서는 "0시"다. */
export function dayResetLabel(day: number): string {
  const reset = new Date(rankDayStart(day + 1));
  const minutes = reset.getMinutes();
  return `${reset.getHours()}시${minutes > 0 ? ` ${minutes}분` : ''}`;
}

/**
 * 끝난 판의 점수를 올릴 오늘의 랭킹의 날. 올리지 않는 판이면 null이다.
 * 오늘의 비행이고 그 날이 지금(now)의 랭킹 날과 같을 때만 올린다. 날이 넘어간 뒤에 끝낸 어제의 판은 올리지 않는다.
 */
export function boardDayOf(day: number | null, now: number): number | null {
  return day !== null && isRankDay(day) && day === rankDayOf(now) ? day : null;
}

export const DAILY_TEXT = {
  name: '오늘의 비행',
  intro: '모두 같은 하늘길을 같은 용 마을로 날아요',
  rule: '둥지는 모두 3레벨 · 가장 멀리 난 거리로 겨뤄요',
  none: '오늘은 아직 날지 않았어요',
  best: (far: number, plays: number): string => `오늘 최고 ${far}m · ${plays}번 날았어요`,
  start: '오늘의 비행 출발!',
  /** 결과 화면의 최고 기록 자리 */
  offToday: '오늘의 비행은 그날의 기록에만 남아요',
  offPast: '날이 지나서 기록에 안 남아요',
  statFar: '날아온 거리',
  statBest: '오늘 최고',
  newBest: '오늘의 새 기록!',
} as const;

export const RANK_TEXT = {
  title: '오늘의 랭킹',
  loading: '랭킹을 불러오는 중...',
  retry: '다시 불러오기',
  empty: '오늘은 아직 아무도 없어요.\n첫 번째로 이름을 올려 보세요!',
  guest: '닉네임을 정하면 오늘의 비행 기록이\n랭킹에 올라가요.',
  join: '닉네임 정하고 참여하기',
  rename: '닉네임 바꾸기',
  none: '오늘의 비행을 마치면 올라가요',
  slow: '기록은 잠시 뒤에 올라가요',
  unsent: '기록을 아직 올리지 못했어요',
} as const;

/** 랭킹 목록 위의 한 줄: 무엇으로 겨루는 랭킹이고 언제 새로 시작하는지 */
export function rankNote(day: number): string {
  return `같은 하늘길로 겨뤄요 · ${dayResetLabel(day)}에 새로 시작`;
}
