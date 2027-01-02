/**
 * 행운 슬롯의 그림. 색은 LOOK 한곳에 모아 둔다. 슬롯의 여섯 그림은 카지노 슬롯에서 보는 것들
 * (체리, 클로버, 종, 말굽, 다이아, 7)이다.
 *
 * 그림과 부적의 속그림, 기계의 몸통과 릴, 전구, 테이블의 천은 입체 모형에 빛과 그림자를 입혀 미리 구운 모음(sheet.ts)에서
 * 옮겨 그린다. 만드는 법은 scripts/candy-slot-art/에 있다. 부적의 테두리, 더하기·빼기 같은 작은 표시는 여기서 그린다.
 * 그림은 한 번 텍스처로 구워 두고, 씬은 그것을 놓고 움직이기만 한다.
 *
 * 여섯 그림은 색과 함께 모양이 모두 달라서, 색을 가려 보기 어려워도 모양으로 줄을 알아볼 수 있다.
 * 부적은 갈래마다 테두리 색이 다르지만, 무엇을 하는 부적인지는 안에 그린 그림과 표시(더하기, 빼기, 금화)로 알 수 있다.
 */
import type Phaser from 'phaser';
import { THEME, THEME_CSS } from '../../config';
import { bakeShape } from '../../core/bake';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import {
  baseOf,
  CENTER,
  charmOf,
  levelOf,
  LINES,
  SIZE,
  SYMBOLS,
  WILD,
  type CharmInfo,
  type CharmKind,
  type LineKind,
  type PerkId,
  type RelicId,
  type SymbolKey,
} from './rules';
import type { SetId } from './sets';
import { artImage, stamp, stampFit } from './sheet';

type Graphics = Phaser.GameObjects.Graphics;
type Ctx = CanvasRenderingContext2D;

interface Point {
  x: number;
  y: number;
}

interface Tone {
  face: number;
  /** 아래로 도톰하게 내려오는 옆면 */
  lip: number;
}

export const LOOK = {
  /** 기계: 빨간 몸통과 그 아래 두께, 그림이 놓이는 칸의 바닥, 칸을 두르는 금테, 몸통을 따라 박힌 전구 */
  machine: {
    body: 0xc92a3c,
    lip: 0x7f1424,
    shine: 0xf0707c,
    slot: THEME.white,
    slotAlt: 0xfff1d6,
    trim: 0xffd24a,
    trimLip: 0xb5810f,
    bulbOn: 0xfff6c2,
    bulbOff: 0xe39a1c,
  },
  /** 기계가 놓인 카지노 테이블의 초록 천: 바탕, 기계 둘레의 밝은 자리, 천의 무늬 */
  felt: { base: 0x1b7350, glow: 0x239066, mark: 0x176646 },
  /** 그림마다의 색. 카지노 슬롯의 그림답게 짙고 또렷한 색을 쓴다. */
  symbols: {
    cherry: { face: 0xdc2f45, lip: 0x8f1830 },
    clover: { face: 0x33ad4f, lip: 0x1c7436 },
    bell: { face: 0xf6c23c, lip: 0xb9801a },
    horseshoe: { face: 0x97a3bd, lip: 0x5c6887 },
    diamond: { face: 0x38a8ec, lip: 0x1b6cb8 },
    seven: { face: 0xe8283c, lip: 0x8a1022 },
  } satisfies Record<SymbolKey, Tone>,
  /** 7을 두르는 금빛 테두리 */
  sevenTrim: { face: 0xffd24a, lip: 0xb5810f },
  /** 체리의 꼭지와 잎 */
  stem: { face: 0x58b04a, lip: 0x2f7a33 },
  /** 종 아래로 보이는 추 */
  clapper: 0x8a5a14,
  /** 다이아의 깎인 면: 밝은 면과 중간 면 */
  gem: { light: 0xc8f0ff, mid: 0x7fd0fa },
  shine: THEME.white,
  /** 맞은 줄을 긋는 선: 겉과 속 */
  winLine: { edge: THEME.accent, core: THEME.gold },
  /** 첫 라운드에 흐리게 그어 보여 주는 여덟 줄의 길잡이 */
  guide: 0xb5810f,
  /** 맞은 칸의 바닥에 잠깐 깔리는 빛 */
  winGlow: THEME.butter,
  /** 잠근 열: 열을 두르는 금테와 그 바깥 선, 자물쇠의 색, 잠글 수 없을 때의 흐린 자물쇠 */
  hold: { frame: 0xffc21a, edge: 0x8a5a14, lock: 0x7a4a08, off: 0xc9b6ad },
  /** 부적의 갈래마다의 테두리 */
  charm: {
    odds: { edge: THEME.mintDeep, face: THEME.mintSoft },
    prize: { edge: THEME.pinkDeep, face: THEME.pinkSoft },
    line: { edge: THEME.skyDeep, face: THEME.skySoft },
    trick: { edge: THEME.butterDeep, face: THEME.butterSoft },
  } satisfies Record<CharmKind, { edge: number; face: number }>,
  /** 강화한 부적의 귀퉁이에 붙는 별: 금빛 면과 그것을 두르는 짙은 테두리 */
  upgrade: { face: 0xffd24a, edge: 0x7a4a08, shine: THEME.white },
  /** 부적이 붙지 않은 빈자리 */
  emptySlot: { edge: 0x12573b, face: 0x186848 },
  /** 도감에서 아직 찾지 못한 부적의 칸 */
  unknownCharm: { edge: THEME.shadow, face: THEME.dim },
  /** 행운 조각: 보랏빛 수정 조각. 금화(노랑)나 그림들과 색이 겹치지 않는다. */
  piece: { face: 0xa98cf5, lip: 0x6a52c4, facet: 0xd9ccff, shine: THEME.white },
  /** 영구 해금의 그림이 놓이는 칸 */
  perk: { edge: THEME.lilacDeep, face: THEME.lilacSoft },
  /** 유물의 그림이 놓이는 칸과, 그림에 쓰는 나무, 쇠, 인주, 질그릇의 색 */
  relic: {
    edge: THEME.butterDeep,
    face: THEME.butterSoft,
    wood: 0xa9713c,
    woodDark: 0x74481f,
    metal: 0x9aa7bd,
    metalDark: 0x5f6b84,
    wax: 0xc92a3c,
    clay: 0xcf8448,
    clayDark: 0x94552a,
    shine: THEME.white,
  },
  /** 부적 그림 위의 표시: 더하기, 빼기 */
  plus: THEME.good,
  minus: THEME.bad,
  mark: THEME.white,
  /** 줄 부적의 작은 판: 여느 칸과 곱해지는 칸 */
  dot: THEME.white,
  dotOn: THEME.accent,
  coin: { face: 0xffd24a, lip: 0xb5810f, ring: 0xd9981c, shine: THEME.white },
  goalBar: { back: THEME.dim, fill: THEME.gold, full: THEME.mintDeep },
  sparks: [THEME.gold, THEME.pink, THEME.mintDeep, THEME.skyDeep, THEME.white],
  text: {
    ink: THEME_CSS.ink,
    sub: THEME_CSS.sub,
    faint: THEME_CSS.faint,
    outline: THEME_CSS.white,
    shadow: THEME_CSS.shadow,
    points: THEME_CSS.accent,
    good: THEME_CSS.good,
    bad: THEME_CSS.bad,
  },
} as const;

const css = (color: number, alpha = 1): string =>
  alpha >= 1 ? `#${color.toString(16).padStart(6, '0')}` : `rgba(${color >> 16}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;

/**
 * 캔버스에 그린 그림 한 장을 key라는 텍스처로 만들어 두고 그 이름을 돌려준다. 이미 있으면 그대로 쓴다.
 * 원점은 그림의 한가운데이고, 이미지를 놓으면 width × height(논리 픽셀)로 보인다. zoom은 키워서 놓을 그림을 더 촘촘하게 굽는 값이다.
 */
function paint(scene: Phaser.Scene, key: string, width: number, height: number, draw: (ctx: Ctx) => void, zoom = 1): string {
  if (scene.textures.exists(key)) return key;
  const density = renderScale() * zoom;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.translate(width / 2, height / 2);
    draw(ctx);
  }
  addHiResCanvas(scene.textures, key, canvas, width, height);
  return key;
}

function roundBox(ctx: Ctx, x: number, y: number, width: number, height: number, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ───────── 여섯 그림 ─────────

/** 큰 그림(기계의 칸)의 크기. 칸이 이보다 크면 이미지를 키워 놓는다. */
export const SYMBOL_BOX = 44;
/** 작은 그림(확률 줄)의 크기 */
export const MINI_BOX = 14;

/** 그림 하나를 (x, y)를 한가운데로, 한 변이 size인 칸에 그린다. 여섯 그림의 크기가 서로 맞게 구운 칸을 그대로 쓴다. */
function drawSymbol(scene: Phaser.Scene, ctx: Ctx, key: SymbolKey, x: number, y: number, size: number): void {
  stamp(scene, ctx, `symbol-${key}`, x - size / 2, y - size / 2, size / SYMBOL_BOX);
}

/** 기계의 칸에 놓는 그림. 칸이 커져도 또렷하게 촘촘히 굽는다. */
export function symbolTexture(scene: Phaser.Scene, symbol: number): string {
  const key = SYMBOLS[symbol].key;
  return paint(scene, `candy-slot-symbol-${key}`, SYMBOL_BOX, SYMBOL_BOX, (ctx) => drawSymbol(scene, ctx, key, 0, 0, SYMBOL_BOX * 1.08), 1.4);
}

/** 확률 줄에 놓는 작은 그림. 작아도 알아보게 칸을 꽉 채운다. */
export function miniSymbolTexture(scene: Phaser.Scene, symbol: number): string {
  const key = SYMBOLS[symbol].key;
  return paint(scene, `candy-slot-mini-${key}`, MINI_BOX, MINI_BOX, (ctx) => stampFit(scene, ctx, `symbol-${key}`, 0, 0, MINI_BOX), 1.5);
}

// ───────── 금화 ─────────

/** 금화 하나를 (x, y)를 한가운데로 그린다. r은 반지름이다. 가운데에 마름모가 새겨져 있어 앱의 코인과 헷갈리지 않는다. */
function drawCoin(scene: Phaser.Scene, ctx: Ctx, x: number, y: number, r: number): void {
  stampFit(scene, ctx, 'coin', x, y, r * 2);
}

/** 금화 아이콘의 크기 */
export const COIN_ICON = { width: 12, height: 12 } as const;

/** 금화의 수 옆에 놓는 작은 금화 */
export function coinTexture(scene: Phaser.Scene): string {
  return paint(scene, 'candy-slot-coin', COIN_ICON.width, COIN_ICON.height, (ctx) => drawCoin(scene, ctx, 0, 0, 5.6), 1.5);
}

// ───────── 부적 ─────────

/** 부적 그림의 크기 */
export const CHARM_BOX = 30;

/**
 * 부적 세트(sets.ts)마다의 색. 가게의 카드에 다는 표, 가게의 세트 줄, 붙인 부적의 세트 표시에 쓴다.
 * 그림의 세트는 그 그림의 색을 흰 글자가 읽히게 짙게 쓰고, 7 세트는 체리와 헷갈리지 않게 보라로 한다.
 */
export const SET_TONES: Readonly<Record<SetId, number>> = {
  cherry: 0xc4283e,
  clover: 0x1f8540,
  bell: 0xa8730f,
  horseshoe: 0x56627f,
  diamond: 0x1c6fbf,
  seven: 0x8a3fc0,
};

/** 세트의 색을 글자에 쓸 때의 값 */
export function setInk(id: SetId): string {
  return `#${SET_TONES[id].toString(16).padStart(6, '0')}`;
}

/** 작은 동그란 표시: 더하기나 빼기 */
function drawBadge(ctx: Ctx, x: number, y: number, sign: 'plus' | 'minus'): void {
  dot(ctx, x, y, 5.6, css(LOOK.mark));
  dot(ctx, x, y, 4.6, css(sign === 'plus' ? LOOK.plus : LOOK.minus));
  roundBox(ctx, x - 2.8, y - 0.9, 5.6, 1.8, 0.9, css(LOOK.mark));
  if (sign === 'plus') roundBox(ctx, x - 0.9, y - 2.8, 1.8, 5.6, 0.9, css(LOOK.mark));
}

/** 작은 3×3 판. on에 든 칸은 짙게 칠한다. */
function drawMiniGrid(ctx: Ctx, on: readonly number[]): void {
  const size = 5.4;
  const gap = 1.6;
  const start = -(size * SIZE + gap * (SIZE - 1)) / 2;
  for (let cell = 0; cell < SIZE * SIZE; cell += 1) {
    const x = start + (cell % SIZE) * (size + gap);
    const y = start + Math.floor(cell / SIZE) * (size + gap);
    // 칸마다 아래에 짙은 두께를 깔아 도톰하게 보이게 한다.
    roundBox(ctx, x, y + 0.7, size, size, 1.6, css(on.includes(cell) ? 0xc24d3f : THEME.shadow));
    roundBox(ctx, x, y, size, size, 1.6, css(on.includes(cell) ? LOOK.dotOn : LOOK.dot));
  }
}

/** 재주 부적의 그림. 구운 그림의 이름이나, 따로 그리는 방법이다. */
const TRICKS: Readonly<Record<string, (scene: Phaser.Scene, ctx: Ctx) => void>> = {
  /** 덤 스핀: 한 바퀴 도는 화살표 */
  extra: (scene, ctx) => {
    stampFit(scene, ctx, 'icon-extra', -1, 0, 19);
    drawBadge(ctx, 8.4, 8.2, 'plus');
  },
  /** 저금통: 분홍 돼지 */
  piggy: (scene, ctx) => stampFit(scene, ctx, 'icon-piggy', 0, 0.5, 23),
  /** 위로 금화: 큼직한 금화 */
  comfort: (scene, ctx) => drawCoin(scene, ctx, 0, 0, 9.5),
  /** 쌍둥이 줄: 나란한 두 줄 */
  twins: (scene, ctx) => stampFit(scene, ctx, 'icon-twins', 0, 0, 22),
  /** 왕관 */
  crown: (scene, ctx) => stampFit(scene, ctx, 'icon-crown', 0, 0.5, 22),
  /** 가운데 7: 작은 판의 가운데 칸에 뜬 7 */
  middle: (scene, ctx) => {
    drawMiniGrid(ctx, []);
    dot(ctx, 0, 0, 6.6, css(LOOK.mark));
    stampFit(scene, ctx, 'symbol-seven', 0, 0, 11);
  },
  /** 막판 한 방: 결승점의 깃발 */
  finale: (scene, ctx) => stampFit(scene, ctx, 'icon-finale', 0, 0, 22),
  /** 오뚝이: 넘어져도 일어나는 둥근 인형 */
  rebound: (scene, ctx) => stampFit(scene, ctx, 'icon-rebound', 0, 0, 22),
};

/**
 * 부적 그림에서 강화한 표시가 놓이는 자리(왼쪽 위 귀퉁이)와 별의 크기. 부적의 한가운데가 원점이다.
 * 강화한 단계만큼 별이 왼쪽 위에서 오른쪽으로 나란히 놓인다. 단계가 오르면 별이 조금씩 작아져서,
 * 세 개가 놓여도 오른쪽 위의 표시(더하기, 빼기)를 가리지 않는다.
 */
const CHARM_MARK = { x: -9, y: -8.8, r: [5.4, 4.8, 4.2], step: [0, 6.4, 5.2] } as const;

/** 강화한 부적의 표시: 짙은 테두리를 두른 금빛 별. (x, y)가 한가운데, r이 별의 바깥 반지름이다. */
function drawUpgradeMark(scene: Phaser.Scene, ctx: Ctx, x: number, y: number, r: number): void {
  stampFit(scene, ctx, 'icon-star', x, y, r * 2.1);
}

/** 부적의 귀퉁이에 강화한 단계만큼 별을 그린다. */
function drawCharmMarks(scene: Phaser.Scene, ctx: Ctx, level: number): void {
  const count = Math.min(level, CHARM_MARK.r.length);
  if (count <= 0) return;
  const r = CHARM_MARK.r[count - 1];
  const step = CHARM_MARK.step[count - 1];
  // 작아진 별도 왼쪽 위 모서리에 같은 만큼 붙어 있게 한다.
  const shift = CHARM_MARK.r[0] - r;
  for (let index = 0; index < count; index += 1) {
    drawUpgradeMark(scene, ctx, CHARM_MARK.x - shift + index * step, CHARM_MARK.y - shift, r);
  }
}

/** 줄 부적의 작은 판에서 짙게 칠할 칸들. 가로와 세로는 가운데 줄 하나로 방향을 보여 주고, 대각선은 두 줄을 다 칠한다. */
function lineCells(kind: LineKind): number[] {
  const cells = new Set<number>();
  LINES.forEach((line) => {
    if (line.kind !== kind) return;
    if (kind !== 'diag' && !line.cells.includes(CENTER)) return;
    for (const cell of line.cells) cells.add(cell);
  });
  return [...cells];
}

/** 둥근 네모 칸: 테두리 색을 두르고, 안쪽은 위가 살짝 밝은 바탕을 깐다. 원점이 한가운데다. */
function drawTile(ctx: Ctx, size: number, radius: number, edge: number, face: number): void {
  const half = size / 2;
  roundBox(ctx, -half, -half, size, size, radius, css(edge));
  roundBox(ctx, -half + 2, -half + 2, size - 4, size - 4, radius - 2, css(face));
  const shine = ctx.createLinearGradient(0, -half, 0, half);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  shine.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  shine.addColorStop(1, 'rgba(0, 0, 0, 0.06)');
  roundBox(ctx, -half + 2, -half + 2, size - 4, size - 4, radius - 2, '');
  ctx.fillStyle = shine;
  ctx.fill();
}

/** 부적 하나를 한가운데가 (0, 0)에 오도록 그린다. */
function drawCharm(scene: Phaser.Scene, ctx: Ctx, charm: CharmInfo): void {
  const tone = LOOK.charm[charm.kind];
  drawTile(ctx, CHARM_BOX, 8, tone.edge, tone.face);

  const { effect } = charm;
  if (effect.weight) {
    drawSymbol(scene, ctx, SYMBOLS[effect.weight[0]].key, -1.5, 1.5, 25);
    drawBadge(ctx, 8.2, -8.2, effect.weight[1] > 0 ? 'plus' : 'minus');
  } else if (effect.value) {
    drawSymbol(scene, ctx, SYMBOLS[effect.value[0]].key, -2, -1.5, 25);
    dot(ctx, 7.6, 7.8, 5.6, css(LOOK.mark));
    drawCoin(scene, ctx, 7.6, 7.8, 4.6);
  } else if (effect.lineTimes) {
    drawMiniGrid(ctx, lineCells(effect.lineTimes[0]));
  } else {
    // 강화한 부적도 원래 부적의 그림을 쓴다.
    TRICKS[baseOf(charm.id)]?.(scene, ctx);
  }
  drawCharmMarks(scene, ctx, levelOf(charm.id));
}

/** 부적의 그림. 강화한 부적(id 끝에 표시가 붙은 것)은 귀퉁이에 단계만큼 별이 붙는다. 없는 id면 빈자리의 그림을 돌려준다. */
export function charmTexture(scene: Phaser.Scene, id: string): string {
  const charm = charmOf(id);
  if (!charm) return emptySlotTexture(scene);
  return paint(scene, `candy-slot-charm-${id}`, CHARM_BOX, CHARM_BOX, (ctx) => drawCharm(scene, ctx, charm), 1.2);
}

/** 결과 화면의 아이콘 줄에 놓는 작은 부적 그림의 크기 */
export const CHIP_BOX = 18;

/** 결과 화면의 아이콘 줄에 놓는 작은 부적 그림 */
export function charmChipTexture(scene: Phaser.Scene, id: string): string | null {
  const charm = charmOf(id);
  if (!charm) return null;
  return paint(scene, `candy-slot-chip-${id}`, CHIP_BOX, CHIP_BOX, (ctx) => {
    ctx.scale(CHIP_BOX / CHARM_BOX, CHIP_BOX / CHARM_BOX);
    drawCharm(scene, ctx, charm);
  }, CHARM_BOX / CHIP_BOX);
}

/** 글 옆에 놓는 강화 표시(별)의 크기 */
export const UPGRADE_MARK_BOX = 12;

/** 강화한 부적의 이름 옆에 놓는 작은 별 */
export function upgradeMarkTexture(scene: Phaser.Scene): string {
  return paint(scene, 'candy-slot-upgrade-mark', UPGRADE_MARK_BOX, UPGRADE_MARK_BOX, (ctx) => drawUpgradeMark(scene, ctx, 0, 0, 5.4), 1.5);
}

/** 지금 강화할 수 있는 부적의 아래에 다는 표시의 크기 */
export const UPGRADE_READY_BOX = 14;

/** 지금 강화할 수 있는 부적의 아래에 다는 표시: 금빛 동그라미 안의 위로 향한 화살표 */
export function upgradeReadyTexture(scene: Phaser.Scene): string {
  const box = { width: UPGRADE_READY_BOX, height: UPGRADE_READY_BOX };
  return bakeShape(scene, 'candy-slot-upgrade-ready', box, (g) => {
    const look = LOOK.upgrade;
    g.fillStyle(look.edge, 1);
    g.fillCircle(0, 0, 6.2);
    g.fillStyle(look.face, 1);
    g.fillCircle(0, 0, 5);
    g.fillStyle(look.edge, 1);
    g.fillTriangle(0, -3.6, -3.3, 0.2, 3.3, 0.2);
    g.fillRoundedRect(-1.2, -0.6, 2.4, 4, 0.8);
  });
}

/** 부적이 붙지 않은 빈자리: 천에 오목하게 팬 자리 */
export function emptySlotTexture(scene: Phaser.Scene): string {
  return paint(scene, 'candy-slot-charm-empty', CHARM_BOX, CHARM_BOX, (ctx) => drawHollow(ctx, CHARM_BOX, 8), 1.2);
}

/** 오목하게 팬 빈자리. 위쪽 안에 그늘이 지고 아래쪽 가장자리에 빛이 걸린다. */
function drawHollow(ctx: Ctx, size: number, radius: number): void {
  const half = size / 2;
  roundBox(ctx, -half, -half, size, size, radius, css(LOOK.emptySlot.edge));
  roundBox(ctx, -half + 1.5, -half + 1.5, size - 3, size - 3, radius - 1.5, css(LOOK.emptySlot.face));
  const shade = ctx.createLinearGradient(0, -half, 0, half);
  shade.addColorStop(0, 'rgba(0, 30, 15, 0.35)');
  shade.addColorStop(0.35, 'rgba(0, 30, 15, 0)');
  shade.addColorStop(0.85, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  roundBox(ctx, -half + 1.5, -half + 1.5, size - 3, size - 3, radius - 1.5, '');
  ctx.fillStyle = shade;
  ctx.fill();
}

/**
 * 도감에서 아직 찾지 못한 부적의 칸. 무슨 부적인지 짐작할 수 없게 갈래의 색 없이 흐린 칸만 그린다.
 * 물음표는 씬이 글자로 얹는다.
 */
export function unknownCharmTexture(scene: Phaser.Scene): string {
  return paint(scene, 'candy-slot-charm-unknown', CHARM_BOX, CHARM_BOX, (ctx) => drawTile(ctx, CHARM_BOX, 8, LOOK.unknownCharm.edge, LOOK.unknownCharm.face), 1.2);
}

// ───────── 기계 ─────────

/** 몸통 아래로 도톰하게 내려오는 두께 */
const MACHINE_LIP = 4;
/** 구운 몸통을 아홉 조각으로 나눌 때 늘리지 않는 가장자리의 폭(논리 픽셀) */
const MACHINE_CORNER = 18;
/** 구운 몸통의 한 변(논리 픽셀) */
const MACHINE_BAKED = 170;

/**
 * 기계의 몸통과 아홉 칸이 놓이는 릴 세 줄을 한 장으로 그린 텍스처. 이미지의 왼쪽 위를 몸통의 왼쪽 위에 맞춰 놓는다(원점 0, 0).
 * 그림의 크기는 몸통 한 변 × (한 변 + 두께)이다. frame은 몸통이 칸들을 두르는 두께다.
 */
export function machineTexture(scene: Phaser.Scene, cell: number, frame: number): string {
  const size = cell * SIZE + frame * 2;
  return paint(scene, `candy-slot-machine-${cell}-${frame}`, size, size + MACHINE_LIP, (ctx) => {
    ctx.translate(-size / 2, -(size + MACHINE_LIP) / 2);
    const look = LOOK.machine;
    // 아래 두께와 그 밑의 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(0, 20, 10, 0.45)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    roundBox(ctx, 0, MACHINE_LIP, size, size, 14, css(look.lip));
    ctx.restore();
    // 릴: 칸 사이 세로 틈은 짙은 안쪽이 비친다.
    roundBox(ctx, frame - 1, frame - 1, cell * SIZE + 2, cell * SIZE + 2, 10, '#3a0d16');
    const reel = artImage(scene, 'reel');
    for (let col = 0; col < SIZE; col += 1) {
      const x = frame + col * cell + 1;
      if (reel) {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(reel, x, frame, cell - 2, cell * SIZE);
      } else {
        roundBox(ctx, x, frame, cell - 2, cell * SIZE, 2, css(look.slot));
      }
    }
    // 가운데 칸은 네 줄이 지나는 자리라서 작은 점으로 표시해 둔다.
    const center = { col: CENTER % SIZE, row: Math.floor(CENTER / SIZE) };
    dot(ctx, frame + (center.col + 0.5) * cell, frame + (center.row + 1) * cell - 5, 1.6, css(look.trimLip, 0.5));
    drawFrame(scene, ctx, size);
  }, 1.2);
}

/** 구운 몸통(가운데가 뚫린 빨간 틀)을 아홉 조각으로 나눠, 모서리는 그대로 두고 변만 늘려 size × size로 붙인다. */
function drawFrame(scene: Phaser.Scene, ctx: Ctx, size: number): void {
  const page = artImage(scene, 'sheet');
  if (!page) return;
  const canvas = document.createElement('canvas');
  const bake = 4;
  canvas.width = canvas.height = MACHINE_BAKED * bake;
  const piece = canvas.getContext('2d');
  if (!piece) return;
  stamp(scene, piece, 'machine', 0, 0, bake);
  const c = MACHINE_CORNER;
  const src = [0, c, MACHINE_BAKED - c, MACHINE_BAKED];
  const dst = [0, c, size - c, size];
  ctx.imageSmoothingQuality = 'high';
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if (row === 1 && col === 1) continue;
      ctx.drawImage(
        canvas,
        src[col] * bake,
        src[row] * bake,
        (src[col + 1] - src[col]) * bake,
        (src[row + 1] - src[row]) * bake,
        dst[col],
        dst[row],
        dst[col + 1] - dst[col],
        dst[row + 1] - dst[row],
      );
    }
  }
}

/**
 * 릴이 둥글게 말려 보이게 그림 위에 덮는 그늘. 위아래 줄로 갈수록 살짝 어둡고, 위쪽에 유리의 빛줄기가 걸린다.
 * 이미지의 왼쪽 위를 칸들의 왼쪽 위에 맞춰 놓는다(원점 0, 0).
 */
export function reelShadeTexture(scene: Phaser.Scene, cell: number): string {
  const size = cell * SIZE;
  return paint(scene, `candy-slot-reel-shade-${cell}`, size, size, (ctx) => {
    ctx.translate(-size / 2, -size / 2);
    const shade = ctx.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, 'rgba(60, 20, 10, 0.32)');
    shade.addColorStop(0.2, 'rgba(60, 20, 10, 0.06)');
    shade.addColorStop(0.5, 'rgba(60, 20, 10, 0)');
    shade.addColorStop(0.8, 'rgba(60, 20, 10, 0.06)');
    shade.addColorStop(1, 'rgba(60, 20, 10, 0.34)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
    const glare = ctx.createLinearGradient(0, size * 0.04, 0, size * 0.16);
    glare.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glare.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
    glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glare;
    ctx.fillRect(0, size * 0.04, size, size * 0.12);
  });
}

/** 몸통의 한 변에 박는 전구의 수 */
const BULBS_PER_SIDE = 9;
/** 전구 그림 한 변의 길이 */
export const BULB_BOX = 5;

/** 몸통의 테두리를 따라 박힌 전구의 자리. 왼쪽 위에서 시작해 시계 방향으로 돈다. 자리는 machineTexture와 같이 준다. */
export function bulbSpots(x: number, y: number, cell: number, frame: number): Point[] {
  const size = cell * SIZE + frame * 2;
  const inset = (frame - 2) / 2;
  // 둥근 모서리를 비켜서 네 변에 고르게 놓는다.
  const from = 15;
  const step = (size - from * 2) / (BULBS_PER_SIDE - 1);
  const spots: Point[] = [];
  for (let index = 0; index < BULBS_PER_SIDE; index += 1) spots.push({ x: x + from + step * index, y: y + inset });
  for (let index = 0; index < BULBS_PER_SIDE; index += 1) spots.push({ x: x + size - inset, y: y + from + step * index });
  for (let index = BULBS_PER_SIDE - 1; index >= 0; index -= 1) spots.push({ x: x + from + step * index, y: y + size - inset });
  for (let index = BULBS_PER_SIDE - 1; index >= 0; index -= 1) spots.push({ x: x + inset, y: y + from + step * index });
  return spots;
}

/**
 * index번째 전구가 지금 켜졌는지. 하나 걸러 하나씩 켜지고, phase가 바뀌면 켜진 것과 꺼진 것이 바뀐다.
 * chase면 셋에 하나만 꺼지고, phase가 오를 때마다 꺼진 자리가 시계 방향으로 한 칸씩 돈다(크게 맞았을 때).
 */
export const bulbLit = (index: number, phase: number, chase: boolean): boolean =>
  chase ? (index + 2 * phase) % 3 !== 0 : (index + phase) % 2 === 0;

/** 켜진 전구나 꺼진 전구 */
export function bulbTexture(scene: Phaser.Scene, lit: boolean): string {
  return paint(scene, `candy-slot-bulb-${lit ? 'on' : 'off'}`, BULB_BOX, BULB_BOX, (ctx) => {
    if (lit) {
      // 켜진 전구는 둘레로 빛이 번진다.
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, BULB_BOX / 2);
      halo.addColorStop(0, 'rgba(255, 240, 170, 0.9)');
      halo.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-BULB_BOX / 2, -BULB_BOX / 2, BULB_BOX, BULB_BOX);
    }
    stampFit(scene, ctx, lit ? 'bulb-on' : 'bulb-off', 0, 0, lit ? 3.8 : 3.4);
  }, 3);
}

// ───────── 열 잠그기 ─────────

/** 자물쇠 하나를 (x, y)를 한가운데로, s를 반쯤 되는 크기로 그린다. hole은 열쇠 구멍의 색이다. */
export function drawLock(g: Graphics, x: number, y: number, s: number, color: number, hole: number): void {
  // 고리: 위가 둥근 ㄷ 모양
  const ring = s * 0.42;
  const neck = y - s * 0.3;
  g.lineStyle(Math.max(1.2, s * 0.3), color, 1);
  g.beginPath();
  g.moveTo(x - ring, y);
  g.lineTo(x - ring, neck);
  g.arc(x, neck, ring, Math.PI, Math.PI * 2);
  g.lineTo(x + ring, y);
  g.strokePath();
  g.fillStyle(color, 1);
  g.fillRoundedRect(x - s * 0.72, y - s * 0.08, s * 1.44, s * 1.02, s * 0.24);
  g.fillStyle(hole, 1);
  g.fillCircle(x, y + s * 0.4, Math.max(0.7, s * 0.17));
}

/** 잠근 열의 위쪽 가장자리에 걸치는 자물쇠 표시의 반지름 */
export const HOLD_BADGE = 7;

/**
 * 잠근 열을 두르는 금테와, 그 위쪽 가장자리에 걸친 자물쇠를 그린다.
 * (x, y)는 열의 왼쪽 위, cell은 칸 한 변의 길이다.
 */
export function drawHoldFrame(g: Graphics, x: number, y: number, cell: number): void {
  const look = LOOK.hold;
  const height = cell * SIZE;
  for (const [width, color] of [
    [5, look.edge],
    [3, look.frame],
  ] as const) {
    g.lineStyle(width, color, 1);
    g.strokeRoundedRect(x + 1.5, y + 1.5, cell - 3, height - 3, 9);
  }
  const badge = { x: x + cell / 2, y: y + 1 };
  g.fillStyle(look.edge, 1);
  g.fillCircle(badge.x, badge.y, HOLD_BADGE + 1);
  g.fillStyle(look.frame, 1);
  g.fillCircle(badge.x, badge.y, HOLD_BADGE);
  drawLock(g, badge.x, badge.y - 0.5, HOLD_BADGE * 0.62, look.lock, look.frame);
}

// ───────── 테이블 ─────────

/**
 * 화면을 덮는 카지노 테이블의 초록 천. 구운 천을 이어 깔고, 기계가 놓인 자리(focus)는 조명을 받은 듯 밝게,
 * 화면 가장자리는 어둡게 그린다. 이미지의 왼쪽 위를 화면의 왼쪽 위에 맞춰 놓는다(원점 0, 0).
 */
export function feltTexture(scene: Phaser.Scene, width: number, height: number, focus: Point, reach: number): string {
  const key = `candy-slot-felt-${Math.round(width)}x${Math.round(height)}-${Math.round(focus.x)},${Math.round(focus.y)}-${Math.round(reach)}`;
  return paint(scene, key, width, height, (ctx) => {
    ctx.translate(-width / 2, -height / 2);
    const cloth = artImage(scene, 'felt');
    const tile = 80;
    if (cloth) {
      ctx.imageSmoothingQuality = 'high';
      for (let y = 0; y < height; y += tile) for (let x = 0; x < width; x += tile) ctx.drawImage(cloth, x, y, tile, tile);
    } else {
      ctx.fillStyle = css(LOOK.felt.base);
      ctx.fillRect(0, 0, width, height);
    }
    const light = ctx.createRadialGradient(focus.x, focus.y, reach * 0.2, focus.x, focus.y, reach * 1.5);
    light.addColorStop(0, 'rgba(255, 250, 210, 0.2)');
    light.addColorStop(0.5, 'rgba(255, 250, 210, 0.07)');
    light.addColorStop(1, 'rgba(255, 250, 210, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
    const edge = ctx.createRadialGradient(width / 2, height * 0.45, Math.min(width, height) * 0.45, width / 2, height * 0.45, Math.max(width, height) * 0.8);
    edge.addColorStop(0, 'rgba(0, 25, 12, 0)');
    edge.addColorStop(1, 'rgba(0, 25, 12, 0.45)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
  });
}

/** 그림의 색. 맞은 줄에서 튀는 알갱이에 쓴다. 7은 테두리의 금빛으로 튄다. */
export function symbolColor(symbol: number): number {
  if (symbol === WILD) return LOOK.sevenTrim.face;
  return LOOK.symbols[SYMBOLS[symbol].key].face;
}

// ───────── 행운 조각과 영구 해금 ─────────

/** 조각 아이콘의 크기 */
export const PIECE_ICON = { width: 12, height: 12 } as const;

/** 조각의 수 옆에 놓는 작은 조각: 보랏빛 수정 조각 */
export function pieceTexture(scene: Phaser.Scene): string {
  return paint(scene, 'candy-slot-piece', PIECE_ICON.width, PIECE_ICON.height, (ctx) => stampFit(scene, ctx, 'piece', 0, 0, 12), 1.5);
}

/** 해금 그림의 크기 */
export const PERK_BOX = 26;

/** 해금마다의 그림. 원점이 한가운데다. */
const PERK_ART: Readonly<Record<PerkId, (scene: Phaser.Scene, ctx: Ctx) => void>> = {
  /** 두둑한 시작: 겹쳐 놓인 금화 */
  purse: (scene, ctx) => {
    drawCoin(scene, ctx, 3.2, -2.4, 6.2);
    drawCoin(scene, ctx, -3.4, 2.8, 6.2);
  },
  /** 첫 뽑기 공짜: 한 바퀴 도는 화살표 */
  reroll: (scene, ctx) => stampFit(scene, ctx, 'icon-reroll', 0, 0.5, 18),
  /** 잠그기 한 번 더: 자물쇠와 더하기 */
  hold: (scene, ctx) => {
    stampFit(scene, ctx, 'icon-lock', -1.4, 0.8, 17);
    drawBadge(ctx, 7, -6.6, 'plus');
  },
  /** 여섯째 자리: 빈자리와 더하기 */
  slot: (_scene, ctx) => {
    ctx.save();
    ctx.translate(-0.8, 0.8);
    drawHollow(ctx, 15, 4);
    ctx.restore();
    drawBadge(ctx, 7, -6.6, 'plus');
  },
};

/** 해금 창의 줄에 놓는 그림 */
export function perkTexture(scene: Phaser.Scene, id: PerkId): string {
  return paint(scene, `candy-slot-perk-${id}`, PERK_BOX, PERK_BOX, (ctx) => {
    drawTile(ctx, PERK_BOX, 7, LOOK.perk.edge, LOOK.perk.face);
    PERK_ART[id](scene, ctx);
  }, 1.2);
}

// ───────── 유물 ─────────

/** 유물 그림의 크기. 해금 그림과 같아서 두 쪽의 줄이 같은 자리에서 시작한다. */
export const RELIC_BOX = PERK_BOX;

/** 유물마다 구운 그림: 낡은 저울, 상인의 도장(나무 도장과 붉은 인주), 대장장이 망치, 금화가 넘치는 질항아리 */
const RELIC_ART: Readonly<Record<RelicId, string>> = { scale: 'icon-scale', seal: 'icon-seal', hammer: 'icon-hammer', jar: 'icon-jar' };

/** 유물 쪽의 줄에 놓는 그림 */
export function relicTexture(scene: Phaser.Scene, id: RelicId): string {
  return paint(scene, `candy-slot-relic-${id}`, RELIC_BOX, RELIC_BOX, (ctx) => {
    drawTile(ctx, RELIC_BOX, 7, LOOK.relic.edge, LOOK.relic.face);
    stampFit(scene, ctx, RELIC_ART[id], 0, 0.3, 20);
  }, 1.2);
}
