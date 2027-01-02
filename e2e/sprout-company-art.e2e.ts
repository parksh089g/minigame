/**
 * 새싹 컴퍼니의 구운 그림(office-art.ts): 사무실 단계마다 방과 책상, 친구들이 구운 그림으로 그려지고,
 * 꾸미기 벽지와 바닥을 산 회사도 그 그림 위에 꾸밈을 입혀 연다.
 */
import { expect, test as it, type Page } from '@playwright/test';
import { collectErrors, openApp, startScene, waitForScene } from './app';
import { COMPANY_SCENE, GUIDE_STEPS, OFFICES, STAFF_ORDER } from '../src/games/sprout-company/data';
import { createCompany, type CompanyState } from '../src/games/sprout-company/rules';

const WAIT = { timeout: 15_000 };

/** 회사를 앱이 읽기 전에 넣어 둔다(layout.e2e.ts의 seedCompany와 같다). */
async function seedCompany(page: Page, state: CompanyState): Promise<void> {
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pocket-arcade-company');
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
    state,
  );
}

interface ArtView {
  baked: boolean;
  desks: Array<{ baked: boolean; body: { texture: { key: string } } | null; computer: { texture: { key: string } } | null }>;
}

const artOf = (page: Page): Promise<{ baked: boolean; bodies: string[]; computers: string[] } | null> =>
  page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene(key) as unknown as ArtView | undefined;
    if (!scene?.desks?.length) return null;
    return {
      baked: scene.baked,
      bodies: scene.desks.flatMap((desk) => (desk.body ? [desk.body.texture.key] : [])),
      computers: scene.desks.flatMap((desk) => (desk.computer ? [desk.computer.texture.key] : [])),
    };
  }, COMPANY_SCENE);

for (const office of [0, OFFICES.length - 1]) {
  it(`새싹 컴퍼니: ${OFFICES[office].name}의 방과 친구들이 구운 그림으로 그려진다`, async ({ page }) => {
    const errors = collectErrors(page);
    await openApp(page);
    const state = createCompany('sprout', Date.now());
    state.office = office;
    state.guide = GUIDE_STEPS.length;
    // 친구 열두 명을 모두 앉혀서 모두의 그림이 있는지 본다. 가장 큰 사무실에만 다 들어간다.
    state.desks = state.desks.slice(0, 1);
    for (let index = 1; index < OFFICES[office].desks; index += 1) {
      state.desks.push({ ...state.desks[0], staff: STAFF_ORDER[index % STAFF_ORDER.length], gear: { computer: index * 2 } });
    }
    if (office === 0) state.decor = { owned: ['wall-dot', 'floor-grass'], wall: 'wall-dot', floor: 'floor-grass', sign: null };
    await seedCompany(page, state);
    await page.reload();
    await waitForScene(page, 'Hub');
    await startScene(page, COMPANY_SCENE);

    await expect.poll(async () => (await artOf(page))?.baked, { ...WAIT, message: '구운 그림으로 방을 그려야 한다' }).toBe(true);
    const art = await artOf(page);
    expect(art?.bodies.every((key) => key.startsWith('sc3-staff-')), '친구들').toBe(true);
    expect(art?.computers.every((key) => key.startsWith('sc3-pc-')), '컴퓨터').toBe(true);
    if (office > 0) expect(new Set(art?.bodies).size, '열두 친구가 저마다의 그림').toBe(STAFF_ORDER.length);
    expect(errors).toEqual([]);
  });
}
