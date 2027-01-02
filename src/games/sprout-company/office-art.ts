/**
 * 새싹 컴퍼니의 구운 그림. 입체 모형에 빛과 그림자를 입혀 구운 것이고, 만드는 법은 scripts/sprout-company-art/에 있다.
 *
 * 직원, 책상, 컴퓨터, 소품은 모음(office-*.webp, figure-*.webp)에서, 방은 사무실 단계마다 한 장(room-*.webp)에서 옮겨 그린다.
 * 그림을 아직 받지 못했거나 받지 못하면 ready가 거짓이고, 장면은 예전의 납작한 그림으로 그린다.
 */
import type Phaser from 'phaser';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import table from './art/sheet.json';
import type { DecorDef, StaffId } from './data';

type Ctx = CanvasRenderingContext2D;

const URLS = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });

/** 모음 번호, 모음 안의 자리와 크기, 잘라 낸 왼쪽과 위쪽 여백, 놓일 때의 너비와 높이(논리 픽셀), 논리 픽셀당 화소 */
type Frame = [sheet: number, x: number, y: number, width: number, height: number, left: number, top: number, wide: number, tall: number, density: number];

const FRAMES = table.frames as unknown as Readonly<Record<string, Frame>>;
const SHEETS: readonly string[] = table.sheets;

/** 방 그림 한 장의 논리 크기. 벽이 바닥과 만나는 줄이 위에서 ROOM_LINE에 있다(scripts/sprout-company-art/room.py). */
export const ROOM_ART = { width: 224, height: 660, line: 240 } as const;
/** 직원 그림의 크기와 바닥(그림 아래에서 바닥까지). */
export const FIGURE_SIZE = { width: 48, height: 46, foot: 2 } as const;
/** 책상 그림의 높이. 윗면의 뒤쪽 끝이 그림의 위에서 top만큼 아래에 있다. */
export const DESK_ART = { height: 24, top: 2 } as const;
/** 컴퓨터 그림의 크기와 바닥 */
export const PC_SIZE = { width: 30, height: 26, foot: 3 } as const;

export type PropName = 'plant' | 'coffee' | 'window' | 'window-city' | 'clock' | 'board';
/** 소품 그림의 크기와 바닥. 벽에 거는 것은 바닥 대신 그림의 가운데에 놓는다. */
export const PROP_SIZE: Readonly<Record<PropName, { width: number; height: number; foot: number }>> = {
  plant: { width: 30, height: 42, foot: 3 },
  coffee: { width: 28, height: 40, foot: 3 },
  window: { width: 48, height: 38, foot: 4 },
  'window-city': { width: 58, height: 40, foot: 4 },
  clock: { width: 20, height: 20, foot: 1 },
  board: { width: 44, height: 32, foot: 2 },
};

const pages = new Map<string, HTMLImageElement>();
const coming = new Map<string, Promise<void>>();

function fetchPage(name: string): Promise<void> {
  const known = coming.get(name);
  if (known) return known;
  const load = (async (): Promise<void> => {
    const url = URLS[`./art/${name}.webp`];
    if (!url) throw new Error(`그림이 없다: ${name}`);
    const image = new Image();
    image.src = url;
    await image.decode();
    pages.set(name, image);
  })();
  coming.set(name, load);
  // 받지 못했으면 다음에 다시 받는다.
  load.catch(() => coming.delete(name));
  return load;
}

const roomPage = (name: string): string => `room-${name}`;

/** 직원과 책상의 모음, 그리고 지금 사무실의 방을 받는다. 하나라도 못 받으면 실패한다. */
export async function loadOfficeArt(office: number): Promise<void> {
  await Promise.all([...SHEETS, roomPage(roomName(office))].map(fetchPage));
}

/** 방 그림을 받는다. 꾸미기 벽지나 바닥이 있으면 흰 방도 받는다. */
export function loadRoom(office: number, decorated: boolean): Promise<void> {
  return Promise.all([roomPage(roomName(office)), ...(decorated ? [roomPage('shell')] : [])].map(fetchPage)).then(() => undefined);
}

/** 모음이 모두 와 있는지 */
export const sheetsReady = (): boolean => SHEETS.every((name) => pages.has(name));
/** 이 사무실의 방(꾸몄으면 흰 방까지)이 와 있는지 */
export const roomReady = (office: number, decorated: boolean): boolean =>
  pages.has(roomPage(roomName(office))) && (!decorated || pages.has(roomPage('shell')));

/** 사무실 단계마다 방이 하나다. 단계가 더 늘면 마지막 방을 쓴다. */
const ROOM_COUNT = 5;
const roomName = (office: number): string => String(Math.max(0, Math.min(ROOM_COUNT - 1, office)));

/** 모음의 그림 한 장을 왼쪽 위가 (x, y)에 오게 그린다. 크기는 구울 때 정한 논리 크기에 scale을 곱한 것이다. */
function stamp(ctx: Ctx, name: string, x = 0, y = 0, scale = 1): void {
  const frame = FRAMES[name];
  const page = frame && pages.get(SHEETS[frame[0]]);
  if (!page) return;
  const [, sx, sy, width, height, left, top, , , density] = frame;
  const unit = scale / density;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(page, sx, sy, width, height, x + left * unit, y + top * unit, width * unit, height * unit);
}

/** 그림 한 장을 캔버스에 그려 텍스처로 둔다. 이미 있으면 그대로 쓴다. */
function paint(scene: Phaser.Scene, key: string, width: number, height: number, draw: (ctx: Ctx) => void): string {
  if (scene.textures.exists(key)) return key;
  const density = Math.max(2, renderScale());
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  const ctx = canvas.getContext('2d');
  if (!ctx) return key;
  ctx.scale(canvas.width / width, canvas.height / height);
  draw(ctx);
  addHiResCanvas(scene.textures, key, canvas, width, height);
  return key;
}

function frameTexture(scene: Phaser.Scene, name: string): string {
  const frame = FRAMES[name];
  if (!frame) return '__MISSING';
  return paint(scene, `sc3-${name}`, frame[7], frame[8], (ctx) => stamp(ctx, name));
}

/** 책상 뒤에 앉은 친구. 바닥은 그림 아래에서 FIGURE_SIZE.foot 위에 있다. */
export const figureTexture = (scene: Phaser.Scene, id: StaffId, pose: 'idle' | 'cheer'): string => frameTexture(scene, `staff-${id}-${pose}`);

/** 작은 사무실까지는 나무 책상, 그 뒤로는 흰 책상이다. */
export const deskTexture = (scene: Phaser.Scene, office: number, narrow: boolean): string =>
  frameTexture(scene, `desk-${office >= 3 ? 'white' : 'oak'}-${narrow ? 'narrow' : 'wide'}`);

/** 컴퓨터 레벨의 모습(art.ts의 computerTexture와 같은 묶음): -1은 노트북 */
export const pcTexture = (scene: Phaser.Scene, tier: number): string => frameTexture(scene, `pc-${tier < 0 ? 'notebook' : Math.min(3, tier)}`);

export const propTexture = (scene: Phaser.Scene, name: PropName): string => frameTexture(scene, `prop-${name}`);

/** 꾸미기의 무늬를 그리는 붓. Phaser의 Graphics도 같은 모양이다. */
export interface PatternBrush {
  fillStyle(color: number, alpha?: number): this;
  fillRect(x: number, y: number, width: number, height: number): this;
  fillCircle(x: number, y: number, radius: number): this;
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): this;
}

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

function canvasBrush(ctx: Ctx): PatternBrush {
  const brush: PatternBrush = {
    fillStyle(color) {
      ctx.fillStyle = css(color);
      return this;
    },
    fillRect(x, y, width, height) {
      ctx.fillRect(x, y, width, height);
      return this;
    },
    fillCircle(x, y, radius) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      return this;
    },
    fillTriangle(x0, y0, x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.fill();
      return this;
    },
  };
  return brush;
}

export interface RoomArt {
  office: number;
  width: number;
  height: number;
  /** 벽이 바닥과 만나는 줄(그림의 위에서) */
  line: number;
  radius: number;
  wall: DecorDef | null;
  floor: DecorDef | null;
  /** 꾸미기의 무늬를 네모 안에 그린다(SproutCompanyScene의 paintPattern). */
  pattern: (brush: PatternBrush, def: DecorDef, x: number, y: number, width: number, height: number) => void;
}

/**
 * 방 한 장. 꾸미지 않은 벽과 바닥은 그 단계의 방을 그대로 쓰고, 꾸민 곳은 꾸미기의 색과 무늬 위에
 * 흰 방을 곱하기로 얹어 빛과 그림자만 입힌다.
 */
export function roomTexture(scene: Phaser.Scene, key: string, art: RoomArt): string {
  return paint(scene, key, art.width, art.height, (ctx) => {
    const line = Math.min(ROOM_ART.line, Math.max(0, Math.round(art.line)));
    ctx.beginPath();
    ctx.roundRect(0, 0, art.width, art.height, art.radius);
    ctx.clip();
    // 방 그림이 모자라면(아주 긴 화면) 아래로 늘인다.
    const copy = (name: string, top: number, bottom: number): void => {
      const page = pages.get(roomPage(name));
      if (!page || bottom <= top) return;
      const unit = page.width / ROOM_ART.width;
      const sourceTop = ROOM_ART.line - line + top;
      const sourceBottom = Math.min(ROOM_ART.height, ROOM_ART.line - line + bottom);
      const drawn = sourceBottom - sourceTop;
      if (drawn <= 0) return;
      ctx.drawImage(page, 0, sourceTop * unit, page.width, drawn * unit, 0, top, art.width, bottom - top);
    };
    copy(roomName(art.office), 0, art.height);
    const brush = canvasBrush(ctx);
    const decorate = (def: DecorDef, top: number, bottom: number): void => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, top, art.width, bottom - top);
      ctx.clip();
      ctx.fillStyle = css(def.color);
      ctx.fillRect(0, top, art.width, bottom - top);
      art.pattern(brush, def, 0, top, art.width, bottom - top);
      ctx.globalCompositeOperation = 'multiply';
      copy('shell', top, bottom);
      ctx.restore();
    };
    if (art.wall) decorate(art.wall, 0, line);
    if (art.floor) decorate(art.floor, line, art.height);
  });
}
