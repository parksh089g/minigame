/**
 * 아기 용 비행대의 오늘의 비행 쪽: 그날의 내 기록, 출발 버튼, 오늘의 랭킹을 한 화면에 보여 준다.
 * 준비 화면처럼 3D 하늘 위에 카드로 놓이고, 만든 것은 모두 keep에 넘겨서 쪽을 떠날 때 한꺼번에 지운다.
 * 랭킹의 흐름은 다른 게임의 오늘의 랭킹과 같다(online/online.ts의 syncScores, loadDayBoard).
 * 닉네임을 정하지 않았어도 볼 수 있고, 인터넷이 없으면 안내와 "다시 불러오기"만 보이며 비행은 그대로 할 수 있다.
 */
import Phaser from 'phaser';
import { FONT_SIZE, GAME_WIDTH, THEME, THEME_CSS } from '../../config';
import { store } from '../../core/store';
import { addText, drawPanel, PixelButton } from '../../core/ui';
import { failureText, type ApiFailure } from '../../online/api';
import { loadDayBoard, syncScores } from '../../online/online';
import { isJoined, isWaitingToSendDay } from '../../online/profile';
import { rankLabel, type RankBoard, type RankRow } from '../../online/protocol';
import { askNickname } from '../../scenes/nickname';
import { DAILY_TEXT, dayLabel, RANK_TEXT, rankNote } from './daily';
import { DRAGON_GAME_ID } from './data';
import { dailyOn, dragonStore } from './store';

type Keep = <T extends { destroy(): void }>(item: T) => T;

const MARGIN = 10;
const WIDTH = GAME_WIDTH - MARGIN * 2;
const RIGHT = GAME_WIDTH - MARGIN;
/** 위의 소개 카드, 출발 버튼, 랭킹 카드의 자리 */
const TOP = { card: 40, cardHeight: 58, start: 104, startHeight: 34, list: 146 } as const;
const LIST = { pad: 6, note: 16, row: 18 } as const;
const FOOT = { status: 34, gap: 6, button: 30, bottom: 8 } as const;
const MEDALS = [THEME.gold, THEME.skySoft, THEME.butterDeep] as const;

type View = { kind: 'loading' } | { kind: 'failed'; reason: ApiFailure } | { kind: 'ready'; board: RankBoard };

export interface DailyPageOptions {
  depth: number;
  /** 이 기기가 보는 오늘(daily.ts의 dayIndexOf) */
  today: number;
  onStart: () => void;
  onBack: () => void;
}

export function buildDailyPage(scene: Phaser.Scene, keep: Keep, options: DailyPageOptions): void {
  const { depth, today } = options;
  const { height } = scene.scale;
  const at = <T extends Phaser.GameObjects.GameObject & { setDepth(value: number): T }>(item: T, extra = 0): T =>
    keep(item.setDepth(depth + extra));

  keep(
    new PixelButton(scene, { x: 8, y: 8, width: 26, height: 26, icon: 'icon-back', hitPadding: 6, onTap: options.onBack }).setDepth(depth),
  );
  at(addText(scene, 42, 21, DAILY_TEXT.name, { size: 16, color: THEME_CSS.inkDeep, originY: 0.5, stroke: THEME_CSS.white }));
  const date = at(
    addText(scene, RIGHT, 21, dayLabel(today), { size: FONT_SIZE.small, color: THEME_CSS.inkDeep, originX: 1, originY: 0.5, stroke: THEME_CSS.white }),
  );

  // 소개와 내 기록
  const card = at(scene.add.graphics());
  drawPanel(card, MARGIN, TOP.card, WIDTH, TOP.cardHeight, { radius: 12, depth: 2 });
  at(addText(scene, GAME_WIDTH / 2, TOP.card + 12, DAILY_TEXT.intro, { size: FONT_SIZE.small, color: THEME_CSS.ink, originX: 0.5, originY: 0.5 }), 1);
  at(addText(scene, GAME_WIDTH / 2, TOP.card + 27, DAILY_TEXT.rule, { size: FONT_SIZE.small, color: THEME_CSS.sub, originX: 0.5, originY: 0.5 }), 1);
  const record = dailyOn(dragonStore.data, today);
  at(
    addText(scene, GAME_WIDTH / 2, TOP.card + 44, record.plays > 0 ? DAILY_TEXT.best(record.best, record.plays) : DAILY_TEXT.none, {
      color: record.plays > 0 ? THEME_CSS.good : THEME_CSS.sub,
      originX: 0.5,
      originY: 0.5,
    }),
    1,
  );
  keep(
    new PixelButton(scene, {
      x: MARGIN,
      y: TOP.start,
      width: WIDTH,
      height: TOP.startHeight,
      label: DAILY_TEXT.start,
      style: 'green',
      onTap: options.onStart,
    }).setDepth(depth),
  );

  // 오늘의 랭킹
  const footTop = height - FOOT.bottom - FOOT.button - FOOT.gap - FOOT.status;
  const cardHeight = footTop - 6 - TOP.list;
  const listTop = TOP.list + LIST.pad + LIST.note + 2;
  const listHeight = cardHeight - LIST.pad * 2 - LIST.note - 2;
  const maxRows = Math.max(1, Math.floor(listHeight / LIST.row));
  const listCard = at(scene.add.graphics());
  drawPanel(listCard, MARGIN, TOP.list, WIDTH, cardHeight, { radius: 10, depth: 2 });

  let view: View = { kind: 'loading' };
  let sendFailure: ApiFailure | null = null;
  let request = 0;
  let alive = true;
  const listObjects: Array<{ destroy(): void }> = [];
  const footObjects: Array<{ destroy(): void }> = [];
  const clear = (objects: Array<{ destroy(): void }>): void => {
    for (const object of objects) object.destroy();
    objects.length = 0;
  };
  // 쪽을 떠날 때(준비 화면이 keep을 비울 때) 그리던 것과 늦게 오는 답을 함께 버린다.
  keep({
    destroy: () => {
      alive = false;
      clear(listObjects);
      clear(footObjects);
    },
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    alive = false;
  });

  const retry = keep(
    new PixelButton(scene, {
      x: GAME_WIDTH / 2 - 54,
      y: listTop + listHeight / 2 + 6,
      width: 108,
      height: 28,
      label: RANK_TEXT.retry,
      onTap: () => void fetchBoard(true),
    }).setDepth(depth + 1),
  );

  const text = (x: number, y: number, content: string, style: Parameters<typeof addText>[4] = {}): Phaser.GameObjects.Text => {
    const made = addText(scene, x, y, content, { originY: 0.5, ...style }).setDepth(depth + 1);
    listObjects.push(made);
    return made;
  };

  const addRow = (row: RankRow, y: number): void => {
    const left = MARGIN + 8;
    const middle = y + LIST.row / 2;
    const decor = scene.add.graphics().setDepth(depth + 1);
    listObjects.push(decor);
    if (row.mine) {
      decor.fillStyle(THEME.mintSoft, 1);
      decor.fillRoundedRect(MARGIN + 4, y + 1, WIDTH - 8, LIST.row - 2, 6);
    }
    const medal = row.rank <= MEDALS.length;
    if (medal) {
      decor.fillStyle(MEDALS[row.rank - 1], 1);
      decor.fillCircle(left + 8, middle, 7);
    }
    text(left + 8, middle, String(row.rank), {
      size: medal ? FONT_SIZE.normal : FONT_SIZE.small,
      color: medal ? THEME_CSS.inkDeep : THEME_CSS.sub,
      originX: 0.5,
    });
    text(left + 24, middle, row.name, { color: row.mine ? THEME_CSS.good : THEME_CSS.ink });
    text(RIGHT - 10, middle, `${row.score}m`, { color: row.mine ? THEME_CSS.good : THEME_CSS.accent, originX: 1 });
  };

  const addNote = (message: string, offsetY = 0): void => {
    text(GAME_WIDTH / 2, listTop + listHeight / 2 + offsetY, message, {
      size: FONT_SIZE.small,
      color: THEME_CSS.sub,
      align: 'center',
      originX: 0.5,
      wrapWidth: WIDTH - 32,
      lineSpacing: 2,
    });
  };

  function drawList(): void {
    clear(listObjects);
    retry.setVisible(false);
    const day = view.kind === 'ready' ? (view.board.day ?? today) : today;
    date.setText(dayLabel(day));
    const note = text(GAME_WIDTH / 2, TOP.list + LIST.pad + (LIST.note - 2) / 2, `${RANK_TEXT.title} · ${rankNote(day)}`, {
      size: FONT_SIZE.small,
      color: THEME_CSS.good,
      originX: 0.5,
    });
    note.setScale(Math.min(1, (WIDTH - 16) / note.width));
    if (view.kind === 'loading') return addNote(RANK_TEXT.loading);
    if (view.kind === 'failed') {
      addNote(failureText(view.reason), -22);
      retry.setVisible(true);
      return;
    }
    if (view.board.top.length === 0) return addNote(RANK_TEXT.empty);
    view.board.top.slice(0, maxRows).forEach((row, index) => addRow(row, listTop + index * LIST.row));
  }

  const waitingNote = (): string | null => {
    if (sendFailure === null || !isWaitingToSendDay(store.data.online, DRAGON_GAME_ID, today)) return null;
    return sendFailure === 'slow' ? RANK_TEXT.slow : RANK_TEXT.unsent;
  };

  const nameButton = keep(
    new PixelButton(scene, {
      x: MARGIN,
      y: footTop + FOOT.status + FOOT.gap,
      width: WIDTH,
      height: FOOT.button,
      label: '',
      onTap: () => void editName(),
    }).setDepth(depth),
  );

  function drawFoot(): void {
    clear(footObjects);
    const online = store.data.online;
    const joined = isJoined(online);
    const middle = footTop + FOOT.status / 2;
    const panel = scene.add.graphics().setDepth(depth);
    drawPanel(panel, MARGIN, footTop, WIDTH, FOOT.status, { fill: THEME.butterSoft, radius: 9 });
    footObjects.push(panel);
    const add = (x: number, content: string, style: Parameters<typeof addText>[4]): Phaser.GameObjects.Text => {
      const made = addText(scene, x, middle, content, { originY: 0.5, ...style }).setDepth(depth + 1);
      footObjects.push(made);
      return made;
    };
    if (!joined) {
      add(GAME_WIDTH / 2, RANK_TEXT.guest, { size: FONT_SIZE.small, color: THEME_CSS.ink, align: 'center', originX: 0.5, lineSpacing: 1 });
    } else {
      const me = view.kind === 'ready' ? view.board.me : null;
      const waiting = view.kind === 'ready' ? waitingNote() : null;
      const rank = me && waiting === null ? `${rankLabel(me.rank)} · ${me.score}m` : null;
      const status = view.kind !== 'ready' ? '' : (rank ?? waiting ?? RANK_TEXT.none);
      const name = add(MARGIN + 10, online.name, { color: THEME_CSS.good });
      const note = add(RIGHT - 10, status, {
        size: rank ? FONT_SIZE.normal : FONT_SIZE.small,
        color: rank ? THEME_CSS.accent : THEME_CSS.sub,
        align: 'right',
        lineSpacing: 1,
        originX: 1,
      });
      const room = RIGHT - 10 - (name.x + name.width + 6);
      if (note.width > room) note.setFontSize(FONT_SIZE.small).setWordWrapWidth(room, true);
    }
    nameButton.setLabel(joined ? RANK_TEXT.rename : RANK_TEXT.join).setStyle(joined ? 'neutral' : 'green');
  }

  const show = (next: View): void => {
    view = next;
    drawList();
    drawFoot();
  };

  async function fetchBoard(sync: boolean): Promise<void> {
    const mine = (request += 1);
    show({ kind: 'loading' });
    if (sync) {
      const outcome = await syncScores();
      sendFailure = outcome.status === 'failed' ? outcome.reason : null;
    }
    if (!alive || mine !== request) return;
    const result = await loadDayBoard(DRAGON_GAME_ID);
    if (!alive || mine !== request) return;
    show(result.ok ? { kind: 'ready', board: result.data } : { kind: 'failed', reason: result.reason });
  }

  async function editName(): Promise<void> {
    if (!(await askNickname(scene)) || !alive) return;
    drawFoot();
    await fetchBoard(true);
  }

  void fetchBoard(true);
}
