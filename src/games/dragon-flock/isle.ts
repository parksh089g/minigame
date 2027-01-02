/**
 * 하늘섬: 단계를 깰 때마다 먹구름이 걷히고 색을 되찾는 섬들. 지역마다 한 쪽에 여덟 조각이 있다. 별사탕으로 집을 고치면 주민이 돌아온다.
 * 섬은 3D(isle3d.ts)로 그리고, 여기서는 자리를 정하고 그 위의 글과 버튼을 놓는다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { reducedMotion } from '../../core/motion-guard';
import { sfx } from '../../core/sfx';
import { addText, PixelButton } from '../../core/ui';
import { floatText, showBanner } from '../../scenes/GameHud';
import { homeCost, REGION_SIZE, REGIONS, RESIDENTS } from './data';
import type { Isle, IsleLayout } from './isle3d';
import { canFix, clearedCount, dragonStore, fixHome, residentsOf } from './store';
import { dayIndexOf } from './daily';
import { canHelp, requestsOn } from './requests';

/** 한 쪽의 섬들이 놓이는 자리. 아래 왼쪽이 그 지역의 첫 단계이고, 지그재그로 올라간다. */
export function isleLayout(height: number): IsleLayout {
  const top = 98;
  const bottom = height - 64;
  const row = (bottom - top) / (REGION_SIZE / 2);
  const spots = Array.from({ length: REGION_SIZE }, (_, i) => ({
    x: i % 2 === 0 ? 62 : GAME_WIDTH - 62,
    y: bottom - row * (Math.floor(i / 2) + 0.5) - (i % 2 === 0 ? -row * 0.12 : row * 0.12),
  }));
  return { spots, size: Math.min(94, row * 1.02), width: GAME_WIDTH, height };
}

/** 하늘섬을 열 때 먼저 보일 지역: 아직 되살아나는 모습을 못 본 섬이 있으면 그 지역, 없으면 고른 단계의 지역 */
export function firstRegion(fallback: number): number {
  const meta = dragonStore.data;
  return meta.seen < clearedCount(meta) ? Math.floor(meta.seen / REGION_SIZE) : fallback;
}

/** 하늘섬의 글과 버튼을 놓는다. 만든 것은 모두 keep에 넘긴다. */
export function buildIsle(
  scene: Phaser.Scene,
  isle: Isle,
  region: number,
  depth: number,
  keep: <T extends { destroy(): void }>(item: T) => T,
  onChange: () => void,
  onRequests: () => void,
): void {
  const { height } = scene.scale;
  const layout = isleLayout(height);
  const meta = dragonStore.data;
  const cleared = clearedCount(meta);
  // 이번에 처음 보는 섬은 잿빛으로 두었다가 하나씩 되살린다.
  const quiet = reducedMotion();
  const waiting = new Set<number>();
  const start = region * REGION_SIZE;
  const end = start + REGION_SIZE;
  for (let i = Math.max(start, meta.seen); i < Math.min(end, cleared) && !quiet; i += 1) waiting.add(i);
  isle.set(meta.homes.slice(start, end).map((home, k) => ({ revived: start + k < cleared && !waiting.has(start + k), home: home > 0 })));

  keep(
    addText(scene, GAME_WIDTH / 2, 36, REGIONS[region].name, {
      size: FONT_SIZE.large,
      color: THEME_CSS.inkDeep,
      originX: 0.5,
      stroke: THEME_CSS.white,
    }).setDepth(depth),
  );
  const summary = keep(
    addText(scene, GAME_WIDTH / 2, 66, '', { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, originX: 0.5, stroke: THEME_CSS.white }).setDepth(depth),
  );
  // 주민이 돌아오면 소개 글 자리에 그날의 부탁을 여는 버튼을 둔다.
  const today = dayIndexOf(new Date());
  const asks = keep(
    new PixelButton(scene, {
      x: GAME_WIDTH / 2 - 62,
      y: 66,
      width: 124,
      height: 22,
      label: '',
      hitPadding: 4,
      onTap: onRequests,
    }).setDepth(depth),
  );
  const bounds = new Phaser.Geom.Rectangle(0, 72, GAME_WIDTH, height - 72);

  const plots = layout.spots.map((spot, k) => {
    const i = start + k;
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
      isle.hop(k);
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
          isle.build(k);
          vibrate(20);
          const all = dragonStore.data.homes.slice(start, end).every((home) => home > 0);
          if (all) sfx.fanfare();
          else sfx.gold();
          // 옆 지역으로 넘기면 알림도 함께 사라진다.
          keep(
            showBanner(
              scene,
              height * 0.42,
              all ? `${REGIONS[region].name}이 다 살아났어요!` : `${RESIDENTS[i].name} 돌아왔어요!`,
              THEME_CSS.good,
              1500,
              depth + 4,
              20,
            ),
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
    summary.setText(folk > 0 ? '' : '집을 고치면 주민이 돌아와요');
    const list = requestsOn(now.requests, now.homes, today);
    asks.setVisible(folk > 0);
    asks.setLabel(`주민의 부탁 ${list.filter((item) => item.done).length}/${list.length}`);
    asks.setStyle(canHelp(now.requests, now.homes, now.candy, today) ? 'pink' : 'neutral');
    plots.forEach(({ label, button }, k) => {
      const i = start + k;
      const revived = i < cleared && !waiting.has(i);
      const home = now.homes[i] > 0;
      const broken = revived && !home;
      button.setVisible(broken);
      button.setEnabled(broken && canFix(now, i));
      label.setText(home ? RESIDENTS[i].name : revived ? '' : `${i + 1}단계`);
    });
  };
  draw();

  // 이 쪽에서 본 데까지만 적어서, 다음 지역의 섬은 그 쪽을 열 때 되살아난다.
  const shown = Math.min(end, cleared);
  if (shown > meta.seen && meta.seen >= start) dragonStore.update((now) => ({ ...now, seen: Math.max(now.seen, Math.min(shown, clearedCount(now))) }));
  // 화면을 닫으면 남은 차례도 함께 멈춘다.
  let order = 0;
  for (const i of waiting) {
    const delay = 0.5 + order * 0.45;
    order += 1;
    isle.revive(i - start, delay);
    const timer = scene.time.delayedCall(delay * 1000 + 500, () => {
      waiting.delete(i);
      sfx.coin();
      draw();
    });
    keep({ destroy: () => timer.remove() });
  }
}
