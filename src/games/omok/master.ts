/**
 * 오목 컴퓨터의 "고수" 실력. bot.ts의 chooseMove가 부른다.
 *
 * 차례대로 본다.
 * 1. 바로 이기는 수, 상대가 바로 이기는 자리를 막는 수
 * 2. 넷을 잇달아 두어 상대가 막기만 하다 지는 길(VCF)이 있으면 그 첫 수
 * 3. 그 밖에는 좋은 점 몇 개를 골라 세 수 앞(나, 상대, 나)까지 읽는다. 읽는 동안
 *    - 둘 차례인 쪽이 열린 넷(막을 수 없는 넷)을 만들 수 있으면 그쪽이 이긴 것으로 보고(삼삼, 넷삼을 본다),
 *    - 내 수 뒤에 상대에게 VCF가 남으면 그 수는 지는 수로 본다.
 *    끝에서는 판 전체의 다섯 칸 구간을 모두 세어 모양을 견준다.
 *
 * 휴대폰에서 한 수가 0.1초 남짓이면 끝나도록 읽는 폭과 VCF의 깊이를 줄여 두었다.
 */
import { candidates, canPlace, pointValue } from './bot';
import { DIRECTIONS, EMPTY, onBoard, other, pointAt, POINTS, WIN_LENGTH, winsAt, xOf, yOf, type RuleSet, type Stone } from './rules';

/** 판의 모든 다섯 칸 구간(겹치지 않게 한 번씩) */
const ALL_WINDOWS: readonly (readonly number[])[] = buildAllWindows();

function buildAllWindows(): number[][] {
  const all: number[][] = [];
  for (let point = 0; point < POINTS; point += 1) {
    const x = xOf(point);
    const y = yOf(point);
    for (const [dx, dy] of DIRECTIONS) {
      const cells: number[] = [];
      for (let k = 0; k < WIN_LENGTH; k += 1) {
        if (!onBoard(x + dx * k, y + dy * k)) break;
        cells.push(pointAt(x + dx * k, y + dy * k));
      }
      if (cells.length === WIN_LENGTH) all.push(cells);
    }
  }
  return all;
}

/** 판 전체의 모양 점수: 한쪽 돌만 든 구간마다 돌 수에 따라 더한다. */
const SHAPE = [0, 1, 8, 70, 600] as const;
const WIN = 10_000_000;
/** 읽는 폭: 처음 수, 그다음 수 */
const ROOT_WIDTH = 12;
const INNER_WIDTH = 7;
/** VCF를 찾을 때 둬 보는 넷의 수(깊이)와 한 번 찾는 동안 볼 판의 수 */
const VCF_DEPTH = 10;
const SEARCH_DEPTH = 3;
/** 읽기의 끝에서 찾는 짧은 VCF */
const LEAF_VCF_DEPTH = 6;
const LEAF_VCF_NODES = 40;
const VCF_NODES = 1600;

interface Search {
  rule: RuleSet;
}

/** 판 전체를 side 쪽에서 본 점수. side가 둘 차례이므로 제 모양을 조금 더 무겁게 친다. */
function evaluate(board: readonly number[], side: Stone): number {
  const foe = other(side);
  let score = 0;
  for (const cells of ALL_WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const cell of cells) {
      const stone = board[cell];
      if (stone === side) mine += 1;
      else if (stone === foe) theirs += 1;
    }
    if (theirs === 0 && mine > 0) score += SHAPE[mine] * 1.2;
    else if (mine === 0 && theirs > 0) score -= SHAPE[theirs];
  }
  return score;
}

/** q를 지나는 네 줄에서 stone이 두면 이기는 빈 점들 */
function winsThrough(board: readonly number[], q: number, stone: Stone, rule: RuleSet): number[] {
  const found: number[] = [];
  const x = xOf(q);
  const y = yOf(q);
  for (const [dx, dy] of DIRECTIONS) {
    for (let step = -4; step <= 4; step += 1) {
      if (step === 0) continue;
      const cx = x + dx * step;
      const cy = y + dy * step;
      if (!onBoard(cx, cy)) continue;
      const point = pointAt(cx, cy);
      if (board[point] === EMPTY && !found.includes(point) && winsAt(board, point, stone, rule)) found.push(point);
    }
  }
  return found;
}

/** stone이 두면 바로 이기는 빈 점들(판 전체) */
function winsAnywhere(board: readonly number[], stone: Stone, rule: RuleSet): number[] {
  const found = new Set<number>();
  for (const cells of ALL_WINDOWS) {
    let mine = 0;
    let empty = -1;
    let other = false;
    for (const cell of cells) {
      const value = board[cell];
      if (value === stone) mine += 1;
      else if (value === EMPTY) empty = cell;
      else other = true;
    }
    if (!other && mine === WIN_LENGTH - 1 && empty >= 0 && !found.has(empty) && winsAt(board, empty, stone, rule)) found.add(empty);
  }
  return [...found];
}

/** stone이 두면 넷(다음에 다섯이 되는 자리)이 생기는 빈 점들: 제 돌 셋만 든 구간의 빈칸 */
function fourMoves(board: readonly number[], stone: Stone, rule: RuleSet): number[] {
  const found = new Set<number>();
  for (const cells of ALL_WINDOWS) {
    let mine = 0;
    let other = false;
    for (const cell of cells) {
      const value = board[cell];
      if (value === stone) mine += 1;
      else if (value !== EMPTY) other = true;
    }
    if (other || mine !== WIN_LENGTH - 2) continue;
    for (const cell of cells) if (board[cell] === EMPTY) found.add(cell);
  }
  return [...found].filter((point) => canPlace(board, point, stone, rule));
}

/**
 * me가 넷을 잇달아 두어 이기는 길(VCF)의 첫 수. 없으면 -1.
 * 부르기 전에 상대가 바로 이기는 자리가 없어야 한다(있으면 그것부터 막아야 하니까).
 * board는 둬 봤다가 그대로 돌려놓는다.
 */
function findVcf(board: number[], me: Stone, rule: RuleSet, depth: number, budget: { nodes: number }): number {
  if (depth <= 0) return -1;
  const foe = other(me);
  for (const q of fourMoves(board, me, rule)) {
    if (budget.nodes <= 0) return -1;
    budget.nodes -= 1;
    board[q] = me;
    const wins = winsThrough(board, q, me, rule);
    let won = false;
    if (wins.length >= 2) won = true;
    else if (wins.length === 1) {
      const block = wins[0];
      // 렌주: 막아야 할 자리가 흑의 금수면 흑은 막지 못한다.
      if (!canPlace(board, block, foe, rule)) won = true;
      else {
        board[block] = foe;
        // 막은 수로 상대에게 넷이 생기면 이 길은 여기서 끊는다.
        if (winsThrough(board, block, foe, rule).length === 0) won = findVcf(board, me, rule, depth - 1, budget) >= 0;
        board[block] = EMPTY;
      }
    }
    board[q] = EMPTY;
    if (won) return q;
  }
  return -1;
}

/** side가 두면 열린 넷(이기는 자리가 둘 이상)이 생기는 수가 있는지 */
function canMakeOpenFour(board: number[], side: Stone, rule: RuleSet): boolean {
  for (const q of fourMoves(board, side, rule)) {
    board[q] = side;
    const wins = winsThrough(board, q, side, rule);
    const blockable = wins.length === 1 && canPlace(board, wins[0], other(side), rule);
    board[q] = EMPTY;
    if (wins.length >= 2 || (wins.length === 1 && !blockable)) return true;
  }
  return false;
}

/** 좋아 보이는 순서로 고른 side의 후보 수 */
function ordered(board: readonly number[], side: Stone, rule: RuleSet, width: number): number[] {
  return candidates(board)
    .filter((point) => canPlace(board, point, side, rule))
    .map((point) => {
      const { attack, defense } = pointValue(board, point, side);
      return { point, score: attack + defense };
    })
    .sort((a, b) => b.score - a.score || a.point - b.point)
    .slice(0, width)
    .map((item) => item.point);
}

/** side가 둘 차례인 판의 값(side 쪽에서). depth는 더 읽을 수의 수 */
function negamax(board: number[], side: Stone, depth: number, alpha: number, beta: number, search: Search): number {
  const { rule } = search;
  const foe = other(side);
  if (winsAnywhere(board, side, rule).length > 0) return WIN;
  const foeWins = winsAnywhere(board, foe, rule);
  const threats = foeWins.filter((point) => canPlace(board, point, side, rule));
  // 상대의 이기는 자리가 둘 이상이거나, 막아야 할 자리에 내가 둘 수 없으면 진다.
  if (foeWins.length >= 2 || (foeWins.length === 1 && threats.length === 0)) return -WIN;
  if (foeWins.length === 0 && canMakeOpenFour(board, side, rule)) return WIN / 2;
  // 읽기의 끝 가까이에서는 둘 차례인 쪽의 VCF도 짧게 찾아, 셋과 넷을 섞은 공격을 놓치지 않게 한다.
  if (foeWins.length === 0 && depth <= 1 && findVcf(board, side, rule, LEAF_VCF_DEPTH, { nodes: LEAF_VCF_NODES }) >= 0) return WIN / 4;
  if (depth <= 0) return evaluate(board, side);
  const moves = foeWins.length === 1 ? threats : ordered(board, side, rule, INNER_WIDTH);
  if (moves.length === 0) return 0;
  let best = -Infinity;
  for (const move of moves) {
    board[move] = side;
    const value = -negamax(board, foe, depth - 1, -beta, -alpha, search);
    board[move] = EMPTY;
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** 고수가 둘 점. points는 me가 둘 수 있는 후보다. */
export function masterMove(board: readonly number[], points: readonly number[], me: Stone, rule: RuleSet, random: () => number): number {
  const work = board.slice();
  const foe = other(me);
  const win = points.find((point) => winsAt(work, point, me, rule));
  if (win !== undefined) return win;
  const blocks = winsAnywhere(work, foe, rule).filter((point) => canPlace(work, point, me, rule));
  if (blocks.length > 0) return blocks[0];

  const vcf = findVcf(work, me, rule, VCF_DEPTH, { nodes: VCF_NODES });
  if (vcf >= 0) return vcf;

  const search: Search = { rule };
  const legal = new Set(points);
  const roots = ordered(work, me, rule, ROOT_WIDTH).filter((point) => legal.has(point));
  // 상대의 넷 자리(넷으로 잇달아 몰아붙일 곳)도 후보에 넣어, 그 길을 미리 끊는 수를 볼 수 있게 한다.
  for (const point of fourMoves(work, foe, rule)) if (legal.has(point) && !roots.includes(point)) roots.push(point);
  if (roots.length === 0) return points[0];

  let bestPoint = roots[0];
  let bestValue = -Infinity;
  for (const point of roots) {
    work[point] = me;
    let value: number;
    // 내 수로 넷이 생겼으면 상대는 먼저 막아야 하므로, 상대의 VCF는 넷이 없을 때만 본다.
    const forcing = winsThrough(work, point, me, rule).length > 0;
    if (!forcing && findVcf(work, foe, rule, VCF_DEPTH, { nodes: VCF_NODES / 2 }) >= 0) value = -WIN + evaluate(work, me);
    else value = -negamax(work, foe, SEARCH_DEPTH, -Infinity, Infinity, search);
    work[point] = EMPTY;
    // 거의 같은 수 가운데서는 판마다 조금씩 다르게 둔다.
    value += random() * 0.5;
    if (value > bestValue) {
      bestValue = value;
      bestPoint = point;
    }
  }
  return bestPoint;
}
