/**
 * 설정의 알림 줄: 가장 짧은 화면에서도 모든 줄이 가려지지 않고, 누르면 지금 상태와 까닭을 아래에 알린다.
 */
import { expect } from '@playwright/test';
import { hiddenTexts, it, openApp, startScene, tapAt, textPoint } from './app';

const NOTICES = ['알림을 껐어요.', '알림이 막혀 있어요.\n브라우저 설정에서 허락해 주세요.'];

it('알림 줄이 다른 줄을 가리지 않고, 누르면 안내가 뜬다', async ({ page }) => {
  await openApp(page);
  await startScene(page, 'Settings');
  expect(await hiddenTexts(page, 'Settings')).toEqual([]);
  const label = await textPoint(page, 'Settings', '알림');
  expect(label).not.toBeNull();
  // 알림 버튼은 그 줄의 오른쪽 끝에 있다.
  const state = await page.evaluate(() => (Notification.permission === 'denied' ? '막힘' : '꺼짐'));
  const button = await textPoint(page, 'Settings', state);
  expect(button).not.toBeNull();
  if (button) await tapAt(page, button.x, button.y);
  await expect
    .poll(async () => {
      for (const text of [...NOTICES, '앱을 열어 둔 채 다른 일을 할 때\n등대마을의 공사 끝과 안개 밤을 알려요.']) {
        if (await textPoint(page, 'Settings', text)) return true;
      }
      return false;
    })
    .toBe(true);
  expect(await hiddenTexts(page, 'Settings')).toEqual([]);
});
