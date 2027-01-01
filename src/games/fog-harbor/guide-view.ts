/** 초반 길잡이의 화면: 하람의 말풍선, 눌러 볼 곳을 짚는 손가락과 둥근 빛. 할 말과 차례는 guide.ts가 정한다. */
import type Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { sfx } from '../../core/sfx';
import { addTapZone, addText, drawPanel } from '../../core/ui';
import { handTexture, spotTexture } from './art';
import { guideLine, type GuideLine, type GuideSpot } from './guide';
import { panelButton, type HarborPanels } from './panels';
import type { Village } from './rules';
import { heroTexture } from './voyage-art';

export interface GuideHost {
  village(): Village;
  /** 길잡이가 짚는 곳의 가운데와 반지름 */
  spotOf(spot: GuideSpot): { x: number; y: number; r: number };
  /** 읽고 넘긴다 */
  pass(line: GuideLine): void;
  skip(): void;
  /** 다른 것이 화면을 덮고 있어 물러나 있어야 하면 true */
  busy(): boolean;
  calm: boolean;
}

const W = GAME_WIDTH;
const CARD = { left: 8, width: W - 16, height: 58 } as const;

export class GuideView {
  private view: Phaser.GameObjects.Container | null = null;
  private hand: Phaser.GameObjects.Image | null = null;
  private ring: Phaser.GameObjects.Graphics | null = null;
  private at = { x: 0, y: 0 };
  private shown = '';
  private veil = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly panels: HarborPanels,
    private readonly host: GuideHost,
    /** 말풍선이 놓일 수 있는 맨 위와 맨 아래 */
    private readonly room: { top: number; bottom: number },
    private readonly depth: { town: number; panel: number },
  ) {}

  /** 할 말이나 짚을 곳이 달라졌으면 다시 그린다. */
  sync(): void {
    const line = this.host.busy() ? null : guideLine(this.host.village());
    const { kind, box } = this.panels;
    // 짚은 곳의 창이 열려 있으면 그 안의 단추를 이어서 짚고, 다른 창이 열려 있으면 비켜 준다.
    const mark = line?.mark ? this.panels.marks[line.mark] : undefined;
    const aimed = kind !== null && line?.spot != null && (line.spot.kind === 'plot' ? line.spot.id === kind : line.spot.name === kind);
    const hidden = !line || (kind !== null && !(aimed && mark));
    const signature = hidden ? '' : `${line.id}|${line.text}|${JSON.stringify(line.spot)}|${kind}|${mark ? `${mark.x},${mark.y}` : ''}|${box?.bottom}`;
    if (signature === this.shown) return;
    this.close();
    this.shown = signature;
    if (!hidden) this.draw(line, kind !== null && mark ? { x: mark.x + mark.width / 2, y: mark.y + mark.height / 2, wide: mark.width, tall: mark.height } : null);
  }

  close(): void {
    this.view?.destroy(true);
    this.view = null;
    this.hand = null;
    this.ring = null;
    this.shown = '';
    if (this.veil) this.scene.textures.remove(this.veil);
    this.veil = '';
  }

  private draw(line: GuideLine, mark: { x: number; y: number; wide: number; tall: number } | null): void {
    const { scene, room } = this;
    const view = scene.add.container(0, 0).setDepth(mark ? this.depth.panel : this.depth.town);
    this.view = view;
    const spot = line.spot && !mark ? this.host.spotOf(line.spot) : null;
    if (spot) {
      this.veil = spotTexture(scene, W, scene.scale.height, spot.x, spot.y, spot.r);
      view.add(scene.add.image(0, 0, this.veil).setOrigin(0, 0));
    }
    // 짚은 곳을 가리지 않는 쪽에 말풍선을 놓는다.
    const box = this.panels.box;
    let top: number | null = room.bottom - CARD.height;
    if (mark && box) top = box.bottom + 8 + CARD.height <= scene.scale.height ? box.bottom + 8 : box.top >= CARD.height + 8 ? box.top - CARD.height - 6 : null;
    else if (spot && spot.y < room.bottom && spot.y + spot.r > top) top = room.top;
    if (top !== null) this.drawCard(view, line, top);
    const target = mark ?? spot;
    if (!target) return;
    this.ring = scene.add.graphics().setPosition(target.x, target.y);
    this.ring.lineStyle(2.5, THEME.butter, 1);
    if (mark) this.ring.strokeRoundedRect(-mark.wide / 2 - 3, -mark.tall / 2 - 3, mark.wide + 6, mark.tall + 4, 13);
    else if (spot) this.ring.strokeCircle(0, 0, spot.r);
    // 손가락 끝은 그림의 왼쪽 위에 있다.
    this.at = mark ? { x: mark.x + Math.min(40, mark.wide * 0.25), y: mark.y + 6 } : { x: target.x + 8, y: target.y + (spot ? spot.r * 0.8 : 0) };
    const flip = this.at.y + 34 > scene.scale.height;
    this.hand = scene.add.image(this.at.x, this.at.y, handTexture(scene)).setOrigin(0.2, flip ? 0.95 : 0.05).setFlipY(flip);
    if (flip) this.at.y -= 10;
    view.add([this.ring, this.hand]);
    this.move(0);
  }

  private drawCard(view: Phaser.GameObjects.Container, line: GuideLine, top: number): void {
    const { scene } = this;
    const { left, width, height } = CARD;
    const back = scene.add.graphics();
    drawPanel(back, left, top, width, height - 3, { depth: 3, radius: 14 });
    const face = scene.add.image(left + 25, top + height - 7, heroTexture(scene, 'haram')).setOrigin(0.5, 0.95);
    const room = width - 58;
    const name = addText(scene, left + 50, top + 7, '하람', { size: FONT_SIZE.small, color: THEME_CSS.accent });
    // 단추가 있는 말은 자리가 좁아 세 줄이 되므로, 이름 없이 위에서부터 적는다.
    if (line.next) name.setVisible(false);
    const text = addText(scene, left + 50, top + (line.next ? 8 : 21), line.text, { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, wrapWidth: line.next ? room - 50 : room, lineSpacing: 1 });
    // 말풍선을 눌러도 아래의 섬이 눌리지 않게 한다.
    view.add([back, scene.add.zone(left, top, width, height).setOrigin(0, 0).setInteractive(), face, name, text]);
    if (line.next) {
      panelButton(scene, view, left + width - 52, top + 14, 44, 28, line.next, 'pink', () => this.host.pass(line));
      return;
    }
    const skip = addText(scene, left + width - 10, top + 7, '건너뛰기', { size: FONT_SIZE.small, color: THEME_CSS.sub, originX: 1 });
    const zone = addTapZone(scene, left + width - 62, top - 4, 62, 25, (pressed) => skip.setAlpha(pressed ? 0.5 : 1), () => {
      sfx.click();
      this.host.skip();
    });
    view.add([skip, zone]);
  }

  /** 손가락이 콕콕 짚는다. */
  move(clock: number): void {
    const beat = this.host.calm ? 0 : (Math.sin(clock * 5) + 1) / 2;
    this.hand?.setPosition(this.at.x + beat * 3, this.at.y + beat * 4);
    this.ring?.setAlpha(1 - beat * 0.45);
  }
}
