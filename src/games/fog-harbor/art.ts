/**
 * 안개섬 등대마을의 그림. 모두 캔버스에 그려서 텍스처로 구워 둔다.
 * 건물은 레벨 묶음(tierOf)마다 모습이 바뀌고, 섬과 바다는 화면 크기에 맞춰 한 장으로 굽는다.
 */
import type Phaser from 'phaser';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import type { BuildingId, Resource, Weather } from './data';

export type Ctx = CanvasRenderingContext2D;
type Scene = Phaser.Scene;

/** 그림 한 장을 굽는다. 이미 있으면 그대로 쓴다. zoom은 키워서 놓을 그림을 더 촘촘하게 굽는 값이다. */
export function paint(scene: Scene, key: string, width: number, height: number, draw: (ctx: Ctx) => void, zoom = 1): string {
  if (scene.textures.exists(key)) return key;
  const density = renderScale() * zoom;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext('2d');
  if (!ctx) return key;
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx);
  addHiResCanvas(scene.textures, key, canvas, width, height);
  return key;
}

// ───────── 붓 ─────────

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function box(ctx: Ctx, x: number, y: number, width: number, height: number, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

/** 모서리를 round만큼 둥글린 다각형 */
export function poly(ctx: Ctx, points: readonly (readonly [number, number])[], color: string, round = 2): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = round;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function line(ctx: Ctx, points: readonly (readonly [number, number])[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

/** 네모에 가까운 둥근 덩어리. 섬의 윤곽에 쓴다. */
function blob(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let step = 0; step <= 72; step += 1) {
    const angle = (step / 72) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const wobble = 1 + 0.018 * Math.sin(angle * 5 + 1) + 0.014 * Math.sin(angle * 3);
    const x = cx + Math.sign(c) * Math.abs(c) ** 0.72 * rx * wobble;
    const y = cy + Math.sign(s) * Math.abs(s) ** 0.72 * ry * wobble;
    if (step === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function shade(ctx: Ctx, x: number, y: number, rx: number): void {
  oval(ctx, x, y, rx, rx * 0.26, 'rgba(70,90,70,0.22)');
}

function tree(ctx: Ctx, x: number, y: number, size: number, leaf = '#6fb98a', light = '#93d3a2'): void {
  box(ctx, x - size * 0.09, y - size * 0.35, size * 0.18, size * 0.36, 1, '#a9795a');
  oval(ctx, x, y - size * 0.62, size * 0.36, size * 0.38, leaf);
  oval(ctx, x - size * 0.09, y - size * 0.72, size * 0.2, size * 0.2, light);
}

interface HouseLook {
  wall: string;
  wallDark: string;
  roof: string;
  roofDark: string;
}

/** 앞에서 본 작은 집. (x, y)가 바닥 가운데다. */
function house(ctx: Ctx, x: number, y: number, width: number, height: number, look: HouseLook, door = true): void {
  const half = width / 2;
  const roof = height * 0.5;
  const wallTop = y - height * 0.56;
  box(ctx, x - half + 2, wallTop, width - 4, height * 0.56, 2.5, look.wall);
  box(ctx, x + half * 0.35, wallTop, half * 0.65 - 2, height * 0.56, 2, look.wallDark);
  poly(ctx, [[x - half, wallTop + 2], [x - half * 0.55, wallTop - roof + 3], [x + half * 0.55, wallTop - roof + 3], [x + half, wallTop + 2]], look.roof, 3);
  poly(ctx, [[x + half * 0.3, wallTop + 2], [x + half * 0.25, wallTop - roof + 3], [x + half * 0.55, wallTop - roof + 3], [x + half, wallTop + 2]], look.roofDark, 3);
  if (door) {
    box(ctx, x - 3.5, y - height * 0.34, 7, height * 0.34, 2.5, '#8d6250');
    oval(ctx, x + 1.8, y - height * 0.16, 0.7, 0.7, '#ffe9a8');
  }
  windowAt(ctx, x - half * 0.6, y - height * 0.32);
  if (width > 26) windowAt(ctx, x + half * 0.6, y - height * 0.32);
}

/** 불 켜진 창 */
function windowAt(ctx: Ctx, x: number, y: number): void {
  box(ctx, x - 2.8, y - 2.8, 5.6, 5.6, 1.4, '#fff3cf');
  box(ctx, x - 2.1, y - 2.1, 4.2, 4.2, 1, '#ffd36b');
}

function flag(ctx: Ctx, x: number, y: number, color: string): void {
  line(ctx, [[x, y], [x, y - 13]], '#a9795a', 1.4);
  poly(ctx, [[x + 1, y - 13], [x + 9, y - 10.5], [x + 1, y - 7.5]], color, 1);
}

export function log(ctx: Ctx, x: number, y: number, length = 13): void {
  box(ctx, x, y - 5, length, 5, 2.5, '#b98360');
  box(ctx, x + 2, y - 4.4, length - 4, 1.3, 0.6, '#cf9c78');
  oval(ctx, x + length - 2, y - 2.5, 2.1, 2.5, '#f2d3a8');
  oval(ctx, x + length - 2, y - 2.5, 0.9, 1.1, '#c79468');
}

export function rock(ctx: Ctx, x: number, y: number, size: number): void {
  poly(ctx, [[x - size, y], [x - size * 0.7, y - size * 0.8], [x + size * 0.1, y - size * 1.15], [x + size * 0.8, y - size * 0.7], [x + size, y]], '#a8adc4', 2);
  poly(ctx, [[x - size * 0.6, y - size * 0.72], [x + size * 0.1, y - size * 1.05], [x + size * 0.1, y - size * 0.45], [x - size * 0.4, y - size * 0.3]], '#cfd4e6', 1);
}

function jar(ctx: Ctx, x: number, y: number, size: number): void {
  box(ctx, x - size * 0.5, y - size, size, size, size * 0.36, '#d8894f');
  box(ctx, x - size * 0.32, y - size * 0.82, size * 0.26, size * 0.6, size * 0.12, '#f0ae72');
  box(ctx, x - size * 0.36, y - size * 1.16, size * 0.72, size * 0.24, size * 0.1, '#8d6250');
}

// ───────── 건물 ─────────

export const BUILDING_SIZE = { width: 74, height: 72 } as const;
export const LIGHT_SIZE = { width: 72, height: 132 } as const;

/** 레벨 묶음: 1~3, 4~6, 7~9, 10~12, 13~15 */
export const tierOf = (level: number): number => (level >= 13 ? 5 : level >= 10 ? 4 : level >= 7 ? 3 : level >= 4 ? 2 : 1);

const HOUSES = {
  hut: { wall: '#fff1dc', wallDark: '#f3dcc2', roof: '#f39bae', roofDark: '#de8198' },
  lumber: { wall: '#e8c39a', wallDark: '#d5ab81', roof: '#8cc6a0', roofDark: '#70ad87' },
  fisher: { wall: '#eef6ff', wallDark: '#d2e3f5', roof: '#7fb4e6', roofDark: '#649bd0' },
  oil: { wall: '#fff0d2', wallDark: '#f2d9ac', roof: '#f0b25e', roofDark: '#d99a47' },
  quarry: { wall: '#e9e6f5', wallDark: '#d1cce6', roof: '#a99bdc', roofDark: '#8f80c6' },
  herb: { wall: '#eef9ec', wallDark: '#d2ecd2', roof: '#86cfa6', roofDark: '#6ab88c' },
  dock: { wall: '#fff6e6', wallDark: '#ecdcc4', roof: '#5f86c9', roofDark: '#4a6db0' },
  bench: { wall: '#ffeedd', wallDark: '#eed3b8', roof: '#e58d6b', roofDark: '#cc7354' },
} as const satisfies Record<Exclude<BuildingId, 'light' | 'wall'>, HouseLook>;

/** 건물마다 그리는 것. (0, 0)이 바닥 가운데이고 위로 갈수록 y가 준다. */
const DRAW: Readonly<Record<Exclude<BuildingId, 'light'>, (ctx: Ctx, tier: number) => void>> = {
  hut(ctx, tier) {
    if (tier >= 3) house(ctx, 1, -9, 30, 38, HOUSES.hut, false);
    if (tier >= 2) house(ctx, 15, -1, 24, 27, HOUSES.hut);
    house(ctx, tier >= 2 ? -13 : 0, 0, tier >= 2 ? 27 : 32, 33, HOUSES.hut);
    box(ctx, tier >= 2 ? -9 : 5, tier >= 2 ? -38 : -39, 4.5, 8, 1, '#c98a78');
    for (const x of [-26, -22, 25]) oval(ctx, x, -1.5, 2.2, 2.2, x === -22 ? '#ffd36b' : '#ff9fb5');
    if (tier >= 4) flag(ctx, 1, -45, '#ffcf5c');
  },
  lumber(ctx, tier) {
    tree(ctx, -21, -6, 36);
    if (tier >= 2) tree(ctx, 22, -8, 32, '#5da97b', '#80c692');
    if (tier >= 3) tree(ctx, 6, -17, 38, '#5da97b', '#80c692');
    house(ctx, -1, 0, 30, 31, HOUSES.lumber);
    log(ctx, 12, 1);
    log(ctx, 9.5, 5, 15);
    if (tier >= 2) log(ctx, -28, 4, 14);
    if (tier >= 3) log(ctx, 14, -3.5, 12);
    if (tier >= 4) flag(ctx, -1, -30, '#ffcf5c');
  },
  fisher(ctx, tier) {
    for (const x of [-15, -5, 5, 15]) box(ctx, x - 1.2, -4, 2.4, 9, 1, '#a9795a');
    box(ctx, -22, -5, 44, 4, 1.5, '#d9b185');
    if (tier >= 3) house(ctx, 11, -8, 23, 33, HOUSES.fisher, false);
    house(ctx, tier >= 3 ? -8 : 0, -4, 28, 31, HOUSES.fisher);
    // 말리는 물고기
    line(ctx, [[-28, -2], [-28, -19], [-15, -19]], '#a9795a', 1.4);
    for (let index = 0; index < Math.min(3, tier + 1); index += 1) fish(ctx, -26 + index * 4.6, -14, 3.4, true);
    if (tier >= 2) {
      poly(ctx, [[13, 2], [29, 2], [26, 8], [16, 8]], '#f39bae', 2);
      line(ctx, [[21, 1], [21, -12]], '#a9795a', 1.3);
      poly(ctx, [[22.5, -11], [29, -1], [22.5, -1]], '#ffffff', 1);
    }
    if (tier >= 4) flag(ctx, 11, -39, '#ffcf5c');
  },
  oil(ctx, tier) {
    oval(ctx, -20, -9, 10, 10, '#5da97b');
    oval(ctx, -23, -13, 5, 5, '#80c692');
    for (const [x, y] of [[-25, -8], [-18, -14], [-15, -6]] as const) {
      oval(ctx, x, y, 2.5, 2.5, '#ef6f83');
      oval(ctx, x, y, 0.9, 0.9, '#ffe9a8');
    }
    if (tier >= 3) house(ctx, 14, -7, 24, 35, HOUSES.oil, false);
    house(ctx, 1, 0, 29, 31, HOUSES.oil);
    jar(ctx, 21, 3, 10);
    if (tier >= 2) jar(ctx, 12.5, 5, 8);
    if (tier >= 3) jar(ctx, 28, 5, 7);
    if (tier >= 4) flag(ctx, 14, -43, '#ffcf5c');
  },
  quarry(ctx, tier) {
    rock(ctx, -17, -2, 13);
    if (tier >= 3) rock(ctx, 2, -12, 14);
    house(ctx, 10, 0, 26, 29, HOUSES.quarry);
    // 돌을 들어 올리는 기둥
    line(ctx, [[-22, 2], [-22, -30], [-7, -34]], '#a9795a', 2);
    line(ctx, [[-22, -20], [-13, -32]], '#a9795a', 1.4);
    line(ctx, [[-8, -33], [-8, -23]], '#7a6170', 1);
    box(ctx, -12, -23, 8, 7, 1.5, '#cfd4e6');
    if (tier >= 2) {
      rock(ctx, 25, 4, 6);
      box(ctx, -12, -2, 13, 6, 1.5, '#c98a5c');
      oval(ctx, -9, 5, 2.2, 2.2, '#7a6170');
      oval(ctx, -2, 5, 2.2, 2.2, '#7a6170');
      oval(ctx, -8, -3, 3, 2.2, '#cfd4e6');
      oval(ctx, -3, -3, 3, 2.6, '#b7bdd4');
    }
    if (tier >= 4) flag(ctx, 10, -28, '#ffcf5c');
  },
  herb(ctx, tier) {
    if (tier >= 3) house(ctx, -17, -7, 22, 32, HOUSES.herb, false);
    house(ctx, -8, 0, 27, 30, HOUSES.herb);
    // 유리 온실
    const wide = tier >= 2 ? 15 : 11;
    ctx.fillStyle = 'rgba(214,240,255,0.92)';
    ctx.beginPath();
    ctx.arc(16, -3, wide * 0.85, Math.PI, 0);
    ctx.lineTo(16 + wide * 0.85, 1);
    ctx.lineTo(16 - wide * 0.85, 1);
    ctx.fill();
    for (const x of [-0.5, 0, 0.5]) {
      line(ctx, [[16 + x * wide, 0], [16 + x * wide, -6]], '#5da97b', 1.6);
      oval(ctx, 16 + x * wide, -7, 2.2, 2.6, x === 0 ? '#c9bcf8' : '#93d3a2');
    }
    ctx.strokeStyle = '#8fb9d6';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(16, -3, wide * 0.85, Math.PI, 0);
    ctx.stroke();
    line(ctx, [[16 - wide * 0.85, 1], [16 + wide * 0.85, 1]], '#a9795a', 2);
    for (const x of [-27, -23]) oval(ctx, x, 0, 2.4, 2.8, '#93d3a2');
    if (tier >= 4) flag(ctx, -17, -39, '#ffcf5c');
  },
  dock(ctx, tier) {
    // 바다로 뻗은 나무 다리
    for (const x of [-20, -8, 8, 20]) box(ctx, x - 1.4, -3, 2.8, 11, 1, '#8d6250');
    box(ctx, -25, -6, 50, 6, 1.5, '#d9b185');
    for (const x of [-15, -5, 5, 15]) line(ctx, [[x, -5.4], [x, -0.8]], '#c49a6c', 1);
    house(ctx, -11, -5, 24, 27, HOUSES.dock);
    if (tier >= 3) house(ctx, 7, -7, 19, 24, HOUSES.dock, false);
    // 돛단배
    const sail = tier >= 2 ? '#f58ea0' : '#ffffff';
    poly(ctx, [[8, 1], [31, 1], [27, 8], [12, 8]], '#b98360', 2);
    line(ctx, [[19, 1], [19, -23]], '#8d6250', 1.6);
    poly(ctx, [[20.5, -22], [30, -3], [20.5, -3]], sail, 1.4);
    poly(ctx, [[17.5, -18], [10.5, -3], [17.5, -3]], '#fff3cf', 1.4);
    oval(ctx, 19, 9, 13, 2, 'rgba(214,238,255,0.8)');
    if (tier >= 4) flag(ctx, -11, -31, '#ffcf5c');
  },
  bench(ctx, tier) {
    if (tier >= 3) house(ctx, 9, -8, 22, 32, HOUSES.bench, false);
    house(ctx, tier >= 3 ? -8 : -6, 0, 27, 29, HOUSES.bench);
    // 바깥에 내놓은 작업대와 연장
    box(ctx, 8, -8, 20, 3.4, 1.4, '#d9b185');
    box(ctx, 10, -5, 2.4, 6, 1, '#a9795a');
    box(ctx, 23.6, -5, 2.4, 6, 1, '#a9795a');
    line(ctx, [[12, -9], [16.5, -14.5]], '#a9795a', 1.6);
    box(ctx, 13.6, -18, 6.6, 3.8, 1.2, '#8f88a8');
    if (tier >= 2) {
      box(ctx, 20.6, -13.4, 5, 5.4, 1.6, '#9fd8ec');
      oval(ctx, 23.1, -14.4, 1.4, 1.4, '#ffffff');
    }
    if (tier >= 3) {
      line(ctx, [[-28, 2], [-28, -13]], '#a9795a', 1.6);
      oval(ctx, -28, -15, 5, 5, '#ffcf5c');
      oval(ctx, -28, -15, 2.2, 2.2, '#fff3cf');
    }
    if (tier >= 4) flag(ctx, 9, -38, '#ffcf5c');
  },
  // 섬 북쪽 바닷가를 막는 돌담. 자라면 양 끝에 등불탑이 선다.
  wall(ctx, tier) {
    const stone = ['#b3b7cf', '#c5c9dc'];
    const tall = tier >= 3 ? 17 : tier >= 2 ? 14 : 10;
    for (let row = 0; row * 5 < tall; row += 1) {
      const shift = row % 2 === 0 ? 0 : 4.5;
      for (let x = -30 + shift; x < 28; x += 9) box(ctx, x, -5 - row * 5, 8.4, 5.4, 1.6, stone[(row + Math.round(x)) & 1]);
    }
    if (tier >= 2) for (const x of [-26, -13, 0, 13]) box(ctx, x + 2.4, -tall - 5, 7.4, 6, 1.6, '#d5d9e8');
    if (tier === 1) for (const x of [-26, -8, 10, 24]) poly(ctx, [[x, -9], [x + 2, -19], [x + 4, -9]], '#a9795a', 1);
    if (tier < 3) return;
    for (const side of [-1, 1]) {
      box(ctx, side * 27 - 6, -22, 12, 24, 2.4, '#a8adc4');
      box(ctx, side * 27 - 6, -22, 4.4, 24, 2, '#cfd4e6');
      box(ctx, side * 27 - 5, -31, 10, 9.6, 2, '#fff3c4');
      oval(ctx, side * 27, -26.4, 2.4, 3, '#ffb93c');
      poly(ctx, [[side * 27 - 8, -31], [side * 27, -38], [side * 27 + 8, -31]], '#8f80c6', 2);
    }
    if (tier >= 4) flag(ctx, 0, -tall - 3, '#ffcf5c');
  },
};

function lantern(ctx: Ctx, x: number, y: number): void {
  line(ctx, [[x, y + 6], [x, y - 15]], '#8d6250', 1.5);
  oval(ctx, x, y - 16, 5.4, 5.8, 'rgba(255,226,150,0.55)');
  box(ctx, x - 3, y - 20, 6, 7.6, 2.4, '#ffcf5c');
  oval(ctx, x, y - 16.2, 1.6, 2.2, '#ffffff');
}

/** 건물 그림. 바닥 가운데는 그림의 (너비의 절반, 높이 - 10)에 온다. */
export const BUILDING_FOOT = 10;

export function buildingTexture(scene: Scene, id: Exclude<BuildingId, 'light'>, level: number): string {
  const tier = tierOf(level);
  return paint(scene, `fh-${id}:${tier}`, BUILDING_SIZE.width, BUILDING_SIZE.height, (ctx) => {
    ctx.translate(BUILDING_SIZE.width / 2, BUILDING_SIZE.height - BUILDING_FOOT);
    shade(ctx, 0, 1, 28);
    if (tier >= 4) ctx.scale(0.92, 0.92);
    DRAW[id](ctx, tier);
    // 다 자란 건물에는 등불을 두 줄로 매단다.
    if (tier >= 5) for (const [x, y] of [[-30, -4], [31, -4]] as const) lantern(ctx, x, y);
  }, 1.4);
}

/** 등불이 있는 곳(등대 바닥에서 위로) */
export const lampHeight = (level: number): number => 58 + Math.min(4, tierOf(level)) * 11;

export function lightTexture(scene: Scene, level: number, lit: boolean): string {
  const tier = tierOf(level);
  return paint(scene, `fh-light:${tier}:${lit}`, LIGHT_SIZE.width, LIGHT_SIZE.height, (ctx) => {
    ctx.translate(LIGHT_SIZE.width / 2, LIGHT_SIZE.height - BUILDING_FOOT);
    const top = -lampHeight(level);
    const base = 14 + Math.min(4, tier);
    const grand = tier >= 5;
    oval(ctx, 0, 1, 31, 8.5, 'rgba(70,90,70,0.25)');
    oval(ctx, 0, -1, 27, 8, '#b9b2cf');
    oval(ctx, 0, -3, 27, 8, '#d9d3ea');
    // 옆에 딸린 집
    if (tier >= 2) house(ctx, 19, 1, 21, 24, HOUSES.hut);
    if (tier >= 3) house(ctx, -20, 1, 20, 22, HOUSES.fisher);
    // 몸통
    const neck = 9;
    const shaft = (): void => {
      ctx.beginPath();
      ctx.moveTo(-base, -3);
      ctx.lineTo(-neck, top + 9);
      ctx.lineTo(neck, top + 9);
      ctx.lineTo(base, -3);
      ctx.quadraticCurveTo(0, 5, -base, -3);
      ctx.closePath();
    };
    ctx.save();
    shaft();
    ctx.fillStyle = '#fffaf2';
    ctx.fill();
    ctx.clip();
    const bands = Math.min(4, tier) + 1;
    const step = -top / (bands * 2);
    for (let band = 0; band < bands; band += 1) {
      ctx.fillStyle = grand ? '#8f80c6' : '#f58ea0';
      ctx.fillRect(-20, -step * (band * 2 + 1.7), 40, step);
    }
    ctx.fillStyle = 'rgba(110,70,120,0.16)';
    ctx.fillRect(4, top, 20, -top + 8);
    ctx.restore();
    box(ctx, -4, -13, 8, 13, 4, '#8d6250');
    windowAt(ctx, 0, top * 0.52);
    if (tier >= 2) windowAt(ctx, 0, top * 0.78);
    // 등롱
    box(ctx, -12, top + 5, 24, 4.5, 2, '#7a6aa8');
    line(ctx, [[-11, top + 5], [-11, top + 0.5], [11, top + 0.5], [11, top + 5]], '#9a8bc8', 1.2);
    box(ctx, -7.5, top - 8, 15, 13, 3, lit ? '#fff3c4' : '#8c86a8');
    if (lit) oval(ctx, 0, top - 1.5, 4.5, 5, '#ffcf5c');
    if (lit) oval(ctx, 0, top - 1.5, 2.2, 2.8, '#ffffff');
    line(ctx, [[-3.6, top - 8], [-3.6, top + 5]], '#7a6aa8', 1);
    line(ctx, [[3.6, top - 8], [3.6, top + 5]], '#7a6aa8', 1);
    poly(ctx, [[-9.5, top - 8], [0, top - 18], [9.5, top - 8]], grand ? '#ffcf5c' : '#e9788f', 3);
    oval(ctx, 0, top - 19.5, 2, 2, '#ffcf5c');
    if (tier >= 4) flag(ctx, 0, top - 19, '#ffcf5c');
  }, 1.4);
}

/** 아직 짓지 않은 터: 말뚝과 점선 */
export function plotTexture(scene: Scene): string {
  return paint(scene, 'fh-plot', 54, 34, (ctx) => {
    oval(ctx, 27, 18, 25, 13, '#dcc89c');
    oval(ctx, 27, 17, 23, 11.5, '#ecdcb4');
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = '#b99a6c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(27, 17, 19, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

/** 공사 중에 앞에 세우는 비계 */
export function scaffoldTexture(scene: Scene): string {
  return paint(scene, 'fh-scaffold', 56, 44, (ctx) => {
    for (const x of [5, 28, 51]) line(ctx, [[x, 42], [x, 4]], '#c08a5a', 2.4);
    for (const y of [10, 25]) line(ctx, [[3, y], [53, y]], '#d9a673', 2.6);
    line(ctx, [[5, 40], [28, 25]], '#c08a5a', 1.6);
    line(ctx, [[51, 40], [28, 25]], '#c08a5a', 1.6);
  });
}

// ───────── 섬과 바다 ─────────

export interface WorldLayout {
  width: number;
  height: number;
  /** 섬 가운데와 반지름 */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** 등대 바닥 */
  light: { x: number; y: number };
  plots: readonly { x: number; y: number }[];
}

export function worldTexture(scene: Scene, layout: WorldLayout): string {
  const { width, height, cx, cy, rx, ry, light, plots } = layout;
  return paint(scene, `fh-world:${width}x${Math.round(height)}`, width, height, (ctx) => {
    const sea = ctx.createLinearGradient(0, 0, 0, height);
    sea.addColorStop(0, '#6f68b0');
    sea.addColorStop(0.14, '#8f86cc');
    sea.addColorStop(0.4, '#8199d6');
    sea.addColorStop(1, '#6fa9cf');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, width, height);
    // 물결
    for (let index = 0; index < 64; index += 1) {
      const x = (index * 61.8) % width;
      const y = 40 + ((index * 97.3) % (height - 46));
      const size = 5 + (index % 4) * 2;
      line(ctx, [[x, y], [x + size, y]], 'rgba(255,255,255,0.22)', 1.3);
    }
    // 섬
    blob(ctx, cx, cy + 7, rx + 5, ry + 6, 'rgba(60,70,130,0.28)');
    blob(ctx, cx, cy + 3, rx + 5, ry + 4, 'rgba(214,238,255,0.55)');
    blob(ctx, cx, cy, rx, ry, '#f0d6a4');
    blob(ctx, cx, cy - 2, rx - 1.5, ry - 1.5, '#f9e6bf');
    blob(ctx, cx, cy - 3, rx - 8, ry - 9, '#8fc78c');
    blob(ctx, cx, cy - 5, rx - 9, ry - 10, '#a9d99b');
    // 길: 등대에서 터마다
    ctx.lineCap = 'round';
    for (const [color, thick] of [['#dcc48f', 11], ['#f3e2b8', 8.5]] as const) {
      for (const plot of plots) {
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(light.x, light.y + 6);
        ctx.quadraticCurveTo(light.x, plot.y + 6, plot.x, plot.y + 6);
        ctx.stroke();
      }
    }
    // 풀과 꽃
    for (let index = 0; index < 60; index += 1) {
      const angle = index * 2.4;
      const reach = Math.sqrt((index + 0.5) / 60) * 0.94;
      const x = cx + Math.cos(angle) * reach * (rx - 14);
      const y = cy - 4 + Math.sin(angle) * reach * (ry - 16);
      if (Math.abs(x - light.x) < 12) continue;
      if (index % 4 === 0) {
        oval(ctx, x, y, 1.6, 1.6, index % 8 === 0 ? '#ffd9e2' : '#fff3c4');
        oval(ctx, x, y, 0.7, 0.7, '#f3b04f');
      } else {
        line(ctx, [[x - 2, y - 2.5], [x - 0.6, y], [x + 0.6, y], [x + 2, y - 2.5]], '#7fbd80', 1.1);
      }
    }
  });
}

/** 등대의 빛 바깥을 덮는 어스름. 빛의 한가운데는 비어 있다. */
export function duskTexture(scene: Scene, width: number, height: number, x: number, y: number, radius: number): string {
  const key = `fh-dusk:${Math.round(height)}:${Math.round(radius)}`;
  return paint(scene, key, width, height, (ctx) => {
    const dusk = ctx.createRadialGradient(x, y, radius * 0.7, x, y, radius * 1.25);
    dusk.addColorStop(0, 'rgba(66,54,120,0)');
    dusk.addColorStop(0.5, 'rgba(66,54,120,0.3)');
    dusk.addColorStop(1, 'rgba(66,54,120,0.56)');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
  });
}

/** 따뜻한 빛무리 */
export function glowTexture(scene: Scene): string {
  return paint(scene, 'fh-glow', 128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,244,205,0.8)');
    glow.addColorStop(0.3, 'rgba(255,226,150,0.3)');
    glow.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** 등대에서 뻗는 빛줄기. 왼쪽 가운데가 등불이다. */
export function beamTexture(scene: Scene): string {
  return paint(scene, 'fh-beam', 150, 60, (ctx) => {
    const beam = ctx.createLinearGradient(0, 0, 150, 0);
    beam.addColorStop(0, 'rgba(255,244,205,0.85)');
    beam.addColorStop(0.6, 'rgba(255,238,185,0.4)');
    beam.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 27);
    ctx.lineTo(150, 0);
    ctx.lineTo(150, 60);
    ctx.lineTo(0, 33);
    ctx.fill();
  });
}

/** 보랏빛 안개 한 덩이 */
export function fogTexture(scene: Scene): string {
  return paint(scene, 'fh-fog', 92, 58, (ctx) => {
    for (const [x, y, r] of [[24, 34, 21], [46, 25, 23], [68, 35, 20], [46, 39, 18]] as const) {
      const puff = ctx.createRadialGradient(x, y - 4, 2, x, y, r);
      puff.addColorStop(0, 'rgba(214,203,246,0.98)');
      puff.addColorStop(0.65, 'rgba(178,163,226,0.88)');
      puff.addColorStop(1, 'rgba(160,145,214,0)');
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ───────── 주민과 상자 ─────────

export const FOLK_KINDS = 6;
const FOLK = [
  { hat: '#f58ea0', coat: '#ffd9a0' },
  { hat: '#7fb4e6', coat: '#fff1dc' },
  { hat: '#ffcf5c', coat: '#9be3c9' },
  { hat: '#86cfa6', coat: '#ffd3dc' },
  { hat: '#a99bdc', coat: '#ffe9a8' },
  { hat: '#f0a35e', coat: '#c5e2fb' },
] as const;

/** 고깔 모자를 쓴 주민 */
export function folkTexture(scene: Scene, kind: number, sick = false): string {
  const look = FOLK[kind % FOLK_KINDS];
  return paint(scene, `fh-folk:${kind % FOLK_KINDS}:${sick}`, 16, 21, (ctx) => {
    oval(ctx, 8, 19.4, 5.4, 1.5, 'rgba(70,90,70,0.25)');
    box(ctx, 5, 16, 2.4, 3.4, 1, '#7a6170');
    box(ctx, 8.6, 16, 2.4, 3.4, 1, '#7a6170');
    box(ctx, 3.2, 10, 9.6, 8, 3.6, look.coat);
    oval(ctx, 8, 8.8, 4.9, 4.6, sick ? '#d8e6cf' : '#ffe3cd');
    poly(ctx, [[3.6, 6.8], [8.6, 0.9], [12.4, 6.8]], look.hat, 1.6);
    box(ctx, 2.6, 5.6, 10.8, 2.3, 1.1, '#fffaf2');
    oval(ctx, 6.2, 9.6, 0.75, sick ? 0.35 : 0.95, '#4a3545');
    oval(ctx, 9.8, 9.6, 0.75, sick ? 0.35 : 0.95, '#4a3545');
    oval(ctx, 4.7, 11, 1, 0.65, sick ? '#b9d3a8' : '#ffb3b3');
    oval(ctx, 11.3, 11, 1, 0.65, sick ? '#b9d3a8' : '#ffb3b3');
  }, 1.6);
}

export function crateTexture(scene: Scene): string {
  return paint(scene, 'fh-crate', 28, 26, (ctx) => {
    oval(ctx, 14, 21, 13, 3.6, 'rgba(255,255,255,0.45)');
    box(ctx, 5, 5, 18, 16, 2.5, '#c08a5a');
    box(ctx, 6.5, 6.5, 15, 13, 1.5, '#e0b07c');
    line(ctx, [[7.5, 7.5], [20.5, 18.5]], '#c08a5a', 2);
    line(ctx, [[20.5, 7.5], [7.5, 18.5]], '#c08a5a', 2);
    box(ctx, 12.4, 3, 3.2, 18.5, 1, '#f58ea0');
    oval(ctx, 11.4, 3.6, 2.6, 1.9, '#f58ea0');
    oval(ctx, 16.6, 3.6, 2.6, 1.9, '#f58ea0');
    oval(ctx, 14, 21.6, 11, 2.4, 'rgba(111,169,207,0.85)');
  }, 1.4);
}

// ───────── 작은 그림 ─────────

function fish(ctx: Ctx, x: number, y: number, size: number, hanging = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (hanging) ctx.rotate(Math.PI / 2);
  poly(ctx, [[size * 0.7, 0], [size * 1.45, -size * 0.62], [size * 1.45, size * 0.62]], '#5e98cf', 1);
  oval(ctx, 0, 0, size, size * 0.62, '#7dbef2');
  oval(ctx, -size * 0.1, size * 0.2, size * 0.62, size * 0.26, '#d6ecff');
  oval(ctx, -size * 0.52, -size * 0.12, size * 0.13, size * 0.13, '#33405e');
  ctx.restore();
}

export type FogIcon = Resource | 'shell' | 'person' | 'sick' | 'mood-good' | 'mood-soso' | 'mood-bad' | `weather-${Weather}` | 'up' | 'hammer' | 'harpoon' | 'compass' | 'star' | 'star-off' | 'friend' | 'chest' | 'story' | 'wall' | 'frame' | 'moon' | 'flask';

const ICONS: Readonly<Record<FogIcon, (ctx: Ctx) => void>> = {
  wood(ctx) {
    log(ctx, 1.5, 8.5, 12);
    log(ctx, 2.5, 13.5, 12);
  },
  fish: (ctx) => fish(ctx, 6.6, 8.2, 5.2),
  stone(ctx) {
    rock(ctx, 6.4, 13, 5.2);
    rock(ctx, 11.4, 13.4, 3.2);
  },
  oil(ctx) {
    ctx.fillStyle = '#f0a93c';
    ctx.beginPath();
    ctx.moveTo(8, 1.4);
    ctx.bezierCurveTo(10, 5, 13, 7.4, 13, 10.2);
    ctx.arc(8, 10.2, 5, 0, Math.PI);
    ctx.bezierCurveTo(3, 7.4, 6, 5, 8, 1.4);
    ctx.fill();
    oval(ctx, 6.1, 10.4, 1.1, 2, '#ffe0a0');
  },
  shell(ctx) {
    ctx.fillStyle = '#e97f99';
    ctx.beginPath();
    ctx.arc(8, 9, 6.4, Math.PI * 0.98, Math.PI * 0.02);
    ctx.lineTo(9.8, 14.2);
    ctx.lineTo(6.2, 14.2);
    ctx.fill();
    for (const x of [-4, -1.4, 1.4, 4]) line(ctx, [[8 + x * 0.28, 13], [8 + x, 4.6 + Math.abs(x) * 0.5]], '#ffd3dc', 1.2);
    oval(ctx, 8, 13.6, 2.2, 1.4, '#ffcf5c');
  },
  person(ctx) {
    oval(ctx, 8, 5, 3.3, 3.3, '#7a6170');
    box(ctx, 2.8, 9, 10.4, 6, 3.6, '#7a6170');
  },
  sick(ctx) {
    oval(ctx, 8, 8, 6.4, 6.4, '#a8cf96');
    line(ctx, [[4.6, 7], [6.6, 7]], '#4a3545', 1.1);
    line(ctx, [[9.4, 7], [11.4, 7]], '#4a3545', 1.1);
    line(ctx, [[5.6, 11], [7, 10.2], [8.6, 11.1], [10.4, 10.3]], '#4a3545', 1.1);
  },
  'mood-good': (ctx) => mood(ctx, '#ffd36b', 1.8),
  'mood-soso': (ctx) => mood(ctx, '#ffe3a6', 0),
  'mood-bad': (ctx) => mood(ctx, '#b9c3e6', -1.6),
  'weather-clear'(ctx) {
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      line(ctx, [[8 + Math.cos(angle) * 5.8, 8 + Math.sin(angle) * 5.8], [8 + Math.cos(angle) * 7, 8 + Math.sin(angle) * 7]], '#f3b04f', 1.5);
    }
    oval(ctx, 8, 8, 4.2, 4.2, '#ffcf5c');
  },
  'weather-haze'(ctx) {
    oval(ctx, 10.4, 5.6, 3.6, 3.6, '#ffcf5c');
    for (const [y, left, right] of [[8, 2, 12], [11, 4, 14.4], [14, 2.6, 11]] as const) line(ctx, [[left, y], [right, y]], '#b3a4e4', 1.9);
  },
  'weather-thick'(ctx) {
    for (const [x, y, r] of [[5, 7.6, 3.6], [9, 5.8, 4], [12, 8, 3]] as const) oval(ctx, x, y, r, r, '#9684e0');
    box(ctx, 2, 7.4, 12.6, 4, 2, '#9684e0');
    line(ctx, [[3, 13.8], [13, 13.8]], '#b3a4e4', 1.8);
  },
  up(ctx) {
    oval(ctx, 8, 8, 7.4, 7.4, '#ffffff');
    oval(ctx, 8, 8, 6.2, 6.2, '#5cb98f');
    line(ctx, [[5, 8.4], [8, 5.2], [11, 8.4]], '#ffffff', 1.9);
    line(ctx, [[8, 5.6], [8, 11.4]], '#ffffff', 1.9);
  },
  harpoon(ctx) {
    for (const side of [-1, 1]) {
      line(ctx, [[8 - side * 5, 13.4], [8 + side * 4.4, 3.4]], '#8d6250', 1.9);
      poly(ctx, [[8 + side * 2.6, 3.4], [8 + side * 5.6, 1.6], [8 + side * 5.6, 5.4]], '#7f8bb8', 1);
    }
  },
  compass(ctx) {
    oval(ctx, 8, 8, 6.8, 6.8, '#d99a47');
    oval(ctx, 8, 8, 5.4, 5.4, '#fffaf2');
    poly(ctx, [[8, 3.6], [9.8, 8], [6.2, 8]], '#ef6f83', 0.6);
    poly(ctx, [[8, 12.4], [9.8, 8], [6.2, 8]], '#8f9bc8', 0.6);
  },
  star: (ctx) => star(ctx, '#ffc53d', '#ffe08a'),
  'star-off': (ctx) => star(ctx, '#d9cfe0', '#e8e0ee'),
  friend(ctx) {
    oval(ctx, 8, 5.6, 3.4, 3.4, '#ffe3cd');
    poly(ctx, [[4.4, 4.4], [8.4, 0.8], [11.6, 4.4]], '#f58ea0', 1.2);
    box(ctx, 3.4, 9.4, 9.2, 5.6, 3, '#86cfa6');
  },
  chest(ctx) {
    box(ctx, 1.8, 4.4, 12.4, 9.6, 2, '#c08a5a');
    box(ctx, 3, 8.4, 10, 4.6, 1, '#e0b07c');
    box(ctx, 3, 5.4, 10, 2, 0.8, '#e0b07c');
    box(ctx, 6.6, 6.6, 2.8, 3.8, 0.8, '#ffcf5c');
  },
  story(ctx) {
    box(ctx, 2.4, 2.4, 11.2, 11.4, 2, '#fff3cf');
    for (const [y, right] of [[5.4, 11.4], [8.1, 11.4], [10.8, 8.4]] as const) line(ctx, [[4.8, y], [right, y]], '#b99a6c', 1.2);
  },
  wall(ctx) {
    for (const [x, y] of [[1.6, 9.6], [6.2, 9.6], [10.8, 9.6], [3.8, 5.8], [8.4, 5.8]] as const) box(ctx, x, y, 4.2, 3.6, 1, y > 6 ? '#8f95b8' : '#aab0cc');
    for (const x of [1.6, 6.2, 10.8]) box(ctx, x, 2.4, 4.2, 3, 1, '#c5c9dc');
  },
  frame(ctx) {
    for (const x of [3, 8, 13]) line(ctx, [[x, 14], [x, 2.6]], '#a9795a', 1.6);
    for (const y of [5, 10]) line(ctx, [[1.8, y], [14.2, y]], '#d99a67', 1.8);
  },
  moon(ctx) {
    oval(ctx, 8, 8, 6.4, 6.4, '#8172d0');
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(8, 8, 6.4, 6.4, 0, 0, Math.PI * 2);
    ctx.clip();
    oval(ctx, 7.4, 8, 4.2, 4.4, '#ffe08a');
    oval(ctx, 9.8, 6.6, 3.8, 4, '#8172d0');
    ctx.restore();
  },
  flask(ctx) {
    poly(ctx, [[6.4, 3.4], [9.6, 3.4], [9.6, 7], [13, 13], [3, 13], [6.4, 7]], '#c9efff', 1.4);
    poly(ctx, [[5, 10], [11, 10], [12.6, 13], [3.4, 13]], '#b78ae0', 1.2);
    box(ctx, 5.4, 1.6, 5.2, 2.2, 1, '#a9795a');
  },
  hammer(ctx) {
    line(ctx, [[4, 13], [10, 6]], '#a9795a', 2.2);
    poly(ctx, [[7, 3.6], [9.4, 1.8], [14.2, 6.4], [12, 8.6]], '#8f88a8', 1.2);
  },
};

function star(ctx: Ctx, color: string, light: string): void {
  const points = Array.from({ length: 10 }, (_, index): [number, number] => {
    const angle = (index * Math.PI) / 5 - Math.PI / 2;
    const reach = index % 2 === 0 ? 6 : 2.9;
    return [8 + Math.cos(angle) * reach, 8.6 + Math.sin(angle) * reach];
  });
  poly(ctx, points, color, 1.6);
  oval(ctx, 6.6, 7, 1.4, 1, light);
}

function mood(ctx: Ctx, color: string, smile: number): void {
  oval(ctx, 8, 8, 6.5, 6.5, color);
  oval(ctx, 5.7, 7, 0.9, 1.2, '#4a3545');
  oval(ctx, 10.3, 7, 0.9, 1.2, '#4a3545');
  ctx.strokeStyle = '#4a3545';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(5.6, 10.3);
  ctx.quadraticCurveTo(8, 10.3 + smile, 10.4, 10.3);
  ctx.stroke();
}

export function iconTexture(scene: Scene, icon: FogIcon): string {
  return paint(scene, `fh-icon:${icon}`, 16, 16, ICONS[icon], 1.6);
}
