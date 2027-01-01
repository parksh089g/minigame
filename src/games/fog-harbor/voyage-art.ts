/** 안개 지도와 전투의 그림: 영웅, 안개 짐승, 육각 칸, 바다 바탕. art.ts의 붓으로 그려서 구워 둔다. */
import type Phaser from 'phaser';
import { box, line, oval, paint, poly, rock, type Ctx } from './art';
import type { BeastId, HeroId, SeaId } from './hero-data';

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
  // 고둥 나팔을 든 나팔수
  sora(ctx) {
    body(ctx, '#8fd6d0', '#70bdb6');
    oval(ctx, 22, 13.8, 11, 6.6, '#f0a35e');
    oval(ctx, 11.8, 21.4, 3, 6.4, '#f0a35e');
    oval(ctx, 32.2, 21.4, 3, 6.4, '#f0a35e');
    poly(ctx, [[14, 12], [22, 8.6], [30, 12], [26, 14], [18, 14]], '#ffffff', 1.4);
    oval(ctx, 22, 11.4, 1.7, 1.7, '#ffb3c4');
    eyes(ctx, 22, 22.6, 4);
    cheeks(ctx, 22, 25.8, 6.6);
    poly(ctx, [[27, 34], [40, 26], [42, 36], [34, 38]], '#ffd9c2', 3);
    oval(ctx, 39.6, 31, 3, 5.4, '#e58d8d');
    line(ctx, [[31, 34.6], [34, 30.4]], '#e8b59a', 1.3);
    line(ctx, [[34.4, 36], [37, 29]], '#e8b59a', 1.3);
    oval(ctx, 28, 35, 2.6, 2.4, SKIN);
  },
  // 앞치마를 두르고 큰 망치를 든 대장장이
  bau(ctx) {
    body(ctx, '#d98a6a', '#bf7152');
    box(ctx, 16, 29, 12, 12, 3, '#7a5a4a');
    oval(ctx, 22, 13.4, 10.6, 5.6, '#4a3f52');
    box(ctx, 11.4, 13.8, 21.2, 3.6, 1.8, '#ffcf5c');
    eyes(ctx, 22, 22.2, 4);
    line(ctx, [[15.6, 18.8], [19.6, 19.6]], '#4a3f52', 1.6);
    line(ctx, [[28.4, 18.8], [24.4, 19.6]], '#4a3f52', 1.6);
    line(ctx, [[19, 27.6], [25, 27.6]], '#c98a78', 1.2);
    line(ctx, [[7, 44], [7, 24]], '#a9795a', 2.6);
    box(ctx, 0.8, 15, 13, 10, 2.6, '#6d7296');
    box(ctx, 2, 16.2, 10.6, 3, 1.4, '#a3a9cc');
    oval(ctx, 8.6, 34, 2.8, 2.6, SKIN);
  },
  // 폭죽 통을 멘 폭죽 장인
  danbi(ctx) {
    for (const [x, color] of [[31, '#ff8fa3'], [35.4, '#ffcf5c'], [39.6, '#8fd6d0']] as const) {
      line(ctx, [[x, 36], [x, 15]], '#8d6250', 1.3);
      box(ctx, x - 1.9, 11, 3.8, 8.6, 1.4, color);
      poly(ctx, [[x - 2.2, 11], [x, 6.6], [x + 2.2, 11]], '#ffffff', 0.8);
    }
    body(ctx, '#f58ea0', '#de7288');
    oval(ctx, 22, 13.8, 10.8, 6.2, '#6a4a7a');
    oval(ctx, 13.4, 9.4, 4.4, 4.2, '#6a4a7a');
    oval(ctx, 30.6, 9.4, 4.4, 4.2, '#6a4a7a');
    box(ctx, 12.2, 14, 19.6, 3.2, 1.6, '#ffe08a');
    eyes(ctx, 22, 22.6, 4);
    cheeks(ctx, 22, 25.8, 6.6);
    oval(ctx, 28.4, 24, 1.6, 0.9, '#a08a98');
    line(ctx, [[10.6, 33], [6, 28]], '#de7288', 3.2);
    line(ctx, [[6, 28], [5, 20]], '#a9795a', 1.2);
    for (const [x, y] of [[5, 14.4], [1.8, 17], [8.2, 17], [2.8, 20.6], [7.4, 20.6]] as const) oval(ctx, x, y, 1.2, 1.2, '#ffd34f');
    oval(ctx, 5, 17.8, 2, 2, '#fff3c4');
  },
  // 별이 달린 모자를 쓰고 별자리판을 든 별지기
  mir(ctx) {
    body(ctx, '#5a6cc0', '#4655a4');
    poly(ctx, [[10.6, 16], [24, 1.6], [33.4, 16]], '#4655a4', 2.4);
    for (const [x, y, r] of [[20, 11, 1.2], [26, 9, 0.9], [23, 5.8, 0.8]] as const) oval(ctx, x, y, r, r, '#ffe9a8');
    box(ctx, 8.6, 14.6, 26.8, 3.8, 1.9, '#ffcf5c');
    oval(ctx, 13, 22, 1.8, 5, '#d9dcf2');
    oval(ctx, 31, 22, 1.8, 5, '#d9dcf2');
    eyes(ctx, 22, 22.8, 4);
    cheeks(ctx, 22, 25.8, 6.6);
    oval(ctx, 36, 34, 7, 7, '#ffcf5c');
    oval(ctx, 36, 34, 5.6, 5.6, '#33407c');
    for (const [x, y] of [[33.4, 32], [36, 35.6], [38.8, 32.6]] as const) oval(ctx, x, y, 0.9, 0.9, '#ffffff');
    line(ctx, [[33.4, 32], [36, 35.6], [38.8, 32.6]], 'rgba(255,255,255,0.6)', 0.7);
  },
};

export const heroTexture = (scene: Scene, id: HeroId): string => paint(scene, `fh-hero:${id}`, HERO_SIZE.width, HERO_SIZE.height, HERO_ART[id], 1.4);

// ───────── 안개 짐승 ─────────

/** 바다의 우두머리. 다른 짐승의 두 배쯤으로 그린다. */
export const isBoss = (id: BeastId): boolean => id === 'turtle' || id === 'queen' || id === 'drake';
export const beastSize = (id: BeastId): { width: number; height: number } => (isBoss(id) ? { width: 100, height: 72 } : { width: 46, height: 44 });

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
  // 산호 껍데기를 업은 소라게
  hermit(ctx) {
    oval(ctx, 23, 40, 16, 2.6, 'rgba(40,30,80,0.3)');
    for (const [x, tilt] of [[10, -3], [15, -1], [31, 1], [36, 3]] as const) line(ctx, [[x + 1, 31], [x + tilt, 39]], '#d0708a', 2.4);
    for (const [x, top, r] of [[14, 9, 2.8], [21, 3.6, 3], [28, 5, 2.8], [35, 11, 2.6]] as const) {
      line(ctx, [[24, 22], [x, top]], '#f58ea0', 4);
      oval(ctx, x, top, r, r, '#ffc2cc');
    }
    oval(ctx, 25, 22, 15, 11.6, '#8f6fc4');
    oval(ctx, 22, 17.6, 9, 5.4, '#b296e0');
    line(ctx, [[17, 24], [22, 19.6], [28, 21], [31, 26]], '#6f52a4', 1.7);
    oval(ctx, 18, 32, 11, 7.4, '#f0a08c');
    oval(ctx, 7, 32, 5.4, 4.8, '#f0a08c');
    poly(ctx, [[7, 32], [0.8, 29.4], [1.6, 34.6]], '#4b3a78', 0.6);
    eyes(ctx, 18, 30, 4.4, 1.7);
    line(ctx, [[16, 35.4], [18, 34.4], [20, 35.4]], EYE, 1.2);
  },
  // 번개 무늬 장어
  eel(ctx) {
    ctx.strokeStyle = '#3f7fb0';
    ctx.lineWidth = 9.4;
    ctx.beginPath();
    ctx.moveTo(41, 38);
    ctx.bezierCurveTo(24, 46, 6, 40, 15, 28);
    ctx.bezierCurveTo(21, 20, 36, 26, 30, 13);
    ctx.stroke();
    ctx.strokeStyle = '#5ea6d8';
    ctx.lineWidth = 4;
    ctx.stroke();
    for (const [x, y] of [[16, 36], [24, 24.6], [31, 38.4]] as const) poly(ctx, [[x, y - 3.4], [x - 2.4, y + 0.6], [x - 0.2, y + 0.4], [x - 1, y + 3.6], [x + 2.4, y - 0.8], [x + 0.2, y - 0.6]], '#ffe25c', 0.5);
    oval(ctx, 27, 11, 10, 8, '#3f7fb0');
    oval(ctx, 25, 7.6, 5, 2.6, '#7cc0ea');
    for (const side of [-1, 1]) {
      oval(ctx, 26 + side * 4.4, 10.4, 2.7, 2.7, '#ffe9a8');
      oval(ctx, 26 + side * 4, 10.8, 1.2, 1.8, EYE);
    }
    line(ctx, [[21.4, 15.4], [23.6, 14.2], [26, 15.4], [28.4, 14.2], [30.6, 15.4]], EYE, 1.2);
  },
  // 별무늬 가오리
  ray(ctx) {
    oval(ctx, 23, 41, 11, 2, 'rgba(40,30,80,0.25)');
    line(ctx, [[23, 28], [26, 35], [22, 41]], '#3f4a86', 2.2);
    poly(ctx, [[23, 6], [31, 12], [44, 16], [34, 25], [23, 31], [12, 25], [2, 16], [15, 12]], '#55629e', 3);
    poly(ctx, [[23, 9], [29, 14], [36, 17], [28, 22], [23, 26], [18, 22], [10, 17], [17, 14]], '#7785c4', 2);
    for (const [x, y] of [[12, 18], [34, 18], [23, 26.6]] as const) oval(ctx, x, y, 1.5, 1.5, '#d6e0ff');
    for (const side of [-1, 1]) {
      oval(ctx, 23 + side * 4.4, 14.4, 2.3, 2.3, '#ffe9a8');
      oval(ctx, 23 + side * 4, 14.8, 1.1, 1.5, EYE);
      line(ctx, [[23 + side * 7, 10.8], [23 + side * 2.6, 12.2]], '#3f4a86', 1.6);
    }
    line(ctx, [[20.8, 19.4], [23, 20.4], [25.2, 19.4]], EYE, 1.1);
  },
  // 왕관을 쓴 해파리 여왕
  queen(ctx) {
    for (const [x, sway, color] of [[20, -5, '#c79bf2'], [30, 4, '#a77de4'], [40, -4, '#c79bf2'], [50, 4, '#a77de4'], [60, -4, '#c79bf2'], [70, 4, '#a77de4'], [80, 5, '#c79bf2']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(x, 38);
      ctx.bezierCurveTo(x + sway * 2, 48, x - sway * 2, 56, x + sway, 68);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a4fc8';
    ctx.beginPath();
    ctx.ellipse(50, 38, 41, 30, 0, Math.PI, 0);
    for (let step = 0; step < 6; step += 1) {
      const right = 91 - step * 13.67;
      ctx.quadraticCurveTo(right - 6.8, 47, right - 13.67, 38);
    }
    ctx.fill();
    oval(ctx, 50, 30, 33, 17, '#9a6fe2');
    oval(ctx, 34, 19, 12, 5.6, '#c9a8fa');
    for (const [x, y, r] of [[26, 30, 2.4], [74, 30, 2.4], [66, 19, 1.8]] as const) oval(ctx, x, y, r, r, '#ffe9a8');
    poly(ctx, [[37, 11], [36, 1.6], [43, 6], [50, 0.8], [57, 6], [64, 1.6], [63, 11]], '#ffcf5c', 1.6);
    for (const [x, color] of [[43, '#ff8fa3'], [50, '#8fd6d0'], [57, '#ff8fa3']] as const) oval(ctx, x, 8.4, 1.7, 1.7, color);
    for (const side of [-1, 1]) {
      oval(ctx, 50 + side * 10, 30, 4.4, 5, '#ffffff');
      oval(ctx, 50 + side * 9.4, 31, 2.2, 3, EYE);
      line(ctx, [[50 + side * 16, 22.6], [50 + side * 7, 25]], '#5a35a0', 2);
    }
    cheeks(ctx, 50, 37, 17, '#f5a0dc');
    line(ctx, [[46, 38.6], [50, 40.4], [54, 38.6]], EYE, 1.6);
  },
  // 등에 불씨가 돋은 도마뱀
  lizard(ctx) {
    oval(ctx, 23, 41, 16, 2.4, 'rgba(40,30,80,0.3)');
    line(ctx, [[34, 33], [42, 28], [43, 19]], '#d86a4a', 5);
    poly(ctx, [[43, 20], [39.6, 13], [43, 6], [46, 13]], '#ffb347', 1);
    for (const [x, y] of [[20, 17], [27, 18], [33, 22]] as const) poly(ctx, [[x - 3.4, y + 5], [x, y - 6], [x + 3.4, y + 5]], '#ffcf5c', 1);
    for (const x of [14, 31]) line(ctx, [[x, 34], [x - 1, 40]], '#b9512f', 4.4);
    oval(ctx, 25, 29, 14, 9, '#d86a4a');
    oval(ctx, 24, 33, 10, 4.6, '#ffd2a0');
    oval(ctx, 13, 21, 10.4, 9, '#e87f5a');
    oval(ctx, 10, 16.6, 5, 2.6, '#ffb08c');
    eyes(ctx, 12, 20.4, 4.4, 1.8);
    line(ctx, [[8.6, 26], [12, 27], [15.6, 26]], '#8a3a24', 1.3);
  },
  // 재를 흩뿌리는 나방
  moth(ctx) {
    oval(ctx, 23, 41, 9, 2, 'rgba(40,30,80,0.25)');
    for (const side of [-1, 1]) {
      poly(ctx, [[23 + side * 3, 18], [23 + side * 20, 6], [23 + side * 20, 20], [23 + side * 6, 26]], '#7d6f8e', 3);
      poly(ctx, [[23 + side * 4, 25], [23 + side * 16, 25], [23 + side * 12, 36], [23 + side * 4, 31]], '#968aa6', 3);
      oval(ctx, 23 + side * 14, 15, 3.4, 3.4, '#ff9a5c');
      oval(ctx, 23 + side * 14, 15, 1.5, 1.5, '#ffe9a8');
      line(ctx, [[23 + side * 2.6, 12], [23 + side * 7, 4]], '#5d5170', 1.4);
      oval(ctx, 23 + side * 7, 4, 1.5, 1.5, '#5d5170');
    }
    oval(ctx, 23, 26, 5.4, 9.6, '#5d5170');
    for (const y of [25, 29]) line(ctx, [[19.4, y], [26.6, y]], '#ffb08c', 1.3);
    oval(ctx, 23, 16, 6.6, 6, '#6f6184');
    eyes(ctx, 23, 16, 3, 1.6);
  },
  // 용암이 갈라진 바위
  boulder(ctx) {
    oval(ctx, 23, 41, 18, 2.8, 'rgba(40,30,80,0.32)');
    poly(ctx, [[4, 32], [6, 16], [15, 6], [30, 5], [41, 15], [43, 31], [34, 40], [12, 40]], '#5d5470', 3);
    poly(ctx, [[8, 18], [16, 8.6], [28, 7.6], [22, 15]], '#8a80a2', 2);
    for (const crack of [[[34, 9], [31, 17], [37, 22], [35, 30]], [[8, 27], [13, 31], [11, 37]], [[24, 40], [27, 35], [33, 36]]] as const) {
      line(ctx, crack, '#ff7a3c', 3);
      line(ctx, crack, '#ffd36b', 1.2);
    }
    for (const side of [-1, 1]) {
      oval(ctx, 21 + side * 6.4, 23, 3.4, 3.4, '#ffd36b');
      oval(ctx, 21 + side * 6, 23.6, 1.5, 2, '#5a2a1c');
      line(ctx, [[21 + side * 11, 17], [21 + side * 3.6, 19.6]], '#3f384e', 2.4);
    }
    line(ctx, [[17, 31.6], [21, 30.4], [25, 31.6]], '#3f384e', 1.8);
  },
  // 불꽃 숨을 쉬는 큰 도롱뇽
  drake(ctx) {
    oval(ctx, 50, 67, 40, 4.6, 'rgba(40,30,80,0.32)');
    line(ctx, [[76, 54], [92, 48], [94, 32]], '#c2473a', 10);
    poly(ctx, [[94, 36], [86, 24], [93, 10], [99, 24]], '#ffb347', 1.4);
    poly(ctx, [[94, 32], [91, 24], [93.6, 17], [97, 24]], '#fff3c4', 1);
    for (const [x, y, size] of [[34, 20, 11], [48, 13, 13], [62, 17, 12], [75, 27, 10]] as const) {
      poly(ctx, [[x - size * 0.6, y + size], [x, y - size], [x + size * 0.6, y + size]], '#ff9a3c', 1.6);
      poly(ctx, [[x - size * 0.28, y + size], [x, y - size * 0.4], [x + size * 0.28, y + size]], '#ffe08a', 1);
    }
    for (const x of [24, 68]) {
      box(ctx, x, 52, 15, 15, 6, '#a63a30');
      for (const dx of [3, 7.5, 12]) oval(ctx, x + dx, 66, 2, 1.6, '#ffe9c4');
    }
    oval(ctx, 56, 44, 32, 20, '#d85a48');
    oval(ctx, 54, 55, 24, 9, '#ffc890');
    for (const [x, y, r] of [[66, 36, 4], [76, 42, 3], [62, 46, 2.6]] as const) oval(ctx, x, y, r, r * 0.8, '#ffb347');
    oval(ctx, 28, 36, 23, 18, '#e56a52');
    oval(ctx, 20, 27, 10, 4.6, '#ff9c84');
    for (const side of [-1, 1]) {
      poly(ctx, [[28 + side * 16, 24], [28 + side * 20, 10], [28 + side * 9, 20]], '#ffe9c4', 1.4);
      oval(ctx, 26 + side * 9, 34, 4.4, 4.8, '#ffe9a8');
      oval(ctx, 26 + side * 8.4, 35, 2, 3, EYE);
      line(ctx, [[26 + side * 15, 26.4], [26 + side * 5, 29.6]], '#8f2f28', 2.4);
    }
    line(ctx, [[16, 45], [22, 47], [27, 45.6], [32, 47], [38, 45]], '#8f2f28', 2);
    for (const x of [19.6, 34.6]) poly(ctx, [[x - 1.8, 46], [x, 50], [x + 1.8, 46]], '#ffffff', 0.6);
  },
};

export function beastTexture(scene: Scene, id: BeastId): string {
  const { width, height } = beastSize(id);
  return paint(scene, `fh-beast:${id}`, width, height, BEAST_ART[id], 1.4);
}

// ───────── 바탕과 칸 ─────────

/** 바다마다, 그리고 마을을 지키는 밤의 바탕빛: 위, 가운데, 아래 */
export type MistLook = SeaId | 'night';
const MIST: Readonly<Record<MistLook, readonly [string, string, string]>> = {
  1: ['#4a3f86', '#6f66b4', '#5f8fc4'],
  2: ['#5b3f86', '#9a63ac', '#4f9fae'],
  3: ['#4b3358', '#8a4e68', '#b8705c'],
  night: ['#2f2a5e', '#514a92', '#5b7a86'],
};

/** 짙은 안개 바다. 지도와 전투의 바탕이고 마을 화면을 다 덮는다. */
export function mistTexture(scene: Scene, width: number, height: number, look: MistLook = 1): string {
  return paint(scene, `fh-mist:${look}:${width}x${Math.round(height)}`, width, height, (ctx) => {
    const sea = ctx.createLinearGradient(0, 0, 0, height);
    const [high, middle, low] = MIST[look];
    sea.addColorStop(0, high);
    sea.addColorStop(0.45, middle);
    sea.addColorStop(1, low);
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
