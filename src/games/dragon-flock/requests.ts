/**
 * 주민의 부탁: 날마다 하늘섬에 돌아온 주민 가운데 셋(주민이 적으면 그만큼)이 별사탕을 조금 나눠 달라고 한다.
 * 들어주면 앱의 코인을 받고, 그날의 부탁을 다 들어주면 코인을 더 받는다. 다 키운 뒤에 남는 별사탕을 쓸 곳이다.
 * 누가 부탁하는지와 얼마를 바라는지는 그날(daily.ts의 dayIndexOf)과 돌아온 주민으로만 정해진다.
 * 그날 처음 들어줄 때 그날의 부탁을 저장해 두므로, 그 뒤에 주민이 늘어도 그날의 부탁은 바뀌지 않는다.
 * 화면과 저장소에 기대지 않는 순수한 값과 함수만 둔다.
 */
import { REGION_SIZE, RESIDENTS } from './data';

/** 하루에 오는 부탁의 수, 한 부탁을 들어주면 받는 코인, 그날의 부탁을 다 들어주면 더 받는 코인 */
export const REQUEST = { perDay: 3, coins: 5, bonus: 5 } as const;

/** 저장하는 그날의 부탁: 날(없으면 0), 부탁한 주민들(RESIDENTS의 차례), 들어준 주민들 */
export interface RequestRecord {
  day: number;
  residents: number[];
  done: number[];
}

export interface Request {
  /** 부탁한 주민(RESIDENTS의 차례) */
  resident: number;
  /** 바라는 별사탕 */
  candy: number;
  /** 들어주면 받는 코인 */
  coins: number;
  /** 부탁하는 말 */
  words: string;
  done: boolean;
}

export function createRequests(): RequestRecord {
  return { day: 0, residents: [], done: [] };
}

/** 글과 날로 정해지는 32비트 수(FNV-1a) */
function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const WORDS = [
  (candy: number): string => `별사탕 ${candy}개만 나눠 줄래요?`,
  (candy: number): string => `집을 꾸밀래요. 별사탕 ${candy}개!`,
  (candy: number): string => `간식이 모자라요. 별사탕 ${candy}개!`,
  (candy: number): string => `친구 선물을 살래요. ${candy}개만요!`,
] as const;

/** 그 주민이 그날 바라는 별사탕. 뒤 지역의 주민일수록 조금 더 바란다. */
export function requestCandy(resident: number, day: number): number {
  const region = Math.floor(resident / REGION_SIZE);
  return 30 + region * 15 + (hashOf(`candy:${day}:${resident}`) % 3) * 10;
}

/** 그날(day) 부탁할 주민들: 돌아온 주민(homes가 1인 섬의 주민)을 그날의 차례로 줄 세워 앞에서부터 고른다. */
export function pickResidents(homes: readonly number[], day: number): number[] {
  return homes
    .map((home, resident) => ({ home, resident, order: hashOf(`ask:${day}:${resident}`) }))
    .filter(({ home, resident }) => home > 0 && resident < RESIDENTS.length)
    .sort((a, b) => a.order - b.order || a.resident - b.resident)
    .slice(0, REQUEST.perDay)
    .map(({ resident }) => resident);
}

/** 그날의 부탁. 저장된 것이 그날의 것이면 그것을, 아니면 새로 고른다. */
export function requestsOn(record: RequestRecord, homes: readonly number[], day: number): Request[] {
  const today = record.day === day;
  const residents = today ? record.residents : pickResidents(homes, day);
  return residents.map((resident) => {
    const candy = requestCandy(resident, day);
    return {
      resident,
      candy,
      coins: REQUEST.coins,
      words: WORDS[hashOf(`words:${day}:${resident}`) % WORDS.length](candy),
      done: today && record.done.includes(resident),
    };
  });
}

/**
 * 한 부탁을 들어준다. 들어줄 수 없으면(그날의 부탁이 아니거나, 이미 들어줬거나, 별사탕이 모자라면) null이다.
 * 돌려주는 coins에는 그날의 부탁을 다 들어줬을 때의 덤이 들어 있다.
 */
export function fulfill(
  record: RequestRecord,
  homes: readonly number[],
  candy: number,
  day: number,
  resident: number,
): { record: RequestRecord; candy: number; coins: number; all: boolean } | null {
  const list = requestsOn(record, homes, day);
  const ask = list.find((item) => item.resident === resident);
  if (!ask || ask.done || candy < ask.candy) return null;
  const done = [...(record.day === day ? record.done : []), resident];
  const all = list.every((item) => done.includes(item.resident));
  return {
    record: { day, residents: list.map((item) => item.resident), done },
    candy: candy - ask.candy,
    coins: ask.coins + (all ? REQUEST.bonus : 0),
    all,
  };
}

/** 그날 들어줄 수 있는 부탁이 남았는지(별사탕이 닿는 것) */
export function canHelp(record: RequestRecord, homes: readonly number[], candy: number, day: number): boolean {
  return requestsOn(record, homes, day).some((item) => !item.done && candy >= item.candy);
}

/** 저장된 값을 다듬는다. */
export function normalizeRequests(raw: unknown): RequestRecord {
  if (typeof raw !== 'object' || raw === null) return createRequests();
  const from = raw as Record<string, unknown>;
  const list = (value: unknown): number[] =>
    Array.isArray(value)
      ? [...new Set(value.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < RESIDENTS.length))].slice(0, REQUEST.perDay)
      : [];
  const day = typeof from.day === 'number' && Number.isInteger(from.day) && from.day > 0 ? from.day : 0;
  if (day === 0) return createRequests();
  const residents = list(from.residents);
  return { day, residents, done: list(from.done).filter((resident) => residents.includes(resident)) };
}
