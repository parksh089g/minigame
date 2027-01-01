/**
 * 마을을 덮고 뜨는 탐험 화면: 안개 지도, 영웅, 전투. 규칙은 voyage.ts와 heroes.ts에, 전투 화면은 battle-view.ts에 있다.
 * 화면을 다 덮지만 같은 씬 안이라서, 그동안에도 마을의 시간과 저장은 그대로 이어진다.
 */
import type Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { sfx } from '../../core/sfx';
import { addTapZone, addText, drawPanel } from '../../core/ui';
import { iconTexture, lightTexture, type FogIcon } from './art';
import { startFight, type Fight } from './battle';
import { BattleView } from './battle-view';
import { BUILDING, RESOURCES, RESOURCE_NAME, type Cost } from './data';
import { BEAST, bossOf, FIGHT, GEAR, GEAR_TOP, GEARS, HERO, HEROES, HUNT, RELIC, RELIC_TOP, RELICS, ROLE, SEAS, TILES, TOOL_NAME, TOP_STAR, type GearId, type HeroId, type RelicId, type Reward, type SeaId, type TileDef } from './hero-data';
import { canStar, farthestSea, huntsLeft, levelCap, levelCost, raiseStar, starCost, toggleParty, townSkill } from './heroes';
import { beginNight, finishAgain, finishWave, heldSoFar, holdNow, missedNight, WAVES, waveSetup, type NightReport } from './night';
import { panelButton } from './panels';
import { formatAmount, lacking, type Village } from './rules';
import { beastSize, beastTexture, HERO_SIZE, heroTexture, hexTexture, seaTexture, type HexLook, type MistLook } from './voyage-art';
import { canForge, clearTile, forge, forgeBlock, gearCost, huntHero, huntOf, isFight, nextTile, raiseRelic, relicCost, relicText, setupFor, strengthOf, teamPower, tileOf, tileState, train, trainBlock, winHunt } from './voyage';

type Container = Phaser.GameObjects.Container;
type Text = Phaser.GameObjects.Text;

export type VoyageKind = 'map' | 'heroes' | 'relics' | 'battle';

/** 화면 크기가 바뀌어 다시 만들 때 이어받는 것 */
export interface VoyageStart {
  kind: VoyageKind;
  picked: string | null;
  battle: { fight: Fight; target: string; speed: 1 | 2 } | null;
}

export interface VoyageHost {
  village(): Village;
  /** 마을이 바뀌었으니 저장하고 화면을 맞춘다. */
  changed(): void;
  /** 전투가 시작되거나 끝났다(음악을 바꾼다) */
  battling(on: boolean): void;
  /** 직접 지키던 밤이 끝났다. 탐험 화면은 이미 닫혀 있다. */
  dawn(report: NightReport): void;
  calm: boolean;
}

const W = GAME_WIDTH;
const HUNT_TARGET = 'hunt';
const NIGHT_TARGET = 'night';
/** 놓친 어젯밤을 다시 막는 싸움 */
const AGAIN_TARGET = 'again';
const isNight = (target: string): boolean => target === NIGHT_TARGET || target === AGAIN_TARGET;
/** 영웅 화면 한 쪽에 놓는 영웅 */
const PAGE = 5;
const TOP = 40;
const FOOT = 40;
const CARD = 98;
const LEFT = 10;
const RIGHT = W - 10;

const goodsText = (goods: Cost): string =>
  RESOURCES.flatMap((resource) => (goods[resource] ? [`${RESOURCE_NAME[resource]} ${formatAmount(goods[resource])}`] : [])).join(', ');

/** 보상을 글로 적는다: "나무 160, 돌 80, 나리 조각 4" */
export function rewardText(reward: Reward): string {
  const parts: string[] = [];
  if (reward.goods) parts.push(goodsText(reward.goods));
  if (reward.shells) parts.push(`별조개 ${reward.shells}`);
  if (reward.iron) parts.push(`무쇠 ${reward.iron}`);
  if (reward.shards) parts.push(`${HERO[reward.shards.hero].name} 조각 ${reward.shards.count}`);
  return parts.join(', ');
}

/** 받은 것을 한 줄에 하나씩 적는다. */
const gainLines = (reward: Reward): string[] =>
  [
    reward.goods ? goodsText(reward.goods) : '',
    reward.shells ? `별조개 ${reward.shells}개` : '',
    reward.iron ? `무쇠 ${reward.iron}개` : '',
    reward.shards ? `${HERO[reward.shards.hero].name} 조각 ${reward.shards.count}개` : '',
  ].filter(Boolean);

/** 마을 특기를 한 줄로 */
function townText(town: (typeof HERO)[HeroId]['town'], percent: number): string {
  if (town === 'lamp') return `등대가 기름을 ${percent}% 덜 써요`;
  if (town === 'herb') return `약초집이 ${percent}% 더 빨리 낫게 해요`;
  if (town === 'bench') return `연구가 ${percent}% 빨리 끝나요`;
  if (town === 'wall') return `방벽이 ${percent}% 더 단단해요`;
  return `${BUILDING[town].name}이 ${percent}% 더 만들어요`;
}

export class VoyageView {
  kind: VoyageKind | null = null;
  private view: Container | null = null;
  private pop: Container | null = null;
  private battle: BattleView | null = null;
  private battleTarget = '';
  private speed: 1 | 2 = 1;
  private picked: string | null = null;
  /** 보고 있는 바다 */
  private sea: SeaId = 1;
  /** 영웅 화면의 쪽 */
  private page = 0;
  /** 방금 바다를 다 밝혀서 찾은 유물. 받은 것을 본 다음에 따로 보여 준다. */
  private found: RelicId | null = null;
  private signature = '';
  /** 영웅 화면을 닫으면 돌아갈 곳 */
  private from: 'map' | null = null;
  /** 이 화면에 다 가려서 그리지 않는 마을의 것들 */
  private covered: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: VoyageHost,
    private readonly depth: number,
  ) {}

  open(kind: 'map' | 'heroes' | 'relics', from: 'map' | null = null): void {
    this.clear();
    this.cover();
    // 지도를 새로 열면 지금 가면 좋은 칸이 있는 바다를, 없으면 가장 먼 바다를 보인다. 영웅 화면에 다녀오면 보던 바다 그대로다.
    if (this.kind === null) this.sea = nextTile(this.host.village())?.sea ?? farthestSea(this.host.village().voyage);
    this.kind = kind;
    this.from = from;
    this.draw();
  }

  resume(start: VoyageStart): void {
    const seen = tileOf(start.battle?.target ?? start.picked ?? '')?.sea;
    if (start.battle) {
      this.picked = start.picked;
      this.sea = seen ?? farthestSea(this.host.village().voyage);
      this.speed = start.battle.speed;
      this.fightOn(start.battle.fight, start.battle.target);
    } else if (start.kind !== 'battle') {
      this.open(start.kind);
      this.picked = start.picked;
      if (seen) this.sea = seen;
      this.draw();
    }
  }

  snapshot(): VoyageStart | undefined {
    if (!this.kind) return undefined;
    const battle = this.battle && !this.battle.fight.over ? { fight: this.battle.fight, target: this.battleTarget, speed: this.battle.speed } : null;
    return { kind: battle ? 'battle' : this.kind === 'battle' ? 'map' : this.kind, picked: this.picked, battle };
  }

  close(): void {
    this.clear();
    this.kind = null;
    this.uncover();
  }

  /** 마을은 화면 전체에 가려지므로 그리는 일만 쉰다. 시간과 저장은 그대로 흐른다. */
  private cover(): void {
    this.uncover();
    this.covered = this.scene.children.list.filter((item) => (item as Container).depth < this.depth);
    this.scene.cameras.main.ignore(this.covered);
  }

  private uncover(): void {
    const { id } = this.scene.cameras.main;
    for (const item of this.covered) item.cameraFilter &= ~id;
    this.covered = [];
  }

  /** 뒤로 가기. 닫을 것이 있었으면 true */
  back(): boolean {
    if (!this.kind) return false;
    if (this.battle) {
      // 이미 끝난 전투의 결과 창이면 확인을 누른 것과 같다.
      this.leaveBattle();
    } else if (this.pop) {
      this.closePop();
    } else if (this.kind !== 'map' && this.from === 'map') {
      this.open('map');
    } else {
      this.close();
    }
    return true;
  }

  update(dt: number): void {
    this.battle?.update(dt);
  }

  /** 자원처럼 밖에서 바뀌는 것이 보이는 것을 바꾸면 다시 그린다. 창이 떠 있거나 싸우는 동안은 그대로 둔다. */
  sync(): void {
    if (!this.view || this.pop || this.battle) return;
    if (this.signatureOf() !== this.signature) this.draw();
  }

  private clear(): void {
    this.closePop();
    this.view?.destroy(true);
    this.view = null;
    if (this.battle) {
      this.battle.destroy();
      this.battle = null;
      this.host.battling(false);
    }
  }

  private closePop(): void {
    this.pop?.destroy(true);
    this.pop = null;
  }

  private signatureOf(): string {
    const village = this.host.village();
    const { voyage } = village;
    const heroes = HEROES.map((id) => `${voyage.heroes[id].level}.${voyage.heroes[id].star}.${voyage.heroes[id].shards}.${Object.values(voyage.heroes[id].gear).join('')}`).join(',');
    const able = voyage.joined.map((id) => trainBlock(village, id)).join(',');
    return `${village.levels.light}|${village.levels.dock}|${voyage.joined.join()}|${voyage.party.join()}|${heroes}|${able}|${voyage.cleared.length}|${huntsLeft(voyage, Date.now())}|${this.picked}|${this.sea}|${this.page}|${village.research.levels.drill}|${voyage.iron}|${Object.values(voyage.relics).join('')}|${this.kind === 'relics' ? village.shells : ''}`;
  }

  private draw(): void {
    const { scene } = this;
    this.view?.destroy(true);
    const view = scene.add.container(0, 0).setDepth(this.depth);
    this.view = view;
    this.signature = this.signatureOf();
    view.add(scene.add.image(0, 0, seaTexture(scene, W, scene.scale.height, this.sea)).setOrigin(0, 0).setInteractive());
    this.backButton(view);
    if (this.kind === 'heroes') this.drawHeroes(view);
    else if (this.kind === 'relics') this.drawRelics(view);
    else this.drawMap(view);
  }

  // ───────── 공통 ─────────

  private text(view: Container, x: number, y: number, content: string, options: { color?: string; size?: number; align?: 0 | 0.5 | 1; room?: number; stroke?: string } = {}): Text {
    const text = addText(this.scene, x, y, content, { size: options.size ?? FONT_SIZE.small, color: options.color ?? THEME_CSS.sub, originX: options.align ?? 0, originY: 0.5, stroke: options.stroke });
    if (options.room && text.width > options.room) text.setScale(options.room / text.width);
    view.add(text);
    return text;
  }

  private icon(view: Container, x: number, y: number, icon: FogIcon, size: number): void {
    view.add(this.scene.add.image(x, y, iconTexture(this.scene, icon)).setDisplaySize(size, size));
  }

  private stars(view: Container, x: number, y: number, star: number, size = 10): void {
    for (let index = 0; index < TOP_STAR; index += 1) this.icon(view, x + index * (size + 0.5), y, index < star ? 'star' : 'star-off', size);
  }

  /** 오른쪽 위의 작은 표 */
  private chip(view: Container, icon: FogIcon, content: string): void {
    const back = this.scene.add.graphics();
    back.fillStyle(THEME.white, 0.95).fillRoundedRect(W - 84, 11, 76, 20, 10);
    view.add(back);
    this.icon(view, W - 73, 21, icon, 14);
    this.text(view, W - 14, 21, content, { color: THEME_CSS.inkDeep, align: 1, room: 50 });
  }

  private powerChip(view: Container): void {
    this.chip(view, 'harpoon', `우리 힘 ${formatAmount(teamPower(this.host.village()))}`);
  }

  /** 양옆의 버튼으로 넘기는 제목. 넘길 곳이 없는 쪽은 옅어진다. */
  private pager(view: Container, label: string, back: (() => void) | null, next: (() => void) | null): void {
    panelButton(this.scene, view, 40, 9, 22, 24, '<', 'neutral', back ?? ((): void => undefined), back !== null);
    this.text(view, 98, 21, label, { size: 14, color: THEME_CSS.white, align: 0.5, room: 64 });
    panelButton(this.scene, view, 132, 9, 22, 24, '>', 'neutral', next ?? ((): void => undefined), next !== null);
  }

  private turnSea(sea: SeaId): void {
    this.sea = sea;
    this.picked = null;
    this.draw();
  }

  private backButton(view: Container): void {
    const { scene } = this;
    const face = scene.add.graphics();
    const mark = scene.add.image(21, 19.5, 'icon-back').setDisplaySize(14, 14);
    const paint = (pressed: boolean): void => {
      const drop = pressed ? 2 : 0;
      face.clear();
      face.fillStyle(THEME.shadow, 1).fillRoundedRect(8, 11, 26, 23, 11);
      face.fillStyle(THEME.card, 1).fillRoundedRect(8, 8 + drop, 26, 23, 11);
      mark.setY(19.5 + drop);
    };
    paint(false);
    const zone = addTapZone(scene, 2, 2, 38, 38, paint, () => {
      sfx.click();
      this.back();
    });
    view.add([face, mark, zone]);
  }

  private act(change: () => void): void {
    change();
    this.host.changed();
    this.draw();
  }

  /** 창 하나를 띄운다. 내용이 놓일 맨 위 y를 돌려준다. */
  private popup(title: string, contentHeight: number, onClose: (() => void) | null): { view: Container; y: number } {
    const { scene } = this;
    this.closePop();
    const view = scene.add.container(0, 0).setDepth(this.depth + 5);
    this.pop = view;
    const scrim = scene.add.rectangle(0, 0, W, scene.scale.height, THEME.inkDeep, 0.5).setOrigin(0, 0).setInteractive();
    if (onClose) scrim.on('pointerup', onClose);
    const height = contentHeight + 52;
    const top = Math.max(6, Math.round((scene.scale.height - height) / 2));
    const back = scene.add.graphics();
    drawPanel(back, LEFT, top, W - LEFT * 2, height - 3, { depth: 3, radius: 16 });
    view.add([scrim, back, scene.add.zone(LEFT, top, W - LEFT * 2, height).setOrigin(0, 0).setInteractive()]);
    this.text(view, LEFT + 14, top + 21, title, { size: 16, color: THEME_CSS.inkDeep, room: onClose ? 140 : 190 });
    if (onClose) panelButton(scene, view, RIGHT - 58, top + 9, 44, 24, '닫기', 'neutral', onClose);
    return { view, y: top + 42 };
  }

  // ───────── 안개 지도 ─────────

  private drawMap(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const { voyage } = village;
    const { height } = scene.scale;
    const { sea } = this;
    const far = farthestSea(voyage);
    const tiles = TILES.filter((tile) => tile.sea === sea);
    const { name } = SEAS[sea - 1];
    if (far === 1) this.text(view, 42, 21, name, { size: 14, color: THEME_CSS.white, room: 108 });
    else this.pager(view, name, sea > 1 ? () => this.turnSea((sea - 1) as SeaId) : null, sea < far ? () => this.turnSea((sea + 1) as SeaId) : null);
    this.powerChip(view);

    const room = height - TOP - FOOT - CARD - 10;
    const radius = Math.min(25.5, room / 11);
    const middle = TOP + (room - radius * 11) / 2 + radius;
    const spot = (tile: TileDef): { x: number; y: number } => ({ x: W / 2 + tile.x * radius * 1.732, y: middle + tile.row * radius * 1.5 });
    const chosen = this.picked ? tileOf(this.picked) : nextTile(village);
    const picked = (chosen?.sea === sea && chosen) || tiles.find((tile) => tileState(village, tile) === 'open') || tiles[0];

    // 칸 그림은 모두 밑에 깔아, 옆 칸이 글이나 짐승을 덮지 않게 한다.
    const ground = scene.add.container(0, 0);
    view.add(ground);
    for (const tile of tiles) {
      const { x, y } = spot(tile);
      const state = tileState(village, tile);
      const look: HexLook = tile.kind === 'home' ? 'home' : state;
      const image = scene.add.image(x, y, hexTexture(scene, look, Math.round(radius * 2) / 2));
      ground.add(image);
      if (tile.kind === 'home') {
        const light = scene.add.image(x, y + 2, lightTexture(scene, 1, true));
        light.setScale((radius * 1.9) / light.height);
        view.add(light);
      } else this.drawTile(view, tile, state, x, y, radius);
      if (tile.id === picked.id) {
        const ring = scene.add.graphics().setPosition(x, y).lineStyle(2.4, 0xffffff, 1);
        ring.strokePoints(Array.from({ length: 6 }, (_, index) => ({ x: Math.sin((index * Math.PI) / 3) * (radius - 1), y: -Math.cos((index * Math.PI) / 3) * (radius - 1) }) as Phaser.Math.Vector2), true, true);
        view.add(ring);
      }
      const reach = radius * 0.8;
      view.add(
        addTapZone(scene, x - reach, y - reach, reach * 2, reach * 2, (pressed) => image.setTint(pressed ? 0xd8d0f0 : 0xffffff), () => {
          sfx.click();
          this.picked = tile.id;
          this.draw();
        }),
      );
    }

    this.drawCard(view, picked, height - FOOT - CARD - 4);
    const y = height - FOOT;
    const left = huntsLeft(voyage, Date.now());
    const grow = voyage.joined.some((id) => canStar(voyage.heroes[id]) || trainBlock(village, id) === null);
    const hunt = huntOf(village, Date.now());
    // 유물을 하나라도 찾으면 단추가 셋이 된다.
    const relics = RELICS.some((id) => voyage.relics[id] > 0);
    const wide = relics ? 64 : 84;
    panelButton(scene, view, LEFT, y, wide, 32, '영웅', 'neutral', () => this.open('heroes', 'map'), true, 'friend');
    if (grow) this.icon(view, LEFT + wide - 3, y + 3, 'up', 12);
    if (relics) {
      panelButton(scene, view, LEFT + 68, y, 64, 32, '유물', 'neutral', () => this.open('relics', 'map'), true, 'crown');
      if (RELICS.some((id) => (relicCost(voyage, id) ?? Infinity) <= village.shells)) this.icon(view, LEFT + 129, y + 3, 'up', 12);
    }
    const words = relics ? (left > 0 ? `짐승 ${left}번` : '짐승은 내일') : left > 0 ? `떠도는 짐승 ${left}번` : '떠도는 짐승은 내일';
    const from = relics ? 136 : 88;
    panelButton(scene, view, LEFT + from, y, W - LEFT * 2 - from, 32, words, hunt ? 'yellow' : 'neutral', () => this.showHunt(), hunt !== null, 'harpoon');
  }

  private drawTile(view: Container, tile: TileDef, state: ReturnType<typeof tileState>, x: number, y: number, radius: number): void {
    const { scene } = this;
    if (state === 'far') return;
    if (state === 'dim') {
      this.text(view, x, y - 5, '등대', { color: THEME_CSS.white, align: 0.5 });
      this.text(view, x, y + 6, String(tile.light), { color: THEME_CSS.white, align: 0.5, size: FONT_SIZE.normal });
      return;
    }
    const faded = state === 'cleared' ? 0.4 : 1;
    if (isFight(tile)) {
      const lead = tile.beasts[0];
      const size = beastSize(lead);
      const image = scene.add.image(x, y - (state === 'open' ? 4 : 0), beastTexture(scene, lead));
      view.add(image.setScale((radius * (tile.kind === 'boss' ? 1.6 : 1.45)) / size.width).setAlpha(faded));
      if (state === 'open') this.text(view, x, y + radius * 0.52, formatAmount(tile.need), { room: radius * 1.5, color: tile.need <= teamPower(this.host.village()) ? THEME_CSS.white : '#ffb9c2', stroke: THEME_CSS.inkDeep, align: 0.5 });
      return;
    }
    if (tile.kind === 'friend' && state === 'cleared') {
      view.add(scene.add.image(x, y, heroTexture(scene, tile.hero)).setScale((radius * 1.3) / HERO_SIZE.height));
      return;
    }
    const icon: FogIcon = tile.kind === 'friend' ? 'friend' : tile.kind === 'story' ? 'story' : tile.kind === 'relic' ? tile.relic : 'chest';
    view.add(scene.add.image(x, y, iconTexture(scene, icon)).setDisplaySize(radius * 0.95, radius * 0.95).setAlpha(faded));
  }

  /** 고른 칸이 무엇인지와, 거기서 할 수 있는 일 */
  private drawCard(view: Container, tile: TileDef, top: number): void {
    const { scene } = this;
    const village = this.host.village();
    const state = tileState(village, tile);
    const back = scene.add.graphics();
    drawPanel(back, LEFT, top, W - LEFT * 2, CARD - 4, { depth: 3, radius: 14 });
    view.add(back);
    const x = LEFT + 12;
    const room = W - LEFT * 2 - 24;
    const line = (index: number, content: string, color: string = THEME_CSS.ink): Text => this.text(view, x, top + 15 + index * 15, content, { color, room });
    const title = (content: string): Text => this.text(view, x, top + 15, content, { color: THEME_CSS.inkDeep, size: 13, room });
    if (tile.kind === 'home') {
      const all = TILES.filter((item) => item.sea === tile.sea && item.kind !== 'home');
      const done = all.filter((item) => village.voyage.cleared.includes(item.id)).length;
      title(tile.sea === 1 ? '안개섬 등대마을' : `${SEAS[tile.sea - 1].name}의 작은 등대`);
      line(1.2, `걷은 안개 ${done}/${all.length}칸, 모두의 일 +${village.voyage.cleared.length}%`);
      line(2.2, '빛나는 칸을 눌러 갈 곳을 골라요', THEME_CSS.sub);
      return;
    }
    if (state === 'far' || state === 'dim') {
      title('안개에 덮인 바다');
      line(1.2, state === 'dim' ? `등대가 ${tile.light}레벨이 되면 빛이 닿아요` : '옆 칸의 안개를 먼저 걷어요');
      if (state === 'dim') line(2.2, `지금 등대는 ${village.levels.light}레벨이에요`, THEME_CSS.sub);
      return;
    }
    const cleared = state === 'cleared';
    if (isFight(tile)) {
      title(tile.kind === 'boss' ? `우두머리 ${BEAST[tile.beasts[0]].name}` : `${BEAST[tile.beasts[0]].name} 무리`);
      if (cleared) {
        line(1.2, '안개를 걷었어요. 모두의 일 +1%', THEME_CSS.good);
        return;
      }
      const ours = teamPower(village);
      const enough = ours >= tile.need;
      line(1.15, `짐승의 힘 ${tile.need}, ${enough ? '자동으로도 이겨요' : ours >= tile.need * 0.85 ? '직접 누르면 해볼 만해요' : '영웅을 더 키워요'}`, enough ? THEME_CSS.good : THEME_CSS.bad);
      line(2.1, tile.kind === 'boss' && tile.sea < SEAS.length ? '이기면 다음 바다로 가는 길이 열려요' : rewardText(tile.reward), THEME_CSS.sub);
      panelButton(scene, view, x, top + CARD - 40, room, 30, '출발하기', 'pink', () => this.fightOn(startFight(setupFor(village, tile)), tile.id));
      return;
    }
    if (tile.kind === 'friend') {
      title(cleared ? `${HERO[tile.hero].name}${withMark(HERO[tile.hero].name)} 만난 곳` : '누군가의 불빛');
      line(1.2, cleared ? `${HERO[tile.hero].job} ${HERO[tile.hero].name}, 지금은 함께해요` : '안개 속에서 작은 불빛이 흔들려요');
      if (!cleared) panelButton(scene, view, x, top + CARD - 40, room, 30, '불빛 따라가기', 'pink', () => this.meet(tile));
      return;
    }
    if (tile.kind === 'story') {
      title(tile.title);
      line(1.2, cleared ? '이미 다녀온 곳이에요' : '무슨 일인지 살펴봐요');
      if (!cleared) panelButton(scene, view, x, top + CARD - 40, room, 30, '살펴보기', 'pink', () => this.tell(tile));
      return;
    }
    if (tile.kind === 'relic') {
      const { name } = RELIC[tile.relic];
      title(cleared ? `${name}${withMark(name)} 찾은 곳` : '물속의 반짝임');
      line(1.2, cleared ? relicText(tile.relic, village.voyage.relics[tile.relic]) : '오래된 물건이 빛을 내고 있어요');
      if (!cleared) {
        panelButton(scene, view, x, top + CARD - 40, room, 30, '살펴보기', 'pink', () => {
          if (!clearTile(village, tile)) return;
          this.host.changed();
          this.showFound(tile.relic, tile.story);
        });
      }
      return;
    }
    title(cleared ? '빈 보물 상자' : '떠 있는 보물 상자');
    line(1.2, cleared ? '안개를 걷었어요. 모두의 일 +1%' : rewardText(tile.reward), cleared ? THEME_CSS.good : THEME_CSS.ink);
    if (!cleared) {
      panelButton(scene, view, x, top + CARD - 40, room, 30, '열기', 'pink', () => {
        const reward = clearTile(village, tile);
        if (!reward) return;
        sfx.gold();
        this.gained('보물 상자를 열었어요', reward);
      });
    }
  }

  /** 받은 것을 알리는 창. 닫으면 지도를 다시 그린다. */
  private gained(title: string, reward: Reward, story?: string): void {
    this.host.changed();
    this.found = reward.relic ?? null;
    const parts = gainLines(reward);
    const close = (): void => this.afterPop();
    const { view, y } = this.popup(title, (story ? 26 : 0) + parts.length * 18 + 62, null);
    let at = y;
    if (story) {
      this.text(view, W / 2, at + 4, story, { color: THEME_CSS.ink, align: 0.5, room: 190 });
      at += 26;
    }
    for (const part of parts) {
      this.text(view, W / 2, at + 6, part, { color: THEME_CSS.good, size: 13, align: 0.5, room: 190 });
      at += 18;
    }
    this.text(view, W / 2, at + 8, '걷은 안개만큼 모두의 일 +1%', { align: 0.5 });
    panelButton(this.scene, view, W / 2 - 55, at + 22, 110, 32, '좋아요', 'pink', close);
  }

  private afterPop(): void {
    this.closePop();
    this.picked = null;
    this.draw();
    const { found } = this;
    this.found = null;
    if (found) this.showFound(found, `${SEAS.find(({ id }) => id === RELIC[found].sea)?.name ?? '바다'}의 안개를 모두 걷었어요! 안개가 있던 자리에 오래된 물건이 남아 있어요.`);
  }

  /** 유물을 찾았다. */
  private showFound(id: RelicId, story: string): void {
    sfx.fanfare();
    const { name } = RELIC[id];
    const { view, y } = this.popup('유물을 찾았어요!', 190, null);
    this.icon(view, W / 2, y + 22, id, 50);
    this.text(view, W / 2, y + 58, name, { align: 0.5, size: 14, color: THEME_CSS.inkDeep });
    this.text(view, W / 2, y + 74, relicText(id, 1), { align: 0.5, room: 192, color: THEME_CSS.accent });
    view.add(addText(this.scene, W / 2, y + 111, story, { color: THEME_CSS.ink, originX: 0.5, originY: 0.5, wrapWidth: 188, lineSpacing: 3, align: 'center' }));
    panelButton(this.scene, view, W / 2 - 55, y + 147, 110, 32, '좋아요', 'pink', () => this.afterPop());
  }

  private meet(tile: Extract<TileDef, { kind: 'friend' }>): void {
    const reward = clearTile(this.host.village(), tile);
    if (!reward) return;
    this.found = reward.relic ?? null;
    this.host.changed();
    sfx.fanfare();
    const def = HERO[tile.hero];
    const { view, y } = this.popup(`${def.name}${subjectMark(def.name)} 함께해요!`, 190, null);
    view.add(this.scene.add.image(W / 2, y + 34, heroTexture(this.scene, tile.hero)).setScale(1.4));
    view.add(addText(this.scene, W / 2, y + 92, tile.story, { color: THEME_CSS.ink, originX: 0.5, originY: 0.5, wrapWidth: 188, lineSpacing: 3, align: 'center' }));
    this.text(view, W / 2, y + 132, `${ROLE[def.role].name}, 기술 ${def.skill.name}: ${def.skill.about}`, { align: 0.5, room: 192, color: THEME_CSS.accent });
    panelButton(this.scene, view, W / 2 - 55, y + 146, 110, 32, '반가워요', 'pink', () => this.afterPop());
  }

  private tell(tile: Extract<TileDef, { kind: 'story' }>): void {
    const village = this.host.village();
    const { view, y } = this.popup(tile.title, 152, () => this.closePop());
    view.add(addText(this.scene, W / 2, y + 24, tile.text, { color: THEME_CSS.ink, originX: 0.5, originY: 0.5, wrapWidth: 188, lineSpacing: 3, align: 'center' }));
    tile.choices.forEach((choice, index) => {
      panelButton(this.scene, view, LEFT + 14, y + 62 + index * 40, W - LEFT * 2 - 28, 34, choice.label, index === 0 ? 'pink' : 'yellow', () => {
        const reward = clearTile(village, tile, index);
        if (!reward) return;
        sfx.gold();
        this.gained(tile.title, reward, choice.result);
      });
    });
  }

  private showHunt(): void {
    const now = Date.now();
    const village = this.host.village();
    const { voyage } = village;
    const hunt = huntOf(village, now);
    if (!hunt) return;
    const { view, y } = this.popup('떠도는 안개 짐승', 158, () => this.closePop());
    hunt.beasts.forEach((id, index) => {
      view.add(this.scene.add.image(W / 2 + (index - (hunt.beasts.length - 1) / 2) * 50, y + 20, beastTexture(this.scene, id)));
    });
    const ours = teamPower(village);
    const enough = ours >= hunt.need;
    this.text(view, W / 2, y + 56, `짐승의 힘 ${hunt.need}, 우리 힘 ${ours}`, { align: 0.5, size: 12, color: enough ? THEME_CSS.good : THEME_CSS.bad });
    this.text(view, W / 2, y + 74, `이기면 ${HERO[huntHero(voyage, now)].name} 조각 ${HUNT.shards}개와 자원을 얻어요`, { align: 0.5, room: 192, color: THEME_CSS.ink });
    this.text(view, W / 2, y + 90, `하루 ${HUNT.aDay}번, 오늘 ${huntsLeft(voyage, now)}번 남았어요`, { align: 0.5, room: 192 });
    panelButton(this.scene, view, W / 2 - 60, y + 106, 120, 34, '출발하기', 'pink', () => this.fightOn(startFight(hunt), HUNT_TARGET));
  }

  // ───────── 전투 ─────────

  private fightOn(fight: Fight, target: string): void {
    this.clear();
    this.cover();
    this.kind = 'battle';
    this.battleTarget = target;
    const night = isNight(target);
    const look: MistLook = night ? 'night' : (tileOf(target)?.sea ?? farthestSea(this.host.village().voyage));
    const title = night ? `물결 ${this.heldIn(target) + 1}/${WAVES}` : undefined;
    this.battle = new BattleView(this.scene, fight, { calm: this.host.calm, look, title, ended: (won) => this.showResult(won), leave: () => this.leaveBattle() }, this.depth, this.speed);
    this.host.battling(true);
  }

  private leaveBattle(): void {
    if (this.battle) this.speed = this.battle.speed;
    if (isNight(this.battleTarget)) this.close();
    else this.open('map');
  }

  // ───────── 짙은 안개 밤 ─────────

  /** 그 밤에 지금까지 막은 물결 */
  private heldIn(target: string): number {
    const village = this.host.village();
    return target === AGAIN_TARGET ? (missedNight(village, Date.now())?.now ?? 0) : heldSoFar(village, Date.now());
  }

  /** 다음 물결을 직접 막으러 나선다. again이면 놓친 어젯밤이다. 막을 밤이 이미 지났으면 아무 일도 없다. */
  defend(again = false): void {
    const village = this.host.village();
    const now = Date.now();
    if (again ? !missedNight(village, now) : !beginNight(village, now)) {
      this.close();
      return;
    }
    const target = again ? AGAIN_TARGET : NIGHT_TARGET;
    this.host.changed();
    this.fightOn(startFight(waveSetup(village, this.heldIn(target))), target);
  }

  private endNight(report: NightReport | null): void {
    this.close();
    if (report) this.host.dawn(report);
  }

  private showWave(won: boolean, target: string): void {
    const village = this.host.village();
    const again = target === AGAIN_TARGET;
    const report = again ? finishAgain(village, won, Date.now()) : finishWave(village, won, Date.now());
    this.host.changed();
    const held = this.heldIn(target);
    if (report || held === 0) {
      this.endNight(report);
      return;
    }
    sfx.fanfare();
    const { view, y } = this.popup(`${held === 1 ? '첫' : '두'} 번째 물결을 막았어요!`, 64, null);
    this.text(view, W / 2, y + 4, '더 센 물결이 다가와요. 영웅은 기운을 되찾았어요', { align: 0.5, color: THEME_CSS.ink, room: 192 });
    panelButton(this.scene, view, LEFT + 14, y + 24, 92, 34, again ? '여기까지' : '맡겨 두기', 'neutral', () => this.endNight(again ? finishAgain(village, false, Date.now()) : holdNow(village, Date.now())));
    panelButton(this.scene, view, RIGHT - 106, y + 24, 92, 34, '다음 물결', 'pink', () => this.defend(again));
  }

  private showResult(won: boolean): void {
    const village = this.host.village();
    const { battle, battleTarget: target } = this;
    if (!battle) return;
    const { broken } = battle.fight;
    this.speed = battle.speed;
    if (isNight(target)) {
      this.showWave(won, target);
      return;
    }
    if (won) {
      const tile = tileOf(target);
      const reward = target === HUNT_TARGET ? winHunt(village, Date.now()) : tile ? clearTile(village, tile) : null;
      sfx.fanfare();
      this.host.changed();
      const parts = reward ? gainLines(reward) : [];
      const forging = tile?.id === bossOf(3);
      this.found = reward?.relic ?? null;
      const boss = tile && tile.id === bossOf(tile.sea) ? SEAS[tile.sea - 1] : null;
      const next = boss ? SEAS.find(({ id }) => id === boss.id + 1) : undefined;
      const notes = [boss?.won ?? '', forging ? '이제 영웅 창에서 무쇠로 장비를 벼릴 수 있어요' : '', next ? `${next.name}${hasTail(next.name) ? '으로' : '로'} 가는 길이 열렸어요` : '', broken > 0 ? `직접 끊은 큰 공격 ${broken}번` : ''].filter(Boolean);
      const { view, y } = this.popup(boss ? `${boss.name}${withMark(boss.name)} 다 밝혔어요!` : '이겼어요!', parts.length * 18 + notes.length * 16 + 54, null);
      let at = y;
      for (const part of parts) {
        this.text(view, W / 2, at + 4, part, { color: THEME_CSS.good, size: 13, align: 0.5, room: 190 });
        at += 18;
      }
      for (const note of notes) {
        this.text(view, W / 2, at + 4, note, { align: 0.5, color: THEME_CSS.accent, room: 190 });
        at += 16;
      }
      panelButton(this.scene, view, W / 2 - 55, at + 12, 110, 32, '좋아요', 'pink', () => {
        this.picked = null;
        // 다 밝힌 바다의 유물은 보던 바다에서 보여 준다.
        if (next && !this.found) this.sea = next.id;
        this.open('map');
        if (this.found) this.afterPop();
      });
      return;
    }
    sfx.finish();
    const { view, y } = this.popup('이번에는 물러났어요', 116, null);
    this.text(view, W / 2, y + 4, '잃은 것은 없어요. 영웅을 키우고 다시 와요', { align: 0.5, color: THEME_CSS.ink, room: 192 });
    this.text(view, W / 2, y + 22, broken > 0 ? `직접 끊은 큰 공격 ${broken}번` : '적이 힘을 모을 때 기술을 누르면 끊을 수 있어요', { align: 0.5, room: 192, color: THEME_CSS.accent });
    this.text(view, W / 2, y + 38, `직접 누른 기술은 ${Math.round((FIGHT.byHand - 1) * 100)}% 더 세요`, { align: 0.5, room: 192, color: THEME_CSS.accent });
    panelButton(this.scene, view, LEFT + 14, y + 58, 92, 34, '영웅 키우기', 'yellow', () => this.open('heroes', 'map'));
    panelButton(this.scene, view, RIGHT - 106, y + 58, 92, 34, '다시 하기', 'pink', () => this.again(target));
  }

  private again(target: string): void {
    const village = this.host.village();
    const tile = tileOf(target);
    const setup = target === HUNT_TARGET ? huntOf(village, Date.now()) : tile && isFight(tile) ? setupFor(village, tile) : null;
    if (setup) this.fightOn(startFight(setup), target);
    else this.open('map');
  }

  // ───────── 영웅 ─────────

  private drawHeroes(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const { height } = scene.scale;
    const pages = Math.ceil(HEROES.length / PAGE);
    this.page = Math.min(this.page, pages - 1);
    const { page } = this;
    const turn = (step: number) => (): void => {
      this.page += step;
      this.draw();
    };
    this.pager(view, `영웅 ${page + 1}/${pages}`, page > 0 ? turn(-1) : null, page < pages - 1 ? turn(1) : null);
    this.powerChip(view);
    const stock = [...RESOURCES].filter((resource) => resource === 'fish' || resource === 'stone').map((resource) => `${RESOURCE_NAME[resource]} ${formatAmount(village.stock[resource])}`);
    const row = Math.min(62, (height - TOP - 28) / PAGE);
    HEROES.slice(page * PAGE, (page + 1) * PAGE).forEach((id, index) => this.heroRow(view, id, TOP + index * row, row - 4));
    this.text(view, W / 2, height - 14, `가진 ${stock.join(', ')}. 레벨은 선착장 1레벨마다 3까지`, { color: THEME_CSS.white, align: 0.5, room: 216 });
  }

  private heroRow(view: Container, id: HeroId, top: number, tall: number): void {
    const { scene } = this;
    const village = this.host.village();
    const { voyage } = village;
    const def = HERO[id];
    const hero = voyage.heroes[id];
    const met = voyage.joined.includes(id);
    const inParty = voyage.party.includes(id);
    const middle = top + (tall - 2) / 2;
    const back = scene.add.graphics();
    const paintBack = (pressed: boolean): void => {
      back.clear();
      back.fillStyle(THEME.inkDeep, 0.3).fillRoundedRect(LEFT, top + 2, W - LEFT * 2, tall - 2, 12);
      back.fillStyle(pressed ? THEME.dim : inParty ? THEME.butterSoft : THEME.card, met ? 1 : 0.6).fillRoundedRect(LEFT, top, W - LEFT * 2, tall - 2, 12);
    };
    paintBack(false);
    view.add(back);
    const image = scene.add.image(LEFT + 23, middle, heroTexture(scene, id));
    image.setScale(Math.min(0.94, (tall - 6) / image.height));
    view.add(image);
    if (!met) {
      image.setTint(0x6a5f9c).setAlpha(0.8);
      this.text(view, LEFT + 48, middle, '안개 속 어딘가에 있어요', { color: THEME_CSS.ink });
      return;
    }
    view.add(addTapZone(scene, LEFT, top, W - LEFT * 2, tall - 2, paintBack, () => {
      sfx.click();
      this.showHero(id);
    }));
    this.text(view, LEFT + 46, middle - 11, def.name, { color: THEME_CSS.inkDeep, size: 13 });
    this.stars(view, LEFT + 80, middle - 11, hero.star);
    this.text(view, LEFT + 46, middle + 3, `${hero.level}레벨 힘 ${strengthOf(village, id)}`, { color: THEME_CSS.ink, room: 78 });
    this.text(view, LEFT + 46, middle + 15, `${ROLE[def.role].name}, ${def.skill.name}`, { room: 78 });
    panelButton(scene, view, RIGHT - 92, middle - 14, 38, 28, inParty ? '빼기' : '넣기', inParty ? 'yellow' : 'neutral', () => {
      const block = toggleParty(voyage, id);
      if (!block) {
        this.act(() => undefined);
        return;
      }
      sfx.deny();
      this.note(block === 'last' ? '한 명은 있어야 해요' : `${def.role === 'shield' ? '앞줄은 두 명' : '뒷줄은 세 명'}까지예요. 먼저 한 명을 빼요`);
    });
    const star = canStar(hero);
    panelButton(scene, view, RIGHT - 50, middle - 14, 44, 28, star ? '별 달기' : '키우기', star ? 'pink' : 'green', () => {
      if (star) this.growStar(id);
      else this.growLevel(id);
    }, star || trainBlock(village, id) === null);
  }

  private growLevel(id: HeroId): void {
    this.act(() => {
      if (train(this.host.village(), id)) sfx.stack();
    });
  }

  private growStar(id: HeroId): void {
    this.act(() => {
      if (raiseStar(this.host.village().voyage, id)) sfx.fanfare();
    });
  }

  /** 영웅 한 명의 기술과 특기, 키우는 값 */
  private showHero(id: HeroId): void {
    const village = this.host.village();
    const def = HERO[id];
    const hero = village.voyage.heroes[id];
    const { view, y } = this.popup(`${def.job} ${def.name}`, 200, () => this.closePop());
    view.add(this.scene.add.image(LEFT + 40, y + 24, heroTexture(this.scene, id)).setScale(1.15));
    const x = LEFT + 76;
    this.stars(view, x + 5, y + 2, hero.star, 12);
    this.text(view, x, y + 19, `${hero.level}레벨, 힘 ${strengthOf(village, id)}`, { color: THEME_CSS.inkDeep, size: 13 });
    this.text(view, x, y + 36, `${ROLE[def.role].name}: ${def.role === 'shield' ? '앞줄에서 막아요' : def.role === 'harpoon' ? '뒷줄에서 세게 쳐요' : '뒷줄에서 도와요'}`, { room: 124 });
    const need = starCost(hero.star);
    this.text(view, x, y + 51, need === null ? '별을 다 달았어요' : `다음 별까지 조각 ${hero.shards}/${need}`, { room: 124, color: THEME_CSS.accent });
    const left = LEFT + 14;
    this.text(view, left, y + 72, `기술 ${def.skill.name}`, { color: THEME_CSS.inkDeep, size: 12 });
    this.text(view, left, y + 87, `${def.skill.about} (${def.skill.cool}초마다)`, { room: 192, color: THEME_CSS.ink });
    const percent = Math.round(townSkill(hero) * 1000) / 10;
    const town = townText(def.town, percent);
    this.text(view, left, y + 106, '마을 특기', { color: THEME_CSS.inkDeep, size: 12 });
    this.text(view, left, y + 121, town, { room: 192, color: THEME_CSS.ink });
    const block = trainBlock(village, id);
    const cost = levelCost(hero.level);
    const lack = lacking(village, cost);
    let at = left;
    if (block === 'cap') this.text(view, left, y + 142, `선착장을 올리면 ${levelCap(village.levels.dock + 1)}레벨까지 키워요`, { color: THEME_CSS.bad, room: 192 });
    else {
      for (const resource of RESOURCES) {
        const amount = cost[resource];
        if (amount === undefined) continue;
        this.icon(view, at + 7, y + 142, resource, 14);
        const label = this.text(view, at + 16, y + 142, formatAmount(amount), { color: lack[resource] === undefined ? THEME_CSS.good : THEME_CSS.bad });
        at += 24 + label.width;
      }
    }
    const again = (grow: () => void) => (): void => {
      this.closePop();
      grow();
      this.showHero(id);
    };
    const gears = canForge(village.voyage);
    const wide = gears ? 61 : 94;
    panelButton(this.scene, view, left, y + 156, wide, 36, `${hero.level + 1}레벨로`, 'green', again(() => this.growLevel(id)), block === null);
    panelButton(this.scene, view, left + wide + 4, y + 156, wide, 36, '별 달기', 'pink', again(() => this.growStar(id)), canStar(hero), gears ? undefined : 'star');
    if (!gears) return;
    panelButton(this.scene, view, left + (wide + 4) * 2, y + 156, wide, 36, '장비', 'yellow', () => this.showGear(id));
    if (GEARS.some((slot) => forgeBlock(village, id, slot) === null)) this.icon(view, left + (wide + 4) * 2 + wide - 3, y + 159, 'up', 12);
  }

  /** 영웅 한 명의 장비 세 칸 */
  private showGear(id: HeroId): void {
    const village = this.host.village();
    const { voyage } = village;
    const def = HERO[id];
    const hero = voyage.heroes[id];
    const { view, y } = this.popup(`${def.name}의 장비`, 190, () => this.closePop());
    const left = LEFT + 14;
    this.icon(view, left + 7, y + 2, 'iron', 16);
    this.text(view, left + 18, y + 2, `가진 무쇠 ${voyage.iron}개`, { color: THEME_CSS.ink });
    this.text(view, RIGHT - 14, y + 2, `힘 ${formatAmount(strengthOf(village, id))}`, { color: THEME_CSS.inkDeep, align: 1, room: 74 });
    GEARS.forEach((slot, index) => {
      const top = y + 14 + index * 46;
      const back = this.scene.add.graphics();
      back.fillStyle(THEME.butterSoft, 1).fillRoundedRect(left - 2, top, 196, 42, 10);
      view.add(back);
      const level = hero.gear[slot];
      const name = slot === 'tool' ? TOOL_NAME[def.role] : GEAR[slot].name;
      const icon: FogIcon = slot === 'tool' ? (def.role === 'shield' ? 'shield' : def.role === 'harpoon' ? 'harpoon' : 'lantern') : slot;
      this.icon(view, left + 18, top + 21, icon, 28);
      const percent = (at: number): number => Math.round(GEAR[slot].each * at * 100);
      this.text(view, left + 37, top + 9, `${name} ${level}/${GEAR_TOP}`, { color: THEME_CSS.inkDeep, size: 12 });
      this.text(view, left + 37, top + 21.5, level < GEAR_TOP ? `${GEAR[slot].about} ${percent(level)}% → ${percent(level + 1)}%` : `${GEAR[slot].about} ${percent(level)}% 더 세요`, { color: THEME_CSS.ink, room: 98 });
      if (level >= GEAR_TOP) {
        this.text(view, left + 37, top + 33.5, '다 벼렸어요', { color: THEME_CSS.good });
        return;
      }
      const { iron, goods } = gearCost(level + 1);
      const block = forgeBlock(village, id, slot);
      const lack = lacking(village, goods);
      let at = left + 37;
      const price = (kind: FogIcon, amount: string, enough: boolean): void => {
        this.icon(view, at + 5, top + 33.5, kind, 11);
        at += 13 + this.text(view, at + 12, top + 33.5, amount, { color: enough ? THEME_CSS.good : THEME_CSS.bad, size: 10 }).width + 3;
      };
      price('iron', String(iron), voyage.iron >= iron);
      for (const resource of RESOURCES) if (goods[resource] !== undefined) price(resource, formatAmount(goods[resource]), lack[resource] === undefined);
      panelButton(this.scene, view, left + 143, top + 4, 48, 23, '벼리기', 'pink', () => this.forgeOne(id, slot), block === null);
    });
    panelButton(this.scene, view, W / 2 - 50, y + 154, 100, 30, '영웅으로', 'neutral', () => this.showHero(id));
  }

  private forgeOne(id: HeroId, slot: GearId): void {
    this.act(() => {
      if (forge(this.host.village(), id, slot)) sfx.stack();
    });
    this.showGear(id);
  }

  // ───────── 유물 ─────────

  private drawRelics(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const { voyage } = village;
    const { height } = scene.scale;
    const found = RELICS.filter((id) => voyage.relics[id] > 0).length;
    this.text(view, 42, 21, `유물 ${found}/${RELICS.length}`, { size: 14, color: THEME_CSS.white, room: 108 });
    this.chip(view, 'shell', `${village.shells}개`);
    const row = Math.min(54, (height - TOP - 26) / RELICS.length);
    RELICS.forEach((id, index) => this.relicRow(view, id, TOP + index * row, row - 4));
    this.text(view, W / 2, height - 14, '유물은 별조개로 닦으면 더 세져요', { color: THEME_CSS.white, align: 0.5, room: 216 });
  }

  private relicRow(view: Container, id: RelicId, top: number, tall: number): void {
    const { scene } = this;
    const village = this.host.village();
    const level = village.voyage.relics[id];
    const { name, sea } = RELIC[id];
    const middle = top + (tall - 2) / 2;
    const back = scene.add.graphics();
    back.fillStyle(THEME.inkDeep, 0.3).fillRoundedRect(LEFT, top + 2, W - LEFT * 2, tall - 2, 12);
    back.fillStyle(THEME.card, level > 0 ? 1 : 0.6).fillRoundedRect(LEFT, top, W - LEFT * 2, tall - 2, 12);
    view.add(back);
    const image = scene.add.image(LEFT + 23, middle, iconTexture(scene, id)).setDisplaySize(32, 32);
    view.add(image);
    if (level === 0) {
      image.setTint(0x6a5f9c).setAlpha(0.7);
      // 아직 가 보지 못한 바다는 이름을 알리지 않는다.
      const where = SEAS[(sea ?? 4) - 1];
      const known = farthestSea(village.voyage) >= where.id;
      this.text(view, LEFT + 46, middle, !known ? '더 먼 바다에 있어요' : sea === undefined ? `${where.name} 어딘가에 있어요` : `${where.name}의 안개를 다 걷어요`, { color: THEME_CSS.ink, room: 162 });
      return;
    }
    this.text(view, LEFT + 46, middle - 7, name, { color: THEME_CSS.inkDeep, size: 13, room: 88 });
    this.text(view, LEFT + 46, middle + 8, relicText(id, level), { color: THEME_CSS.ink, room: 112 });
    this.text(view, RIGHT - 62, middle - 7, `${level}/${RELIC_TOP}`, { align: 1 });
    const cost = relicCost(village.voyage, id);
    if (cost === null) {
      this.text(view, RIGHT - 31, middle, '다 닦았어요', { align: 0.5, color: THEME_CSS.good, room: 46 });
      return;
    }
    panelButton(scene, view, RIGHT - 56, middle - 14, 50, 28, String(cost), 'pink', () => {
      this.act(() => {
        if (raiseRelic(village, id)) sfx.fanfare();
      });
    }, village.shells >= cost, 'shell');
  }

  /** 아래쪽에 잠깐 뜨는 한 줄 */
  private note(message: string): void {
    const { scene, view } = this;
    if (!view) return;
    const text = addText(scene, 0, 0, message, { size: FONT_SIZE.small, color: THEME_CSS.white, originX: 0.5, originY: 0.5 });
    const width = text.width + 20;
    const back = scene.add.graphics();
    back.fillStyle(THEME.inkDeep, 0.92).fillRoundedRect(-width / 2, -10, width, 20, 10);
    const box = scene.add.container(W / 2, scene.scale.height - 34, [back, text]);
    view.add(box);
    scene.tweens.add({ targets: box, alpha: 0, delay: 1800, duration: 250, onComplete: () => box.destroy(true) });
  }
}

const hasTail = (word: string): boolean => (word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0;
const subjectMark = (word: string): string => (hasTail(word) ? '이' : '가');
const withMark = (word: string): string => (hasTail(word) ? '을' : '를');
