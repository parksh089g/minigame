/**
 * 주민의 부탁 화면: 그날 부탁한 주민들과 바라는 별사탕, 들어주면 받는 코인을 보여 주고 들어주게 한다.
 * 하늘섬의 3D 하늘 위에 얹고, 만든 것은 모두 keep에 넘겨서 닫을 때 한꺼번에 치운다. 규칙은 requests.ts에 있다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { sfx } from '../../core/sfx';
import { store } from '../../core/store';
import { addText, drawPanel, PixelButton } from '../../core/ui';
import { floatText } from '../../scenes/GameHud';
import { dayLabel, dayResetLabel } from './daily';
import { RESIDENT_CANDY, RESIDENTS } from './data';
import { drawCandy } from './icons';
import { REQUEST, requestsOn } from './requests';
import { dragonStore, helpResident, residentsOf } from './store';

type Keep = <T extends { destroy(): void }>(item: T) => T;

const ROW = { height: 74, gap: 8, left: 12 } as const;

export const REQUEST_TEXT = {
  title: '주민의 부탁',
  none: '집을 고쳐 주민이 돌아오면\n날마다 부탁을 해요',
  give: (candy: number): string => `주기 ${candy}`,
  done: '고마워요!',
  reward: (coins: number): string => `코인 +${coins}`,
  bonus: `셋 다 들어주면 코인 +${REQUEST.bonus} 더`,
  allDone: '오늘의 부탁을 다 들어줬어요!',
  next: (reset: string): string => `새 부탁은 ${reset}에 와요`,
} as const;

/** 화면을 그린다. today는 오늘(daily.ts의 dayIndexOf), onChange는 별사탕 수를 다시 적는 함수다. */
export function buildRequests(scene: Phaser.Scene, depth: number, keep: Keep, today: number, onChange: () => void): void {
  const { height } = scene.scale;
  const width = GAME_WIDTH - ROW.left * 2;
  keep(
    addText(scene, GAME_WIDTH / 2, 50, REQUEST_TEXT.title, {
      size: FONT_SIZE.large,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  const folk = residentsOf(dragonStore.data);
  keep(
    addText(scene, GAME_WIDTH / 2, 80, folk > 0 ? `${dayLabel(today)} · 주민 ${folk}명, 판마다 별사탕 +${folk * RESIDENT_CANDY}` : dayLabel(today), {
      size: FONT_SIZE.small,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  const list = requestsOn(dragonStore.data.requests, dragonStore.data.homes, today);
  if (list.length === 0) {
    const g = keep(scene.add.graphics().setDepth(depth));
    drawPanel(g, ROW.left, 110, width, 70, { radius: 13 });
    keep(
      addText(scene, GAME_WIDTH / 2, 145, REQUEST_TEXT.none, { color: THEME_CSS.sub, align: 'center', originX: 0.5, originY: 0.5, lineSpacing: 3 }).setDepth(depth + 1),
    );
    return;
  }
  const top = Math.max(108, Math.round((height - (list.length * (ROW.height + ROW.gap) + 44)) / 2));
  const g = keep(scene.add.graphics().setDepth(depth));
  const bounds = new Phaser.Geom.Rectangle(0, 40, GAME_WIDTH, height - 40);
  const rows = list.map((ask, index) => {
    const y = top + index * (ROW.height + ROW.gap);
    keep(addText(scene, ROW.left + 40, y + 10, RESIDENTS[ask.resident].name, { color: THEME_CSS.inkDeep }).setDepth(depth + 1));
    keep(
      addText(scene, ROW.left + 12, y + 32, ask.words, { size: FONT_SIZE.small, color: THEME_CSS.ink, wrapWidth: width - 24 }).setDepth(depth + 1),
    );
    keep(addText(scene, ROW.left + 12, y + 55, REQUEST_TEXT.reward(ask.coins), { size: FONT_SIZE.small, color: THEME_CSS.good }).setDepth(depth + 1));
    const button = keep(
      new PixelButton(scene, {
        x: ROW.left + width - 76,
        y: y + 44,
        width: 68,
        height: 24,
        label: '',
        onTap: () => {
          const result = helpResident(dragonStore.data, today, ask.resident);
          if (result.coins === 0) return;
          dragonStore.update((meta) => helpResident(meta, today, ask.resident).meta);
          store.update((save) => {
            save.coins += result.coins;
          });
          if (result.all) sfx.fanfare();
          else sfx.gold();
          vibrate(18);
          floatText(scene, ROW.left + width - 42, y + 36, REQUEST_TEXT.reward(result.coins), THEME_CSS.good, bounds, depth + 4);
          onChange();
          draw();
        },
      }).setDepth(depth + 1),
    );
    return { ask, y, button };
  });
  const bonus = keep(
    addText(scene, GAME_WIDTH / 2, top + rows.length * (ROW.height + ROW.gap) + 6, '', {
      size: FONT_SIZE.small,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  keep(
    addText(scene, GAME_WIDTH / 2, top + rows.length * (ROW.height + ROW.gap) + 24, REQUEST_TEXT.next(dayResetLabel(today)), {
      size: FONT_SIZE.small,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );

  const draw = (): void => {
    g.clear();
    const now = requestsOn(dragonStore.data.requests, dragonStore.data.homes, today);
    for (const { ask, y, button } of rows) {
      const done = now.find((item) => item.resident === ask.resident)?.done ?? false;
      drawPanel(g, ROW.left, y, width, ROW.height, { radius: 13, fill: done ? THEME.mintSoft : undefined });
      // 이름 옆의 하트: 들어주면 채워진다.
      g.fillStyle(done ? THEME.pinkDeep : THEME.shadow, 1);
      const hx = ROW.left + 22;
      const hy = y + 18;
      g.fillCircle(hx - 4, hy - 2, 5);
      g.fillCircle(hx + 4, hy - 2, 5);
      g.fillTriangle(hx - 9, hy, hx + 9, hy, hx, hy + 9);
      if (!done) drawCandy(g, ROW.left + width - 90, y + 56, 6);
      const can = !done && dragonStore.data.candy >= ask.candy;
      button.setLabel(done ? REQUEST_TEXT.done : REQUEST_TEXT.give(ask.candy));
      button.setStyle(can ? 'green' : 'neutral');
      button.setEnabled(can);
    }
    bonus.setText(now.every((item) => item.done) ? REQUEST_TEXT.allDone : now.length >= REQUEST.perDay ? REQUEST_TEXT.bonus : '');
  };
  draw();
}
