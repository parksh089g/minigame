/**
 * 구름 탑 모험의 구운 그림 모음. 토끼와 적, 아이콘, 하늘과 탑을 입체 모형에 빛과 그림자를 입혀 미리 구운 것이고,
 * 굽는 법은 scripts/cloud-tower-art/에 있다. 씬의 preload에서 모음을 받고(queueTowerArt),
 * 화면에 놓을 논리 크기보다 조금 크게 옮겨 그려 텍스처로 쓴다(addBaked).
 */
import Phaser from 'phaser';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import table from './art/sheet.json';


const URLS = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });

/** 모음 번호, 모음 안의 자리와 크기, 잘라 낸 왼쪽과 위쪽 여백, 그림 칸의 논리 너비와 높이, 논리 픽셀당 화소 */
type Frame = [sheet: number, x: number, y: number, width: number, height: number, left: number, top: number, wide: number, tall: number, density: number];

const FRAMES = table.frames as unknown as Readonly<Record<string, Frame>>;
const sheetKey = (name: string): string => `ct-sheet-${name}`;

/** 하늘 한 장의 논리 크기. 화면 아래에 붙이고, 위로 남는 곳은 하늘의 맨 위 빛깔로 채운다. */
export const SKY_SIZE = { width: table.sky[0], height: table.sky[1] } as const;
/** 하늘의 맨 위 빛깔(pack.py의 SKIES와 같다) */
export const SKY_TOP = [0x151a44, 0x221236, 0x0c2230] as const;

/** 씬의 preload에서 부른다: 아직 받지 않은 모음을 받게 한다. */
export function queueTowerArt(scene: Phaser.Scene): void {
  for (const name of [...table.sheets, ...table.skies]) {
    const key = sheetKey(name);
    if (!scene.textures.exists(key)) scene.load.image(key, URLS[`./art/${name}.webp`]);
  }
}

/** 구운 그림 name을 논리 크기 width × height의 텍스처 key로 만든다. over배 더 곱게 그려 두어 키워 보여도 또렷하다. */
export function addBaked(scene: Phaser.Scene, key: string, name: string, width: number, height: number, over: number): boolean {
  if (scene.textures.exists(key)) return true;
  const frame = FRAMES[name];
  const page = frame && scene.textures.exists(sheetKey(table.sheets[frame[0]])) ? scene.textures.get(sheetKey(table.sheets[frame[0]])) : null;
  if (!frame || !page) return false;
  const [, sx, sy, w, h, left, top, wide, tall, density] = frame;
  const scale = Math.max(1, renderScale() * over);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext('2d');
  if (!context) return false;
  // 그림 칸(wide × tall)을 텍스처 칸(width × height)에 꽉 차게, 비율은 지키며 가운데에 놓는다.
  const unit = Math.min(canvas.width / wide, canvas.height / tall) / density;
  const offsetX = (canvas.width - wide * density * unit) / 2;
  const offsetY = (canvas.height - tall * density * unit) / 2;
  context.imageSmoothingQuality = 'high';
  context.drawImage(page.getSourceImage() as CanvasImageSource, sx, sy, w, h, offsetX + left * unit, offsetY + top * unit, w * unit, h * unit);
  addHiResCanvas(scene.textures, key, canvas, width, height);
  return true;
}

/** 하늘: 구역마다 한 장. 받지 못했으면 null이다. */
export function skyTexture(scene: Phaser.Scene, act: number): string | null {
  const key = sheetKey(table.skies[act] ?? table.skies[0]);
  return scene.textures.exists(key) ? key : null;
}

/** 싸움터의 구름 발판, 갈림길 탑의 부품. 받지 못했으면 만들지 않는다(부르는 쪽이 도형으로 그린다). */
export const PART = {
  ground: (act: number): string => `ct-ground-${act}`,
  pad: 'ct-pad',
  wall: 'ct-wall',
  ledge: 'ct-ledge',
  roof: 'ct-roof',
  door: 'ct-door',
  window: 'ct-window',
  puff: 'ct-puff',
} as const;

const PART_SIZE: readonly (readonly [key: string, name: string, width: number, height: number, over: number])[] = [
  [PART.ground(0), 'ground-0', 240, 70, 1],
  [PART.ground(1), 'ground-1', 240, 70, 1],
  [PART.ground(2), 'ground-2', 240, 70, 1],
  [PART.pad, 'pad', 60, 24, 1],
  [PART.wall, 'wall', 48, 24, 1],
  [PART.ledge, 'ledge', 48, 10, 1],
  [PART.roof, 'roof', 200, 70, 1],
  [PART.door, 'door', 64, 66, 1.2],
  [PART.window, 'window', 14, 16, 1.5],
  [PART.puff, 'puff', 36, 18, 1.2],
];

export const hasPart = (scene: Phaser.Scene, key: string): boolean => scene.textures.exists(key);

/** 모음을 모두 받았는지 */
export const hasSheets = (scene: Phaser.Scene): boolean => table.sheets.every((name) => scene.textures.exists(sheetKey(name)));

/** 싸움터와 탑의 부품을 텍스처로 만든다. */
export function addParts(scene: Phaser.Scene): void {
  for (const [key, name, width, height, over] of PART_SIZE) addBaked(scene, key, name, width, height, over);
}
