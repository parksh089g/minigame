/** 아기 용 비행대의 HUD와 준비 화면, 용 마을이 함께 쓰는 작은 그림들 */
import Phaser from 'phaser';
import { THEME } from '../../config';
import type { Kind } from './data';

export function drawBar(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number, ratio: number, color: number): void {
  g.fillStyle(THEME.shadow, 1);
  g.fillRoundedRect(x, y, width, height, height / 2);
  const filled = Phaser.Math.Clamp(ratio, 0, 1) * width;
  if (filled < 1) return;
  g.fillStyle(color, 1);
  g.fillRoundedRect(x, y, Math.max(height, filled), height, height / 2);
}

export function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, color: number): void {
  const points: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.5;
    points.push(new Phaser.Math.Vector2(x + Math.cos(angle) * r, y + Math.sin(angle) * r));
  }
  g.fillStyle(color, 1);
  g.fillPoints(points, true);
}

/** 갈래의 표: 바위는 각진 돌, 불꽃은 물방울 모양, 번개는 꺾인 줄. 색을 못 가려도 모양으로 안다. */
export function drawKindIcon(g: Phaser.GameObjects.Graphics, kind: Kind, x: number, y: number): void {
  const at = (points: ReadonlyArray<readonly [number, number]>): Phaser.Math.Vector2[] =>
    points.map(([px, py]) => new Phaser.Math.Vector2(x + px, y + py));
  if (kind === 'rock') {
    g.fillStyle(0x8f83b3, 1);
    g.fillPoints(at([[-8, 5], [-7, -3], [-2, -7], [5, -5], [8, 1], [6, 6], [-3, 7]]), true);
    g.fillStyle(0xc4bbdc, 1);
    g.fillPoints(at([[-5, -2], [-1, -5], [3, -3], [-1, 0]]), true);
  } else if (kind === 'fire') {
    g.fillStyle(0xf0603a, 1);
    g.fillCircle(x, y + 2, 6);
    g.fillPoints(at([[-6, 1], [-1, -9], [2, -4], [4, -6], [6, 1]]), true);
    g.fillStyle(0xffd95e, 1);
    g.fillCircle(x, y + 4, 3);
  } else {
    g.fillStyle(0xd99a12, 1);
    g.fillPoints(at([[3, -9], [-7, 2], [-1, 2], [-3, 9], [7, -2], [1, -2]]), true);
    g.fillStyle(0xffd23f, 1);
    g.fillPoints(at([[1, -6], [-4, 1], [1, 1], [-1, 6], [4.5, -1], [0, -1]]), true);
  }
}

/** 별사탕: 뿔이 오톨도톨한 분홍 사탕 */
export function drawCandy(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number): void {
  g.fillStyle(THEME.pinkDeep, 1);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    g.fillCircle(x + Math.cos(angle) * radius * 0.72, y + Math.sin(angle) * radius * 0.72, radius * 0.3);
  }
  g.fillStyle(THEME.pink, 1);
  g.fillCircle(x, y, radius * 0.74);
  g.fillStyle(THEME.white, 0.85);
  g.fillCircle(x - radius * 0.25, y - radius * 0.28, radius * 0.2);
}
