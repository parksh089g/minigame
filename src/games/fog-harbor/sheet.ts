/**
 * 미리 구운 그림 모음. 입체 모형에 빛과 그림자를 입혀 구운 것이고, 만드는 법은 scripts/fog-harbor-art/에 있다.
 * 마을을 처음 열 때 받아 두고, 화면에 놓을 크기로 옮겨 그려 텍스처로 쓴다(art.ts, voyage-art.ts).
 */
import table from './art/sheet.json';

const URLS = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });

/** 모음 번호, 모음 안의 자리와 크기, 잘라 낸 왼쪽과 위쪽 여백, 놓일 때의 너비와 높이(논리 픽셀), 논리 픽셀당 화소 */
type Frame = [sheet: number, x: number, y: number, width: number, height: number, left: number, top: number, wide: number, tall: number, density: number];

const FRAMES = table.frames as unknown as Readonly<Record<string, Frame>>;

/** 마을 화면에 없어서는 안 되는 모음 */
const TOWN: readonly string[] = table.sheets;
/** 안개 지도와 전투의 바탕. 늦게 와도 민무늬 바다로 먼저 그린다. */
const SEAS = ['ocean-1', 'ocean-2', 'ocean-3', 'ocean-4', 'field-1', 'field-2', 'field-3', 'field-4', 'field-night'] as const;

export type SeaPage = (typeof SEAS)[number];
export type IslandPage = 'island-152' | 'island-123';

const pages = new Map<string, HTMLImageElement>();
const coming = new Map<string, Promise<void>>();

function fetchPage(name: string): Promise<void> {
  const known = coming.get(name);
  if (known) return known;
  const load = (async (): Promise<void> => {
    const image = new Image();
    image.src = URLS[`./art/${name}.webp`];
    await image.decode();
    pages.set(name, image);
  })();
  coming.set(name, load);
  // 받지 못했으면 다음에 다시 받는다.
  load.catch(() => coming.delete(name));
  return load;
}

/** 마을에 쓰는 그림을 받는다. 하나라도 못 받으면 실패한다. 지도와 전투의 바탕은 그 뒤에 따로 받는다. */
export async function loadArt(island: IslandPage): Promise<void> {
  await Promise.all([...TOWN, island].map(fetchPage));
  void Promise.allSettled(SEAS.map(fetchPage));
}

export const pageOf = (name: SeaPage | IslandPage): HTMLImageElement | undefined => pages.get(name);

/** 모음의 그림 한 장을 왼쪽 위가 (x, y)에 오게 그린다. 크기는 구울 때 정한 논리 크기에 scale을 곱한 것이다. */
export function stamp(ctx: CanvasRenderingContext2D, name: string, x = 0, y = 0, scale = 1): void {
  const frame = FRAMES[name];
  const page = frame && pages.get(TOWN[frame[0]]);
  if (!page) return;
  const [, sx, sy, width, height, left, top, , , density] = frame;
  const unit = scale / density;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(page, sx, sy, width, height, x + left * unit, y + top * unit, width * unit, height * unit);
}

/** 그림을 너비 wide, 높이 tall인 칸의 가운데에 여백 없이 꽉 차게 그린다. 작은 그림에 쓴다. */
export function stampInto(ctx: CanvasRenderingContext2D, name: string, wide: number, tall: number, margin = 0): void {
  const frame = FRAMES[name];
  if (!frame) return;
  const [, , , width, height, left, top, , , density] = frame;
  const unit = Math.min((wide - margin * 2) / width, (tall - margin * 2) / height);
  stamp(ctx, name, (wide - width * unit) / 2 - left * unit, (tall - height * unit) / 2 - top * unit, unit * density);
}
