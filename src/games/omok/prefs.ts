/**
 * 오목의 설정(컴퓨터 실력, 내 돌, 규칙)과 컴퓨터에게 이긴 판 수, 다시 볼 수 있는 지난 판.
 * 이 기기에서만 쓰는 편의라 localStorage에 둔다.
 * 읽거나 쓸 수 없는 곳(사생활 보호 창 같은)에서는 기본값으로 한다.
 */
import { BLACK, LEVELS, replay, RULE_SETS, WHITE, type Level, type RuleSet, type Stone } from './rules';
import { COLOR_CHOICES, type ColorChoice } from './text';

/** 다시 보기로 한 수씩 넘겨 볼 수 있게 남겨 두는 지난 판 */
export interface OmokRecord {
  moves: number[];
  rule: RuleSet;
  /** 흑과 백을 쥔 사람의 이름 */
  names: [string, string];
  /** 이 기기에서 판을 둔 사람의 돌 */
  mine: Stone;
  /** 컴퓨터와 둔 판이면 그 실력 */
  level: Level | null;
}

export interface OmokPrefs {
  level: Level;
  color: ColorChoice;
  rule: RuleSet;
  /** "번갈아"일 때 지난 판에 검은 돌을 쥐었는지 */
  lastBlack: boolean;
  plays: number;
  wins: number;
  /** 가장 최근에 끝난 판. 없으면 null */
  last: OmokRecord | null;
}

const KEY = 'pocket-arcade:omok';

export const DEFAULT_PREFS: OmokPrefs = { level: 'normal', color: 'black', rule: 'free', lastBlack: false, plays: 0, wins: 0, last: null };

const count = (value: unknown): number => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0);

export function normalizePrefs(raw: unknown): OmokPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  const value = raw as Record<string, unknown>;
  const level = LEVELS.includes(value.level as Level) ? (value.level as Level) : DEFAULT_PREFS.level;
  const color = COLOR_CHOICES.includes(value.color as ColorChoice) ? (value.color as ColorChoice) : DEFAULT_PREFS.color;
  const rule = RULE_SETS.includes(value.rule as RuleSet) ? (value.rule as RuleSet) : DEFAULT_PREFS.rule;
  const plays = count(value.plays);
  return { level, color, rule, lastBlack: value.lastBlack === true, plays, wins: Math.min(count(value.wins), plays), last: readRecord(value.last) };
}

/** 저장된 지난 판을 확인하며 읽는다. 다시 놓아 볼 수 없는 판이면 null */
export function readRecord(raw: unknown): OmokRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const rule = RULE_SETS.includes(value.rule as RuleSet) ? (value.rule as RuleSet) : null;
  if (!rule || !Array.isArray(value.moves) || value.moves.length === 0) return null;
  const moves = value.moves as unknown[];
  if (!moves.every((move) => typeof move === 'number') || replay(moves as number[], rule) === null) return null;
  const names = Array.isArray(value.names) && value.names.length === 2 && value.names.every((name) => typeof name === 'string') ? (value.names as [string, string]) : null;
  if (!names) return null;
  const mine = value.mine === WHITE ? WHITE : BLACK;
  const level = LEVELS.includes(value.level as Level) ? (value.level as Level) : null;
  return { moves: (moves as number[]).slice(), rule, names: [names[0].slice(0, 12), names[1].slice(0, 12)], mine, level };
}

/** 이번 판에 내가 검은 돌을 쥐는지. "번갈아"면 지난 판과 반대다. */
export const playsBlack = (prefs: OmokPrefs): boolean => (prefs.color === 'alternate' ? !prefs.lastBlack : prefs.color === 'black');

export function loadPrefs(): OmokPrefs {
  try {
    const text = localStorage.getItem(KEY);
    return normalizePrefs(text ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: OmokPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // 저장하지 못해도 판은 할 수 있다.
  }
}
