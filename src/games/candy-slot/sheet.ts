/**
 * 미리 구운 그림 모음. 입체 모형에 빛과 그림자를 입혀 구운 것이고, 만드는 법은 scripts/candy-slot-art/에 있다.
 * 씬의 preload에서 받아 두고(preloadArt), 텍스처를 만들 때 놓을 크기로 옮겨 그린다(art.ts).
 */
import type Phaser from 'phaser';
import table from './art/sheet.json';
import feltUrl from './art/felt.webp?url';
import reelUrl from './art/reel.webp?url';
import sheetUrl from './art/sheet-1.webp?url';

/** 모음 안의 자리와 크기, 잘라 낸 왼쪽과 위쪽 여백, 놓일 때의 너비와 높이(논리 픽셀), 논리 픽셀당 화소 */
type Frame = [x: number, y: number, width: number, height: number, left: number, top: number, wide: number, tall: number, density: number];

const FRAMES = table.frames as unknown as Readonly<Record<string, Frame>>;

export const ART_KEYS = { sheet: 'candy-slot-art', reel: 'candy-slot-art-reel', felt: 'candy-slot-art-felt' } as const;

/** 씬의 preload에서 부른다. 이미 받아 둔 것은 다시 받지 않는다. */
export function preloadArt(scene: Phaser.Scene): void {
  const urls = { sheet: sheetUrl, reel: reelUrl, felt: feltUrl } as const;
  for (const name of Object.keys(ART_KEYS) as (keyof typeof ART_KEYS)[]) {
    if (!scene.textures.exists(ART_KEYS[name])) scene.load.image(ART_KEYS[name], urls[name]);
  }
}

/** 받아 둔 그림 한 장. 받지 못했으면 undefined다. */
export function artImage(scene: Phaser.Scene, name: keyof typeof ART_KEYS): CanvasImageSource | undefined {
  if (!scene.textures.exists(ART_KEYS[name])) return undefined;
  return scene.textures.get(ART_KEYS[name]).getSourceImage() as CanvasImageSource;
}

export const hasFrame = (name: string): boolean => name in FRAMES;

/** 모음의 그림 한 장을, 구울 때 정한 논리 크기의 칸이 왼쪽 위 (x, y)에서 scale배로 놓이게 그린다. */
export function stamp(scene: Phaser.Scene, ctx: CanvasRenderingContext2D, name: string, x = 0, y = 0, scale = 1): void {
  const frame = FRAMES[name];
  const page = artImage(scene, 'sheet');
  if (!frame || !page) return;
  const [sx, sy, width, height, left, top, , , density] = frame;
  const unit = scale / density;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(page, sx, sy, width, height, x + left * unit, y + top * unit, width * unit, height * unit);
}

/** 그림에서 실제로 그려진 부분을 (cx, cy)를 가운데로 size × size 칸에 꽉 차게(비율은 그대로) 그린다. */
export function stampFit(scene: Phaser.Scene, ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, size: number): void {
  const frame = FRAMES[name];
  if (!frame) return;
  const [, , width, height, left, top, , , density] = frame;
  const unit = size / Math.max(width, height);
  stamp(scene, ctx, name, cx - (width * unit) / 2 - left * unit, cy - (height * unit) / 2 - top * unit, unit * density);
}
