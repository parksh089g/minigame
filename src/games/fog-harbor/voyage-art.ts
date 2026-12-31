/** 안개 지도와 전투의 그림: 영웅 여섯, 안개 짐승 여섯, 육각 칸, 바다 바탕. art.ts의 붓으로 그려서 구워 둔다. */
import type Phaser from 'phaser';
import { box, line, oval, paint, poly, rock, type Ctx } from './art';
import type { BeastId, HeroId } from './hero-data';

type Scene = Phaser.Scene;

const EYE = '#4a3545';
const SKIN = '#ffe3cd';

function eyes(ctx: Ctx, x: number, y: number, gap: number, size = 1.3): void {
  for (const side of [-1, 1]) {
    oval(ctx, x + side * gap, y, size, size * 1.3, EYE);
    oval(ctx, x + side * gap + size * 0.35, y - size * 0.5, size * 0.4, size * 0.4, '#ffffff');
  }
}

function cheeks(ctx: Ctx, x: number, y: number, gap: number, color = '#ffb3b3'): void {
  for (const side of [-1, 1]) oval(ctx, x + side * gap, y, 1.8, 1.1, color);
}

// ───────── 영웅 ─────────

export const HERO_SIZE = { width: 44, height: 50 } as const;

/** 몸통과 얼굴. 발끝이 (22, 47)에 온다. */
function body(ctx: Ctx, coat: string, coatDark: string): void {
  oval(ctx, 22, 47, 12, 2.6, 'rgba(50,40,90,0.28)');
  box(ctx, 16, 39, 4.8, 8, 2, '#6d5566');
  box(ctx, 23.4, 39, 4.8, 8, 2, '#6d5566');
  box(ctx, 12.5, 26, 19, 16, 6.5, coat);
  box(ctx, 12.5, 37, 19, 5, 3, coatDark);
  oval(ctx, 22, 21, 10.5, 9.8, SKIN);
}

const HERO_ART: Readonly<Record<HeroId, (ctx: Ctx) => void>> = {
  // 노란 비옷에 등불을 든 등대지기
  haram(ctx) {
    body(ctx, '#ffcf5c', '#e8b140');
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 44, 18);
    ctx.clip();
    oval(ctx, 22, 19, 12, 11.6, '#ffcf5c');
    ctx.restore();
    box(ctx, 9.5, 15.5, 25, 3.4, 1.7, '#e8b140');
    eyes(ctx, 22, 22.5, 4);
    cheeks(ctx, 22, 25.6, 6.6);
    line(ctx, [[31, 31], [36.5, 28]], '#e8b140', 3.4);
    line(ctx, [[36.5, 27], [36.5, 30]], '#7a6aa8', 1.2);
    box(ctx, 32.8, 30, 7.6, 9, 2, '#7a6aa8');
    box(ctx, 34, 31.4, 5.2, 6.2, 1.4, '#fff3c4');
    oval(ctx, 36.6, 34.5, 1.7, 2.1, '#ffb93c');
  },
  // 돌 방패를 든 석공
  maru(ctx) {
    body(ctx, '#a99bdc', '#8f80c6');
    oval(ctx, 22, 13.6, 10.4, 5.4, '#7a5a4a');
    oval(ctx, 13, 17, 2.6, 4, '#7a5a4a');
    oval(ctx, 31, 17, 2.6, 4, '#7a5a4a');
    box(ctx, 11.4, 14.6, 21.2, 3.2, 1.6, '#f58ea0');
    eyes(ctx, 22, 22.5, 4);
    cheeks(ctx, 22, 25.6, 6.6);
    line(ctx, [[19.4, 27.4], [24.6, 27.4]], '#c98a78', 1.2);
    poly(ctx, [[3, 28], [9, 24], [16, 27], [17, 38], [10, 44], [3, 39]], '#a8adc4', 2);
    poly(ctx, [[5, 29], [9, 26.4], [13.6, 28.6], [10, 34]], '#d5daea', 1);
  },
  // 붉은 두건을 두른 작살꾼
  nari(ctx) {
    body(ctx, '#7fb4e6', '#649bd0');
    oval(ctx, 22, 13.8, 10.6, 5.8, '#ef6f83');
    box(ctx, 11.4, 14, 21.2, 3.6, 1.8, '#d85a72');
    poly(ctx, [[11.5, 15], [5.5, 13], [8, 19]], '#ef6f83', 1.4);
    oval(ctx, 30.6, 19.6, 1.8, 3.4, '#5c4038');
    eyes(ctx, 22, 22.5, 4);
    cheeks(ctx, 22, 25.6, 6.6);
    line(ctx, [[36, 45], [36, 13]], '#a9795a', 2);
    poly(ctx, [[36, 5], [39.4, 13.6], [32.6, 13.6]], '#8f9bc8', 1.2);
    poly(ctx, [[36, 7], [37.4, 12.6], [36, 12.6]], '#dfe5fa', 0.6);
    oval(ctx, 35, 32, 2.6, 2.4, SKIN);
  },
  // 통나무 방패를 든 나무꾼
  dodam(ctx) {
    body(ctx, '#86cfa6', '#6ab88c');
    oval(ctx, 22, 13.4, 10.8, 6.6, '#4f9a72');
    oval(ctx, 22, 6.6, 2.6, 2.6, '#fff3cf');
    box(ctx, 11, 14, 22, 4, 2, '#fff3cf');
    eyes(ctx, 22, 22.3, 4);
    oval(ctx, 22, 28.4, 7, 3.8, '#c98a5c');
    oval(ctx, 22, 26.4, 1.8, 1, '#e8a78e');
    oval(ctx, 9.6, 34, 9, 9.6, '#a9795a');
    oval(ctx, 9.6, 34, 7.2, 7.8, '#f2d3a8');
    ctx.strokeStyle = '#d0a474';
    ctx.lineWidth = 1;
    for (const reach of [5, 2.6]) {
      ctx.beginPath();
      ctx.ellipse(9.6, 34, reach, reach * 1.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  },
  // 물안경을 올려 쓴 잠수부
  yeoul(ctx) {
    body(ctx, '#4fb0b8', '#3b969e');
    oval(ctx, 22, 14.4, 10.8, 6.6, '#3b5f9e');
    oval(ctx, 12.6, 21, 2.4, 6, '#3b5f9e');
    oval(ctx, 31.4, 21, 2.4, 6, '#3b5f9e');
    box(ctx, 12.4, 11.6, 19.2, 6, 3, '#ffcf5c');
    oval(ctx, 17.6, 14.6, 3.5, 2.2, '#c9efff');
    oval(ctx, 26.4, 14.6, 3.5, 2.2, '#c9efff');
    eyes(ctx, 22, 22.6, 4);
    cheeks(ctx, 22, 25.6, 6.6);
    line(ctx, [[36.4, 45], [36.4, 17]], '#7f8bb8', 2);
    for (const x of [32.6, 36.4, 40.2]) line(ctx, [[x, 17], [x, 10.6]], '#9fd8ec', 1.8);
    line(ctx, [[32.6, 17], [40.2, 17]], '#9fd8ec', 1.8);
    oval(ctx, 35.4, 32, 2.6, 2.4, SKIN);
  },
  // 잎사귀 두건에 반딧불 병을 든 약초꾼
  chorong(ctx) {
    body(ctx, '#ffd3dc', '#f2b3c2');
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 44, 18.4);
    ctx.clip();
    oval(ctx, 22, 20, 12, 11.4, '#a5d86e');
    ctx.restore();
    poly(ctx, [[22, 9.6], [26, 2], [31, 5.4]], '#7dbb52', 1.6);
    line(ctx, [[22, 10], [28.6, 4.8]], '#cdef9f', 1);
    oval(ctx, 16, 17.6, 4.6, 2.2, '#b9794e');
    oval(ctx, 27, 17.6, 5.4, 2.2, '#b9794e');
    eyes(ctx, 22, 22.8, 4);
    cheeks(ctx, 22, 25.8, 6.6);
    box(ctx, 32, 28.6, 9, 11, 3, 'rgba(214,244,255,0.95)');
    box(ctx, 33, 26.6, 7, 2.8, 1.2, '#a9795a');
    for (const [x, y] of [[34.6, 32], [38, 34.4], [35.4, 37]] as const) {
      oval(ctx, x, y, 1.6, 1.6, '#e6f58a');
      oval(ctx, x, y, 0.8, 0.8, '#b4d83c');
    }
  },
};

export const heroTexture = (scene: Scene, id: HeroId): string => paint(scene, `fh-hero:${id}`, HERO_SIZE.width, HERO_SIZE.height, HERO_ART[id], 1.4);

// ───────── 안개 짐승 ─────────

export const beastSize = (id: BeastId): { width: number; height: number } => (id === 'turtle' ? { width: 100, height: 72 } : { width: 46, height: 44 });

const BEAST_ART: Readonly<Record<BeastId, (ctx: Ctx) => void>> = {
  crab(ctx) {
    oval(ctx, 23, 40, 15, 2.6, 'rgba(40,30,80,0.3)');
    for (const side of [-1, 1]) {
      for (const [dx, dy] of [[13, 36], [16, 32], [17, 27]] as const) line(ctx, [[23 + side * 9, 29], [23 + side * dx, dy]], '#8a5fb0', 2.4);
      line(ctx, [[23 + side * 10, 24], [23 + side * 16, 17]], '#8a5fb0', 3);
      oval(ctx, 23 + side * 17, 13, 5.4, 6, '#b07fd4');
      poly(ctx, [[23 + side * 17, 13], [23 + side * 15, 5], [23 + side * 20, 5.6]], '#4b3a78', 0.6);
      line(ctx, [[23 + side * 4, 20], [23 + side * 4.6, 13]], '#8a5fb0', 1.8);
      oval(ctx, 23 + side * 4.6, 12, 2.9, 2.9, '#ffffff');
      oval(ctx, 23 + side * 4.2, 12.4, 1.4, 1.7, EYE);
    }
    oval(ctx, 23, 28, 13, 10, '#b07fd4');
    oval(ctx, 20, 24, 6.5, 3.4, '#cba3e8');
    line(ctx, [[19, 31.4], [21, 30], [23, 31.4], [25, 30], [27, 31.4]], EYE, 1.2);
  },
  jelly(ctx) {
    for (const [x, sway] of [[14, -2], [20, 2], [26, -2], [32, 2]] as const) {
      ctx.strokeStyle = '#b9a6f2';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.quadraticCurveTo(x + sway * 2, 31, x - sway, 40);
      ctx.stroke();
    }
    ctx.fillStyle = '#8f78e0';
    ctx.beginPath();
    ctx.arc(23, 21, 15, Math.PI, 0);
    ctx.quadraticCurveTo(38, 28, 33, 26);
    ctx.quadraticCurveTo(28, 30, 23, 26);
    ctx.quadraticCurveTo(18, 30, 13, 26);
    ctx.quadraticCurveTo(8, 28, 8, 21);
    ctx.fill();
    oval(ctx, 17, 12.4, 5, 3, '#b9a6f2');
    eyes(ctx, 23, 20, 5, 1.6);
    cheeks(ctx, 23, 23.6, 8.4, '#f0a8dc');
  },
  gull(ctx) {
    oval(ctx, 23, 41, 9, 2, 'rgba(40,30,80,0.25)');
    poly(ctx, [[17, 21], [2, 9], [6, 21], [15, 29]], '#4b4a80', 2);
    poly(ctx, [[29, 21], [44, 9], [40, 21], [31, 29]], '#4b4a80', 2);
    oval(ctx, 23, 25, 9, 10.4, '#6a69a8');
    oval(ctx, 23, 29, 5.6, 5.8, '#a9a8da');
    for (const side of [-1, 1]) {
      oval(ctx, 23 + side * 3.4, 19.4, 2.4, 2.6, '#ffe9a8');
      oval(ctx, 23 + side * 3, 19.8, 1.1, 1.5, EYE);
      line(ctx, [[23 + side * 6, 15.4], [23 + side * 2, 17]], '#35346a', 1.6);
    }
    poly(ctx, [[20.6, 22], [25.4, 22], [23, 26.4]], '#ffb347', 1);
  },
  puffer(ctx) {
    oval(ctx, 23, 41, 13, 2.4, 'rgba(40,30,80,0.3)');
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      poly(ctx, [[23 + c * 18.5, 24 + s * 16.5], [23 + c * 13 - s * 3, 24 + s * 12 + c * 3], [23 + c * 13 + s * 3, 24 + s * 12 - c * 3]], '#7a5fc0', 0.8);
    }
    oval(ctx, 23, 24, 14.6, 13, '#c58fe0');
    oval(ctx, 23, 30, 10, 6.4, '#f3e2fb');
    eyes(ctx, 23, 21, 6.4, 2);
    oval(ctx, 23, 26.4, 2.4, 1.9, '#8a4f94');
    cheeks(ctx, 23, 25.6, 10, '#ff9fc0');
  },
  squid(ctx) {
    for (const [x, reach] of [[12, 38], [17, 41], [23, 42], [29, 41], [34, 38]] as const) line(ctx, [[23 + (x - 23) * 0.6, 28], [x, reach]], '#4f6ab8', 3);
    poly(ctx, [[23, 1.6], [34, 12], [31, 27], [15, 27], [12, 12]], '#6d8ad8', 4);
    poly(ctx, [[12, 12], [5, 16], [13, 18]], '#4f6ab8', 2);
    poly(ctx, [[34, 12], [41, 16], [33, 18]], '#4f6ab8', 2);
    oval(ctx, 18.6, 10.6, 3, 4, '#a5baf2');
    for (const side of [-1, 1]) {
      oval(ctx, 23 + side * 4.8, 21, 3.6, 3.8, '#ffffff');
      oval(ctx, 23 + side * 4.2, 21.6, 1.8, 2.2, EYE);
    }
    oval(ctx, 23, 27.6, 1.8, 1.4, '#33405e');
  },
  turtle(ctx) {
    oval(ctx, 50, 66, 40, 5, 'rgba(40,30,80,0.32)');
    for (const [x, y] of [[22, 58], [76, 58], [34, 62], [66, 62]] as const) oval(ctx, x, y, 9, 6.6, '#6f9d9c');
    oval(ctx, 50, 38, 38, 27, '#5a4a94');
    oval(ctx, 50, 35, 36, 25, '#7f6cc4');
    for (const [x, y, r] of [[50, 24, 9], [31, 33, 8], [69, 33, 8], [41, 46, 7], [60, 46, 7]] as const) {
      oval(ctx, x, y, r, r * 0.8, '#5a4a94');
      oval(ctx, x - 1, y - 1.4, r * 0.76, r * 0.56, '#a393e2');
    }
    rock(ctx, 70, 16, 7);
    oval(ctx, 33, 14, 5, 4.4, '#5da97b');
    oval(ctx, 28, 17, 4, 3.4, '#80c692');
    oval(ctx, 50, 56, 16, 12.6, '#8fbfbd');
    oval(ctx, 45, 50.6, 5, 2.6, '#b8dcd9');
    for (const side of [-1, 1]) {
      oval(ctx, 50 + side * 6.4, 55, 3, 3.4, '#ffe9a8');
      oval(ctx, 50 + side * 6, 55.6, 1.5, 2, EYE);
      line(ctx, [[50 + side * 11, 49.6], [50 + side * 4, 51.6]], '#4d7473', 2);
    }
    line(ctx, [[45, 62], [50, 63.6], [55, 62]], '#4d7473', 1.6);
  },
};

export function beastTexture(scene: Scene, id: BeastId): string {
  const { width, height } = beastSize(id);
  return paint(scene, `fh-beast:${id}`, width, height, BEAST_ART[id], 1.4);
}

// ───────── 바탕과 칸 ─────────

/** 짙은 안개 바다. 지도와 전투의 바탕이고 마을 화면을 다 덮는다. */
export function mistTexture(scene: Scene, width: number, height: number): string {
  return paint(scene, `fh-mist:${width}x${Math.round(height)}`, width, height, (ctx) => {
    const sea = ctx.createLinearGradient(0, 0, 0, height);
    sea.addColorStop(0, '#4a3f86');
    sea.addColorStop(0.45, '#6f66b4');
    sea.addColorStop(1, '#5f8fc4');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, width, height);
    for (let index = 0; index < 60; index += 1) {
      // 어느 화면 크기에서도 물결이 줄지어 서지 않게 고르게 흩는다.
      const x = ((index * 0.75488) % 1) * width;
      const y = 30 + ((index * 0.56984) % 1) * (height - 36);
      line(ctx, [[x, y], [x + 5 + (index % 4) * 2, y]], 'rgba(255,255,255,0.14)', 1.2);
    }
    for (let index = 0; index < 9; index += 1) {
      const x = (index * 87) % width;
      const y = (index * 53) % (height * 0.5);
      const puff = ctx.createRadialGradient(x, y, 4, x, y, 70);
      puff.addColorStop(0, 'rgba(190,176,240,0.2)');
      puff.addColorStop(1, 'rgba(190,176,240,0)');
      ctx.fillStyle = puff;
      ctx.fillRect(x - 70, y - 70, 140, 140);
    }
  });
}

export type HexLook = 'home' | 'cleared' | 'open' | 'dim' | 'far';

const HEX: Readonly<Record<HexLook, { edge: string; face: string; light: string }>> = {
  home: { edge: '#e8b140', face: '#fff3cf', light: '#fffaf0' },
  cleared: { edge: '#5d9fd0', face: '#a5dcf0', light: '#c9efff' },
  open: { edge: '#ffcf5c', face: '#cfc3f6', light: '#e6defc' },
  dim: { edge: '#6a5fa8', face: '#8a7dc6', light: '#9c90d4' },
  far: { edge: '#51468a', face: '#63579f', light: '#6d61aa' },
};

/** 꼭짓점이 위로 선 육각 칸. radius는 가운데에서 꼭짓점까지다. */
export function hexTexture(scene: Scene, look: HexLook, radius: number): string {
  const size = Math.ceil(radius * 2 + 4);
  return paint(scene, `fh-hex:${look}:${radius}`, size, size, (ctx) => {
    const hex = (reach: number, dy: number): [number, number][] =>
      Array.from({ length: 6 }, (_, index) => {
        const angle = (index * Math.PI) / 3 - Math.PI / 2;
        return [size / 2 + Math.cos(angle) * reach, size / 2 + dy + Math.sin(angle) * reach];
      });
    const { edge, face, light } = HEX[look];
    poly(ctx, hex(radius - 2.4, 1), edge, 3);
    poly(ctx, hex(radius - 5, 0), face, 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, size, size * 0.42);
    ctx.clip();
    poly(ctx, hex(radius - 6.6, 0), light, 2);
    ctx.restore();
    if (look !== 'far' && look !== 'dim') return;
    for (const [x, y, r] of [[0.34, 0.5, 0.17], [0.55, 0.42, 0.2], [0.7, 0.56, 0.15], [0.48, 0.62, 0.17]] as const) {
      oval(ctx, size * x, size * y, size * r, size * r * 0.7, look === 'far' ? 'rgba(122,110,184,0.55)' : 'rgba(166,154,220,0.5)');
    }
  });
}

/** 힘을 모으는 적의 발밑에 깔리는 붉은 테 */
export function warnTexture(scene: Scene): string {
  return paint(scene, 'fh-warn', 72, 34, (ctx) => {
    oval(ctx, 36, 17, 34, 15, 'rgba(255,90,110,0.32)');
    ctx.strokeStyle = '#ff6b7f';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.ellipse(36, 17, 33, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** 보호막 */
export function shieldTexture(scene: Scene): string {
  return paint(scene, 'fh-shield', 48, 52, (ctx) => {
    oval(ctx, 24, 26, 22, 24, 'rgba(150,220,255,0.28)');
    ctx.strokeStyle = 'rgba(220,246,255,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(24, 26, 22, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    oval(ctx, 15, 14, 4, 6, 'rgba(255,255,255,0.5)');
  });
}
