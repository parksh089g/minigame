/**
 * 안개섬 등대마을의 화면 점검: 처음 열어 건물을 짓고 거둘 수 있는지, 앱을 다시 열어도 마을이 남아 있는지,
 * 자란 마을의 창마다 글자가 가리지 않는지 본다.
 */
import './app-globals';
import { expect, type Page } from '@playwright/test';
import { SCENE } from '../src/config';
import { BUILDINGS, FOG_SCENE, JOBS } from '../src/games/fog-harbor/data';
import type { PanelKind } from '../src/games/fog-harbor/panels';
import { createVillage, housing, setWorkers, type Village } from '../src/games/fog-harbor/rules';
import { hiddenTexts, it, openApp, startScene, tapText, textPoint, waitForScene } from './app';

const WAIT = { timeout: 20_000 } as const;

interface HarborView {
  state: Village;
  panels: { kind: PanelKind | null; open(kind: PanelKind): void; close(): void };
}

const look = (page: Page): Promise<{ levels: Village['levels']; wood: number; pile: number; workers: number; panel: PanelKind | null }> =>
  page.evaluate((key) => {
    const { state, panels } = window.__pocketArcade?.scene.getScene(key) as unknown as HarborView;
    return { levels: state.levels, wood: state.stock.wood, pile: state.piles.wood, workers: state.workers.lumber, panel: panels.kind };
  }, FOG_SCENE);

const openPanel = (page: Page, kind: PanelKind | null): Promise<void> =>
  page.evaluate(
    ([key, panel]) => {
      const { panels } = window.__pocketArcade?.scene.getScene(key) as unknown as HarborView;
      if (panel) panels.open(panel);
      else panels.close();
    },
    [FOG_SCENE, kind] as const,
  );

/** 마을을 앱이 읽기 전에 넣어 둔다. 저장하는 곳과 이름은 fog-harbor/store.ts와 core/live-store.ts를 따른다. */
const seedVillage = (page: Page, village: Village): Promise<void> =>
  page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pocket-arcade-fog-harbor');
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(value, 'state');
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    village,
  );

it('안개섬 등대마을: 첫인사를 닫고 벌목장을 지으면 주민이 일하고, 거둔 마을이 다시 열어도 남아 있다', async ({ page }) => {
  await openApp(page);
  await startScene(page, FOG_SCENE);
  await tapText(page, FOG_SCENE, '등대 지키기');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBeNull();
  await tapText(page, FOG_SCENE, '벌목장을 지어요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('lumber');
  // 창 제목이 먼저이고, 버튼에 "벌목장 짓기"가 적힌다. 섬의 이름표와 글이 같아서 창을 연 채로 창 안의 버튼 자리를 찾는다.
  const button = await page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key);
    const panel = scene?.children.list.find((item) => (item as Phaser.GameObjects.Container).depth === 60) as Phaser.GameObjects.Container;
    const text = panel.list.find((item) => item.type === 'Text' && (item as Phaser.GameObjects.Text).text === '벌목장 짓기') as Phaser.GameObjects.Text;
    return { x: text.x, y: text.y };
  }, FOG_SCENE);
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('캔버스가 보이지 않는다');
  await page.touchscreen.tap(box.x + (button.x * box.width) / 240, box.y + (button.y * box.width) / 240);
  // 첫 공사는 15초가 걸린다. 느린 기계의 여유까지 둔다.
  await expect.poll(async () => (await look(page)).levels.lumber, { timeout: 30_000 }).toBe(1);
  expect((await look(page)).workers).toBe(2);

  await openPanel(page, null);
  await expect.poll(async () => (await look(page)).pile, WAIT).toBeGreaterThan(6);
  const before = (await look(page)).wood;
  await tapText(page, FOG_SCENE, '모두 거두기');
  await expect.poll(async () => (await look(page)).wood, WAIT).toBeGreaterThan(before);

  // 앱을 다시 열어도 마을이 남아 있고, 허브에는 등대 레벨이 적힌다.
  await page.reload();
  await waitForScene(page, SCENE.hub);
  await startScene(page, FOG_SCENE);
  await expect.poll(async () => (await look(page).catch(() => null))?.levels.lumber, WAIT).toBe(1);
  expect((await look(page)).panel, '첫인사는 한 번만 뜬다').toBeNull();
});

it('안개섬 등대마을: 자란 마을의 섬과 창마다 글자가 가려지지 않는다', async ({ page }) => {
  await openApp(page);
  const village = createVillage(Date.now() - 2 * 3_600_000);
  for (const id of BUILDINGS) village.levels[id] = 9;
  village.levels.fisher = 6;
  village.people = housing(9);
  village.sick = 3;
  village.stock = { wood: 1_234_567, fish: 98_765, stone: 54_321, oil: 1_000_000 };
  village.shells = 128;
  village.works = [{ id: 'hut', left: 4 * 3600, total: 5400 }];
  for (const id of JOBS) setWorkers(village, id, 4);
  await seedVillage(page, village);
  await startScene(page, FOG_SCENE);

  await expect.poll(() => textPoint(page, FOG_SCENE, '자리를 비운 동안'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '자리를 비운 동안' }), '돌아왔을 때의 알림').toEqual([]);
  await tapText(page, FOG_SCENE, '좋아요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBeNull();
  // 주민이 오가며 잠깐 겹치는 것은 이름표보다 아래에 그려진다. 떠오른 알림이 사라진 뒤에 본다.
  await page.waitForTimeout(3_000);
  expect(await hiddenTexts(page, FOG_SCENE), '섬').toEqual([]);

  const panels: readonly (readonly [PanelKind, string])[] = [
    ['light', '등대 9레벨'],
    ['hut', '오두막 9레벨'],
    ['herb', '약초집 9레벨'],
    ['fisher', '어부집 6레벨'],
    ['people', '알아서 맡기기'],
    ['lamp', '등불과 날씨'],
    ['quests', '오늘의 의뢰'],
  ];
  for (const [kind, title] of panels) {
    await openPanel(page, kind);
    expect(await hiddenTexts(page, FOG_SCENE, { from: title }), title).toEqual([]);
  }
});
