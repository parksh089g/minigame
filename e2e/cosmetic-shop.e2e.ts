/**
 * 꾸미기 상점의 쪽 넘기기: 한 화면에 다 들어가지 않는 탭은 쪽으로 나뉘고, 버튼과 옆으로 밀기로 넘긴다.
 * 어느 쪽에서도 글자가 가려지거나 화면 밖으로 나가지 않아야 한다.
 */
import { expect } from '@playwright/test';
import { hiddenTexts, it, openApp, startScene, tapAt, textPoint } from './app';

const SLOTS = ['backdrop', 'runner', 'cardBack', 'orb'] as const;

interface ShopView {
  page: number;
  pages: number;
}

function shopView(page: import('@playwright/test').Page, slot: string): Promise<ShopView> {
  return page.evaluate((key) => {
    const scene = window.__pocketArcade?.scene.getScene('Shop') as unknown as {
      page: number;
      pagesOf(slot: string): number;
    };
    return { page: scene.page, pages: scene.pagesOf(key) };
  }, slot);
}

it('물건이 많은 탭은 쪽으로 나뉘고, 어느 쪽에서도 글자가 가려지지 않는다', async ({ page }) => {
  await openApp(page);
  for (const slot of SLOTS) {
    await startScene(page, 'Shop', { slot });
    const first = await shopView(page, slot);
    expect(first.page, slot).toBe(0);
    for (let index = 0; index < first.pages; index += 1) {
      if (index > 0) {
        await page.evaluate((next) => {
          const scene = window.__pocketArcade?.scene.getScene('Shop') as unknown as { showPage(page: number): boolean };
          scene.showPage(next);
        }, index);
      }
      await expect.poll(async () => (await shopView(page, slot)).page).toBe(index);
      await page.waitForTimeout(100);
      expect(await hiddenTexts(page, 'Shop'), `${slot} ${index + 1}쪽`).toEqual([]);
    }
  }
});

it('옆으로 밀면 다음 쪽의 캐릭터가 보이고, 사던 것을 묻는 중이면 거둔다', async ({ page }) => {
  await openApp(page);
  await startScene(page, 'Shop', { slot: 'runner' });
  const view = await shopView(page, 'runner');
  expect(view.pages).toBeGreaterThan(1);
  expect(await textPoint(page, 'Shop', '펭귄')).toBeNull();

  // 가운데에서 왼쪽으로 민다.
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('캔버스가 보이지 않는다');
  const y = box.y + box.height * 0.5;
  await page.mouse.move(box.x + box.width * 0.8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.2, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await shopView(page, 'runner')).page).toBe(1);
  await expect.poll(() => textPoint(page, 'Shop', '펭귄')).not.toBeNull();

  // 펭귄을 한 번 누르면 코인이 모자라다고 알리고, 앞쪽으로 돌아가면 그 알림은 지워진다.
  const penguin = await textPoint(page, 'Shop', '펭귄');
  if (penguin) await tapAt(page, penguin.x, penguin.y);
  await expect.poll(() => textPoint(page, 'Shop', '코인이 420개 모자라요.')).not.toBeNull();
  await page.evaluate(() => {
    const scene = window.__pocketArcade?.scene.getScene('Shop') as unknown as { showPage(page: number): boolean };
    scene.showPage(0);
  });
  await expect.poll(() => textPoint(page, 'Shop', '코인이 420개 모자라요.')).toBeNull();
  await expect.poll(() => textPoint(page, 'Shop', '새싹이')).not.toBeNull();
});
