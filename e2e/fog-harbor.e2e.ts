/**
 * 안개섬 등대마을의 화면 점검: 처음 열어 건물을 짓고 거둘 수 있는지, 앱을 다시 열어도 마을이 남아 있는지,
 * 자란 마을의 창마다 글자가 가리지 않는지, 탐험을 떠나 기술을 눌러 싸우고 보상을 받을 수 있는지,
 * 짙은 안개 밤에 마을을 직접 지킬 수 있고 비운 밤의 결과를 알리는지, 다음 바다로 넘어갈 수 있는지,
 * 남는 자원을 교환소와 꾸미기에 쓸 수 있는지 본다.
 */
import './app-globals';
import { expect, type Page } from '@playwright/test';
import { SCENE } from '../src/config';
import { BUILDINGS, FOG_SCENE, JOBS } from '../src/games/fog-harbor/data';
import { HANDBOOK } from '../src/games/fog-harbor/guide';
import type { PanelKind } from '../src/games/fog-harbor/panels';
import { createVillage, housing, setWorkers, type Village } from '../src/games/fog-harbor/rules';
import { rankDayOf } from '../src/online/protocol';
import { TILES } from '../src/games/fog-harbor/hero-data';
import type { VoyageView } from '../src/games/fog-harbor/voyage-view';
import { hiddenTexts, it, openApp, startScene, tapAt, tapText, textPoint, waitForScene } from './app';

const WAIT = { timeout: 20_000 } as const;

interface HarborView {
  built: boolean;
  state: Village;
  panels: { kind: PanelKind | null; open(kind: PanelKind): void; close(): void };
}

/** 그림과 저장된 마을을 다 받아 섬이 열렸을 때의 모습 */
const look = async (page: Page): Promise<{ levels: Village['levels']; wood: number; pile: number; workers: number; panel: PanelKind | null }> => {
  await page.waitForFunction((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as HarborView).built, FOG_SCENE, WAIT);
  return page.evaluate((key) => {
    const { state, panels } = window.__pocketArcade?.scene.getScene(key) as unknown as HarborView;
    return { levels: state.levels, wood: state.stock.wood, pile: state.piles.wood, workers: state.workers.lumber, panel: panels.kind };
  }, FOG_SCENE);
};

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
  await tapText(page, FOG_SCENE, '혼자 할래요');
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
  await tapText(page, FOG_SCENE, '거두기');
  await expect.poll(async () => (await look(page)).wood, WAIT).toBeGreaterThan(before);

  // 앱을 다시 열어도 마을이 남아 있고, 허브에는 등대 레벨이 적힌다.
  await page.reload();
  await waitForScene(page, SCENE.hub);
  await startScene(page, FOG_SCENE);
  await expect.poll(async () => (await look(page).catch(() => null))?.levels.lumber, WAIT).toBe(1);
  expect((await look(page)).panel, '첫인사는 한 번만 뜬다').toBeNull();
});

/** 길잡이가 지금 짚는 곳을 누른다. */
const tapGuided = async (page: Page): Promise<void> => {
  const spot = await page.evaluate((key) => {
    const { guide } = window.__pocketArcade?.scene.getScene(key) as unknown as { guide: { ring: { x: number; y: number } | null } };
    return guide.ring && { x: guide.ring.x, y: guide.ring.y };
  }, FOG_SCENE);
  if (!spot) throw new Error('길잡이가 짚는 곳이 없다');
  await tapAt(page, spot.x, spot.y);
};

const guideOf = (page: Page): Promise<Village['guide']> => page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as HarborView).state.guide, FOG_SCENE);

it('안개섬 등대마을: 하람이 짚는 곳만 눌러도 건물 둘을 짓고 거두며, 건너뛰면 사라지고 길잡이 책으로 다시 본다', async ({ page }) => {
  await openApp(page);
  await startScene(page, FOG_SCENE);
  await expect.poll(() => textPoint(page, FOG_SCENE, '하람과 시작하기'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '안개섬에 온 걸 환영해요' }), '첫인사').toEqual([]);
  await tapText(page, FOG_SCENE, '하람과 시작하기');
  for (const [id, next] of [['lumber', 'fisher'], ['fisher', 'collect']] as const) {
    await expect.poll(async () => (await look(page)).panel, WAIT).toBeNull();
    await expect.poll(() => textPoint(page, FOG_SCENE, '건너뛰기'), WAIT).not.toBeNull();
    expect(await hiddenTexts(page, FOG_SCENE, { from: '하람' }), `${id}의 말풍선`).toEqual([]);
    await tapGuided(page);
    await expect.poll(async () => (await look(page)).panel, WAIT).toBe(id);
    await tapGuided(page);
    await expect.poll(() => guideOf(page), WAIT).toBe(next);
    await openPanel(page, null);
  }
  await expect.poll(() => textPoint(page, FOG_SCENE, '건너뛰기'), { timeout: 40_000 }).not.toBeNull();
  await tapGuided(page);
  await expect.poll(() => guideOf(page), WAIT).toBe('light');
  await expect.poll(() => textPoint(page, FOG_SCENE, '건너뛰기'), WAIT).not.toBeNull();
  await tapText(page, FOG_SCENE, '건너뛰기');
  await expect.poll(() => guideOf(page), WAIT).toBe('done');
  await expect.poll(() => textPoint(page, FOG_SCENE, '건너뛰기'), WAIT).toBeNull();

  await openPanel(page, 'light');
  await tapText(page, FOG_SCENE, '하람의 길잡이 책');
  for (const { title } of HANDBOOK) {
    await expect.poll(() => textPoint(page, FOG_SCENE, title), WAIT).not.toBeNull();
    expect(await hiddenTexts(page, FOG_SCENE, { from: title }), title).toEqual([]);
    await tapText(page, FOG_SCENE, '다음');
  }
});

it('안개섬 등대마을: 그림을 받지 못하면 알리고, 눌러서 다시 받는다', async ({ page }) => {
  await openApp(page);
  // 끊긴 연결은 콘솔에 오류로 남아 점검에 걸리므로, 망가진 그림을 받은 것으로 흉내 낸다.
  await page.route('**/*.webp', (route) => route.fulfill({ status: 200, contentType: 'image/webp', headers: { 'cache-control': 'no-store' }, body: '' }));
  await startScene(page, FOG_SCENE);
  await expect.poll(() => textPoint(page, FOG_SCENE, '그림을 받지 못했어요'), WAIT).not.toBeNull();
  await page.unroute('**/*.webp');
  await tapText(page, FOG_SCENE, '그림을 받지 못했어요');
  await expect.poll(() => textPoint(page, FOG_SCENE, '하람과 시작하기'), WAIT).not.toBeNull();
});

it('안개섬 등대마을: 자란 마을의 섬과 창마다 글자가 가려지지 않는다', async ({ page }) => {
  await openApp(page);
  const village = createVillage(Date.now() - 2 * 3_600_000);
  village.guide = 'done';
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
    ['dock', '선착장 9레벨'],
    ['bench', '작업대 9레벨'],
    ['wall', '방벽 9레벨'],
    ['research', '작업대 연구'],
    ['night', '짙은 안개 밤'],
  ];
  for (const [kind, title] of panels) {
    await openPanel(page, kind);
    expect(await hiddenTexts(page, FOG_SCENE, { from: title }), title).toEqual([]);
  }
});

/** 탐험 화면의 안쪽. 화면 점검에서만 들여다본다. */
interface VoyageInside {
  kind: VoyageView['kind'];
  picked: string | null;
  draw(): void;
  battle: { fight: { time: number; broken: number; over: string | null; allies: { skill: { left: number } | null }[]; foes: { big: { wind: number } | null }[] } } | null;
}

const pickTile = (page: Page, id: string): Promise<void> =>
  page.evaluate(
    ([key, tile]) => {
      const { voyage } = window.__pocketArcade?.scene.getScene(key) as unknown as { voyage: VoyageInside };
      voyage.picked = tile;
      voyage.draw();
    },
    [FOG_SCENE, id] as const,
  );

const seeVoyage = (page: Page): Promise<{ kind: string | null; cleared: number; joined: number; shells: number; ready: boolean; broken: number }> =>
  page.evaluate((key) => {
    const { state, voyage } = window.__pocketArcade?.scene.getScene(key) as unknown as { state: Village; voyage: VoyageInside };
    const fight = voyage.battle?.fight;
    return {
      kind: voyage.kind,
      cleared: state.voyage.cleared.length,
      joined: state.voyage.joined.length,
      shells: state.shells,
      ready: fight?.allies.some(({ skill }) => skill !== null && skill.left <= 0) ?? false,
      broken: fight?.broken ?? 0,
    };
  }, FOG_SCENE);

function sailingVillage(light: number, cleared: readonly string[]): Village {
  const village = createVillage(Date.now());
  village.guide = 'done';
  for (const id of BUILDINGS) village.levels[id] = light;
  village.people = housing(light);
  village.stock = { wood: 500, fish: 900, stone: 900, oil: 50_000 };
  village.voyage.cleared = [...cleared];
  return village;
}

it('안개섬 등대마을: 탐험을 떠나 기술을 직접 눌러 싸우고, 이기면 안개가 걷힌다', async ({ page }) => {
  await openApp(page);
  const village = sailingVillage(5, ['1:6:1', '1:5:-0.5', '1:5:0.5']);
  for (const id of ['haram', 'maru', 'nari'] as const) village.voyage.heroes[id].level = 13;
  await seedVillage(page, village);
  await startScene(page, FOG_SCENE);
  await tapText(page, FOG_SCENE, '탐험');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('map');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '등대섬 앞바다' }), '안개 지도').toEqual([]);
  // 가시 복어는 힘을 모아 큰 공격을 한다.
  await pickTile(page, '1:4:0');
  await tapText(page, FOG_SCENE, '출발하기');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('battle');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '물러나기' }), '전투').toEqual([]);

  // 적이 힘을 모으고 기술이 찬 순간을 만들어, 버튼을 누르면 큰 공격이 끊기는지 본다.
  await page.evaluate((key) => {
    const { voyage } = window.__pocketArcade?.scene.getScene(key) as unknown as { voyage: VoyageInside };
    for (const { skill } of voyage.battle?.fight.allies ?? []) if (skill) skill.left = 0;
    const big = voyage.battle?.fight.foes.find((foe) => foe.big)?.big;
    if (!big) throw new Error('힘을 모으는 짐승이 없다');
    // 느린 기계에서도 누를 틈이 있게 힘을 모으는 시간을 늘린다.
    big.wind = 30;
  }, FOG_SCENE);
  await tapText(page, FOG_SCENE, '새벽');
  await expect.poll(async () => (await seeVoyage(page)).broken, WAIT).toBe(1);

  await tapText(page, FOG_SCENE, '건너뛰기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '이겼어요!'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '이겼어요!' }), '이긴 뒤').toEqual([]);
  expect((await seeVoyage(page)).cleared).toBe(4);
  await tapText(page, FOG_SCENE, '좋아요');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('map');
  await tapAt(page, 21, 21);
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBeNull();
  expect(await textPoint(page, FOG_SCENE, '거두기'), '마을로 돌아온다').not.toBeNull();
});

it('안개섬 등대마을: 상자와 이야기와 새 친구를 만나고 영웅을 키운다', async ({ page }) => {
  await openApp(page);
  await seedVillage(page, sailingVillage(5, ['1:6:1', '1:5:-0.5', '1:5:0.5']));
  await startScene(page, FOG_SCENE, { voyage: { kind: 'map', picked: '1:6:-1', battle: null } });
  await tapText(page, FOG_SCENE, '열기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '보물 상자를 열었어요'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '보물 상자를 열었어요' }), '상자').toEqual([]);
  await tapText(page, FOG_SCENE, '좋아요');

  await pickTile(page, '1:5:-1.5');
  await tapText(page, FOG_SCENE, '살펴보기');
  const story = TILES.find((tile) => tile.id === '1:5:-1.5');
  if (story?.kind !== 'story') throw new Error('이야기 칸이 없다');
  await expect.poll(() => textPoint(page, FOG_SCENE, story.choices[1].label), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: story.text }), '이야기').toEqual([]);
  await tapText(page, FOG_SCENE, story.choices[1].label);
  await expect.poll(() => textPoint(page, FOG_SCENE, story.choices[1].result), WAIT).not.toBeNull();
  await tapText(page, FOG_SCENE, '좋아요');

  await pickTile(page, '1:4:-1');
  await tapText(page, FOG_SCENE, '불빛 따라가기');
  await expect.poll(async () => (await seeVoyage(page)).joined, WAIT).toBe(4);
  expect(await hiddenTexts(page, FOG_SCENE, { from: '도담이 함께해요!' }), '새 친구').toEqual([]);
  await tapText(page, FOG_SCENE, '반가워요');

  await tapText(page, FOG_SCENE, '떠도는 짐승 3번');
  await expect.poll(() => textPoint(page, FOG_SCENE, '떠도는 안개 짐승'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '떠도는 안개 짐승' }), '떠도는 짐승').toEqual([]);
  await tapText(page, FOG_SCENE, '닫기');

  await tapText(page, FOG_SCENE, '영웅');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('heroes');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '하람' }), '영웅들').toEqual([]);
  await tapText(page, FOG_SCENE, '키우기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '2레벨 힘 110'), WAIT).not.toBeNull();
  await tapText(page, FOG_SCENE, '하람');
  await expect.poll(() => textPoint(page, FOG_SCENE, '등대지기 하람'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '등대지기 하람' }), '하람').toEqual([]);
});

it('안개섬 등대마을: 세 번째 바다를 지나면 무쇠로 장비를 벼리고, 찾은 유물을 별조개로 닦는다', async ({ page }) => {
  await openApp(page);
  const village = sailingVillage(18, ['1:0:0', '2:0:0', '3:0:0', '4:6:-1', '4:5:-0.5', '4:5:0.5', '4:5:1.5']);
  village.stock = { wood: 1e7, fish: 1e7, stone: 1e7, oil: 1e7 };
  village.shells = 30;
  village.voyage.iron = 20;
  await seedVillage(page, village);
  await startScene(page, FOG_SCENE);
  const treasure = (): Promise<{ iron: number; tool: number; clock: number; pouch: number; shells: number }> =>
    page.evaluate((key) => {
      const { voyage, shells } = (window.__pocketArcade?.scene.getScene(key) as unknown as { state: Village }).state;
      return { iron: voyage.iron, tool: voyage.heroes.haram.gear.tool, clock: voyage.relics.clock, pouch: voyage.relics.pouch, shells };
    }, FOG_SCENE);
  await tapText(page, FOG_SCENE, '탐험');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('map');

  // 유물 칸에서 새 유물을 찾는다.
  await page.evaluate((key) => {
    const { voyage } = window.__pocketArcade?.scene.getScene(key) as unknown as { voyage: { sea: number } };
    voyage.sea = 4;
  }, FOG_SCENE);
  await pickTile(page, '4:4:2');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '물에 잠긴 도시' }), '네 번째 바다').toEqual([]);
  await tapText(page, FOG_SCENE, '살펴보기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '유물을 찾았어요!'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '유물을 찾았어요!' }), '찾은 유물').toEqual([]);
  await tapText(page, FOG_SCENE, '좋아요');
  expect((await treasure()).pouch).toBe(1);

  await tapText(page, FOG_SCENE, '유물');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('relics');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '유물 2/8' }), '유물').toEqual([]);
  await tapText(page, FOG_SCENE, '10');
  await expect.poll(async () => (await treasure()).clock, WAIT).toBe(2);
  expect((await treasure()).shells).toBe(20);
  await tapAt(page, 21, 21);
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('map');

  await tapText(page, FOG_SCENE, '영웅');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('heroes');
  await tapText(page, FOG_SCENE, '하람');
  await tapText(page, FOG_SCENE, '장비');
  await expect.poll(() => textPoint(page, FOG_SCENE, '하람의 장비'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '하람의 장비' }), '장비').toEqual([]);
  await tapText(page, FOG_SCENE, '벼리기');
  await expect.poll(async () => (await treasure()).tool, WAIT).toBe(1);
  expect((await treasure()).iron).toBe(17);
});

/** 앱의 시계를 그 때로 맞춘다. 시계는 그때부터 제 빠르기로 흐른다. */
const setClock = async (page: Page, when: number): Promise<void> => {
  await page.addInitScript((at) => {
    const Real = Date;
    const shift = at - Real.now();
    window.Date = class extends Real {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(Real.now() + shift);
        else super(...(args as [number]));
      }
      static override now(): number {
        return Real.now() + shift;
      }
    } as DateConstructor;
  }, when);
};

/** 짙은 안개 밤을 맞는 마을. now는 저장한 때다. */
function guardedVillage(now: number): Village {
  const village = createVillage(now - 10 * 24 * 3_600_000);
  village.guide = 'done';
  for (const id of BUILDINGS) village.levels[id] = 9;
  village.savedAt = now;
  village.people = housing(9);
  village.stock = { wood: 20_000, fish: 20_000, stone: 20_000, oil: 20_000 };
  for (const id of ['haram', 'maru', 'nari'] as const) village.voyage.heroes[id].level = 27;
  village.night.done = rankDayOf(now) - 1;
  for (const id of JOBS) setWorkers(village, id, 4);
  return village;
}

/** 2027년 1월 5일은 화요일이다. */
const TUESDAY_NIGHT = Date.parse('2027-01-05T21:30:00+09:00');

it('안개섬 등대마을: 짙은 안개 밤에 물결을 직접 막고 결과를 본다', async ({ page }) => {
  await setClock(page, TUESDAY_NIGHT);
  await openApp(page);
  await seedVillage(page, guardedVillage(TUESDAY_NIGHT));
  await startScene(page, FOG_SCENE);
  await tapText(page, FOG_SCENE, '짙은 안개가 몰려와요! 마을을 지켜요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('night');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '짙은 안개 밤' }), '밤').toEqual([]);
  await tapText(page, FOG_SCENE, '직접 지키기');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('battle');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '물러나기' }), '물결').toEqual([]);
  await tapText(page, FOG_SCENE, '건너뛰기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '첫 번째 물결을 막았어요!'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '첫 번째 물결을 막았어요!' }), '첫 물결 뒤').toEqual([]);
  await tapText(page, FOG_SCENE, '맡겨 두기');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('dawn');
  const title = (await textPoint(page, FOG_SCENE, '섬을 지켜 냈어요!')) ? '섬을 지켜 냈어요!' : '안개 밤이 지나갔어요';
  expect(await hiddenTexts(page, FOG_SCENE, { from: title }), '밤의 결과').toEqual([]);
  await tapText(page, FOG_SCENE, '좋아요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBeNull();
  expect(await textPoint(page, FOG_SCENE, '짙은 안개가 몰려와요! 마을을 지켜요'), '한 밤은 한 번만 온다').toBeNull();
});

it('안개섬 등대마을: 비운 사이 지나간 밤의 결과를 돌아왔을 때 알리고, 작업대에서 연구를 시작한다', async ({ page }) => {
  await setClock(page, TUESDAY_NIGHT + 12 * 3_600_000);
  await openApp(page);
  await seedVillage(page, guardedVillage(TUESDAY_NIGHT - 3_600_000));
  await startScene(page, FOG_SCENE);
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('away');
  await tapText(page, FOG_SCENE, '좋아요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('dawn');
  await tapText(page, FOG_SCENE, '좋아요');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBeNull();

  await openPanel(page, 'bench');
  await tapText(page, FOG_SCENE, '연구하기');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('research');
  await tapText(page, FOG_SCENE, '연구');
  const study = (): Promise<string | undefined> =>
    page.evaluate((key) => (window.__pocketArcade?.scene.getScene(key) as unknown as HarborView).state.research.work?.id, FOG_SCENE);
  await expect.poll(study, WAIT).toBe('craft');
  await expect.poll(() => textPoint(page, FOG_SCENE, '연구 중'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '작업대 연구' }), '연구 중인 창').toEqual([]);
});

it('안개섬 등대마을: 첫 우두머리를 이긴 마을은 다음 바다로 넘어가고, 영웅은 여러 쪽에 나뉘어 보인다', async ({ page }) => {
  await openApp(page);
  await seedVillage(page, sailingVillage(9, ['1:0:0', '1:4:-1', '1:3:0.5', '1:2:2']));
  await startScene(page, FOG_SCENE, { voyage: { kind: 'map', picked: null, battle: null } });
  // 첫 바다에 아직 갈 수 있는 칸이 남아 있으면 그 바다부터 보인다.
  await expect.poll(() => textPoint(page, FOG_SCENE, '등대섬 앞바다'), WAIT).not.toBeNull();
  await tapText(page, FOG_SCENE, '>');
  await expect.poll(() => textPoint(page, FOG_SCENE, '안개 산호 바다'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '안개 산호 바다' }), '둘째 바다').toEqual([]);
  await tapText(page, FOG_SCENE, '영웅');
  await expect.poll(() => textPoint(page, FOG_SCENE, '영웅 1/3'), WAIT).not.toBeNull();
  await tapText(page, FOG_SCENE, '>');
  await expect.poll(() => textPoint(page, FOG_SCENE, '초롱'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '영웅 2/3' }), '영웅 둘째 쪽').toEqual([]);
});

it('안개섬 등대마을: 놓친 밤을 다음 날 다시 막는다', async ({ page }) => {
  const morning = TUESDAY_NIGHT + 12 * 3_600_000;
  await setClock(page, morning);
  await openApp(page);
  const village = guardedVillage(morning);
  const yesterday = rankDayOf(TUESDAY_NIGHT);
  village.night = { done: yesterday, held: 1, fighting: null, again: { day: yesterday, held: 1, now: 1, sick: 2 } };
  village.sick = 2;
  await seedVillage(page, village);
  await startScene(page, FOG_SCENE);
  await look(page);
  await openPanel(page, 'night');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '짙은 안개 밤' }), '놓친 밤').toEqual([]);
  await tapText(page, FOG_SCENE, '다시 막기');
  await expect.poll(async () => (await seeVoyage(page)).kind, WAIT).toBe('battle');
  await tapText(page, FOG_SCENE, '건너뛰기');
  await expect.poll(() => textPoint(page, FOG_SCENE, '두 번째 물결을 막았어요!'), WAIT).not.toBeNull();
  expect(await hiddenTexts(page, FOG_SCENE, { from: '두 번째 물결을 막았어요!' }), '다시 막은 물결').toEqual([]);
});

it('안개섬 등대마을: 남는 자원을 별조개로 바꾸고 마을을 꾸민다', async ({ page }) => {
  await openApp(page);
  const village = sailingVillage(18, ['1:0:0', '2:0:0', '3:0:0']);
  village.stock = { wood: 1e7, fish: 1e7, stone: 1e7, oil: 1e7 };
  village.voyage.heroes.haram = { ...village.voyage.heroes.haram, star: 3, shards: 12 };
  await seedVillage(page, village);
  await startScene(page, FOG_SCENE);
  const goods = (): Promise<{ shells: number; iron: number; decor: readonly string[]; trades: number }> =>
    page.evaluate((key) => {
      const { shells, voyage, decor, trades } = (window.__pocketArcade?.scene.getScene(key) as unknown as HarborView).state;
      return { shells, iron: voyage.iron, decor, trades: trades.count };
    }, FOG_SCENE);
  await look(page);
  const before = await goods();
  await tapText(page, FOG_SCENE, '의뢰');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('quests');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '오늘의 의뢰' }), '의뢰').toEqual([]);
  await tapText(page, FOG_SCENE, '교환소');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('trade');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '별조개 교환소' }), '교환소').toEqual([]);
  await tapText(page, FOG_SCENE, '2개');
  await expect.poll(goods, WAIT).toMatchObject({ shells: before.shells + 2, trades: 1 });
  await tapText(page, FOG_SCENE, '무쇠 6개');
  await expect.poll(async () => (await goods()).iron, WAIT).toBe(before.iron + 6);

  await openPanel(page, 'hut');
  await tapText(page, FOG_SCENE, '마을 꾸미기');
  await expect.poll(async () => (await look(page)).panel, WAIT).toBe('decor');
  expect(await hiddenTexts(page, FOG_SCENE, { from: '마을 꾸미기' }), '꾸미기').toEqual([]);
  await tapText(page, FOG_SCENE, '놓기');
  await expect.poll(async () => (await goods()).decor, WAIT).toEqual(['flowers']);
});
