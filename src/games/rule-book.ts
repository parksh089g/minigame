/**
 * 카드 게임(과 오목)의 규칙 안내서. 규칙을 모르는 사람이 처음부터 따라 읽을 수 있게, 몇 쪽에 걸쳐 그림 카드와 함께 풀어 쓴다.
 * 일시정지 화면의 "방법 보기"(how-to.ts)가 이미 아는 사람을 위한 요약이라면, 여기는 처음 하는 사람을 위한 설명이다.
 * 준비 화면의 "규칙" 버튼과 일시정지 화면의 "방법 보기 → 규칙 자세히"에서 열리고(RuleBookScene),
 * 처음 하는 게임이면 한 번 저절로 열린다. 규칙을 바꾸면 여기도 같이 고친다.
 *
 * 한 쪽에는 카드 줄(rows)을 RULE_BOOK_MAX_ROWS개까지, 글(lines)을 RULE_BOOK_MAX_LINES줄까지 쓴다.
 * 한 줄은 RULE_BOOK_LINE_CHARS자 안쪽이고, 한글은 글꼴에 들어 있는 완성형 2,350자만 쓴다. rule-book.test.ts가 확인한다.
 */
import { HULA_GAME_ID } from './hula/data';
import { GAME_ID as HIGH_LOW_ID } from './high-low/rules';
import { BLACKJACK_GAME_ID } from './blackjack/rules';
import { POKER_GAME_ID } from './poker/rules';
import { OMOK_GAME_ID } from './omok/text';
import { ONE_CARD_GAME_ID } from './one-card/text';
import { PYRAMID_GAME_ID } from './pyramid/data';
import { SOLITAIRE_GAME_ID } from './solitaire/rules';

export const RULE_BOOK_MAX_ROWS = 2;
export const RULE_BOOK_MAX_LINES = 5;
export const RULE_BOOK_LINE_CHARS = 32;
/** 한 줄에 놓는 그림의 수. 가장 좁은 카드 줄도 안내서의 폭에 들어가야 한다. */
export const RULE_BOOK_MAX_TOKENS = 7;

/**
 * 카드 줄에 놓는 그림 하나.
 * - 카드: 숫자(A, 2~10, J, Q, K) 뒤에 무늬(S 스페이드, H 하트, D 다이아, C 클로버). 예: "7H", "10S"
 * - 조커: "BJ"(흑백 조커), "CJ"(컬러 조커). 뒷면: "back"
 * - 화살표: ">". 그 밖의 짧은 글(예: "+", "=", "13", "...")은 그대로 적는다.
 * - 오목의 돌: "B"(검은 돌), "W"(흰 돌), "."(빈 점)
 * 카드 앞에 "*"를 붙이면 눈에 띄게(살짝 들어 올리고 테를 두른다), "-"를 붙이면 흐리게 그린다.
 */
export type RuleToken = string;

export interface RuleRow {
  cards: readonly RuleToken[];
  /** 줄 아래에 작게 적는 설명 */
  note?: string;
}

export interface RulePage {
  title: string;
  rows?: readonly RuleRow[];
  lines: readonly string[];
}

export type Suit = 'S' | 'H' | 'D' | 'C';

export type ParsedToken =
  | { kind: 'card'; rank: string; suit: Suit; mark: Mark }
  | { kind: 'joker'; color: boolean; mark: Mark }
  | { kind: 'back'; mark: Mark }
  | { kind: 'stone'; color: StoneColor; mark: Mark }
  | { kind: 'arrow' }
  | { kind: 'text'; text: string };

export type Mark = 'none' | 'focus' | 'dim';
export type StoneColor = 'black' | 'white' | 'empty';

const STONES: Readonly<Record<string, StoneColor>> = { B: 'black', W: 'white', '.': 'empty' };

const CARD_PATTERN = /^(A|[2-9]|10|J|Q|K)([SHDC])$/;

/** 그림 하나를 읽는다. 카드가 아니면 글로 친다. */
export function parseToken(token: RuleToken): ParsedToken {
  if (token === '>') return { kind: 'arrow' };
  const mark: Mark = token.startsWith('*') ? 'focus' : token.startsWith('-') && token.length > 1 ? 'dim' : 'none';
  const body = mark === 'none' ? token : token.slice(1);
  if (body === 'back') return { kind: 'back', mark };
  if (Object.hasOwn(STONES, body)) return { kind: 'stone', color: STONES[body], mark };
  if (body === 'BJ' || body === 'CJ') return { kind: 'joker', color: body === 'CJ', mark };
  const card = CARD_PATTERN.exec(body);
  if (card) return { kind: 'card', rank: card[1], suit: card[2] as Suit, mark };
  return { kind: 'text', text: token };
}

export const RULE_BOOK: Readonly<Record<string, readonly RulePage[]>> = {
  [SOLITAIRE_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [{ cards: ['AS', '2S', '3S', '...', 'QS', 'KS'], note: '무늬마다 A부터 K까지 차례로' }],
      lines: [
        '카드를 무늬별로 A, 2, 3 … K 차례로 모아요',
        '맨 위 네 칸이 모으는 자리예요',
        '네 칸을 모두 K까지 채우면 이겨요',
      ],
    },
    {
      title: '판의 생김새',
      rows: [{ cards: ['back', 'back', '8D'], note: '줄마다 맨 아래 한 장만 앞면' }],
      lines: [
        '아래에는 카드 일곱 줄이 깔려 있어요',
        '뒷면 카드는 위의 카드를 치워야 뒤집혀요',
        '왼쪽 위 더미를 누르면 한 장씩 넘겨요',
        '넘긴 카드의 맨 위 한 장을 쓸 수 있어요',
        '더미가 떨어지면 눌러서 다시 넘겨요',
      ],
    },
    {
      title: '줄에 겹치기',
      rows: [
        { cards: ['9S', '8H', '7C', '6D'], note: '하나씩 작게, 빨강과 검정을 번갈아' },
        { cards: ['9S', '-8C'], note: '같은 색은 겹칠 수 없어요' },
      ],
      lines: [
        '줄에는 하나 작고 색이 다른 카드를 놓아요',
        '겹친 카드는 묶음째로 옮길 수 있어요',
      ],
    },
    {
      title: '빈 줄에는 K만',
      rows: [{ cards: ['*KH', 'QS', 'JD'], note: 'K로 시작하는 묶음도 옮길 수 있어요' }],
      lines: [
        '줄이 비면 K만 놓을 수 있어요',
        'K를 빈 줄로 옮기면 밑의 카드가 열려요',
        '뒷면 카드가 많은 줄부터 여는 게 요령이에요',
      ],
    },
    {
      title: '누르기와 점수',
      lines: [
        '카드를 누르면 알맞은 곳으로 저절로 가요',
        '끌어서 원하는 곳에 놓아도 돼요',
        '위 칸에 올리면 10점, 뒷면을 열면 5점',
        '다 모으면 300점에 빨리 끝낸 만큼 더 받아요',
        '더미를 두 번째부터 다시 넘기면 20점 깎여요',
      ],
    },
    {
      title: '세 장씩 넘기기',
      rows: [{ cards: ['back', '>', '-4C', '-9H', '*JS'], note: '세 장을 넘겨도 맨 위 한 장만 써요' }],
      lines: [
        '시작 화면에서 고르는 어려운 판이에요',
        '더미를 누르면 세 장씩 넘어가요',
        '다 모으면 판 보너스가 600점이에요',
        '더미는 네 번째부터 다시 넘기면 20점 깎여요',
      ],
    },
  ],
  [PYRAMID_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [{ cards: ['6H', '+', '7S', '=', '13'], note: '두 장을 더해 13이면 치워져요' }],
      lines: [
        '합이 13이 되는 두 장을 차례로 눌러 치워요',
        '피라미드의 카드 28장을 다 치우면 이겨요',
      ],
    },
    {
      title: '카드의 숫자',
      rows: [
        { cards: ['AC', 'JD', 'QS', 'KH'], note: 'A는 1, J는 11, Q는 12, K는 13' },
        { cards: ['*KS'], note: 'K는 혼자서 13이라 한 번만 눌러요' },
      ],
      lines: ['짝: A와 Q, 2와 J, 3과 10', '4와 9, 5와 8, 6과 7'],
    },
    {
      title: '고를 수 있는 카드',
      lines: [
        '카드 위에 다른 카드가 얹혀 있으면 못 골라요',
        '아래 줄의 두 장이 다 치워져야 드러나요',
        '그래서 맨 아랫줄부터 짝을 찾아요',
        '막히면 힌트를 눌러 보세요',
      ],
    },
    {
      title: '더미 넘기기',
      rows: [{ cards: ['back', '>', '*9S'], note: '넘긴 카드도 짝으로 쓸 수 있어요' }],
      lines: [
        '짝이 없으면 더미를 눌러 한 장 넘겨요',
        '넘긴 카드 맨 위 한 장을 피라미드와 맞춰요',
        '더미는 세 바퀴까지 넘길 수 있어요',
        '더 둘 곳이 없으면 판이 끝나요',
      ],
    },
    {
      title: '점수',
      lines: [
        '피라미드 카드는 한 장에 10점, 넘긴 카드는 5점',
        '더미를 넘기지 않고 이어 치우면 덤이 붙어요',
        '다 치우면 150점에 남은 돌리기마다 50점',
        '빨리 다 치울수록 점수가 더 붙어요',
      ],
    },
  ],
  [OMOK_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [{ cards: ['B', 'B', 'B', 'B', 'B'], note: '가로, 세로, 대각선 어느 쪽이든 돼요' }],
      lines: [
        '검은 돌과 흰 돌을 하나씩 번갈아 놓아요',
        '같은 색 다섯 개를 한 줄로 이으면 이겨요',
        '검은 돌이 먼저 둬요',
      ],
    },
    {
      title: '돌 놓기',
      lines: [
        '판의 줄이 만나는 점에 돌을 놓아요',
        '점을 누르면 흐린 돌이 미리 보여요',
        '같은 점을 한 번 더 누르면 놓아요',
        '아래의 두기 버튼을 눌러도 돼요',
        '한 번 놓은 돌은 옮기거나 뺄 수 없어요',
      ],
    },
    {
      title: '막아야 할 때',
      rows: [
        { cards: ['B', 'W', 'W', 'W', 'W', '*B'], note: '넷이 되면 남은 끝을 바로 막아요' },
        { cards: ['*B', 'W', 'W', 'W', '.'], note: '양쪽이 열린 셋도 미리 막아요' },
      ],
      lines: ['양쪽이 열린 넷은 막을 수 없어요', '공격하면서 막는 수가 가장 좋아요'],
    },
    {
      title: '이 앱의 규칙',
      lines: [
        '자유: 여섯 개 넘게 이어도 이기고 금수가 없어요',
        '렌주: 흑만 삼삼, 사사, 장목 자리에 못 둬요',
        '렌주의 흑은 딱 다섯이어야 이겨요',
        '판이 가득 차면 비겨요',
        '컴퓨터와 할 때는 세 번까지 무를 수 있어요',
      ],
    },
    {
      title: '금수와 다시 보기',
      rows: [{ cards: ['.', 'B', 'B', '*B', '.'], note: '열린 셋이 두 줄에 함께 생기면 삼삼이에요' }],
      lines: [
        '렌주에서 흑의 금수 자리에는 빨간 X가 떠요',
        '금수여도 딱 다섯이 되는 자리는 둘 수 있어요',
        '끝난 판은 준비 화면의 다시 보기로 한 수씩 봐요',
      ],
    },
    {
      title: '친구와 함께',
      lines: [
        '방 코드를 보내 각자의 폰으로 둬요',
        '한 폰으로 번갈아 둘 수도 있어요',
        '판마다 흑과 백을 바꿔서 둬요',
        '이긴 판 수는 화면 위에 적혀요',
      ],
    },
  ],
  [HULA_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      lines: [
        '컴퓨터나 친구와 카드를 7장씩 나눠 갖고 번갈아 해요',
        '손의 카드를 묶음으로 탁자에 내려놓아요',
        '손의 카드를 먼저 다 비우면 이겨요',
      ],
    },
    {
      title: '묶음 두 가지',
      rows: [
        { cards: ['7S', '7H', '7D'], note: '같은 숫자 3~4장' },
        { cards: ['4H', '5H', '6H'], note: '같은 무늬로 이어진 숫자 3장 이상' },
      ],
      lines: ['A는 가장 낮은 카드로만 써요(Q, K, A는 안 돼요)'],
    },
    {
      title: '7과 붙이기',
      rows: [
        { cards: ['*7C'], note: '7은 한 장만 내도 돼요' },
        { cards: ['4H', '5H', '6H', '+', '*7H'], note: '탁자의 묶음에 이어 붙이기' },
      ],
      lines: [
        '내 묶음에도, 상대의 묶음에도 붙일 수 있어요',
        '카드 여러 장을 골라 한꺼번에 붙여도 돼요',
      ],
    },
    {
      title: '7에 이어 붙이기',
      rows: [
        { cards: ['7S', '+', '*8S', '*9S'], note: '혼자 놓인 7에 같은 무늬로 이어요' },
        { cards: ['7C', '+', '*7H', '*7D'], note: '다른 7 두 장을 붙여 같은 숫자로' },
      ],
      lines: [
        '7과 같은 무늬 6이나 8은 2장이어도 낼 수 있어요',
        '버린 6·8은 혼자 놓인 7에 붙이려고는 못 가져와요',
      ],
    },
    {
      title: '내 차례에 할 일',
      lines: [
        '1. 덱이나 버린 카드에서 한 장 가져와요',
        '2. 묶음을 내거나 붙여요(안 해도 돼요)',
        '3. 한 장을 버리면 상대 차례예요',
        '버린 카드는 바로 낼 수 있을 때만 가져와요',
        '가져온 카드는 버리기 전에 꼭 내야 해요',
      ],
    },
    {
      title: '이기면 받는 점수',
      lines: [
        '상대 손에 남은 숫자의 합이 내 점수예요',
        '한 번도 안 내다가 한꺼번에 다 내면 훌라! 두 배',
        '상대가 하나도 못 냈으면 박! 또 두 배',
        '덱이 떨어지면 남은 숫자 합이 적은 쪽이 이겨요',
        '어려운 상대일수록 점수를 몇 배 더 받아요',
      ],
    },
  ],
  [ONE_CARD_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [
        { cards: ['5H', '>', '*9H'], note: '무늬가 같거나' },
        { cards: ['5H', '>', '*5S'], note: '숫자가 같으면 낼 수 있어요' },
      ],
      lines: [
        '맨 위 카드와 무늬나 숫자가 같은 카드를 내요',
        '손의 카드를 먼저 다 내면 이겨요',
      ],
    },
    {
      title: '카드 내기와 받기',
      lines: [
        '카드를 한 번 누르면 고르고, 또 누르면 내요',
        '낼 카드가 없으면 카드 받기를 눌러요',
        '한 장 받으면 차례가 넘어가요',
        '손의 카드가 20장을 넘으면 파산해서 져요',
      ],
    },
    {
      title: '공격 카드',
      rows: [{ cards: ['AS', '2H', 'BJ', 'CJ'], note: 'A 3장(스페이드 A 5장), 2 2장, 조커 5장, 7장' }],
      lines: [
        '공격을 받으면 그만큼 카드를 받아요',
        '같은 무늬나 숫자의 더 센 공격으로 넘겨요',
        '같은 무늬의 3을 내면 공격을 막아요',
        '조커 공격은 더 센 조커로만 넘길 수 있어요',
      ],
    },
    {
      title: '기술 카드',
      rows: [{ cards: ['7D', 'JC', 'QS', 'KH'] }],
      lines: [
        '7: 다음에 낼 무늬를 바꿔요',
        'J: 다음 사람을 건너뛰어요',
        'Q: 차례 방향을 거꾸로 바꿔요',
        'K: 한 장을 더 내요',
        '조커 다음에는 아무 카드나 낼 수 있어요',
      ],
    },
    {
      title: '원카드!',
      rows: [{ cards: ['*9C'], note: '한 장 남으면 외쳐요' }],
      lines: [
        '카드가 한 장 남으면 원카드! 버튼을 눌러요',
        '남이 먼저 누르면 벌로 한 장 받아요',
        '컴퓨터가 한 장 남았을 때 먼저 눌러도 돼요',
      ],
    },
    {
      title: '이기면 받는 점수',
      lines: [
        '실력에 따라 100, 200, 300점을 받아요',
        '컴퓨터에 남은 카드 한 장마다 10점 더',
        '상대가 많을수록 점수가 더 붙어요',
        '지면 0점이에요',
      ],
    },
  ],
  [HIGH_LOW_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [{ cards: ['7S', '>', 'back'], note: '다음 카드는 7보다 높을까, 낮을까?' }],
      lines: [
        '놓인 카드를 보고 다음 카드를 맞혀요',
        '높다나 낮다를 누르면 다음 카드가 뒤집혀요',
      ],
    },
    {
      title: '카드의 높낮이',
      rows: [{ cards: ['AH', '2C', '...', '10D', 'JS', 'QH', 'KC'], note: 'A가 가장 낮고 K가 가장 높아요' }],
      lines: [
        '무늬는 따지지 않아요',
        '같은 숫자가 나오면 비겨서 그대로예요',
      ],
    },
    {
      title: '점수',
      lines: [
        '맞히기 어려운 쪽을 맞힐수록 점수가 커요',
        '버튼에 받을 점수와 맞힐 확률이 나와요',
        '5번 이어 맞힐 때마다 1점씩 더 붙어요',
      ],
    },
    {
      title: '하트와 넘기기',
      lines: [
        '틀리면 하트를 잃고, 셋 다 잃으면 끝나요',
        '넘기기로 맞히지 않고 카드를 바꿀 수 있어요',
        '넘기기는 한 판에 두 번이에요',
        '나온 카드는 다시 안 나오니 기억해 두세요',
      ],
    },
  ],
  [BLACKJACK_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [
        { cards: ['10S', '8H', '=', '18'], note: '내 카드는 둘 다 보여요' },
        { cards: ['9D', 'back'], note: '딜러는 한 장을 엎어 둬요' },
      ],
      lines: [
        '딜러와 겨뤄 카드 합을 21에 가깝게 만들어요',
        '21을 넘으면 버스트! 바로 져요',
        '딜러보다 21에 가까우면 이겨요',
      ],
    },
    {
      title: '카드의 점수',
      rows: [
        { cards: ['2C', '...', '9H', '10S'], note: '숫자 카드는 그 숫자만큼' },
        { cards: ['JD', 'QC', 'KH', '=', '10'], note: 'J, Q, K는 모두 10점' },
      ],
      lines: ['A는 1점이나 11점, 유리한 쪽으로 세요', '무늬는 따지지 않아요'],
    },
    {
      title: '칩 걸기',
      lines: [
        '칩 100개로 시작해요',
        '+5, +10, +25, +50 칩을 눌러 걸고 딜해요',
        '이기면 건 만큼 더 받고, 지면 잃어요',
        '비기면 건 칩을 그대로 돌려받아요',
        '칩은 이 게임에서만 쓰는 놀이 칩이에요',
      ],
    },
    {
      title: '내 차례에 할 일',
      lines: [
        '히트: 한 장 더 받아요',
        '스탠드: 그만 받고 멈춰요',
        '더블: 건 만큼 더 걸고 딱 한 장만 받아요',
        '스플릿: 같은 숫자 두 장을 두 손으로 나눠요',
        '나누거나 두 배로 걸려면 칩이 더 있어야 해요',
      ],
    },
    {
      title: '블랙잭과 딜러',
      rows: [{ cards: ['*AS', '*KH', '=', '21'], note: '처음 두 장이 21이면 블랙잭' }],
      lines: [
        '블랙잭은 건 칩의 1.5배를 더 받아요',
        '딜러는 16까지 받고 17부터 멈춰요',
        '딜러가 21을 넘으면 남은 손이 다 이겨요',
        '딜러가 A면 절반을 보험으로 걸 수 있어요',
        '딜러가 블랙잭이면 보험이 2배로 돌아와요',
      ],
    },
    {
      title: '판의 끝',
      lines: [
        '열 판을 하면 남은 칩이 점수예요',
        '칩을 다 잃으면 그 자리에서 끝나요',
        '다음 판은 언제나 칩 100개로 새로 시작해요',
        '남은 칩 10개마다 코인 1개를 받아요',
      ],
    },
  ],
  [POKER_GAME_ID]: [
    {
      title: '무엇을 하나요?',
      rows: [
        { cards: ['*AS', '*KH'], note: '내 카드 두 장은 나만 봐요' },
        { cards: ['QS', 'JD', '7C', '4H', '2S'], note: '가운데 다섯 장은 모두 같이 써요' },
      ],
      lines: [
        '컴퓨터나 친구와 칩을 걸고 겨뤄요',
        '7장 중 가장 센 5장으로 족보를 만들어요',
        '끝까지 남아 족보가 가장 세면 팟을 가져요',
      ],
    },
    {
      title: '판의 흐름',
      rows: [{ cards: ['back', 'back', 'back', '>', 'back', '>', 'back'], note: '플롭 3장 > 턴 1장 > 리버 1장' }],
      lines: [
        '두 사람이 먼저 블라인드(2칩, 4칩)를 내요',
        '카드를 받으면 차례대로 칩을 걸어요',
        '가운데 카드가 깔릴 때마다 또 걸어요',
        '리버까지 남으면 카드를 펼쳐 겨뤄요',
      ],
    },
    {
      title: '내 차례에 할 일',
      lines: [
        '체크: 더 걸지 않고 넘겨요',
        '콜: 앞사람이 건 만큼 따라가요',
        '레이즈: 더 올려 걸어요(-, + 로 조절)',
        '폴드: 이번 판을 접어요. 건 칩은 잃어요',
        '올인: 가진 칩을 모두 걸어요',
      ],
    },
    {
      title: '센 족보',
      rows: [
        { cards: ['9H', '8H', '7H', '6H', '5H'], note: '스트레이트 플러시' },
        { cards: ['QC', 'QD', 'QS', '4H', '4S'], note: '풀하우스: 트리플 + 원페어' },
      ],
      lines: [
        '로열 플러시: 같은 무늬 10 J Q K A, 가장 세요',
        '스트레이트 플러시: 같은 무늬로 이어진 5장',
        '포카드: 같은 숫자 4장',
      ],
    },
    {
      title: '자주 나오는 족보',
      rows: [
        { cards: ['KD', '9D', '7D', '4D', '2D'], note: '플러시: 같은 무늬 5장' },
        { cards: ['8C', '7D', '6S', '5H', '4C'], note: '스트레이트: 이어진 숫자 5장' },
      ],
      lines: [
        '그 아래로 트리플, 투페어, 원페어, 하이카드',
        '같은 족보면 숫자가 큰 쪽이 이겨요',
        '오른쪽 족보표에 지금 내 패가 빛나요',
      ],
    },
    {
      title: '칩과 판의 끝',
      lines: [
        '칩 100개로 시작해 열 판을 해요',
        '열 판 뒤 남은 칩이 점수예요',
        '칩을 다 잃으면 그 자리에서 끝나요',
        '칩은 이 게임에서만 쓰는 놀이 칩이에요',
        '남은 칩 10개마다 코인 1개를 받아요',
      ],
    },
  ],
};

/** 그 게임의 규칙 안내서. 없으면 null */
export function ruleBookFor(gameId: string): readonly RulePage[] | null {
  const pages = RULE_BOOK[gameId];
  return pages && pages.length > 0 ? pages : null;
}

/** 안내서를 본 게임을 이 기기에 적어 두는 자리. 이 기기에서만 쓰는 편의라 localStorage에 둔다. */
const SEEN_KEY = 'pocket-arcade:rule-book-seen';

function readSeen(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** 이 게임의 안내서를 본 적이 있는지 */
export function hasSeenRuleBook(gameId: string): boolean {
  return readSeen().includes(gameId);
}

/** 이 게임의 안내서를 본 것으로 적는다. 적지 못해도(사생활 보호 창) 그냥 넘어간다. */
export function markRuleBookSeen(gameId: string): void {
  const seen = readSeen();
  if (seen.includes(gameId)) return;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, gameId]));
  } catch {
    // 적지 못하면 다음에 처음 열 때 한 번 더 저절로 열린다.
  }
}

/**
 * 판을 열 때 안내서를 저절로 보여 줄지: 안내서가 있고, 그 게임을 한 판도 하지 않았고, 아직 보지 않았을 때.
 * 이미 해 본 사람(이 기능이 생기기 전부터 하던 사람)에게는 띄우지 않는다.
 */
export function shouldOfferRuleBook(gameId: string, plays: number): boolean {
  return ruleBookFor(gameId) !== null && plays === 0 && !hasSeenRuleBook(gameId);
}
