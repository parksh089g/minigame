/**
 * 안개섬 등대마을의 그림. 입체 모형을 구워 둔 모음(sheet.ts)에서 놓을 크기로 옮겨 텍스처로 쓰고, 빛과 안개, 작은 표시는 캔버스에 그린다.
 * 건물은 레벨 묶음(tierOf)마다 모습이 바뀌고, 섬과 바다는 화면 크기에 맞춰 한 장으로 만든다.
 */
import type Phaser from 'phaser';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import type { BuildingId, DecorId, Resource, Weather } from './data';
import { RELICS, type RelicId } from './hero-data';
import { pageOf, stamp, stampInto, type IslandPage } from './sheet';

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

// ───────── 건물 ─────────

/** 건물 그림의 크기. 바닥 가운데는 그림의 (너비의 절반, 높이 - foot)에 온다. */
export const BUILDING_SIZE = { width: 84, height: 84, foot: 18 } as const;
export const LIGHT_SIZE = { width: 84, height: 138, foot: 20 } as const;
/** 빈터와 비계의 바닥 가운데 */
export const PLOT_SIZE = { width: 64, height: 44, foot: 20 } as const;
export const SCAFFOLD_SIZE = { width: 84, height: 64, foot: 14 } as const;
/** 그림에서 바닥이 닿는 높이(그림 높이에 대한 비율). 텍스처의 기준점으로 쓴다. */
export const standing = (size: { height: number; foot: number }): number => (size.height - size.foot) / size.height;

/** 레벨 묶음: 1~3, 4~6, 7~9, 10~12, 13~15, 16~20 */
export const tierOf = (level: number): number => (level >= 16 ? 6 : level >= 13 ? 5 : level >= 10 ? 4 : level >= 7 ? 3 : level >= 4 ? 2 : 1);

export function buildingTexture(scene: Scene, id: Exclude<BuildingId, 'light'>, level: number): string {
  const tier = tierOf(level);
  return paint(scene, `fh-${id}:${tier}`, BUILDING_SIZE.width, BUILDING_SIZE.height, (ctx) => stamp(ctx, `${id}-${tier}`), 1.3);
}

/** 등불이 있는 곳(등대 바닥에서 위로) */
export const lampHeight = (level: number): number => 58 + Math.min(4, tierOf(level)) * 11;

export function lightTexture(scene: Scene, level: number, lit: boolean): string {
  const tier = tierOf(level);
  return paint(scene, `fh-light:${tier}:${lit}`, LIGHT_SIZE.width, LIGHT_SIZE.height, (ctx) => stamp(ctx, `${lit ? 'light' : 'lightoff'}-${tier}`), 1.3);
}

/** 아직 짓지 않은 터: 말뚝과 줄 */
export const plotTexture = (scene: Scene): string => paint(scene, 'fh-plot', PLOT_SIZE.width, PLOT_SIZE.height, (ctx) => stamp(ctx, 'plot'), 1.3);

/** 공사 중에 앞에 세우는 비계 */
export const scaffoldTexture = (scene: Scene): string => paint(scene, 'fh-scaffold', SCAFFOLD_SIZE.width, SCAFFOLD_SIZE.height, (ctx) => stamp(ctx, 'scaffold'), 1.3);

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

/** 구워 둔 섬 그림의 섬 반지름과 그림의 높이. 화면의 섬에 가까운 것을 골라 쓴다. */
const ISLANDS = [
  { page: 'island-152', ry: 152, tall: 620 },
  { page: 'island-123', ry: 123, tall: 500 },
] as const;
const islandOf = (ry: number): (typeof ISLANDS)[number] => (ry > 137 ? ISLANDS[0] : ISLANDS[1]);
export const islandPage = (ry: number): IslandPage => islandOf(ry).page;

export function worldTexture(scene: Scene, layout: WorldLayout): string {
  const { width, height, cy, ry } = layout;
  const { page, ry: baked, tall } = islandOf(ry);
  return paint(scene, `fh-world:${width}x${Math.round(height)}`, width, height, (ctx) => {
    const image = pageOf(page);
    if (!image) return;
    ctx.imageSmoothingQuality = 'high';
    const size = (tall * ry) / baked;
    const top = cy - size / 2;
    ctx.drawImage(image, 0, top, width, size);
    // 그림보다 긴 화면에서는 끝의 바다를 뒤집어 잇는다.
    for (const edge of [top, top + size]) {
      if (edge <= 0 || edge >= height) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, edge === top ? 0 : edge, width, edge === top ? edge : height - edge);
      ctx.clip();
      ctx.translate(0, edge * 2);
      ctx.scale(1, -1);
      ctx.drawImage(image, 0, top, width, size);
      ctx.restore();
    }
  });
}

/** 등대의 빛 바깥을 덮는 어스름. 빛의 한가운데는 비어 있다. */
export function duskTexture(scene: Scene, width: number, height: number, x: number, y: number, radius: number): string {
  const key = `fh-dusk:${Math.round(height)}:${Math.round(radius)}`;
  return paint(scene, key, width, height, (ctx) => {
    const dusk = ctx.createRadialGradient(x, y, radius * 0.7, x, y, radius * 1.25);
    dusk.addColorStop(0, 'rgba(52,44,104,0)');
    dusk.addColorStop(0.5, 'rgba(52,44,104,0.22)');
    dusk.addColorStop(1, 'rgba(52,44,104,0.46)');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
  });
}

/** 길잡이가 짚는 곳만 밝게 남기는 어둑한 막 */
export function spotTexture(scene: Scene, width: number, height: number, x: number, y: number, radius: number): string {
  return paint(scene, `fh-spot:${Math.round(x)}:${Math.round(y)}:${Math.round(radius)}`, width, height, (ctx) => {
    const veil = ctx.createRadialGradient(x, y, radius, x, y, radius + 14);
    veil.addColorStop(0, 'rgba(40,30,74,0)');
    veil.addColorStop(1, 'rgba(40,30,74,0.5)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }, 0.4);
}

/** 눌러 볼 곳을 짚는 손. 손가락 끝이 왼쪽 위에 있다. */
export const handTexture = (scene: Scene): string => paint(scene, 'fh-hand', 30, 34, (ctx) => stampInto(ctx, 'icon-hand', 30, 34), 1.5);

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

/** 보랏빛 안개 한 덩이. 크고 작은 뭉치를 겹쳐 가장자리가 흩어지게 한다. */
export function fogTexture(scene: Scene): string {
  return paint(scene, 'fh-fog', 100, 64, (ctx) => {
    for (let index = 0; index < 46; index += 1) {
      const angle = index * 2.4;
      const reach = Math.sqrt((index + 0.5) / 46);
      const r = 17 - reach * 8 + (index % 3) * 1.6;
      const x = 50 + Math.cos(angle) * reach * 35;
      const y = 33 + Math.sin(angle) * reach * 18;
      // 위쪽은 달빛을 받아 밝고 아래쪽은 어둡다.
      const lift = Math.max(0, Math.min(1, (52 - y) / 36));
      const tone = [126 + 92 * lift, 120 + 92 * lift, 176 + 70 * lift].map(Math.round).join(',');
      const puff = ctx.createRadialGradient(x - r * 0.15, y - r * 0.3, 0, x, y, r);
      puff.addColorStop(0, `rgba(${tone},0.42)`);
      puff.addColorStop(0.6, `rgba(${tone},0.2)`);
      puff.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = puff;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}

// ───────── 주민과 상자 ─────────

export const FOLK_KINDS = 6;
export const FOLK_SIZE = { width: 20, height: 26, foot: 3 } as const;

/** 섬을 걸어 다니는 주민 */
export function folkTexture(scene: Scene, kind: number, sick = false): string {
  const who = kind % FOLK_KINDS;
  return paint(scene, `fh-folk:${who}:${sick}`, FOLK_SIZE.width, FOLK_SIZE.height, (ctx) => stamp(ctx, `${sick ? 'sick' : 'folk'}-${who}`), 1.6);
}

/** 마을에 놓는 꾸밈. 바닥에서 foot만큼 위가 놓이는 자리다. */
export const DECOR_SIZE = { width: 34, height: 40, foot: 9 } as const;
export const decorTexture = (scene: Scene, id: DecorId): string => paint(scene, `fh-decor:${id}`, DECOR_SIZE.width, DECOR_SIZE.height, (ctx) => stamp(ctx, `decor-${id}`), 1.5);

export const crateTexture = (scene: Scene): string => paint(scene, 'fh-crate', 34, 32, (ctx) => stamp(ctx, 'drift'), 1.5);

// ───────── 작은 그림 ─────────

export type FogIcon = Resource | 'shell' | 'person' | 'sick' | 'mood-good' | 'mood-soso' | 'mood-bad' | `weather-${Weather}` | 'up' | 'hammer' | 'harpoon' | 'compass' | 'star' | 'star-off' | 'friend' | 'chest' | 'story' | 'wall' | 'frame' | 'moon' | 'flask' | 'iron' | 'shield' | 'lantern' | 'coat' | 'charm' | RelicId;

/** 입체로 구워 둔 작은 그림 */
const BAKED = ['wood', 'fish', 'stone', 'oil', 'shell', 'harpoon', 'compass', 'star', 'star-off', 'chest', 'story', 'wall', 'frame', 'moon', 'flask', 'hammer', 'iron', 'shield', 'lantern', 'coat', 'charm', ...RELICS] as const satisfies readonly FogIcon[];
const isBaked = (icon: FogIcon): icon is (typeof BAKED)[number] => (BAKED as readonly FogIcon[]).includes(icon);

/** 작은 칸에서도 또렷해야 하는 표시는 그려서 쓴다. */
const ICONS: Readonly<Record<Exclude<FogIcon, (typeof BAKED)[number]>, (ctx: Ctx) => void>> = {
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
  friend: (ctx) => stampInto(ctx, 'folk-0', 16, 16),
};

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
  const draw = isBaked(icon) ? (ctx: Ctx): void => stampInto(ctx, `icon-${icon}`, 16, 16, 0.4) : ICONS[icon];
  return paint(scene, `fh-icon:${icon}`, 16, 16, draw, 1.6);
}
