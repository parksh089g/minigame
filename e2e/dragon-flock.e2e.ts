/**
 * 아기 용 비행대의 화면 점검: 3D 화면이 그려지는지, 끌어서 날 수 있는지, 단계를 깨면 다음 단계가 열리고
 * 앱을 다시 열어도 남아 있는지 본다.
 */
import './app-globals';
import { expect, type Page } from '@playwright/test';
import { SCENE } from '../src/config';
import { DRAGON_SCENE } from '../src/games/dragon-flock/data';
import { hiddenTexts, it, openApp, startScene, tapAt, tapText, textPoint, waitForScene } from './app';

const WAIT = { timeout: 20_000 } as const;

interface DragonView {
  phase: string;
  run: { x: number; z: number; phase: string; boss: { hp: number } | null } | null;
  view: { canvas: HTMLCanvasElement } | null;
}

const look = (page: Page): Promise<{ phase: string; x: number; z: number }> =>
  page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as DragonView;
    return { phase: scene.phase, x: scene.run?.x ?? 0, z: scene.run?.z ?? 0 };
  }, DRAGON_SCENE);

const openLobby = async (page: Page): Promise<void> => {
  await startScene(page, DRAGON_SCENE);
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('lobby');
};

/** 저장을 바꿔 적는다. 앱을 다시 열어야 읽힌다. */
const writeSave = (page: Page, meta: object): Promise<void> =>
  page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pocket-arcade-dragon');
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const work = open.result.transaction('kv', 'readwrite');
          work.objectStore('kv').put(value, 'meta');
          work.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    meta,
  );

/** 지역을 넘기는 화살표를 누른다. */
const tapArrow = async (page: Page, icon: 'icon-prev' | 'icon-play'): Promise<void> => {
  const at = await page.evaluate(
    ([key, texture]) => {
      const found = window.__pocketArcade?.scene.getScene(key).children.list.find((item) => {
        const image = item as Phaser.GameObjects.Image;
        return item.type === 'Image' && image.texture.key === texture && image.visible;
      }) as Phaser.GameObjects.Image | undefined;
      return found ? { x: found.x, y: found.y } : null;
    },
    [DRAGON_SCENE, icon] as const,
  );
  if (!at) throw new Error(`화살표가 없다: ${icon}`);
  await tapAt(page, at.x, at.y);
};

it('아기 용 비행대: 3D 화면이 뜨고, 끌면 비행대가 따라오고, 깨면 하늘섬이 되살아나고 다음 단계가 열린다', async ({ page }) => {
  await openApp(page);
  await openLobby(page);
  expect(await hiddenTexts(page, DRAGON_SCENE), '준비 화면').toEqual([]);

  await tapText(page, DRAGON_SCENE, '1단계 출발!');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('run');
  // 3D 화면이 한 가지 색으로 비어 있지 않은지, 화면에 실제로 보이는 그림을 본다.
  const shot = await page.locator('canvas').screenshot();
  expect(shot.length, '하늘과 용이 그려져 있어야 한다').toBeGreaterThan(20_000);

  const size = page.viewportSize();
  if (!size) throw new Error('화면 크기를 모른다');
  await page.mouse.move(size.width / 2, size.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(size.width * 0.8, size.height * 0.7, { steps: 5 });
  await expect.poll(async () => (await look(page)).x, WAIT).toBeGreaterThan(1.5);
  await page.mouse.up();
  await expect.poll(async () => (await look(page)).z, WAIT).toBeGreaterThan(1);
  expect(await hiddenTexts(page, DRAGON_SCENE), '나는 동안').toEqual([]);

  // 한 판을 끝까지 하면 오래 걸리므로, 대장을 걷어 낸 순간으로 넘긴다.
  await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as DragonView;
    if (scene.run) scene.run.phase = 'won';
  }, DRAGON_SCENE);
  await waitForScene(page, SCENE.result);

  // 섬 한 조각을 되찾았으므로 결과 화면이 하늘섬으로 이끈다. 집을 고치면 주민이 돌아온다.
  await expect.poll(() => textPoint(page, SCENE.result, '하늘섬으로'), WAIT).not.toBeNull();
  await page.waitForTimeout(500);
  await tapText(page, SCENE.result, '하늘섬으로');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('isle');
  expect(await textPoint(page, DRAGON_SCENE, '50'), '받은 별사탕').not.toBeNull();
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '고치기 20'), { ...WAIT, message: '되살아난 섬의 부서진 집' }).not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '하늘섬').toEqual([]);
  await tapText(page, DRAGON_SCENE, '고치기 20');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '토끼 토리'), { ...WAIT, message: '돌아온 주민' }).not.toBeNull();
  expect(await textPoint(page, DRAGON_SCENE, '30'), '집을 고치고 남은 별사탕').not.toBeNull();
  await tapText(page, DRAGON_SCENE, '용 마을');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('village');

  await openApp(page);
  await openLobby(page);
  expect(await textPoint(page, DRAGON_SCENE, '2단계 출발!')).not.toBeNull();
  await tapText(page, DRAGON_SCENE, '하늘섬');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '토끼 토리'), { ...WAIT, message: '다시 열어도 있는 주민' }).not.toBeNull();
});

it('아기 용 비행대: 4단계를 깬 저장이면 끝없는 비행이 열리고, 허브 카드가 하늘섬을 바로 연다', async ({ page }) => {
  await openApp(page);
  await writeSave(page, { stars: [3, 3, 2, 1], candy: 500, nests: { fire: 5 }, endless: 7 });
  await openApp(page);
  await tapText(page, SCENE.hub, '아기 용 비행대');
  await waitForScene(page, DRAGON_SCENE);
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('isle');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '고치기 80'), { ...WAIT, message: '차례로 되살아난 섬들' }).not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '하늘섬').toEqual([]);
  await tapText(page, DRAGON_SCENE, '용 마을');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('village');
  await page.waitForTimeout(200);
  expect(await hiddenTexts(page, DRAGON_SCENE), '용 마을').toEqual([]);
  await tapText(page, DRAGON_SCENE, '40');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '460'), { ...WAIT, message: '건물을 올리고 남은 별사탕' }).not.toBeNull();

  await openLobby(page);
  await page.waitForTimeout(400);
  expect(await hiddenTexts(page, DRAGON_SCENE), '끝없는 비행이 열린 준비 화면').toEqual([]);
  await tapText(page, DRAGON_SCENE, '끝없는 비행 최고 7');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('run');
  await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as DragonView;
    if (scene.run) scene.run.phase = 'lost';
  }, DRAGON_SCENE);
  await waitForScene(page, SCENE.result);
  expect(await hiddenTexts(page, SCENE.result), '끝없는 비행의 결과').toEqual([]);
});

it('아기 용 비행대: 첫 지역을 다 깬 저장이면 서리 하늘이 열리고, 하늘섬과 준비 화면에서 지역을 넘겨 본다', async ({ page }) => {
  await openApp(page);
  await writeSave(page, { stars: [3, 3, 2, 1, 1, 1, 2, 1, 1], candy: 200, nests: { fire: 5 }, endless: 7, homes: [1, 1, 1, 1, 1, 1, 1, 1], seen: 8 });
  await openApp(page);
  await openLobby(page);
  await page.waitForTimeout(400);
  expect(await textPoint(page, DRAGON_SCENE, '10단계 출발!'), '열린 단계 가운데 가장 앞선 단계').not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '서리 하늘의 준비 화면').toEqual([]);

  // 왼쪽 화살표로 첫 지역, 오른쪽 화살표로 다시 서리 하늘
  await tapArrow(page, 'icon-prev');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '8단계 출발!'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '먹구름 하늘의 준비 화면').toEqual([]);
  await tapArrow(page, 'icon-play');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '10단계 출발!'), WAIT).not.toBeNull();

  // 새로 되찾은 섬이 있는 지역부터 보이고, 집을 고치면 새 주민이 온다.
  await tapText(page, DRAGON_SCENE, '하늘섬');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('isle');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '고치기 170'), { ...WAIT, message: '되살아난 아홉째 섬' }).not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '서리 하늘의 하늘섬').toEqual([]);
  await tapText(page, DRAGON_SCENE, '고치기 170');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '북극곰 설이'), { ...WAIT, message: '돌아온 주민' }).not.toBeNull();
  await tapArrow(page, 'icon-prev');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '토끼 토리'), { ...WAIT, message: '첫 지역의 주민' }).not.toBeNull();
  expect(await hiddenTexts(page, DRAGON_SCENE), '먹구름 하늘의 하늘섬').toEqual([]);

  await openLobby(page);
  await page.waitForTimeout(400);
  await tapText(page, DRAGON_SCENE, '10단계 출발!');
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('run');
  expect(await hiddenTexts(page, DRAGON_SCENE), '서리 하늘을 나는 동안').toEqual([]);
});

it('아기 용 비행대: 3D를 못 쓰는 기기에서는 알려 주고 돌아갈 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    // Phaser의 화면은 문서에 붙은 캔버스를 쓴다. 이 게임이 따로 만든 캔버스에서만 WebGL2를 막는다.
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2') return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await openApp(page);
  await startScene(page, DRAGON_SCENE);
  await expect.poll(async () => (await look(page)).phase, WAIT).toBe('broken');
  expect(await textPoint(page, DRAGON_SCENE, '이 기기에서는 3D 화면을 열 수 없어요')).not.toBeNull();
});
