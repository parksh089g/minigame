/**
 * 오목의 규칙. 15 × 15 판의 줄이 만나는 점에 검은 돌과 흰 돌을 번갈아 놓고, 같은 색 다섯 개를 한 줄로 먼저 이으면 이긴다.
 * 규칙은 두 가지 가운데 고른다(RuleSet).
 * - 자유(free): 여섯 개 넘게 이어도(장목) 이긴 것으로 치고, 금지된 자리(금수)가 없다. 친구와 할 때는 늘 이 규칙이다.
 * - 렌주(renju): 먼저 두어 유리한 흑에게만 금수가 있다. 흑은 삼삼(열린 셋 둘), 사사(넷 둘), 장목(여섯 이상)이 되는 자리에
 *   둘 수 없고, 딱 다섯을 이어야만 이긴다(다섯이 되는 자리는 금수여도 둘 수 있다). 백은 금수가 없고 여섯 넘게 이어도 이긴다.
 * 검은 돌이 먼저 둔다. 판이 가득 차거나 둘 차례인 쪽이 둘 곳이 없는데도 아무도 잇지 못했으면 비긴다.
 *
 * 판은 둔 자리의 목록(moves)만으로 정해진다. 점의 번호는 y * SIZE + x 이다.
 * Phaser에도 브라우저에도 기대지 않아서 서버(친구와 하기)와 테스트가 그대로 쓴다.
 */

export const SIZE = 15;
export const POINTS = SIZE * SIZE;
/** 이만큼 이으면 이긴다. */
export const WIN_LENGTH = 5;

export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export type Stone = typeof BLACK | typeof WHITE;

export const other = (stone: Stone): Stone => (stone === BLACK ? WHITE : BLACK);

/** 네 방향: 가로, 세로, 오른쪽 아래 대각선, 왼쪽 아래 대각선 */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
];

export const pointAt = (x: number, y: number): number => y * SIZE + x;
export const xOf = (point: number): number => point % SIZE;
export const yOf = (point: number): number => Math.floor(point / SIZE);
export const onBoard = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const isPoint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < POINTS;

/** 가운데 점(천원) */
export const CENTER = pointAt(7, 7);

/** 규칙: 자유 오목과 렌주(흑만 금수) */
export const RULE_SETS = ['free', 'renju'] as const;
export type RuleSet = (typeof RULE_SETS)[number];

/** 흑이 두지 못하는 까닭 */
export type Forbidden = 'double-three' | 'double-four' | 'overline';

export interface OmokState {
  /** 이 판의 규칙 */
  rule: RuleSet;
  /** 점마다 EMPTY, BLACK, WHITE */
  board: number[];
  /** 둔 차례대로의 자리. 짝수 번째(0, 2, …)가 검은 돌이다. */
  moves: number[];
  /** 이긴 돌. 아직이거나 비겼으면 null */
  winner: Stone | null;
  /** 이긴 줄의 점들. 아직이면 빈 목록 */
  line: number[];
  /** 판이 가득 차서 비겼으면 true */
  draw: boolean;
}

export function createGame(rule: RuleSet = 'free'): OmokState {
  return { rule, board: new Array<number>(POINTS).fill(EMPTY), moves: [], winner: null, line: [], draw: false };
}

/** 이번에 둘 돌의 색 */
export const toMove = (state: Pick<OmokState, 'moves'>): Stone => (state.moves.length % 2 === 0 ? BLACK : WHITE);

export const isOver = (state: OmokState): boolean => state.winner !== null || state.draw;

/** 그 점을 지나는 같은 색의 줄 가운데 가장 긴 것의 점들(그 점 포함). */
export function longestLine(board: readonly number[], point: number): number[] {
  const stone = board[point];
  if (stone === EMPTY) return [];
  let best: number[] = [point];
  const x = xOf(point);
  const y = yOf(point);
  for (const [dx, dy] of DIRECTIONS) {
    const line = [point];
    for (const sign of [1, -1]) {
      let cx = x + dx * sign;
      let cy = y + dy * sign;
      while (onBoard(cx, cy) && board[pointAt(cx, cy)] === stone) {
        line.push(pointAt(cx, cy));
        cx += dx * sign;
        cy += dy * sign;
      }
    }
    if (line.length > best.length) best = line;
  }
  return best.sort((a, b) => a - b);
}

/** 그 점에 둘 수 없는 까닭. 둘 수 있으면 null. 렌주에서 흑만 금수가 있다. */
export function forbiddenAt(state: Pick<OmokState, 'rule' | 'board'>, point: number, stone: Stone): Forbidden | null {
  if (state.rule !== 'renju' || stone !== BLACK || state.board[point] !== EMPTY) return null;
  return blackForbidden(state.board.slice(), point);
}

/** 그 점에 stone을 두면 이기는지: 흑은 렌주에서 딱 다섯, 그 밖에는 다섯 이상 */
export function winsAt(board: readonly number[], point: number, stone: Stone, rule: RuleSet): boolean {
  if (board[point] !== EMPTY) return false;
  const exact = rule === 'renju' && stone === BLACK;
  const x = xOf(point);
  const y = yOf(point);
  for (const [dx, dy] of DIRECTIONS) {
    const count = 1 + run(board, x, y, dx, dy, stone) + run(board, x, y, -dx, -dy, stone);
    if (exact ? count === WIN_LENGTH : count >= WIN_LENGTH) return true;
  }
  return false;
}

/** 돌을 하나 놓는다. 판이 끝났거나 빈 점이 아니거나 금수 자리이면 바꾸지 않고 false */
export function placeStone(state: OmokState, point: number): boolean {
  if (isOver(state) || !isPoint(point) || state.board[point] !== EMPTY) return false;
  const stone = toMove(state);
  const wins = winsAt(state.board, point, stone, state.rule);
  if (!wins && forbiddenAt(state, point, stone) !== null) return false;
  state.board[point] = stone;
  state.moves.push(point);
  if (wins) {
    state.winner = stone;
    state.line = longestLine(state.board, point);
  } else if (state.moves.length === POINTS || !hasLegalPoint(state)) {
    state.draw = true;
  }
  return true;
}

/** 둘 차례인 쪽이 둘 수 있는 빈 점이 있는지. 금수가 없으면 빈 점이 있는지와 같다. */
function hasLegalPoint(state: OmokState): boolean {
  const stone = toMove(state);
  for (let point = 0; point < POINTS; point += 1) {
    if (state.board[point] !== EMPTY) continue;
    if (state.rule !== 'renju' || stone !== BLACK) return true;
    if (winsAt(state.board, point, stone, state.rule) || forbiddenAt(state, point, stone) === null) return true;
  }
  return false;
}

/** 둔 자리 목록으로 판을 다시 만든다. 둘 수 없는 수가 끼어 있으면 null */
export function replay(moves: readonly number[], rule: RuleSet = 'free'): OmokState | null {
  const state = createGame(rule);
  for (const point of moves) if (!placeStone(state, point)) return null;
  return state;
}

// ───────── 렌주의 금수 ─────────

/** (x, y)에서 (dx, dy) 쪽으로 이어진 stone의 수(그 점은 빼고) */
function run(board: readonly number[], x: number, y: number, dx: number, dy: number, stone: number): number {
  let count = 0;
  let cx = x + dx;
  let cy = y + dy;
  while (onBoard(cx, cy) && board[pointAt(cx, cy)] === stone) {
    count += 1;
    cx += dx;
    cy += dy;
  }
  return count;
}

/** 놓인 흑 point를 지나 (dx, dy) 쪽으로 이어진 흑의 수 */
const lineLength = (board: readonly number[], point: number, dx: number, dy: number): number =>
  1 + run(board, xOf(point), yOf(point), dx, dy, BLACK) + run(board, xOf(point), yOf(point), -dx, -dy, BLACK);

/**
 * 놓인 흑 point를 지나는 (dx, dy) 줄에서, 흑을 하나 더 두면 point를 낀 딱 다섯이 되는 빈 점들.
 * 점 대신 point에서 줄을 따라 떨어진 거리(-4~4)를 돌려준다.
 */
function fivePointsInLine(board: number[], point: number, dx: number, dy: number): number[] {
  const x = xOf(point);
  const y = yOf(point);
  const found: number[] = [];
  for (let step = -4; step <= 4; step += 1) {
    if (step === 0) continue;
    const cx = x + dx * step;
    const cy = y + dy * step;
    if (!onBoard(cx, cy)) continue;
    const q = pointAt(cx, cy);
    if (board[q] !== EMPTY) continue;
    board[q] = BLACK;
    const length = lineLength(board, point, dx, dy);
    board[q] = EMPTY;
    // q를 두어 point가 딱 다섯 줄에 들었다면 q와 point는 그 줄 안에서 이어져 있다.
    if (length === WIN_LENGTH && connected(board, point, dx, dy, step)) found.push(step);
  }
  return found;
}

/** point와, point에서 step만큼 떨어진 q 사이가 모두 흑인지 */
function connected(board: readonly number[], point: number, dx: number, dy: number, step: number): boolean {
  const sign = Math.sign(step);
  for (let k = 1; k < Math.abs(step); k += 1) {
    if (board[pointAt(xOf(point) + dx * k * sign, yOf(point) + dy * k * sign)] !== BLACK) return false;
  }
  return true;
}

/** 이 줄의 넷 수. 양쪽이 열린 넷(.XXXX.)은 하나로, 한 줄에 떨어진 넷 둘(X.XXX.X 같은)은 둘로 센다. */
function foursInLine(board: number[], point: number, dx: number, dy: number): number {
  const steps = fivePointsInLine(board, point, dx, dy);
  if (steps.length === 2 && Math.abs(steps[0] - steps[1]) === WIN_LENGTH) return 1;
  return Math.min(2, steps.length);
}

/** 이 줄에 열린 넷(다섯이 되는 점이 양 끝에 하나씩)이 있는지 */
function openFourInLine(board: number[], point: number, dx: number, dy: number): boolean {
  const steps = fivePointsInLine(board, point, dx, dy);
  return steps.length === 2 && Math.abs(steps[0] - steps[1]) === WIN_LENGTH;
}

/** 이 줄이 "셋"인지: 흑을 하나 더 두어 열린 넷을 만들 수 있고, 그 자리가 금수가 아니다. */
function threeInLine(board: number[], point: number, dx: number, dy: number, depth: number): boolean {
  const x = xOf(point);
  const y = yOf(point);
  for (let step = -4; step <= 4; step += 1) {
    if (step === 0) continue;
    const cx = x + dx * step;
    const cy = y + dy * step;
    if (!onBoard(cx, cy)) continue;
    const q = pointAt(cx, cy);
    if (board[q] !== EMPTY) continue;
    board[q] = BLACK;
    const open = openFourInLine(board, point, dx, dy);
    board[q] = EMPTY;
    if (!open) continue;
    // 열린 넷을 만드는 자리가 금수면 그 셋은 셋으로 치지 않는다. 너무 깊이는 따지지 않는다.
    if (depth >= 2 || blackForbidden(board, q, depth + 1) === null) return true;
  }
  return false;
}

/** 빈 점 point에 흑을 두면 금수인지. board는 잠깐 바꿨다가 그대로 돌려놓는다. */
function blackForbidden(board: number[], point: number, depth = 0): Forbidden | null {
  if (board[point] !== EMPTY) return null;
  board[point] = BLACK;
  try {
    let overline = false;
    for (const [dx, dy] of DIRECTIONS) {
      const length = lineLength(board, point, dx, dy);
      if (length === WIN_LENGTH) return null;
      if (length > WIN_LENGTH) overline = true;
    }
    if (overline) return 'overline';
    let fours = 0;
    for (const [dx, dy] of DIRECTIONS) fours += foursInLine(board, point, dx, dy);
    if (fours >= 2) return 'double-four';
    let threes = 0;
    for (const [dx, dy] of DIRECTIONS) {
      if (foursInLine(board, point, dx, dy) > 0) continue;
      if (threeInLine(board, point, dx, dy, depth)) threes += 1;
    }
    if (threes >= 2) return 'double-three';
    return null;
  } finally {
    board[point] = EMPTY;
  }
}

/** 마지막 수 count개를 되돌린다(컴퓨터와 할 때의 무르기). */
export function undoMoves(state: OmokState, count: number): void {
  for (let i = 0; i < count && state.moves.length > 0; i += 1) {
    const point = state.moves.pop()!;
    state.board[point] = EMPTY;
  }
  state.winner = null;
  state.line = [];
  state.draw = false;
}

// ───────── 컴퓨터와 할 때 ─────────

export const LEVELS = ['easy', 'normal', 'hard', 'master'] as const;
export type Level = (typeof LEVELS)[number];

/** 한 판에 무를 수 있는 횟수 */
export const UNDO_LIMIT = 3;

/** 이긴 판의 기본 점수. 실력이 높을수록 크다. */
const WIN_BASE: Readonly<Record<Level, number>> = { easy: 100, normal: 200, hard: 300, master: 450 };

/**
 * 컴퓨터와 한 판의 점수. 지면 0점, 비기면 기본 점수의 절반이다.
 * 이기면 기본 점수에 빨리 이긴 만큼(내 돌이 적을수록) 더하고, 무르기 한 번마다 20점을 뺀다.
 */
export function matchScore(result: 'win' | 'lose' | 'draw', level: Level, myStones: number, undos: number): number {
  if (result === 'lose') return 0;
  if (result === 'draw') return WIN_BASE[level] / 2;
  const quick = Math.max(0, 30 - myStones) * 5;
  return Math.max(10, WIN_BASE[level] + quick - undos * 20);
}
