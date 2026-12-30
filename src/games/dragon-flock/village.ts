/**
 * 용 마을: 별사탕으로 건물 다섯을 올리는 화면. 준비 화면의 3D 하늘 위에 그대로 얹는다.
 * 값과 효과는 data.ts에 있고, 여기서는 보여 주고 누르게만 한다.
 */
import type Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { sfx } from '../../core/sfx';
import { addText, drawPanel, PixelButton } from '../../core/ui';
import { NEST_STEP, NESTS, nestCost, type Nest } from './data';
import { drawCandy, drawKindIcon, drawStar } from './icons';
import { buyNest, canBuy, dragonStore, nestMax } from './store';

export const NEST_TEXT: Readonly<Record<Nest, { name: string; effect: (level: number) => string }>> = {
  rock: { name: '바위 둥지', effect: (level) => `방패 +${level * NEST_STEP.shield}` },
  fire: { name: '불꽃 둥지', effect: (level) => `불꽃 용의 힘 +${Math.round(level * NEST_STEP.power * 100)}%` },
  bolt: { name: '번개 둥지', effect: (level) => `번개 용의 힘 +${Math.round(level * NEST_STEP.power * 100)}%` },
  hatch: { name: '알 품는 곳', effect: (level) => `출발하는 용 +${level * NEST_STEP.dragons}마리` },
  candy: { name: '별사탕 창고', effect: (level) => `받는 별사탕 +${Math.round(level * NEST_STEP.candy * 100)}%` },
};

const ROW = { height: 50, gap: 7, left: 12 } as const;

/** 마을 화면을 그린다. 만든 것은 모두 keep에 넘겨서, 닫을 때 준비 화면처럼 한꺼번에 치운다. */
export function buildVillage(
  scene: Phaser.Scene,
  depth: number,
  keep: <T extends { destroy(): void }>(item: T) => T,
  onChange: () => void,
): void {
  const { height } = scene.scale;
  const width = GAME_WIDTH - ROW.left * 2;
  const total = NESTS.length * (ROW.height + ROW.gap) - ROW.gap;
  const top = Math.max(76, Math.round((height - total) / 2) + 14);
  keep(
    addText(scene, GAME_WIDTH / 2, top - 32, '용 마을', {
      size: FONT_SIZE.large,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  const g = keep(scene.add.graphics().setDepth(depth));
  const rows = NESTS.map((nest, index) => {
    const y = top + index * (ROW.height + ROW.gap);
    keep(addText(scene, ROW.left + 38, y + 6, NEST_TEXT[nest].name, { color: THEME_CSS.inkDeep }).setDepth(depth + 1));
    const effect = keep(addText(scene, ROW.left + 38, y + 23, '', { size: FONT_SIZE.small, color: THEME_CSS.sub }).setDepth(depth + 1));
    const button = keep(
      new PixelButton(scene, {
        x: ROW.left + width - 62,
        y: y + 9,
        width: 54,
        height: 28,
        label: '',
        onTap: () => {
          if (!canBuy(dragonStore.data, nest)) return;
          dragonStore.update((meta) => buyNest(meta, nest));
          sfx.gold();
          onChange();
          draw();
        },
      }).setDepth(depth + 1),
    );
    return { nest, y, effect, button };
  });
  const draw = (): void => {
    g.clear();
    const most = nestMax(dragonStore.data);
    for (const { nest, y, effect, button } of rows) {
      const level = dragonStore.data.nests[nest];
      drawPanel(g, ROW.left, y, width, ROW.height, { radius: 13 });
      const at = { x: ROW.left + 20, y: y + ROW.height / 2 };
      if (nest === 'candy') drawCandy(g, at.x, at.y, 9);
      else if (nest === 'hatch') {
        g.fillStyle(THEME.butterSoft, 1);
        g.fillEllipse(at.x, at.y, 16, 20);
        g.fillStyle(THEME.pinkDeep, 1);
        g.fillCircle(at.x - 3, at.y - 3, 2.2);
        g.fillCircle(at.x + 3, at.y + 3, 2.2);
      } else drawKindIcon(g, nest, at.x, at.y);
      for (let i = 0; i < most; i += 1) drawStar(g, ROW.left + 43 + i * 11, y + 42, 4.5, i < level ? THEME.gold : THEME.shadow);
      const full = level >= most;
      effect.setText(NEST_TEXT[nest].effect(full ? level : level + 1));
      button.setLabel(full ? '최고' : String(nestCost(level + 1)));
      button.setStyle(canBuy(dragonStore.data, nest) ? 'green' : 'neutral');
      button.setEnabled(canBuy(dragonStore.data, nest));
    }
  };
  draw();
}
