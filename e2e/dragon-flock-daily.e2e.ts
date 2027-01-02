/**
 * 아기 용 비행대의 오늘의 비행과 셋째 지역(노을 화산)의 화면 점검:
 * 준비 화면에서 오늘의 비행 쪽이 열리고, 날고 나면 그날의 기록이 남고, 둘째 지역까지 깬 저장이면
 * 노을 화산의 단계와 하늘섬, 10레벨 둥지가 열리는지 본다.
 * SHOT_DIR을 주면 그 폴더에 화면을 찍어 둔다(PR과 검토에 쓰는 그림).
 */
import './app-globals';
import { expect, test, type Page } from '@playwright/test';
import { SCENE } from '../src/config';
import { DRAGON_SCENE } from '../src/games/dragon-flock/data';
import { hiddenTexts, it, openApp, startScene, tapText, textPoint, waitForScene } from './app';

const WAIT = { timeout: 20_000 } as const;

interface DragonView {
  phase: string;
  run: { phase: string; z: number; daily: number | null; stage: number; boss: { hp: number; t: number } | null; foes: unknown[] } | null;
}

const phaseOf = (page: Page): Promise<string> =>
  page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as DragonView).phase, DRAGON_SCENE);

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

const shot = async (page: Page, name: string): Promise<void> => {
  const dir = process.env.SHOT_DIR;
  if (!dir) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dir}/${test.info().project.name}-${name}.png` });
};


const stars = (count: number): number[] => Array.from({ length: 24 }, (_, i) => (i < count ? 3 : 0));

it('아기 용 비행대: 오늘의 비행 쪽을 열고, 날고 나면 그날의 기록이 남는다', async ({ page }) => {
  await openApp(page);
  await writeSave(page, { stars: stars(4), candy: 100 });
  await openApp(page);
  await startScene(page, DRAGON_SCENE);
  await expect.poll(() => phaseOf(page), WAIT).toBe('lobby');
  await page.waitForTimeout(400);
  expect(await hiddenTexts(page, DRAGON_SCENE), '두 버튼이 있는 준비 화면').toEqual([]);
  await shot(page, 'lobby');
  await tapText(page, DRAGON_SCENE, '오늘의 비행');
  await expect.poll(() => phaseOf(page), WAIT).toBe('daily');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '오늘은 아직 날지 않았어요'), WAIT).not.toBeNull();
  // 랭킹은 서버에 닿든 못 닿든 안내가 뜬다. 글이 다 보이는지만 본다.
  await page.waitForTimeout(1200);
  expect(await hiddenTexts(page, DRAGON_SCENE), '오늘의 비행 쪽').toEqual([]);
  await shot(page, 'daily');

  await tapText(page, DRAGON_SCENE, '오늘의 비행 출발!');
  await expect.poll(() => phaseOf(page), WAIT).toBe('run');
  const day = await page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as DragonView).run?.daily ?? null, DRAGON_SCENE);
  expect(day, '오늘의 비행의 날').not.toBeNull();
  // 조금 날고 나서 지친 것으로 넘긴다.
  await page.mouse.click(160, 400);
  await expect.poll(() => page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as DragonView).run?.z ?? 0, DRAGON_SCENE), WAIT).toBeGreaterThan(5);
  await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as DragonView;
    if (scene.run) scene.run.phase = 'lost';
  }, DRAGON_SCENE);
  await waitForScene(page, SCENE.result);
  await expect.poll(() => textPoint(page, SCENE.result, '오늘의 비행은 그날의 기록에만 남아요'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, SCENE.result), '오늘의 비행의 결과').toEqual([]);
  await shot(page, 'daily-result');
  await tapText(page, SCENE.result, '오늘의 비행으로');
  await expect.poll(() => phaseOf(page), WAIT).toBe('daily');
  const best = await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key);
    return scene?.children.list.some((item) => item.type === 'Text' && /오늘 최고 \d+m · 1번 날았어요/.test((item as Phaser.GameObjects.Text).text)) ?? false;
  }, DRAGON_SCENE);
  expect(best, '그날의 기록').toBe(true);
});

it('아기 용 비행대: 둘째 지역까지 깬 저장이면 노을 화산과 10레벨 둥지가 열린다', async ({ page }) => {
  await openApp(page);
  await writeSave(page, {
    stars: stars(19),
    candy: 3000,
    nests: { rock: 7, fire: 7, bolt: 7, hatch: 7, candy: 7 },
    homes: [...Array<number>(16).fill(1), 1, 1, 0],
    seen: 19,
  });
  await openApp(page);
  await startScene(page, DRAGON_SCENE);
  await expect.poll(() => phaseOf(page), WAIT).toBe('lobby');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '20단계 출발!'), WAIT).not.toBeNull();
  await page.waitForTimeout(400);
  expect(await hiddenTexts(page, DRAGON_SCENE), '노을 화산의 준비 화면').toEqual([]);
  await shot(page, 'ember-lobby');

  await tapText(page, DRAGON_SCENE, '하늘섬');
  await expect.poll(() => phaseOf(page), WAIT).toBe('isle');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '노을 화산'), WAIT).not.toBeNull();
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '고치기 280'), { ...WAIT, message: '되살아난 열아홉째 섬' }).not.toBeNull();
  await tapText(page, DRAGON_SCENE, '고치기 280');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '홍학 분홍'), { ...WAIT, message: '돌아온 주민' }).not.toBeNull();
  // 돌아왔다는 알림이 걷힌 뒤에 본다.
  await page.waitForTimeout(1900);
  expect(await hiddenTexts(page, DRAGON_SCENE), '노을 화산의 하늘섬').toEqual([]);
  await shot(page, 'ember-isle');

  await tapText(page, DRAGON_SCENE, '용 마을');
  await expect.poll(() => phaseOf(page), WAIT).toBe('village');
  await page.waitForTimeout(300);
  expect(await hiddenTexts(page, DRAGON_SCENE), '10레벨까지 열린 용 마을').toEqual([]);
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '320'), { ...WAIT, message: '8레벨로 올리는 값' }).not.toBeNull();
  await shot(page, 'ember-village');

  await startScene(page, DRAGON_SCENE, { stage: 20 });
  await expect.poll(() => phaseOf(page), WAIT).toBe('lobby');
  await tapText(page, DRAGON_SCENE, '20단계 출발!');
  await expect.poll(() => phaseOf(page), WAIT).toBe('run');
  await page.mouse.click(160, 400);
  await page.waitForTimeout(6500);
  expect(await hiddenTexts(page, DRAGON_SCENE), '노을 화산을 나는 동안').toEqual([]);
  await shot(page, 'ember-run');
  // 대장 앞으로 건너뛴다.
  await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as { run: { z: number; bossAt: number; foes: unknown[]; strikes: unknown[] } };
    scene.run.foes = [];
    scene.run.strikes = [];
    scene.run.z = scene.run.bossAt - 1;
  }, DRAGON_SCENE);
  await page.waitForTimeout(3500);
  await shot(page, 'ember-boss');
});

it('아기 용 비행대: 노을 화산의 마지막 대장 용암 거북', async ({ page }) => {
  await openApp(page);
  await writeSave(page, { stars: stars(23), candy: 0, nests: { rock: 10, fire: 10, bolt: 10, hatch: 10, candy: 10 } });
  await openApp(page);
  await startScene(page, DRAGON_SCENE, { stage: 24, go: true });
  await expect.poll(() => phaseOf(page), WAIT).toBe('run');
  await page.mouse.click(160, 400);
  await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as { run: { z: number; bossAt: number; foes: unknown[]; strikes: unknown[] } };
    scene.run.foes = [];
    scene.run.strikes = [];
    scene.run.z = scene.run.bossAt - 1;
  }, DRAGON_SCENE);
  await expect.poll(() => page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as DragonView).run?.boss !== null, DRAGON_SCENE), WAIT).toBe(true);
  await page.waitForTimeout(4600);
  expect(await textPoint(page, DRAGON_SCENE, '용암 거북'), '대장의 이름').not.toBeNull();
  await shot(page, 'ember-king');
});

it('아기 용 비행대: 하늘섬에서 주민의 부탁을 열고 들어준다', async ({ page }) => {
  await openApp(page);
  await writeSave(page, { stars: stars(12), candy: 500, nests: { rock: 7, fire: 7, bolt: 7, hatch: 7, candy: 7 }, homes: Array<number>(12).fill(1), seen: 12 });
  await openApp(page);
  await startScene(page, DRAGON_SCENE, { village: true });
  await expect.poll(() => phaseOf(page), WAIT).toBe('isle');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '주민의 부탁 0/3'), WAIT).not.toBeNull();
  await page.waitForTimeout(600);
  await shot(page, 'isle-requests');
  await tapText(page, DRAGON_SCENE, '주민의 부탁 0/3');
  await expect.poll(() => phaseOf(page), WAIT).toBe('requests');
  await page.waitForTimeout(300);
  expect(await hiddenTexts(page, DRAGON_SCENE), '주민의 부탁').toEqual([]);
  await shot(page, 'requests');
  const give = await page.evaluate((key) => {
    const found = window.__pocketArcade?.scene.getScene(key).children.list.find((item) => item.type === 'Text' && /^주기 \d+$/.test((item as Phaser.GameObjects.Text).text));
    return found ? (found as Phaser.GameObjects.Text).text : null;
  }, DRAGON_SCENE);
  expect(give, '주기 버튼').not.toBeNull();
  await tapText(page, DRAGON_SCENE, give ?? '');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '고마워요!'), WAIT).not.toBeNull();
  await page.waitForTimeout(300);
  await shot(page, 'requests-done');
  await expect.poll(() => textPoint(page, DRAGON_SCENE, '별사탕 창고'), { timeout: 1000 }).toBeNull();
});
