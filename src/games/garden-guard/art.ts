/**
 * 텃밭 지키기 전용 그림. 입체 모형에 빛과 그림자를 입혀 미리 구운 그림이고, 만드는 법은 scripts/garden-guard-art/에 있다.
 * 씬을 열 때 구운 모음(art/*.webp)을 받아, 그림마다 화면에 놓일 크기로 옮겨 그려 텍스처로 등록한다. 크기는 모두 논리 픽셀이다.
 * 벌레는 아래(울타리 쪽)를 보고 내려오므로 얼굴이 아래쪽에 있다.
 */
import type Phaser from 'phaser';
import { THEME } from '../../config';
import { addHiResCanvas, renderScale } from '../../core/hidpi';
import table from './art/sheet.json';
import type { AllyId, EnemyKind, RelicId, UpgradeId } from './data';

/** 화면(Phaser 도형)에서 쓰는 색 */
export const LOOK = {
  /** 풀밭과 그 위의 풀 포기 */
  grass: 0xe4f5dc,
  tuft: 0xc8e8bb,
  /** 울타리 아래 텃밭의 흙 */
  soil: 0xead0b4,
  /** 울타리의 나무와 그 그늘(갉힐 때 튀는 조각) */
  wood: 0xf3cfa6,
  woodDeep: 0xd9a878,
  /** 울타리 체력 막대 */
  barBack: THEME.shadow,
  barGood: THEME.mintDeep,
  barWarn: THEME.gold,
  barBad: THEME.coral,
  /** 벌레의 작은 체력 막대 */
  hpBack: 0x5b4455,
  hpFill: THEME.coral,
  hpBoss: THEME.lilacDeep,
  /** 찬물에 젖은 벌레에 입히는 색 */
  chilled: 0xbfe3ff,
  /** 튀는 물방울과 터지는 조각 */
  drop: 0x7dbef2,
  dropLight: 0xcfe9ff,
  crit: THEME.gold,
  shell: 0xb9b3c9,
  seed: 0xe6b56e,
  bite: THEME.coral,
  /** 대장 거미가 울타리까지 늘어뜨리는 거미줄 */
  silk: 0xa79dc8,
} as const;

/** 벌레를 쫓아냈을 때 튀는 조각의 색 */
export const ENEMY_TINT: Readonly<Record<EnemyKind, number>> = {
  ant: 0xc59a86,
  ladybug: 0xff8f8f,
  snail: 0xc9bcf8,
  bee: 0xffd866,
  hopper: 0xa8e6a1,
  beetle: 0x8fa3e8,
  mosquito: 0xb9b0d9,
  digger: 0xd1ab84,
  aphid: 0xb8e07a,
  nymph: 0xd4ef9f,
  mole: 0xb79f93,
  rhino: 0x9b87d6,
  spider: 0xf0a0c0,
};

export const enemyTexture = (kind: EnemyKind): string => `gg-${kind}`;
export const upgradeTexture = (id: UpgradeId): string => `gg-up-${id}`;
export const relicTexture = (id: RelicId): string => `gg-relic-${id}`;
export const TEX = {
  drop: 'gg-drop',
  dropCrit: 'gg-drop-crit',
  pip: 'gg-pip',
  seed: 'gg-seed',
  sunflower: 'gg-sunflower',
  gun: 'gg-gun',
  /** 바탕: 풀밭, 울타리 아래의 텃밭, 울타리 */
  field: 'gg-field',
  garden: 'gg-garden',
  fence: 'gg-fence',
  storm: 'gg-storm',
  /** 땅강아지가 땅속에 숨어 지나가는 동안 보이는 흙더미 */
  mound: 'gg-mound',
  /** 유물 조각 */
  shard: 'gg-shard',
  /** 열매: 동료 가게에서 쓰는 돈 */
  fruit: 'gg-fruit',
  /** 동료가 쏘는 것: 개구리(와 두꺼비)의 혀끝, 박하 잎, 물뿌리개의 물덩이, 참새의 낱알, 선인장(과 고슴도치)의 가시 */
  tongue: 'gg-tongue',
  leaf: 'gg-leaf',
  spray: 'gg-spray',
  grain: 'gg-grain',
  spine: 'gg-spine',
  /** 호박덩굴이 던지는 작은 호박 */
  pumpkin: 'gg-pumpkin',
  /** 사마귀가 앞발로 베는 초록 낫자국 */
  blade: 'gg-blade',
} as const;

/** 동료의 그림. 해바라기는 예전부터 있던 그림을 그대로 쓴다. */
export const allyTexture = (id: AllyId): string => (id === 'sunflower' ? TEX.sunflower : `gg-ally-${id}`);

/** 동료가 쏜 것의 그림 */
export const ALLY_SHOT: Readonly<Record<AllyId, string>> = {
  sunflower: TEX.pip,
  frog: TEX.tongue,
  mint: TEX.leaf,
  can: TEX.spray,
  sparrow: TEX.grain,
  cactus: TEX.spine,
  pumpkin: TEX.pumpkin,
  hedgehog: TEX.spine,
  mantis: TEX.blade,
  toad: TEX.tongue,
};

// ───────── 구운 그림 ─────────

const URLS = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });

/** 모음 번호, 모음 안의 자리와 크기, 잘라 낸 왼쪽과 위쪽 여백, 놓일 때의 너비와 높이(논리 픽셀), 논리 픽셀당 화소 */
type Frame = [sheet: number, x: number, y: number, width: number, height: number, left: number, top: number, wide: number, tall: number, density: number];

const FRAMES = table.frames as unknown as Readonly<Record<string, Frame>>;
/** 바탕 그림: 텍스처 이름, 파일 이름, 논리 너비와 높이 */
const BACKDROPS = [
  [TEX.field, 'field', 240, 480],
  [TEX.garden, 'garden', 240, 112],
  [TEX.fence, 'fence', 248, 26],
] as const;

/** 바탕 그림에서 울타리 선이 오는 자리: 텃밭 그림은 울타리 선보다 2 위에서, 울타리 그림은 16 위에서 시작한다. */
export const BACKDROP = { gardenTop: 2, fenceTop: 16, fenceLeft: 4 } as const;

const pages = new Map<string, HTMLImageElement>();
let loading: Promise<void> | null = null;

function fetchPage(name: string): Promise<void> {
  const image = new Image();
  image.src = URLS[`./art/${name}.webp`];
  return image.decode().then(() => {
    pages.set(name, image);
  });
}

/** 구운 그림을 받는다. 한 번 받으면 다시 받지 않고, 못 받았으면 다음에 다시 받는다. */
export function loadGardenArt(): Promise<void> {
  loading ??= Promise.all([...table.sheets, ...BACKDROPS.map(([, file]) => file)].map(fetchPage)).then(
    () => undefined,
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

/** 모음에서 그 이름의 그림을 width × height(논리 픽셀) 텍스처로 옮긴다. 구울 때 정한 논리 크기와 다르면 가운데에 맞춰 줄이거나 늘인다. */
function frameArt(name: string): { width: number; height: number; draw: (c: CanvasRenderingContext2D) => void } | null {
  const frame = FRAMES[name];
  const page = frame && pages.get(table.sheets[frame[0]]);
  if (!frame || !page) return null;
  const [, sx, sy, width, height, left, top, wide, tall, density] = frame;
  return {
    width: wide,
    height: tall,
    draw(c) {
      const unit = 1 / density;
      c.imageSmoothingQuality = 'high';
      c.drawImage(page, sx, sy, width, height, left * unit, top * unit, width * unit, height * unit);
    },
  };
}

/** 그림의 이름(모음 안)과 텍스처 이름 */
function artKeys(): Array<[frame: string, texture: string]> {
  const keys: Array<[string, string]> = [];
  for (const kind of Object.keys(ENEMY_TINT)) keys.push([kind, enemyTexture(kind as EnemyKind)]);
  for (const [name, key] of Object.entries(TEX)) {
    if (key === TEX.field || key === TEX.garden || key === TEX.fence) continue;
    if (key === TEX.sunflower) keys.push(['ally-sunflower', key]);
    else keys.push([key.slice(3), key]);
    void name;
  }
  for (const frame of Object.keys(FRAMES)) {
    if (frame.startsWith('up-') || frame.startsWith('relic-')) keys.push([frame, `gg-${frame}`]);
    else if (frame.startsWith('ally-') && frame !== 'ally-sunflower') keys.push([frame, `gg-${frame}`]);
  }
  return keys;
}

/** 구운 그림을 텍스처로 등록한다. loadGardenArt가 끝난 뒤에 부른다. 못 받은 그림은 건너뛴다. */
export function registerGardenTextures(scene: Phaser.Scene): void {
  const density = renderScale();
  const add = (key: string, width: number, height: number, scale: number, draw: (c: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D 캔버스를 만들 수 없습니다.');
    context.scale(canvas.width / width, canvas.height / height);
    draw(context);
    addHiResCanvas(scene.textures, key, canvas, width, height);
  };
  for (const [frame, key] of artKeys()) {
    const art = frameArt(frame);
    if (art) add(key, art.width, art.height, density, art.draw);
  }
  for (const [key, file, width, height] of BACKDROPS) {
    const page = pages.get(file);
    if (!page) continue;
    // 바탕은 받은 그림의 화소 그대로 둔다(화면보다 거칠면 화면의 배율로).
    add(key, width, height, Math.min(density, page.naturalWidth / width), (c) => {
      c.imageSmoothingQuality = 'high';
      c.drawImage(page, 0, 0, width, height);
    });
  }
}
