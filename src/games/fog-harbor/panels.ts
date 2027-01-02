/**
 * 안개섬 등대마을의 겹쳐 뜨는 창: 건물, 주민, 등불, 의뢰, 교환소, 꾸미기, 연구, 짙은 안개 밤, 돌아왔을 때의 알림, 첫인사.
 * 마을을 고치는 일은 rules.ts의 함수로 하고, 고친 뒤에는 host.changed()로 화면에 알린다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { vibrate } from '../../core/haptics';
import { sfx } from '../../core/sfx';
import { addTapZone, addText, drawPanel } from '../../core/ui';
import { rankDayOf } from '../../online/protocol';
import { buildingTexture, decorTexture, iconTexture, LIGHT_SIZE, lightTexture, standing, type FogIcon } from './art';
import {
  AWAY_SECONDS,
  BUILDING,
  BUILDINGS,
  DECOR,
  DECORS,
  DECOR_MOOD,
  JOBS,
  LAMP,
  LAMPS,
  NIGHT,
  OIL,
  QUESTS,
  RESEARCH,
  RESEARCHES,
  RESEARCH_TOP,
  RESOURCES,
  RESOURCE_NAME,
  SHELL_SECONDS,
  SICK,
  SPARE,
  TRADE,
  WEATHER,
  type BuildingId,
  type Cost,
  type JobId,
  type ResearchId,
} from './data';
import { HERO, NIGHT_PACKS } from './hero-data';
import { guardOf, heldSoFar, holdNow, missedNight, nightPhase, packOf, untilNight, wallPower, WAVES, waveNeed, type NightReport } from './night';
import { benchFor, canStudy, rushStudy, startStudy, studyBlock, studyCost, studySeconds, studySteps } from './research';
import {
  autoAssign,
  build,
  buildBlock,
  buildSeconds,
  burnsOil,
  canFestival,
  claimQuest,
  costOf,
  formatAmount,
  formatTime,
  housing,
  idle,
  isDark,
  lacking,
  madePerMinute,
  missingFor,
  oilSeconds,
  openFestival,
  questReady,
  questShells,
  rateAt,
  rush,
  rushCost,
  setWorkers,
  slotsOf,
  usedPerMinute,
  weatherOf,
  type Away,
  type BuildBlock,
  type Village,
  type VillageEvent,
} from './rules';
import { levelCap } from './heroes';
import { decorate, decorBlock, decorCost, spareLots, trade, tradeBlock, tradePrice, tradeSpare, tradesLeft } from './market';
import { canForge } from './voyage';
import { HANDBOOK } from './guide';
import { beastTexture, HERO_SIZE, heroTexture } from './voyage-art';

type Container = Phaser.GameObjects.Container;

export type PanelKind = BuildingId | 'people' | 'lamp' | 'quests' | 'trade' | 'decor' | 'away' | 'intro' | 'research' | 'night' | 'dawn' | 'help';

export interface PanelHost {
  village(): Village;
  away(): Away | null;
  /** 알리려는 밤의 결과 */
  dawn(): NightReport | null;
  /** 밤의 결과를 다 보았다 */
  dawnSeen(): void;
  /** 짙은 안개 밤을 직접 지키러 나선다 */
  /** again이면 놓친 어젯밤을 다시 막는다. */
  defend(again?: boolean): void;
  /** 저절로 치른 밤의 결과를 알린다 */
  settled(report: NightReport): void;
  /** 마을이 바뀌었으니 저장하고 화면을 맞춘다. 별조개로 끝낸 공사가 있으면 함께 넘긴다. */
  changed(events?: readonly VillageEvent[]): void;
  /** 탐험 화면을 연다 */
  explore(kind: 'map' | 'heroes'): void;
  /** 첫인사를 마쳤다. 길잡이를 마다했으면 skip이 true */
  greeted(skip: boolean): void;
}

const STYLES = {
  pink: { face: THEME.pink, lip: THEME.pinkDeep },
  green: { face: THEME.mint, lip: THEME.mintDeep },
  yellow: { face: THEME.butter, lip: THEME.butterDeep },
  neutral: { face: THEME.card, lip: THEME.shadow },
} as const;
type Style = keyof typeof STYLES;

const LEFT = 10;
const WIDTH = GAME_WIDTH - LEFT * 2;
const PAD = 14;
const INNER_LEFT = LEFT + PAD;
const INNER_RIGHT = LEFT + WIDTH - PAD;
const MIDDLE = GAME_WIDTH / 2;

/** 작은 수는 소수 한 자리까지 적는다. */
const short = (value: number): string => (value < 10 ? String(Math.round(value * 10) / 10) : formatAmount(value));

/** 눌러서 들어가는 둥근 버튼. 꺼져 있으면 옅어지고 누르면 안 된다는 소리만 난다. */
export function panelButton(
  scene: Phaser.Scene,
  parent: Container,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  style: Style,
  onTap: () => void,
  enabled = true,
  icon?: FogIcon,
): void {
  const face = height - 3;
  const radius = Math.min(11, face / 2);
  const back = scene.add.graphics();
  const text = addText(scene, 0, 0, label, { originX: 0.5, originY: 0.5, color: THEME_CSS.inkDeep });
  const room = width - (icon ? 24 : 8);
  text.setScale(Math.min(1, room / text.width));
  const mark = icon ? scene.add.image(0, 0, iconTexture(scene, icon)).setDisplaySize(14, 14) : null;
  const span = text.displayWidth + (mark ? 17 : 0);
  const draw = (pressed: boolean): void => {
    const offset = pressed && enabled ? 2 : 0;
    back.clear();
    back.fillStyle(STYLES[style].lip, 1).fillRoundedRect(x, y + 3, width, face, radius);
    back.fillStyle(STYLES[style].face, 1).fillRoundedRect(x, y + offset, width, face, radius);
    const middle = y + offset + face / 2;
    text.setPosition(Math.round(x + width / 2 + (mark ? 8.5 : 0)), Math.round(middle));
    mark?.setPosition(x + width / 2 - span / 2 + 7, middle);
  };
  draw(false);
  if (!enabled) for (const part of [back, text, mark]) part?.setAlpha(0.45);
  const zone = addTapZone(scene, x, y, width, height, draw, () => {
    if (!enabled) {
      sfx.deny();
      return;
    }
    sfx.click();
    vibrate(8);
    onTap();
  });
  parent.add([back, text]);
  if (mark) parent.add(mark);
  parent.add(zone);
}

export class HarborPanels {
  kind: PanelKind | null = null;
  private view: Container | null = null;
  /** 창이 차지한 세로 자리 */
  box: { top: number; bottom: number } | null = null;
  /** 길잡이가 짚는 단추의 자리 */
  marks: Partial<Record<'build' | 'auto', { x: number; y: number; width: number; height: number }>> = {};
  private page = 0;
  private signature = '';
  /** 창을 다시 그리지 않고 글과 막대만 맞추는 일(남은 시간 같은 것) */
  private live: (() => void)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: PanelHost,
    private readonly depth: number,
  ) {}

  open(kind: PanelKind): void {
    this.close();
    this.kind = kind;
    this.marks = {};
    const view = this.scene.add.container(0, 0).setDepth(this.depth);
    this.view = view;
    const { height } = this.scene.scale;
    const scrim = this.scene.add.rectangle(0, 0, GAME_WIDTH, height, THEME.inkDeep, 0.38).setOrigin(0, 0).setInteractive();
    scrim.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close());
    view.add(scrim);
    if (kind === 'people') this.buildPeople(view);
    else if (kind === 'lamp') this.buildLamp(view);
    else if (kind === 'quests') this.buildQuests(view);
    else if (kind === 'trade') this.buildTrade(view);
    else if (kind === 'decor') this.buildDecor(view);
    else if (kind === 'away') this.buildAway(view);
    else if (kind === 'intro') this.buildIntro(view);
    else if (kind === 'help') this.buildHelp(view);
    else if (kind === 'research') this.buildResearch(view);
    else if (kind === 'night') this.buildNight(view);
    else if (kind === 'dawn') this.buildDawn(view);
    else this.buildBuilding(view, kind);
    this.signature = this.signatureOf(kind);
    this.runLive();
  }

  close(): void {
    if (this.kind === 'dawn') this.host.dawnSeen();
    this.view?.destroy(true);
    this.view = null;
    this.kind = null;
    this.box = null;
    this.live = [];
  }

  /** 창에 보이는 것이 달라졌으면 다시 그리고, 아니면 흐르는 글만 맞춘다. */
  sync(): void {
    if (!this.kind) return;
    if (this.kind !== 'dawn' && this.signatureOf(this.kind) !== this.signature) this.open(this.kind);
    else this.runLive();
  }

  private runLive(): void {
    for (const step of this.live) step();
  }

  private act(change: () => readonly VillageEvent[] | void): void {
    const events = change();
    this.host.changed(events ?? []);
    this.sync();
  }

  private signatureOf(kind: PanelKind): string {
    const village = this.host.village();
    const crew = `${JOBS.map((id) => `${village.levels[id]}:${village.workers[id]}`).join(',')}|${village.people}|${village.sick}`;
    if (kind === 'people') return `${crew}|${village.levels.hut}|${village.levels.light}`;
    if (kind === 'lamp') return `${village.lamp}|${burnsOil(village)}|${village.festival.left > 0}|${canFestival(village, Date.now())}|${rankDayOf(Date.now())}`;
    if (kind === 'quests') return `${village.quests.day}|${village.deeds.points}|${village.shells}|${village.quests.list.map((quest) => `${Math.floor(quest.done)}${quest.claimed}`).join(',')}`;
    if (kind === 'trade') return `${RESOURCES.map((id) => `${tradeBlock(village, id, Date.now())}${formatAmount(village.stock[id])}`).join(',')}|${tradesLeft(village, Date.now())}|${spareLots(village)}|${village.shells}|${village.voyage.iron}`;
    if (kind === 'decor') return DECORS.map((id) => `${decorBlock(village, id)}${Object.keys(lacking(village, decorCost(id))).join('')}`).join(',');
    if (kind === 'away' || kind === 'intro' || kind === 'dawn' || kind === 'help') return kind;
    if (kind === 'research') {
      const { levels, work } = village.research;
      return `${village.levels.bench}|${RESEARCHES.map((id) => `${levels[id]}${studyBlock(village, id)}`).join(',')}|${work?.id}|${work ? `${rushCost(work)}${village.shells >= rushCost(work)}` : ''}`;
    }
    if (kind === 'night') return `${nightPhase(village, Date.now())}|${guardOf(village).total}|${village.levels.light}|${heldSoFar(village, Date.now())}|${village.night.held}|${missedNight(village, Date.now())?.now}`;
    const work = village.works.find((item) => item.id === kind);
    const lack = Object.keys(lacking(village, costOf(kind, village.levels[kind] + 1))).join(',');
    const needs = missingFor(village).map(({ id }) => id).join(',');
    const enough = work ? village.shells >= rushCost(work) : '';
    return `${crew}|${village.levels[kind]}|${buildBlock(village, kind)}|${lack}|${needs}|${enough}|${work ? rushCost(work) : ''}|${kind === 'bench' && canStudy(village)}`;
  }

  // ───────── 공통 ─────────

  /** 창의 바탕과 제목, 닫기 버튼. 내용이 놓일 맨 위 y를 돌려준다. */
  private frame(view: Container, title: string, contentHeight: number, closable = true): number {
    const { scene } = this;
    const height = contentHeight + 52;
    const top = Math.max(6, Math.round((scene.scale.height - height) / 2));
    this.box = { top, bottom: top + height };
    const back = scene.add.graphics();
    drawPanel(back, LEFT, top, WIDTH, height - 3, { depth: 3, radius: 16 });
    // 창 안쪽을 눌렀을 때 뒤의 막이 눌려 닫히지 않게 한다.
    view.add([back, scene.add.zone(LEFT, top, WIDTH, height).setOrigin(0, 0).setInteractive()]);
    view.add(addText(scene, INNER_LEFT, top + 11, title, { size: 16, color: THEME_CSS.inkDeep }));
    if (closable) panelButton(scene, view, INNER_RIGHT - 42, top + 9, 44, 24, '닫기', 'neutral', () => this.close());
    return top + 42;
  }

  private text(view: Container, x: number, y: number, content: string, options: { color?: string; small?: boolean; right?: boolean; center?: boolean; room?: number } = {}): Phaser.GameObjects.Text {
    const text = addText(this.scene, x, y, content, {
      size: options.small === false ? FONT_SIZE.normal : FONT_SIZE.small,
      color: options.color ?? THEME_CSS.sub,
      originX: options.right ? 1 : options.center ? 0.5 : 0,
      originY: 0.5,
    });
    if (options.room && text.width > options.room) text.setScale(options.room / text.width);
    view.add(text);
    return text;
  }

  private icon(view: Container, x: number, y: number, icon: FogIcon, size = 14): void {
    view.add(this.scene.add.image(x, y, iconTexture(this.scene, icon)).setDisplaySize(size, size));
  }

  private rule(view: Container, y: number): void {
    view.add(this.scene.add.rectangle(INNER_LEFT, y, INNER_RIGHT - INNER_LEFT, 1, THEME.dim).setOrigin(0, 0.5));
  }

  /** 일하는 사람 수를 바꾸는 단추 둘과 그 사이의 수 */
  private stepper(view: Container, right: number, middle: number, id: JobId): void {
    const village = this.host.village();
    const count = village.workers[id];
    const slots = slotsOf(village.levels[id]);
    const change = (step: number) => (): void => this.act(() => setWorkers(village, id, village.workers[id] + step));
    panelButton(this.scene, view, right - 28, middle - 13, 28, 26, '+', 'green', change(1), count < slots && idle(village) > 0);
    this.text(view, right - 46, middle, `${count}/${slots}`, { color: THEME_CSS.inkDeep, small: false, center: true });
    panelButton(this.scene, view, right - 92, middle - 13, 28, 26, '-', 'neutral', change(-1), count > 0);
  }

  // ───────── 건물 ─────────

  private buildBuilding(view: Container, id: BuildingId): void {
    const { scene } = this;
    const village = this.host.village();
    const level = village.levels[id];
    const next = level + 1;
    const def = BUILDING[id];
    const job = JOBS.find((item) => item === id);
    const work = village.works.find((item) => item.id === id);
    const block = buildBlock(village, id);
    const lines = this.effectLines(id, level);
    const needs = id === 'light' && block !== 'top' && !work ? missingFor(village) : [];
    const showStaff = job !== undefined && level > 0;
    const sails = (id === 'dock' || id === 'bench' || id === 'wall' || id === 'light' || (id === 'hut' && village.levels.light >= DECOR[DECORS[0]].unlock)) && level > 0;
    const bodyHeight = 58 + lines.length * 15 + (showStaff ? 34 : 0) + (sails ? 42 : 0) + (needs.length > 0 ? 8 + needs.length * 15 : 0);
    const tail = block === 'top' || block === 'locked' ? 26 : 72;
    let y = this.frame(view, level > 0 ? `${def.name} ${level}레벨` : def.name, bodyHeight + tail);

    // 그림과 소개
    const art = id === 'light' ? lightTexture(scene, Math.max(1, level), !isDark(village)) : buildingTexture(scene, id, Math.max(1, level));
    const image = scene.add.image(INNER_LEFT + 28, y + 24, art);
    image.setScale(Math.min(56 / image.width, 52 / image.height));
    view.add(image);
    view.add(
      addText(scene, INNER_LEFT + 64, y + 24, def.about, { color: THEME_CSS.ink, originY: 0.5, wrapWidth: 124, lineSpacing: 2 }),
    );
    y += 58;
    for (const line of lines) {
      this.text(view, INNER_LEFT, y, line, { room: INNER_RIGHT - INNER_LEFT });
      y += 15;
    }
    if (showStaff && job) {
      this.icon(view, INNER_LEFT + 7, y + 13, 'person');
      this.text(view, INNER_LEFT + 18, y + 13, '일하는 주민', { color: THEME_CSS.ink });
      this.stepper(view, INNER_RIGHT, y + 13, job);
      y += 34;
    }
    if (sails) {
      const all = INNER_RIGHT - INNER_LEFT;
      const half = (all - 6) / 2;
      if (id === 'bench') {
        panelButton(scene, view, INNER_LEFT, y, all, 32, '연구하기', 'yellow', () => this.open('research'), true, 'flask');
        if (canStudy(village)) this.icon(view, INNER_RIGHT - 3, y + 3, 'up', 12);
      } else if (id === 'light') {
        panelButton(scene, view, INNER_LEFT, y, all, 32, '하람의 길잡이 책', 'yellow', () => {
          this.page = 0;
          this.open('help');
        }, true, 'story');
      } else if (id === 'hut') panelButton(scene, view, INNER_LEFT, y, all, 32, '마을 꾸미기', 'yellow', () => this.open('decor'), true, 'mood-good');
      else if (id === 'wall') panelButton(scene, view, INNER_LEFT, y, all, 32, '짙은 안개 밤 살피기', 'yellow', () => this.open('night'), true, 'moon');
      else {
        this.sailButtons(view, y, half);
      }
      y += 42;
    }
    if (needs.length > 0) {
      y += 4;
      for (const need of needs) {
        this.text(view, INNER_LEFT, y, `먼저 ${BUILDING[need.id].name} ${need.level}레벨이 필요해요`, { color: THEME_CSS.bad });
        this.text(view, INNER_RIGHT, y, `지금 ${village.levels[need.id]}레벨`, { right: true });
        y += 15;
      }
      y += 4;
    }
    if (block === 'top' || block === 'locked') {
      const note = block === 'top' ? '지금은 여기까지예요. 더 높은 레벨은 준비 중이에요' : `등대가 ${def.unlock}레벨이 되면 지을 수 있어요`;
      this.text(view, MIDDLE, y + 8, note, { color: THEME_CSS.accent, center: true, room: INNER_RIGHT - INNER_LEFT });
      return;
    }
    this.rule(view, y - 2);
    if (work) {
      this.workBar(view, y + 6, id);
      return;
    }
    this.costRow(view, y + 13, id, next);
    if (!block) this.marks.build = { x: INNER_LEFT, y: y + 30, width: INNER_RIGHT - INNER_LEFT, height: 34 };
    panelButton(scene, view, INNER_LEFT, y + 30, INNER_RIGHT - INNER_LEFT, 34, this.buildLabel(block, id, next), block ? 'neutral' : 'pink', () => {
      this.act(() => {
        if (build(village, id)) sfx.stack();
      });
    }, !block);
  }

  private sailButtons(view: Container, y: number, half: number): void {
    panelButton(this.scene, view, INNER_LEFT, y, half, 32, '안개 지도', 'yellow', () => this.host.explore('map'), true, 'compass');
    panelButton(this.scene, view, INNER_LEFT + half + 6, y, half, 32, '영웅', 'neutral', () => this.host.explore('heroes'), true, 'friend');
  }

  private buildLabel(block: BuildBlock | null, id: BuildingId, next: number): string {
    if (block === 'needs') return '갖춰야 할 건물이 있어요';
    if (block === 'light') return `등대가 ${next}레벨이 되면 올려요`;
    if (block === 'busy') return '두 곳이 공사 중이에요';
    if (block === 'cost') return '자원이 모자라요';
    return next === 1 ? `${BUILDING[id].name} 짓기` : `${next}레벨로 올리기`;
  }

  /** 지금과 다음 레벨을 견주는 줄들 */
  private effectLines(id: BuildingId, level: number): string[] {
    const village = this.host.village();
    const next = level + 1;
    const top = buildBlock(village, id) === 'top';
    const compare = (now: string, then: string): string => (level === 0 ? then : top || now === then ? now : `${now}, 다음 레벨 ${then}`);
    if (id === 'light') {
      const opens = BUILDINGS.filter((item) => BUILDING[item].unlock === next).map((item) => BUILDING[item].name);
      const lines = [`다른 건물은 등대 레벨까지 올릴 수 있어요`];
      if (opens.length > 0) lines.push(`${next}레벨: 안개가 걷히고 ${opens.join(', ')} 자리가 나와요`);
      return lines;
    }
    if (id === 'hut') return [`살 수 있는 주민 ${compare(`${housing(level)}명`, `${housing(next)}명`)}`];
    if (id === 'dock') {
      const lines = [`영웅 레벨은 ${compare(`${levelCap(level)}까지`, `${levelCap(next)}까지`)}`];
      return level === 0 ? ['지으면 하람, 마루, 나리가 함께해요', ...lines] : lines;
    }
    if (id === 'bench') {
      const step = (at: number): string => `${studySteps(at)}단계까지`;
      return [`연구 ${compare(step(level), step(next))}`];
    }
    if (id === 'wall') return [`지키는 힘 ${compare(formatAmount(wallPower(village, level)), formatAmount(wallPower(village, next)))}`, '화요일과 금요일 밤에 힘을 보태요'];
    const slots = `일자리 ${compare(`${slotsOf(level)}칸`, `${slotsOf(next)}칸`)}`;
    if (id === 'herb') {
      const care = (at: number): string => `${short(SICK.care * 1.2 ** (at - 1))}명`;
      return [`한 사람이 1시간에 낫게 하는 주민 ${compare(care(level), care(next))}`, slots, '앓는 사람이 없으면 차를 끓여 기분을 올려요'];
    }
    const name = RESOURCE_NAME[BUILDING[id].makes ?? 'wood'];
    return [`한 사람이 1분에 ${name} ${compare(short(rateAt(id, level)), short(rateAt(id, next)))}`, slots];
  }

  private costRow(view: Container, middle: number, id: BuildingId, next: number): void {
    const village = this.host.village();
    this.costIcons(view, middle, costOf(id, next));
    this.icon(view, INNER_RIGHT - 46, middle, 'hammer');
    this.text(view, INNER_RIGHT, middle, formatTime(buildSeconds(village, id, next)), { right: true, room: 38 });
  }

  /** 드는 자원을 늘어놓는다. 모자란 것은 붉게 적는다. */
  private costIcons(view: Container, middle: number, cost: Cost, left = INNER_LEFT): void {
    const lack = lacking(this.host.village(), cost);
    let x = left;
    for (const resource of RESOURCES) {
      const need = cost[resource];
      if (need === undefined) continue;
      this.icon(view, x + 7, middle, resource);
      const label = this.text(view, x + 16, middle, formatAmount(need), { color: lack[resource] === undefined ? THEME_CSS.good : THEME_CSS.bad });
      x += 22 + label.width;
    }
  }

  /** 공사가 얼마나 되었는지와, 별조개로 바로 끝내는 버튼 */
  private workBar(view: Container, top: number, id: BuildingId): void {
    const find = (): { left: number; total: number } | undefined => this.host.village().works.find((item) => item.id === id);
    this.rushBar(view, top, find, () => rush(this.host.village(), id));
  }

  private rushBar(view: Container, top: number, find: () => { left: number; total: number } | null | undefined, finish: () => readonly VillageEvent[]): void {
    const { scene } = this;
    const width = INNER_RIGHT - INNER_LEFT;
    const bar = scene.add.graphics();
    view.add(bar);
    const label = this.text(view, MIDDLE, top + 8, '', { color: THEME_CSS.inkDeep, center: true });
    this.live.push(() => {
      const work = find();
      if (!work) return;
      bar.clear();
      bar.fillStyle(THEME.dim, 1).fillRoundedRect(INNER_LEFT, top, width, 15, 7.5);
      bar.fillStyle(THEME.mint, 1).fillRoundedRect(INNER_LEFT, top, Math.max(15, width * (1 - work.left / work.total)), 15, 7.5);
      label.setText(`${formatTime(work.left)} 남았어요`);
    });
    const village = this.host.village();
    const work = find();
    if (!work) return;
    const need = rushCost(work);
    panelButton(scene, view, INNER_LEFT, top + 24, width, 34, `별조개 ${need}개로 바로 끝내기`, 'yellow', () => this.act(finish), village.shells >= need, 'shell');
  }

  // ───────── 주민 ─────────

  private buildPeople(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const jobs = JOBS.filter((id) => village.levels[id] > 0);
    const row = 36;
    let y = this.frame(view, '주민', 40 + Math.max(1, jobs.length) * row + 58);
    const sick = village.sick > 0 ? `, 앓는 ${village.sick}명` : '';
    this.text(view, INNER_LEFT, y + 4, `주민 ${village.people}/${housing(village.levels.hut)}명, 쉬는 ${idle(village)}명${sick}`, { color: THEME_CSS.ink, small: false, room: 192 });
    const mood = this.text(view, INNER_LEFT, y + 21, '');
    this.live.push(() => {
      const now = this.host.village();
      const effect = Math.round((0.75 + now.mood / 200 - 1) * 100);
      mood.setText(`기분 ${Math.round(now.mood)}: 모두의 일 ${effect >= 0 ? '+' : ''}${effect}%`);
    });
    y += 36;
    if (jobs.length === 0) this.text(view, MIDDLE, y + row / 2, '일할 곳을 먼저 지어요', { center: true });
    for (const id of jobs) {
      this.rule(view, y);
      const makes = BUILDING[id].makes;
      if (makes) this.icon(view, INNER_LEFT + 8, y + row / 2, makes, 18);
      else this.icon(view, INNER_LEFT + 8, y + row / 2, 'sick', 16);
      this.text(view, INNER_LEFT + 22, y + 12, BUILDING[id].name, { color: THEME_CSS.inkDeep, small: false });
      const detail = this.text(view, INNER_LEFT + 22, y + 26, '');
      this.live.push(() => {
        const now = this.host.village();
        if (!makes) {
          detail.setText(now.sick > 0 ? '앓는 주민 돌보기' : '차 끓여 기분 올리기');
        } else {
          const used = usedPerMinute(now, makes);
          const net = madePerMinute(now, makes) - used;
          detail.setText(`1분에 ${net >= 0 ? '+' : '-'}${short(Math.abs(net))}`).setColor(net < 0 ? THEME_CSS.bad : THEME_CSS.sub);
        }
        detail.setScale(Math.min(1, 74 / Math.max(1, detail.width)));
      });
      this.stepper(view, INNER_RIGHT, y + row / 2, id);
      y += row;
    }
    this.rule(view, y);
    this.marks.auto = { x: INNER_LEFT, y: y + 8, width: INNER_RIGHT - INNER_LEFT, height: 32 };
    panelButton(scene, view, INNER_LEFT, y + 8, INNER_RIGHT - INNER_LEFT, 32, '알아서 맡기기', 'pink', () => {
      this.act(() => autoAssign(village, weatherOf(village, rankDayOf(Date.now()))));
    }, jobs.length > 0);
    this.text(view, MIDDLE, y + 50, '먹을 것과 기름을 먼저 채우고, 다음 공사에 맞춰요', { center: true, room: 192, color: THEME_CSS.faint });
  }

  // ───────── 등불 ─────────

  private buildLamp(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const now = Date.now();
    const day = rankDayOf(now);
    const row = 38;
    let y = this.frame(view, '등불과 날씨', 48 + LAMPS.length * row + 78);
    for (const [index, label] of ['오늘', '내일'].entries()) {
      const weather = weatherOf(village, day + index);
      this.text(view, INNER_LEFT, y + 6 + index * 17, label);
      this.icon(view, INNER_LEFT + 32, y + 6 + index * 17, `weather-${weather}`);
      this.text(view, INNER_LEFT + 44, y + 6 + index * 17, `${WEATHER[weather].name}: ${WEATHER[weather].about}`, { color: THEME_CSS.ink, room: 148 });
    }
    y += 40;
    const burning = burnsOil(village);
    for (const lamp of LAMPS) {
      this.rule(view, y);
      const chosen = burning && village.lamp === lamp;
      this.text(view, INNER_LEFT, y + 12, LAMP[lamp].name, { color: THEME_CSS.inkDeep, small: false });
      const lasts = this.text(view, INNER_LEFT + 40, y + 12, '', { color: THEME_CSS.accent, room: 92 });
      if (burning) {
        this.live.push(() => {
          const left = oilSeconds(this.host.village(), lamp);
          lasts.setText(left === Infinity ? '기름이 늘어나요' : left <= 0 ? '기름이 없어요' : `기름 ${formatTime(left)}어치`);
          lasts.setScale(Math.min(1, 92 / Math.max(1, lasts.width)));
        });
      }
      this.text(view, INNER_LEFT, y + 27, LAMP[lamp].about, { room: 134 });
      panelButton(scene, view, INNER_RIGHT - 50, y + 6, 50, 26, chosen ? '켜는 중' : '켜기', chosen ? 'yellow' : 'neutral', () => {
        this.act(() => {
          village.lamp = lamp;
        });
      }, burning && !chosen ? true : chosen);
      y += row;
    }
    this.rule(view, y);
    if (!burning) this.text(view, MIDDLE, y + 11, `지금은 장작으로 켜요. ${OIL.from}레벨부터 기름을 써요`, { center: true, room: 192, color: THEME_CSS.accent });
    else this.text(view, MIDDLE, y + 11, '기름이 떨어지면 불이 꺼지고 주민이 앓아요', { center: true, room: 192, color: THEME_CSS.faint });
    y += 22;
    if (village.festival.left > 0) {
      const left = this.text(view, MIDDLE, y + 22, '', { center: true, color: THEME_CSS.good, small: false });
      this.live.push(() => left.setText(`축제 중! 모두 두 배 (${formatTime(this.host.village().festival.left)})`));
      return;
    }
    const ready = canFestival(village, now);
    panelButton(scene, view, INNER_LEFT, y + 2, INNER_RIGHT - INNER_LEFT, 32, ready ? '등대 축제 열기' : '축제는 내일 다시 열어요', ready ? 'pink' : 'neutral', () => {
      this.act(() => {
        if (openFestival(village, Date.now())) sfx.fanfare();
      });
    }, ready);
    this.text(view, MIDDLE, y + 44, '하루 한 번, 한 시간 동안 모두 두 배로 만들어요', { center: true, room: 192, color: THEME_CSS.faint });
  }

  // ───────── 의뢰 ─────────

  private buildQuests(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const row = 40;
    let y = this.frame(view, '오늘의 의뢰', village.quests.list.length * row + 84);
    y -= 4;
    village.quests.list.forEach((quest, index) => {
      this.rule(view, y);
      const def = QUESTS[quest.id];
      const unit = quest.id === 'bright' ? '분' : '번';
      this.text(view, INNER_LEFT, y + 13, def.text, { color: THEME_CSS.inkDeep, small: false, room: 124 });
      this.text(view, INNER_LEFT, y + 28, `${Math.floor(quest.done)}/${def.goal}${unit}`);
      if (quest.claimed) this.text(view, INNER_RIGHT - 28, y + row / 2, '받았어요', { center: true, color: THEME_CSS.good });
      else {
        panelButton(scene, view, INNER_RIGHT - 58, y + 6, 58, 28, `${questShells(village)}개`, questReady(quest) ? 'pink' : 'neutral', () => {
          this.act(() => {
            if (claimQuest(village, index) > 0) sfx.coin();
          });
        }, questReady(quest), 'shell');
      }
      y += row;
    });
    this.rule(view, y);
    this.icon(view, INNER_LEFT + 7, y + 17, 'shell', 16);
    this.text(view, INNER_LEFT + 20, y + 11, `별조개 ${village.shells}개`, { color: THEME_CSS.inkDeep });
    this.text(view, INNER_LEFT + 20, y + 25, `하나로 공사나 연구를 ${SHELL_SECONDS / 60}분 줄여요`, { room: 110 });
    panelButton(scene, view, INNER_RIGHT - 58, y + 5, 58, 26, village.levels.light < TRADE.from ? `등대 ${TRADE.from}` : '교환소', 'yellow', () => this.open('trade'), village.levels.light >= TRADE.from);
    y += 37;
    this.rule(view, y);
    this.icon(view, INNER_LEFT + 7, y + 20, 'star', 16);
    this.text(view, INNER_LEFT + 20, y + 13, `이번 주 활약 ${village.deeds.points}점`, { color: THEME_CSS.inkDeep });
    this.text(view, INNER_LEFT + 20, y + 27, '안개를 걷고 짐승을 막아 주간 랭킹에서 겨뤄요', { room: 170 });
  }

  // ───────── 별조개 교환소 ─────────

  private buildTrade(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const now = Date.now();
    const left = tradesLeft(village, now);
    const row = 36;
    let y = this.frame(view, '별조개 교환소', RESOURCES.length * row + 110);
    this.text(view, INNER_LEFT, y + 2, left > 0 ? `오늘 ${left}번 더 바꿀 수 있어요` : '오늘은 다 바꿨어요. 내일 다시 와요', { color: THEME_CSS.ink, small: false, room: 192 });
    this.text(view, INNER_LEFT, y + 18, '바꿀 때마다 값이 두 배가 되고, 다음 날 돌아와요', { room: 192 });
    y += 30;
    for (const resource of RESOURCES) {
      const block = tradeBlock(village, resource, now);
      this.rule(view, y);
      this.icon(view, INNER_LEFT + 9, y + row / 2, resource, 19);
      this.text(view, INNER_LEFT + 23, y + 12, `${RESOURCE_NAME[resource]} ${formatAmount(tradePrice(village, resource, now))}`, { color: block === 'cost' ? THEME_CSS.bad : THEME_CSS.inkDeep, small: false, room: 104 });
      this.text(view, INNER_LEFT + 23, y + 26, `지금 ${formatAmount(village.stock[resource])}`);
      panelButton(scene, view, INNER_RIGHT - 58, y + 4, 58, 28, `${TRADE.shells}개`, block === null ? 'pink' : 'neutral', () => {
        this.act(() => {
          if (trade(village, resource, Date.now()) > 0) sfx.coin();
        });
      }, block === null, 'shell');
      y += row;
    }
    this.rule(view, y);
    const lots = spareLots(village);
    const forge = canForge(village.voyage);
    this.text(view, INNER_LEFT, y + 13, '별 셋 영웅의 남는 조각', { color: THEME_CSS.inkDeep, small: false });
    this.text(view, INNER_LEFT, y + 28, lots > 0 ? `${lots * SPARE.each}개를 한꺼번에 바꿔요` : `한 영웅의 조각이 ${SPARE.each}개 모이면 바꿔요`, { room: 192 });
    const swap = (into: 'iron' | 'shells') => (): void =>
      this.act(() => {
        if (tradeSpare(village, into) > 0) sfx.coin();
      });
    const half = (INNER_RIGHT - INNER_LEFT - 6) / 2;
    const some = Math.max(1, lots);
    panelButton(scene, view, INNER_LEFT, y + 39, half, 30, `무쇠 ${some * SPARE.iron}개`, lots > 0 && forge ? 'pink' : 'neutral', swap('iron'), lots > 0 && forge, 'iron');
    panelButton(scene, view, INNER_LEFT + half + 6, y + 39, half, 30, `별조개 ${some * SPARE.shells}개`, lots > 0 ? 'pink' : 'neutral', swap('shells'), lots > 0, 'shell');
  }

  // ───────── 마을 꾸미기 ─────────

  private buildDecor(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const row = 46;
    let y = this.frame(view, '마을 꾸미기', DECORS.length * row + 20);
    this.text(view, INNER_LEFT, y + 2, `하나 놓을 때마다 주민의 기분이 ${DECOR_MOOD}만큼 올라요`, { color: THEME_CSS.ink, room: 192 });
    y += 14;
    for (const id of DECORS) {
      const def = DECOR[id];
      const block = decorBlock(village, id);
      this.rule(view, y);
      const image = scene.add.image(INNER_LEFT + 15, y + row / 2, decorTexture(scene, id));
      image.setScale(Math.min(30 / image.width, 38 / image.height));
      if (block === 'locked') image.setAlpha(0.4);
      view.add(image);
      this.text(view, INNER_LEFT + 35, y + 12, def.name, { color: THEME_CSS.inkDeep, small: false });
      if (block === 'owned' || block === 'locked') this.text(view, INNER_LEFT + 35, y + 29, def.about, { room: 104 });
      else this.costIcons(view, y + 31, decorCost(id), INNER_LEFT + 33);
      if (block === 'owned') this.text(view, INNER_RIGHT - 25, y + row / 2, '놓았어요', { center: true, color: THEME_CSS.good });
      else {
        panelButton(scene, view, INNER_RIGHT - 50, y + 9, 50, 28, block === 'locked' ? `등대 ${def.unlock}` : '놓기', block === null ? 'pink' : 'neutral', () => {
          this.act(() => {
            if (decorate(village, id)) sfx.fanfare();
          });
        }, block === null);
      }
      y += row;
    }
  }

  // ───────── 작업대의 연구 ─────────

  private buildResearch(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const { levels, work } = village.research;
    const row = 47;
    let y = this.frame(view, '작업대 연구', RESEARCHES.length * row + (work ? 66 : 20)) - 4;
    const icons: Readonly<Record<ResearchId, FogIcon>> = { craft: 'hammer', wick: 'oil', frame: 'frame', drill: 'harpoon', mortar: 'wall' };
    for (const id of RESEARCHES) {
      const def = RESEARCH[id];
      const level = levels[id];
      const block = studyBlock(village, id);
      this.rule(view, y);
      this.icon(view, INNER_LEFT + 8, y + 15, icons[id], 16);
      this.text(view, INNER_LEFT + 21, y + 11, `${def.name} ${level}/${RESEARCH_TOP}`, { color: THEME_CSS.inkDeep, small: false, room: 116 });
      const percent = (at: number): string => `${Math.round(def.each * at * 1000) / 10}%`;
      this.text(view, INNER_LEFT + 21, y + 24, block === 'top' ? `${def.about} (${percent(level)})` : `${def.about} (${percent(level)}, 다음 ${percent(level + 1)})`, { room: 111 });
      if (work?.id === id) this.text(view, INNER_RIGHT - 28, y + row / 2, '연구 중', { center: true, color: THEME_CSS.accent });
      else if (block === 'top') this.text(view, INNER_RIGHT - 28, y + row / 2, '다 익혔어요', { center: true, color: THEME_CSS.good });
      else {
        this.costIcons(view, y + 38, studyCost(id, level + 1), INNER_LEFT + 14);
        const label = block === 'bench' ? `작업대 ${benchFor(level + 1)}` : '연구';
        panelButton(scene, view, INNER_RIGHT - 54, y + 5, 54, 26, label, block === null ? 'pink' : 'neutral', () => {
          this.act(() => {
            if (startStudy(village, id)) sfx.stack();
          });
        }, block === null);
        this.text(view, INNER_RIGHT, y + 39, formatTime(studySeconds(village, level + 1)), { right: true, room: 52 });
      }
      y += row;
    }
    this.rule(view, y);
    if (work) this.rushBar(view, y + 8, () => this.host.village().research.work, () => rushStudy(this.host.village()));
    else this.text(view, MIDDLE, y + 12, '한 번에 하나씩, 마을을 닫아 두어도 이어져요', { center: true, room: 192, color: THEME_CSS.faint });
  }

  // ───────── 짙은 안개 밤 ─────────

  private buildNight(view: Container): void {
    const { scene } = this;
    const village = this.host.village();
    const now = Date.now();
    const phase = nightPhase(village, now);
    const guard = guardOf(village);
    const missed = phase === 'open' ? null : missedNight(village, now);
    const held = phase === 'open' ? heldSoFar(village, now) : (missed?.now ?? 0);
    const row = 34;
    let y = this.frame(view, '짙은 안개 밤', 24 + 66 + WAVES * row + 50);
    const when = this.text(view, MIDDLE, y + 4, '', { center: true, color: phase === 'open' ? THEME_CSS.bad : missed ? THEME_CSS.accent : THEME_CSS.ink });
    this.live.push(() => {
      const time = Date.now();
      const wait = untilNight(this.host.village(), time);
      const hours = Math.floor(wait / 3600);
      when.setText(
        phase === 'open'
          ? '안개 짐승이 몰려왔어요! 자정까지 직접 지킬 수 있어요'
          : missed
            ? '어젯밤을 놓쳤나요? 오늘 한 번 다시 막아 봐요'
          : phase === 'later'
            ? `오늘 밤 ${NIGHT.hour - 12}시에 몰려와요 (${formatTime(wait)} 남음)`
            : `다음 밤까지 ${hours >= 24 ? `${Math.floor(hours / 24)}일 ${hours % 24}시간` : formatTime(wait)}`,
      );
      when.setScale(Math.min(1, 192 / when.width));
    });
    y += 18;
    this.rule(view, y);
    // 지키는 힘을 이루는 것들
    const parts: [string, string][] = [
      ['편성한 영웅', formatAmount(guard.party)],
      ['쉬는 영웅', `+${formatAmount(guard.rest)}`],
      ['방벽', village.levels.wall > 0 ? `+${formatAmount(guard.wall)}` : '아직 없어요'],
      ['등불', guard.lamp === 1 ? '그대로' : `${guard.lamp > 1 ? '+' : '-'}${Math.round(Math.abs(guard.lamp - 1) * 100)}%`],
    ];
    parts.forEach(([name, value], index) => {
      const left = INNER_LEFT + (index % 2) * 100;
      const middle = y + 12 + Math.floor(index / 2) * 15;
      this.text(view, left, middle, name, { room: 48 });
      this.text(view, left + 92, middle, value, { right: true, color: THEME_CSS.ink, room: 42 });
    });
    this.text(view, INNER_LEFT, y + 47, '지키는 힘', { color: THEME_CSS.inkDeep, small: false });
    this.text(view, INNER_RIGHT, y + 47, formatAmount(guard.total), { right: true, color: THEME_CSS.inkDeep, small: false });
    y += 62;
    for (let wave = 0; wave < WAVES; wave += 1) {
      this.rule(view, y);
      const need = waveNeed(village, wave);
      this.text(view, INNER_LEFT, y + 11, `${['첫', '두', '세'][wave]} 번째 물결`, { color: THEME_CSS.inkDeep });
      this.text(view, INNER_LEFT, y + 24, `힘 ${formatAmount(need)}`);
      NIGHT_PACKS[packOf(village)][wave].forEach((id, index) => {
        const image = scene.add.image(INNER_LEFT + 64 + index * 17, y + row / 2, beastTexture(scene, id));
        view.add(image.setScale(18 / image.width));
      });
      const [word, color] = wave < held ? ['막았어요', THEME_CSS.good] : guard.total >= need ? ['저절로 막아요', THEME_CSS.good] : guard.total >= need * 0.75 ? ['해볼 만해요', THEME_CSS.accent] : ['버거워요', THEME_CSS.bad];
      this.text(view, INNER_RIGHT, y + row / 2, word, { right: true, color, room: 50 });
      y += row;
    }
    this.rule(view, y);
    this.text(view, MIDDLE, y + 11, missed ? '더 막은 만큼 받고, 그만큼 주민이 나아요' : '많이 막을수록 더 받고, 놓치면 주민 몇이 앓아누워요', { center: true, room: 192, color: THEME_CSS.faint });
    const half = (INNER_RIGHT - INNER_LEFT - 6) / 2;
    if (phase === 'open') {
      panelButton(scene, view, INNER_LEFT, y + 22, half, 34, '맡겨 두기', 'neutral', () => {
        const report = holdNow(village, Date.now());
        if (report) this.host.settled(report);
      });
      panelButton(scene, view, INNER_LEFT + half + 6, y + 22, half, 34, '직접 지키기', 'pink', () => this.host.defend());
      return;
    }
    panelButton(scene, view, INNER_LEFT, y + 22, half, 34, '영웅 키우기', 'yellow', () => this.host.explore('heroes'));
    if (missed) panelButton(scene, view, INNER_LEFT + half + 6, y + 22, half, 34, '다시 막기', 'pink', () => this.host.defend(true));
    else panelButton(scene, view, INNER_LEFT + half + 6, y + 22, half, 34, '등불 살피기', 'neutral', () => this.open('lamp'));
  }

  /** 밤의 결과 */
  private buildDawn(view: Container): void {
    const report = this.host.dawn();
    if (!report) return;
    const { held, sick, reward, byHand } = report;
    const goods = RESOURCES.filter((resource) => (reward.goods?.[resource] ?? 0) > 0);
    const extra = [reward.shells ? `별조개 ${reward.shells}개` : '', reward.shards ? `${HERO[reward.shards.hero].name} 조각 ${reward.shards.count}개` : '', reward.iron ? `무쇠 ${reward.iron}개` : ''].filter(Boolean).join(', ');
    const notes = [sick > 0 ? `안개가 스며들어 ${sick}명이 앓아누웠어요` : sick < 0 ? `안개가 물러가서 ${-sick}명이 나았어요` : held === WAVES ? '아무도 앓지 않았어요' : '', byHand && held > 0 ? '영웅들과 함께 직접 지켰어요' : '', held < WAVES ? '영웅과 방벽을 키우면 더 막을 수 있어요' : '', !report.again && missedNight(this.host.village(), Date.now())?.day === report.day ? '오늘 안에 한 번 다시 막아 볼 수 있어요' : ''].filter(Boolean);
    const title = report.again ? (held > 0 ? '어젯밤을 다시 막았어요!' : '이번에도 밀렸어요') : held === WAVES ? '섬을 지켜 냈어요!' : held > 0 ? '안개 밤이 지나갔어요' : '안개에 밀렸어요';
    let y = this.frame(view, title, 56 + (goods.length > 0 ? 42 : 0) + 20 + notes.length * 16 + 44, false);
    for (let wave = 0; wave < WAVES; wave += 1) {
      const icon = this.scene.add.image(MIDDLE + (wave - 1) * 40, y + 16, iconTexture(this.scene, 'wall')).setDisplaySize(30, 30);
      view.add(wave < held ? icon : icon.setTint(0x9a94b8).setAlpha(0.35));
    }
    this.text(view, MIDDLE, y + 43, `물결 ${WAVES}번 가운데 ${held}번을 막았어요`, { center: true, color: THEME_CSS.inkDeep, small: false, room: 192 });
    y += 56;
    goods.forEach((resource, index) => {
      const x = MIDDLE + (index - (goods.length - 1) / 2) * 56;
      this.icon(view, x, y + 9, resource, 20);
      this.text(view, x, y + 28, `+${formatAmount(reward.goods?.[resource] ?? 0)}`, { center: true, color: THEME_CSS.good, small: false });
    });
    if (goods.length > 0) y += 42;
    this.text(view, MIDDLE, y + 6, extra, { center: true, color: THEME_CSS.good, small: false, room: 192 });
    y += 20;
    for (const note of notes) {
      this.text(view, MIDDLE, y + 6, note, { center: true, color: THEME_CSS.ink, room: 192 });
      y += 16;
    }
    panelButton(this.scene, view, MIDDLE - 50, y + 8, 100, 30, '좋아요', 'pink', () => this.close());
  }

  // ───────── 돌아왔을 때와 첫인사 ─────────

  private buildAway(view: Container): void {
    const away = this.host.away();
    if (!away) return;
    const built = away.events.flatMap((event) => (event.kind === 'built' ? [`${BUILDING[event.id].name} ${event.level}레벨 완성`] : event.kind === 'studied' ? [`${RESEARCH[event.id].name} ${event.level}단계 연구를 마쳤어요`] : []));
    const count = (kind: VillageEvent['kind']): number => away.events.filter((event) => event.kind === kind).length;
    const notes = [...built.slice(0, 3)];
    if (count('arrived') > 0) notes.push(`새 주민 ${count('arrived')}명이 왔어요`);
    if (count('dark') > 0) notes.push('기름이 떨어져 등대가 꺼졌어요');
    if (count('sick') > count('healed')) notes.push(`${count('sick') - count('healed')}명이 안개에 앓아누웠어요`);
    const gains = RESOURCES.filter((resource) => away.piles[resource] > 0);
    let y = this.frame(view, '자리를 비운 동안', 22 + (gains.length > 0 ? 44 : 0) + notes.length * 16 + 54, false);
    this.text(view, MIDDLE, y + 4, `${formatTime(Math.floor(away.seconds / 60) * 60)} 동안 마을이 돌아갔어요`, { center: true });
    y += 20;
    if (gains.length > 0) {
      const step = 48;
      gains.forEach((resource, index) => {
        const x = MIDDLE + (index - (gains.length - 1) / 2) * step;
        this.icon(view, x, y + 10, resource, 20);
        this.text(view, x, y + 29, `+${formatAmount(away.piles[resource])}`, { center: true, color: THEME_CSS.good, small: false });
      });
      y += 44;
    }
    for (const note of notes) {
      this.text(view, MIDDLE, y + 4, note, { center: true, color: THEME_CSS.ink });
      y += 16;
    }
    this.text(view, MIDDLE, y + 6, `건물에는 ${AWAY_SECONDS / 3600}시간까지 쌓여요`, { center: true, color: THEME_CSS.faint });
    panelButton(this.scene, view, MIDDLE - 50, y + 18, 100, 30, '좋아요', 'pink', () => this.close());
  }

  private buildIntro(view: Container): void {
    let y = this.frame(view, '안개섬에 온 걸 환영해요', 226, false);
    const { scene } = this;
    const light = scene.add.image(MIDDLE + 30, y + 95, lightTexture(scene, 1, true)).setOrigin(0.5, standing(LIGHT_SIZE));
    light.setScale(0.8);
    const face = scene.add.image(MIDDLE - 34, y + 95, heroTexture(scene, 'haram')).setOrigin(0.5, standing(HERO_SIZE));
    face.setScale(1.45);
    view.add([light, face]);
    y += 112;
    const lines = ['저는 등대지기 하람이에요', '보랏빛 안개 속에 등대 하나가 켜졌어요', '건물을 짓고 주민을 모아 섬을 밝혀요', '화면을 닫아도 마을은 계속 돌아가요'];
    for (const line of lines) {
      this.text(view, MIDDLE, y, line, { center: true, color: THEME_CSS.ink, room: 192 });
      y += 16;
    }
    const start = (skip: boolean) => (): void => {
      this.close();
      this.host.greeted(skip);
    };
    panelButton(scene, view, INNER_LEFT, y + 6, 74, 34, '혼자 할래요', 'neutral', start(true));
    panelButton(scene, view, INNER_LEFT + 80, y + 6, INNER_RIGHT - INNER_LEFT - 80, 34, '하람과 시작하기', 'pink', start(false));
  }

  // ───────── 길잡이 책 ─────────

  private buildHelp(view: Container): void {
    const { scene } = this;
    const { title, lines } = HANDBOOK[this.page];
    const most = Math.max(...HANDBOOK.map((page) => page.lines.length));
    let y = this.frame(view, title, 74 + most * 18 + 44);
    const village = this.host.village();
    const art = [
      lightTexture(scene, village.levels.light, true),
      buildingTexture(scene, 'hut', Math.max(1, village.levels.hut)),
      buildingTexture(scene, 'oil', Math.max(1, village.levels.oil)),
      buildingTexture(scene, 'dock', Math.max(1, village.levels.dock)),
      buildingTexture(scene, 'wall', Math.max(1, village.levels.wall)),
    ][this.page];
    const face = scene.add.image(MIDDLE - 36, y + 64, heroTexture(scene, 'haram')).setOrigin(0.5, standing(HERO_SIZE));
    const image = scene.add.image(MIDDLE + 30, y + 32, art);
    view.add([image.setScale(Math.min(90 / image.width, 72 / image.height)), face.setScale(1.15)]);
    y += 84;
    for (const line of lines) {
      this.text(view, MIDDLE, y, line, { center: true, color: THEME_CSS.ink, room: 192 });
      y += 18;
    }
    y += (most - lines.length) * 18;
    const turn = (step: number) => (): void => {
      this.page = (this.page + step + HANDBOOK.length) % HANDBOOK.length;
      this.open('help');
    };
    panelButton(scene, view, INNER_LEFT, y, 60, 30, '이전', 'neutral', turn(-1));
    this.text(view, MIDDLE, y + 14, `${this.page + 1}/${HANDBOOK.length}`, { center: true });
    panelButton(scene, view, INNER_RIGHT - 60, y, 60, 30, '다음', 'yellow', turn(1));
  }
}
