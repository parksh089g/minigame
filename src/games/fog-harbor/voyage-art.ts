/** 안개 지도와 전투의 그림: 영웅, 안개 짐승, 육각 칸, 바다와 싸움터. 구워 둔 모음(sheet.ts)에서 옮겨 쓴다. */
import type Phaser from 'phaser';
import { oval, paint } from './art';
import type { BeastId, HeroId, SeaId } from './hero-data';
import { pageOf, stamp, type SeaPage } from './sheet';

type Scene = Phaser.Scene;

/** foot은 그림 아래 끝에서 발이 닿는 곳까지의 높이다. */
export const HERO_SIZE = { width: 48, height: 54, foot: 5 } as const;

export const heroTexture = (scene: Scene, id: HeroId): string => paint(scene, `fh-hero:${id}`, HERO_SIZE.width, HERO_SIZE.height, (ctx) => stamp(ctx, `hero-${id}`), 2);

export const isBoss = (id: BeastId): boolean => id === 'turtle' || id === 'queen' || id === 'drake' || id === 'kraken';
export const beastSize = (id: BeastId): { width: number; height: number; foot: number } => (isBoss(id) ? { width: 108, height: 84, foot: 9 } : { width: 54, height: 50, foot: 6 });

export function beastTexture(scene: Scene, id: BeastId): string {
  const { width, height } = beastSize(id);
  return paint(scene, `fh-beast:${id}`, width, height, (ctx) => stamp(ctx, `beast-${id}`), isBoss(id) ? 1.3 : 1.5);
}

// ───────── 바탕과 칸 ─────────

/** 바다마다, 그리고 마을을 지키는 밤의 바탕빛: 위, 가운데, 아래 */
export type MistLook = SeaId | 'night';
const MIST: Readonly<Record<MistLook, readonly [string, string, string]>> = {
  1: ['#4a3f86', '#6f66b4', '#5f8fc4'],
  2: ['#5b3f86', '#9a63ac', '#4f9fae'],
  3: ['#4b3358', '#8a4e68', '#b8705c'],
  4: ['#2f4a72', '#4f86a0', '#3f8f92'],
  night: ['#2f2a5e', '#514a92', '#5b7a86'],
};

/** 바탕 그림 한 장. 아직 받지 못했으면 민무늬 바다를 대신 놓고, 다음에 열 때 다시 굽는다. */
function backdrop(scene: Scene, page: SeaPage, width: number, height: number, look: MistLook): string {
  const image = pageOf(page);
  return paint(scene, `fh-${image ? page : `mist:${look}`}:${width}x${Math.round(height)}`, width, height, (ctx) => {
    const sea = ctx.createLinearGradient(0, 0, 0, height);
    const [high, middle, low] = MIST[look];
    sea.addColorStop(0, high);
    sea.addColorStop(0.45, middle);
    sea.addColorStop(1, low);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    // 화면을 빈틈없이 덮게 키우고, 넘치는 곳은 위아래를 고르게 잘라 낸다.
    const scale = Math.max(width / image.width, height / image.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
    // 위는 안개에 잠기고, 아래는 글과 단추가 잘 보이게 어둡다.
    const mist = ctx.createLinearGradient(0, 0, 0, height);
    mist.addColorStop(0, `${high}d0`);
    mist.addColorStop(0.3, `${middle}30`);
    mist.addColorStop(0.72, `${middle}18`);
    mist.addColorStop(1, `${high}c0`);
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, width, height);
  });
}

/** 안개 지도의 바다 */
export function seaTexture(scene: Scene, width: number, height: number, sea: SeaId): string {
  return backdrop(scene, `ocean-${sea}`, width, height, sea);
}

/** 싸움터: 바다마다 다른 바닷가와, 밤의 마을 바닷가 */
export function fieldTexture(scene: Scene, width: number, height: number, look: MistLook): string {
  return backdrop(scene, `field-${look}`, width, height, look);
}

export type HexLook = 'home' | 'cleared' | 'open' | 'dim' | 'far';

/** 구운 칸 그림의 크기와, 그 안에서 가운데부터 꼭짓점까지의 길이 */
const HEX = { size: 44, radius: 19.3 } as const;

/** 꼭짓점이 위로 선 육각 칸. radius는 가운데에서 꼭짓점까지다. */
export function hexTexture(scene: Scene, look: HexLook, radius: number): string {
  const scale = radius / HEX.radius;
  const size = Math.ceil(HEX.size * scale);
  const shift = (size - HEX.size * scale) / 2;
  return paint(scene, `fh-hex:${look}:${radius}`, size, size, (ctx) => stamp(ctx, `hex-${look}`, shift, shift, scale));
}

/** 힘을 모으는 적의 발밑에 깔리는 붉은 테 */
export function warnTexture(scene: Scene): string {
  return paint(scene, 'fh-warn', 72, 34, (ctx) => {
    oval(ctx, 36, 17, 34, 15, 'rgba(255,90,110,0.32)');
    ctx.strokeStyle = '#ff6b7f';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.ellipse(36, 17, 33, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** 보호막 */
export function shieldTexture(scene: Scene): string {
  return paint(scene, 'fh-shield', 48, 52, (ctx) => {
    oval(ctx, 24, 26, 22, 24, 'rgba(150,220,255,0.28)');
    ctx.strokeStyle = 'rgba(220,246,255,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(24, 26, 22, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    oval(ctx, 15, 14, 4, 6, 'rgba(255,255,255,0.5)');
  });
}
