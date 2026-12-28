/**
 * 하늘섬: 단계를 깰 때마다 먹구름이 걷히고 색을 되찾는 섬 여덟 조각. 별사탕으로 집을 고치면 주민이 돌아온다.
 * 섬은 3D(isle3d.ts)로 그리고, 여기서는 자리를 정하고 그 위의 글과 버튼을 놓는다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { reducedMotion } from '../../core/motion-guard';
import { sfx } from '../../core/sfx';
import { addText, PixelButton } from '../../core/ui';
import { floatText, showBanner } from '../../scenes/GameHud';
import { homeCost, RESIDENT_CANDY, RESIDENTS, STAGES } from './data';
import type { Isle, IsleLayout } from './isle3d';
import { canFix, clearedCount, dragonStore, fixHome, residentsOf } from './store';

/** 섬들이 놓이는 자리. 아래 왼쪽이 1단계이고, 지그재그로 올라간다. */
export function isleLayout(height: number): IsleLayout {
  const top = 98;
  const bottom = height - 64;
  const row = (bottom - top) / 4;
  const spots = STAGES.map((_, i) => ({
    x: i % 2 === 0 ? 62 : GAME_WIDTH - 62,
    y: bottom - row * (Math.floor(i / 2) + 0.5) - (i % 2 === 0 ? -row * 0.12 : row * 0.12),
  }));
  return { spots, size: Math.min(94, row * 1.02), width: GAME_WIDTH, height };
}

/** 하늘섬의 글과 버튼을 놓는다. 만든 것은 모두 keep에 넘긴다. */
export function buildIsle(
  scene: Phaser.Scene,
  isle: Isle,
  depth: number,
  keep: <T extends { destroy(): void }>(item: T) => T,
  onChange: () => void,
): void {
  const { height } = scene.scale;
  const layout = isleLayout(height);
  const meta = dragonStore.data;
  const cleared = clearedCount(meta);
  // 이번에 처음 보는 섬은 잿빛으로 두었다가 하나씩 되살린다.
  const quiet = reducedMotion();
  const waiting = new Set<number>();
  for (let i = meta.seen; i < cleared && !quiet; i += 1) waiting.add(i);
  isle.set(meta.homes.map((home, i) => ({ revived: i < cleared && !waiting.has(i), home: home > 0 })));

  keep(
    addText(scene, GAME_WIDTH / 2, 36, '하늘섬', {
      size: FONT_SIZE.large,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  const summary = keep(
    addText(scene, GAME_WIDTH / 2, 66, '', { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, originX: 0.5, stroke: THEME_CSS.white }).setDepth(depth),
  );
  const bounds = new Phaser.Geom.Rectangle(0, 72, GAME_WIDTH, height - 72);

  const plots = layout.spots.map((spot, i) => {
    const under = spot.y + layout.size * 0.34;
    const label = keep(
      addText(scene, spot.x, under + 4, '', {
        size: FONT_SIZE.small,
        color: THEME_CSS.inkDeep,
        originX: 0.5,
        originY: 0.5,
        stroke: THEME_CSS.white,
      }).setDepth(depth + 1),
    );
    const zone = keep(
      scene.add
        .zone(spot.x - layout.size / 2, spot.y - layout.size * 0.5, layout.size, layout.size * 0.78)
        .setOrigin(0, 0)
        .setInteractive(),
    );
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (dragonStore.data.homes[i] === 0) return;
      isle.hop(i);
      sfx.pop();
      floatText(scene, spot.x, spot.y - layout.size * 0.4, RESIDENTS[i].words, THEME_CSS.inkDeep, bounds, depth + 3);
    });
    const button = keep(
      new PixelButton(scene, {
        x: spot.x - 39,
        y: under - 8,
        width: 78,
        height: 24,
        label: `고치기 ${homeCost(i)}`,
        style: 'green',
        hitPadding: 4,
        onTap: () => {
          if (!canFix(dragonStore.data, i)) return;
          dragonStore.update((now) => fixHome(now, i));
          isle.build(i);
          vibrate(20);
          const all = residentsOf(dragonStore.data) === STAGES.length;
          if (all) sfx.fanfare();
          else sfx.gold();
          showBanner(
            scene,
            height * 0.42,
            all ? '하늘섬이 다 살아났어요!' : `${RESIDENTS[i].name} 돌아왔어요!`,
            THEME_CSS.good,
            1500,
            depth + 4,
            20,
          );
          onChange();
          draw();
        },
      }).setDepth(depth + 1),
    );
    return { label, button };
  });

  const draw = (): void => {
    const now = dragonStore.data;
    const folk = residentsOf(now);
    summary.setText(folk > 0 ? `주민 ${folk}명, 판마다 별사탕 +${folk * RESIDENT_CANDY}` : '집을 고치면 주민이 돌아와요');
    plots.forEach(({ label, button }, i) => {
      const revived = i < cleared && !waiting.has(i);
      const home = now.homes[i] > 0;
      const broken = revived && !home;
      button.setVisible(broken);
      button.setEnabled(broken && canFix(now, i));
      label.setText(home ? RESIDENTS[i].name : revived ? '' : `${i + 1}단계`);
    });
  };
  draw();

  if (cleared > meta.seen) dragonStore.update((now) => ({ ...now, seen: Math.max(now.seen, Math.min(cleared, clearedCount(now))) }));
  // 화면을 닫으면 남은 차례도 함께 멈춘다.
  let order = 0;
  for (const i of waiting) {
    const delay = 0.5 + order * 0.45;
    order += 1;
    isle.revive(i, delay);
    const timer = scene.time.delayedCall(delay * 1000 + 500, () => {
      waiting.delete(i);
      sfx.coin();
      draw();
    });
    keep({ destroy: () => timer.remove() });
  }
}
