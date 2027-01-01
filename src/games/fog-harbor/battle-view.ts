/**
 * 전투 화면. 셈은 battle.ts가 하고, 여기서는 그 일들을 그림과 소리로 보여 주고 기술 버튼을 받는다.
 * 위쪽에 안개 짐승, 아래쪽에 우리 영웅이 서고 맨 아래에 기술 버튼이 놓인다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { floatCenter } from '../../core/float';
import { vibrate } from '../../core/haptics';
import { sfx, tone } from '../../core/sfx';
import { addText } from '../../core/ui';
import { canCast, finishFight, pressSkill, stepFight, TICK, windingFoe, type Fight, type FightEvent, type Fighter } from './battle';
import { BEAST, FIGHT, HERO, type BeastId, type HeroId } from './hero-data';
import { panelButton } from './panels';
import { standing } from './art';
import { beastSize, beastTexture, fieldTexture, HERO_SIZE, heroTexture, isBoss, shieldTexture, warnTexture, type MistLook } from './voyage-art';

type Container = Phaser.GameObjects.Container;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;
type Rect = Phaser.GameObjects.Rectangle;

const W = GAME_WIDTH;
/** 한 프레임에 흘리는 가장 긴 시간(초). 느린 기기에서도 제 빠르기로 가고, 화면을 떠났다 와도 전투가 건너뛰지 않는다. */
const MAX_STEP = 1;
const BUTTON = { width: 42, height: 50, gap: 3.5 } as const;
const BAR = 30;
const barOf = (fighter: Fighter): number => (fighter.side === 'foe' && isBoss(fighter.who as BeastId) ? 64 : BAR);

interface Actor {
  fighter: Fighter;
  body: Image;
  bubble: Image;
  x: number;
  y: number;
  tall: number;
  back: Rect;
  life: Rect;
  guard: Rect;
  /** 맞거나 칠 때 잠깐 움직이는 만큼 */
  push: number;
  flash: number;
}

interface SkillButton {
  back: Phaser.GameObjects.Graphics;
  face: Image;
  shade: Rect;
  name: Text;
  shown: string;
  pop: number;
}

export interface BattleHost {
  /** 전투가 끝났다 */
  ended(won: boolean): void;
  leave(): void;
  calm: boolean;
  /** 바탕의 빛깔 */
  look: MistLook;
  /** 남은 시간 앞에 적는 말(몇 번째 물결인지) */
  title?: string;
}

export class BattleView {
  readonly view: Container;
  private actors: Actor[] = [];
  private buttons: SkillButton[] = [];
  private warn!: Image;
  private banner!: Container;
  private bannerBack!: Phaser.GameObjects.Graphics;
  private bannerText!: Text;
  private hint!: Text;
  private timer!: Text;
  private bank = 0;
  private clock = 0;
  private done = false;
  private speedSlot!: Container;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly fight: Fight,
    private readonly host: BattleHost,
    depth: number,
    public speed: 1 | 2 = 1,
  ) {
    this.view = scene.add.container(0, 0).setDepth(depth);
    this.build();
    this.sync();
  }

  destroy(): void {
    this.view.destroy(true);
  }

  // ───────── 만들기 ─────────

  private build(): void {
    const { scene, view } = this;
    const { height } = scene.scale;
    view.add(scene.add.image(0, 0, fieldTexture(scene, W, height, this.host.look)).setOrigin(0, 0).setInteractive());
    panelButton(scene, view, 8, 8, 52, 26, '물러나기', 'neutral', () => this.host.leave());
    this.timer = this.label(98, 21, '', FONT_SIZE.small, THEME_CSS.white);
    this.speedSlot = scene.add.container(0, 0);
    view.add(this.speedSlot);
    this.drawSpeed();
    panelButton(scene, view, W - 66, 8, 58, 26, '건너뛰기', 'neutral', () => this.skip());

    const top = 44;
    const bottom = height - BUTTON.height - 40;
    const span = bottom - top;
    const place = (side: Fighter['side'], row: Fighter['row'], at: number): void => {
      const list = (side === 'foe' ? this.fight.foes : this.fight.allies).filter((fighter) => fighter.row === row);
      const gap = Math.min(68, 200 / Math.max(1, list.length));
      list.forEach((fighter, index) => this.addActor(fighter, W / 2 + (index - (list.length - 1) / 2) * gap, top + span * at));
    };
    place('foe', 'back', 0.2);
    place('foe', 'front', 0.45);
    place('ally', 'front', 0.76);
    place('ally', 'back', 0.98);

    this.warn = scene.add.image(0, 0, warnTexture(scene)).setVisible(false);
    view.addAt(this.warn, 1);
    this.bannerBack = scene.add.graphics();
    this.bannerText = addText(scene, 0, 0, '', { color: THEME_CSS.white, originX: 0.5, originY: 0.5 });
    this.banner = scene.add.container(W / 2, top + span * 0.53, [this.bannerBack, this.bannerText]).setVisible(false);
    view.add(this.banner);

    this.hint = this.label(W / 2, height - BUTTON.height - 18, '', FONT_SIZE.small, THEME_CSS.white);
    const { allies } = this.fight;
    const total = allies.length * BUTTON.width + (allies.length - 1) * BUTTON.gap;
    allies.forEach((fighter, index) => this.addButton(fighter, index, (W - total) / 2 + index * (BUTTON.width + BUTTON.gap), height - BUTTON.height - 8));
  }

  private label(x: number, y: number, content: string, size: number, color: string): Text {
    const text = addText(this.scene, x, y, content, { size, color, originX: 0.5, originY: 0.5 });
    this.view.add(text);
    return text;
  }

  private drawSpeed(): void {
    this.speedSlot.removeAll(true);
    panelButton(this.scene, this.speedSlot, W - 104, 8, 34, 26, `${this.speed}배`, this.speed === 2 ? 'yellow' : 'neutral', () => {
      this.speed = this.speed === 1 ? 2 : 1;
      this.drawSpeed();
    });
  }

  private addActor(fighter: Fighter, x: number, foot: number): void {
    const { scene, view } = this;
    const ally = fighter.side === 'ally';
    const texture = ally ? heroTexture(scene, fighter.who as HeroId) : beastTexture(scene, fighter.who as BeastId);
    const size = ally ? HERO_SIZE : beastSize(fighter.who as BeastId);
    const body = scene.add.image(x, foot, texture).setOrigin(0.5, standing(size));
    const bubble = scene.add.image(x, foot - size.height * 0.45, shieldTexture(scene)).setDisplaySize(size.width + 4, size.height + 4).setVisible(false);
    const width = barOf(fighter);
    const y = foot + 5;
    const back = scene.add.rectangle(x - width / 2 - 1, y - 1, width + 2, 6, THEME.inkDeep, 0.75).setOrigin(0, 0);
    const life = scene.add.rectangle(x - width / 2, y, width, 4, ally ? 0x6fdc9c : 0xff8a9c).setOrigin(0, 0);
    const guard = scene.add.rectangle(x - width / 2, y, 0, 4, 0xd6f2ff).setOrigin(0, 0);
    view.add([body, bubble, back, life, guard]);
    this.actors.push({ fighter, body, bubble, x, y: foot, tall: size.height, back, life, guard, push: 0, flash: 0 });
  }

  private addButton(fighter: Fighter, index: number, x: number, y: number): void {
    const { scene, view } = this;
    const id = fighter.who as HeroId;
    const back = scene.add.graphics().setPosition(x + BUTTON.width / 2, y + BUTTON.height / 2);
    const face = scene.add.image(x + BUTTON.width / 2, y + 19, heroTexture(scene, id)).setDisplaySize(32, 36);
    const shade = scene.add.rectangle(x + 2, y + 2, BUTTON.width - 4, 0, THEME.inkDeep, 0.5).setOrigin(0, 0);
    const name = addText(scene, x + BUTTON.width / 2, y + 42, HERO[id].skill.name, { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, originX: 0.5, originY: 0.5 });
    name.setScale(Math.min(1, (BUTTON.width - 5) / name.width));
    const zone = scene.add.zone(x - 1, y - 6, BUTTON.width + 2, BUTTON.height + 14).setOrigin(0, 0).setInteractive();
    // 큰 공격을 끊는 일은 때를 다투므로 손을 뗄 때가 아니라 대는 순간에 쓴다.
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.press(index));
    view.add([back, face, shade, name, zone]);
    this.buttons.push({ back, face, shade, name, shown: '', pop: 0 });
  }

  // ───────── 누르기 ─────────

  private press(index: number): void {
    if (this.done) return;
    if (!canCast(this.fight, index)) {
      sfx.miss();
      return;
    }
    vibrate(14);
    this.buttons[index].pop = 1;
    this.play(pressSkill(this.fight, index));
    this.sync();
  }

  private skip(): void {
    if (this.done) return;
    finishFight(this.fight);
    this.sync();
    this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.banner.setVisible(false);
    this.warn.setVisible(false);
    this.host.ended(this.fight.over === 'won');
  }

  // ───────── 흐르기 ─────────

  update(dt: number): void {
    if (this.done) return;
    const step = Math.min(dt, MAX_STEP);
    this.clock += step;
    this.bank += step * this.speed;
    while (this.bank >= TICK && !this.fight.over) {
      this.bank -= TICK;
      this.play(stepFight(this.fight));
    }
    for (const actor of this.actors) {
      actor.push *= Math.exp(-step * 9);
      actor.flash = Math.max(0, actor.flash - step);
    }
    for (const button of this.buttons) button.pop = Math.max(0, button.pop - step * 5);
    this.sync();
    if (this.fight.over) this.finish();
  }

  private actorOf(fighter: Fighter): Actor | undefined {
    return this.actors.find((actor) => actor.fighter === fighter);
  }

  private play(events: readonly FightEvent[]): void {
    let hits = 0;
    for (const event of events) {
      if (event.kind === 'hit') {
        const to = this.actorOf(event.to);
        const from = this.actorOf(event.from);
        if (from) from.push = event.from.side === 'ally' ? -7 : 7;
        if (!to) continue;
        to.flash = 0.12;
        this.float(to.x, to.y - to.tall * 0.55, String(Math.max(1, Math.round(event.amount))), event.heavy ? '#ffe08a' : THEME_CSS.white, event.heavy);
        hits += event.heavy ? 2 : 1;
      } else if (event.kind === 'heal') {
        const to = this.actorOf(event.to);
        if (to) this.float(to.x, to.y - to.tall * 0.7, `+${Math.max(1, Math.round(event.amount))}`, '#a8f0c0', false);
      } else if (event.kind === 'skill') {
        const from = this.actorOf(event.from);
        const { skill } = HERO[event.from.who as HeroId];
        if (from) this.float(from.x, from.y - from.tall, event.byHand ? `${skill.name}!` : skill.name, event.byHand ? '#ffe08a' : '#d9e6ff', event.byHand, 900);
        tone(event.byHand ? 784 : 587, 0.1, { type: 'triangle', slideTo: event.byHand ? 1175 : 740, volume: 0.32 });
      } else if (event.kind === 'wind') {
        tone(233, 0.28, { type: 'sawtooth', slideTo: 330, volume: 0.24 });
      } else if (event.kind === 'broken') {
        sfx.gold();
        vibrate([16, 30, 16]);
        const from = this.actorOf(event.from);
        if (from) this.float(from.x, from.y - from.tall, '끊었다!', '#ffe08a', true, 1000);
      } else if (event.kind === 'big') {
        sfx.bump();
        if (!this.host.calm) this.scene.cameras.main.shake(180, 0.006);
      } else if (event.kind === 'rise') {
        sfx.gold();
        const who = this.actorOf(event.who);
        if (who) this.float(who.x, who.y - who.tall, '일어섰어요!', '#a8f0c0', true, 1000);
      } else if (event.kind === 'down') {
        sfx.expire();
      }
    }
    if (hits > 0) tone(hits > 1 ? 196 : 262, 0.04, { type: 'triangle', volume: hits > 1 ? 0.3 : 0.14 });
  }

  private float(x: number, y: number, label: string, color: string, big: boolean, life = 650): void {
    const { scene } = this;
    const text = addText(scene, x, y, label, { size: big ? FONT_SIZE.normal + 2 : FONT_SIZE.normal, color, originX: 0.5, originY: 1, stroke: THEME_CSS.inkDeep });
    text.setX(Math.round(floatCenter(x + (Math.random() - 0.5) * 12, text.width, 4, W - 4)));
    this.view.add(text);
    // 큰 공격을 알리는 띠는 떠오르는 숫자에 가리지 않는다.
    this.view.moveTo(text, this.view.getIndex(this.banner));
    scene.tweens.add({ targets: text, y: y - 16, duration: life, ease: 'Quad.Out' });
    scene.tweens.add({ targets: text, alpha: 0, delay: life * 0.6, duration: life * 0.4, onComplete: () => text.destroy() });
  }

  // ───────── 그림 맞추기 ─────────

  private sync(): void {
    const { fight } = this;
    const left = `${Math.max(0, Math.ceil(FIGHT.limit - fight.time))}초`;
    this.timer.setText(this.host.title ? `${this.host.title}, ${left}` : left);
    this.timer.setScale(Math.min(1, 68 / this.timer.width));
    const winding = windingFoe(fight);
    for (const actor of this.actors) {
      const { fighter, body } = actor;
      const alive = fighter.hp > 0;
      const bob = this.host.calm || !alive || fighter.stun > 0 ? 0 : Math.sin(this.clock * 4 + actor.x) * 1.2;
      const shiver = fighter === winding && !this.host.calm ? Math.sin(this.clock * 46) * 1.4 : 0;
      body.setPosition(actor.x + shiver, actor.y + bob + actor.push);
      body.setAlpha(alive ? 1 : 0.22);
      body.setTint(actor.flash > 0 ? 0xffb8c0 : fighter.stun > 0 ? 0xb8c4ff : fighter === winding ? 0xffc0c8 : 0xffffff);
      actor.bubble.setVisible(alive && fighter.shield > 0);
      const width = barOf(fighter);
      const share = Math.max(0, fighter.hp / fighter.most);
      actor.life.setSize(width * share, 4);
      actor.guard.setSize(width * Math.min(1, fighter.shield / fighter.most), 4);
      for (const part of [actor.back, actor.life, actor.guard]) part.setVisible(alive);
    }
    this.syncWarning(winding);
    this.buttons.forEach((button, index) => this.syncButton(button, index, winding !== undefined));
  }

  private syncWarning(winding: Fighter | undefined): void {
    const actor = winding ? this.actorOf(winding) : undefined;
    this.warn.setVisible(actor !== undefined);
    this.banner.setVisible(actor !== undefined);
    const anyReady = this.fight.allies.some((_, index) => canCast(this.fight, index));
    if (!actor || !winding?.big) {
      this.hint.setText(anyReady ? '반짝이는 기술을 직접 누르면 더 세요' : '기술이 차면 저절로도 써요');
      return;
    }
    const wide = isBoss(winding.who as BeastId) ? 116 : 62;
    this.warn.setPosition(actor.x, actor.y - 1).setDisplaySize(wide, wide * 0.44);
    const { move, wind } = winding.big;
    this.bannerText.setText(`${BEAST[winding.who as BeastId].name}의 ${move.name}!`);
    const width = Math.max(120, this.bannerText.width + 24);
    this.bannerBack.clear();
    this.bannerBack.fillStyle(THEME.inkDeep, 0.85).fillRoundedRect(-width / 2, -12, width, 24, 12);
    this.bannerBack.fillStyle(0xe05570, 1).fillRoundedRect(-width / 2, -12, Math.max(24, (width * wind) / move.wind), 24, 12);
    this.hint.setText(anyReady ? '지금 기술을 누르면 끊을 수 있어요!' : '기술이 차기를 기다려요');
  }

  private syncButton(button: SkillButton, index: number, winding: boolean): void {
    const fighter = this.fight.allies[index];
    const { skill } = fighter;
    if (!skill) return;
    const alive = fighter.hp > 0;
    const ready = canCast(this.fight, index);
    const left = alive ? skill.left / skill.cool : 1;
    button.shade.setSize(BUTTON.width - 4, (BUTTON.height - 7) * Math.min(1, left));
    const pulse = ready && !this.host.calm ? 1 + Math.sin(this.clock * 9) * 0.02 : 1;
    button.back.setScale(pulse + button.pop * 0.08);
    button.face.setAlpha(alive ? 1 : 0.35);
    const shown = `${alive}|${ready}|${ready && winding}`;
    if (shown === button.shown) return;
    if (ready && button.shown !== '' && !button.shown.startsWith('true|true')) sfx.tick();
    button.shown = shown;
    const halfW = BUTTON.width / 2;
    const halfH = BUTTON.height / 2;
    button.back.clear();
    if (ready) button.back.fillStyle(winding ? 0xff6b7f : THEME.butter, 1).fillRoundedRect(-halfW - 2.5, -halfH - 2.5, BUTTON.width + 5, BUTTON.height + 5, 12);
    button.back.fillStyle(ready ? THEME.butterDeep : THEME.shadow, 1).fillRoundedRect(-halfW, -halfH, BUTTON.width, BUTTON.height, 10);
    button.back.fillStyle(ready ? THEME.butterSoft : THEME.card, 1).fillRoundedRect(-halfW, -halfH, BUTTON.width, BUTTON.height - 3, 10);
  }
}
