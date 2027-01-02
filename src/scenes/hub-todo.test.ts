import { describe, expect, it } from 'vitest';
import { createWeekly, type WeekContext, type WeeklyMission, type WeeklyState } from '../core/weekly';
import { UPGRADES } from '../games/garden-guard/data';
import { createMeta } from '../games/garden-guard/rules';
import { LANTERN_GAME_ID } from '../games/lantern-keeper/data';
import { AWAY, COMPANY_GAME_ID } from '../games/sprout-company/data';
import { createGoals } from '../games/sprout-company/goals';
import { createCompany } from '../games/sprout-company/rules';
import { AWAY_SECONDS, FOG_GAME_ID } from '../games/fog-harbor/data';
import { joinFirst } from '../games/fog-harbor/heroes';
import { createVillage } from '../games/fog-harbor/rules';
import { createMeta as createTowerMeta, createRun as createTowerRun } from '../games/cloud-tower/run';
import { createMeta as createDragonMeta } from '../games/dragon-flock/store';
import { companyTodo, harborTodo, dragonTodo, gardenTodo, lanternTodo, slotTodo, towerTodo, weeklyTodo } from './hub-todo';

describe('등불지기의 오늘 할 일', () => {
  it('멈춰 둔 판이 있으면 지난 시간과 함께 이어 하라고 한다', () => {
    // 이어 할 판은 준비 화면의 첫 쪽에 있으므로, 누르면 여느 때처럼 연다.
    expect(lanternTodo({ t: 452.7 }, false, true)).toEqual({ text: '이어하기 7:32' });
    // 오늘의 판을 했어도, 처음 하는 사람이어도 멈춘 판이 먼저다.
    expect(lanternTodo({ t: 5 }, true, false)).toEqual({ text: '이어하기 0:05' });
  });

  it('해 본 사람에게만 오늘의 판을 아직 안 했다고 알리고, 누르면 오늘의 판 쪽을 연다', () => {
    expect(lanternTodo(null, false, true)).toEqual({ text: '오늘의 판 아직', start: { page: 'daily' } });
    expect(lanternTodo(null, true, true)).toBeNull();
    expect(lanternTodo(null, false, false)).toBeNull();
  });
});

describe('행운 슬롯의 오늘 할 일 (10차 검토 S11)', () => {
  it('두고 간 판이 있으면 오늘의 판보다 먼저 이어 하라고 한다', () => {
    // 이어 하기는 시작 화면에 뜨므로, 누르면 여느 때처럼 연다.
    expect(slotTodo(true, false, true)).toEqual({ text: '이어하기' });
    expect(slotTodo(true, true, false)).toEqual({ text: '이어하기' });
  });

  it('해 본 사람에게만 오늘의 판을 아직 안 했다고 알리고, 누르면 오늘의 판으로 연다', () => {
    expect(slotTodo(false, false, true)).toEqual({ text: '오늘의 판 아직', start: { daily: true } });
    expect(slotTodo(false, true, true)).toBeNull();
    expect(slotTodo(false, false, false)).toBeNull();
  });
});

describe('새싹 컴퍼니의 오늘 할 일', () => {
  const NOW = Date.UTC(2026, 10, 13, 3, 0, 0);
  const TODAY = '2026-11-13';
  const GOALS = { panel: 'goals' };

  /** 오늘의 목표가 이미 정해진 회사. 방금 저장했다. */
  const company = (): ReturnType<typeof createCompany> => {
    const state = createCompany('sprout', NOW - 60_000);
    state.goals = createGoals(TODAY, state.office);
    return state;
  };

  it('세운 회사가 없으면 할 일도 없다', () => {
    expect(companyTodo(null, NOW, TODAY)).toBeNull();
  });

  it('닫아 둔 동안의 수익이 다 찼으면 그것부터 알리고, 누르면 여느 때처럼 연다', () => {
    const state = company();
    state.savedAt = NOW - AWAY.maxSeconds * 1000;
    expect(companyTodo(state, NOW, TODAY)).toEqual({ text: '수익 가득' });
    state.savedAt += 1000;
    expect(companyTodo(state, NOW, TODAY)?.text).not.toBe('수익 가득');
  });

  it('날이 바뀌었으면 새 목표가 기다리고, 누르면 목표 창을 연다', () => {
    const state = company();
    expect(companyTodo(state, NOW, '2026-11-14')).toEqual({ text: '새 목표', start: GOALS });
  });

  it('오늘의 목표를 몇 개 채웠는지 보여 주고, 다 받았으면 할 일이 없다', () => {
    const state = company();
    const goals = state.goals;
    const count = goals.list.length;
    expect(count).toBeGreaterThan(0);
    expect(companyTodo(state, NOW, TODAY)).toEqual({ text: `목표 0/${count}`, start: GOALS });
    goals.progress[0] = goals.list[0].target;
    expect(companyTodo(state, NOW, TODAY)?.text).toBe(`목표 1/${count}`);
    goals.list.forEach((goal, index) => {
      goals.progress[index] = goal.target;
    });
    // 다 채웠어도 받지 않은 보상이 있으면 아직 할 일이다.
    expect(companyTodo(state, NOW, TODAY)?.text).toBe(`목표 ${count}/${count}`);
    goals.claimed = goals.list.map(() => true);
    expect(companyTodo(state, NOW, TODAY)).toBeNull();
  });
});

describe('텃밭 지키기의 오늘 할 일', () => {
  it('해 본 사람이 가진 씨앗으로 살 수 있는 강화가 있으면 알린다', () => {
    const played = { ...createMeta(), runs: 3 };
    expect(gardenTodo({ ...played, seeds: UPGRADES.fence.cost })).toEqual({ text: '강화 가능' });
    expect(gardenTodo({ ...played, seeds: UPGRADES.fence.cost - 1 })).toBeNull();
  });

  it('아직 해 보지 않았으면 씨앗이 있어도 "새 게임"을 둔다', () => {
    expect(gardenTodo({ ...createMeta(), seeds: 500 })).toBeNull();
  });

  it('두고 간 판이 있으면 강화보다 먼저 그 판의 날과 함께 이어 하라고 한다', () => {
    const rich = { ...createMeta(), runs: 3, seeds: 5000 };
    expect(gardenTodo(rich, true)).toEqual({ text: '이어하기' });
    expect(gardenTodo(createMeta(), true)).toEqual({ text: '이어하기' });
    expect(gardenTodo(rich, false)).toEqual({ text: '강화 가능' });
  });
});

describe('큰 게임 주간 미션', () => {
  const WEEK = '2026-11-16';
  const big = (gameId: string, goal: number): WeeklyMission => ({
    id: 'normal',
    kind: 'big',
    title: '큰 게임',
    description: '이번 주의 큰 게임이에요',
    goal,
    reward: 55,
    counts: [gameId],
  });
  const week = (...missions: WeeklyMission[]): WeekContext => ({ weekKey: WEEK, missions });
  const weekly = (plays: Record<string, number>, weekKey: string = WEEK): WeeklyState => ({
    ...createWeekly(),
    weekKey,
    plays,
  });

  it('그 게임의 큰 게임 미션이 남았으면 얼마나 했는지 보인다', () => {
    expect(weeklyTodo(LANTERN_GAME_ID, week(big(LANTERN_GAME_ID, 3)), weekly({ [LANTERN_GAME_ID]: 1 }))).toEqual({
      text: '주간 1/3판',
    });
    // 회사는 출시 한 번이 한 판이다.
    expect(weeklyTodo(COMPANY_GAME_ID, week(big(COMPANY_GAME_ID, 7)), weekly({ [COMPANY_GAME_ID]: 2 }))).toEqual({
      text: '주간 출시 2/7',
    });
    // 등대마을은 공사 하나가 한 판이다.
    expect(weeklyTodo(FOG_GAME_ID, week(big(FOG_GAME_ID, 6)), weekly({ [FOG_GAME_ID]: 4 }))).toEqual({
      text: '주간 공사 4/6',
    });
  });

  it('다 채웠거나, 다른 게임의 미션이거나, 큰 게임 미션이 없는 주면 없다', () => {
    expect(weeklyTodo(LANTERN_GAME_ID, week(big(LANTERN_GAME_ID, 3)), weekly({ [LANTERN_GAME_ID]: 3 }))).toBeNull();
    expect(weeklyTodo(LANTERN_GAME_ID, week(big(COMPANY_GAME_ID, 7)), weekly({}))).toBeNull();
    expect(weeklyTodo(LANTERN_GAME_ID, week(), weekly({}))).toBeNull();
    expect(weeklyTodo(LANTERN_GAME_ID, null, weekly({}))).toBeNull();
  });

  it('기록이 지난주의 것이면 이번 주는 처음부터 센다', () => {
    const lastWeek = weekly({ [LANTERN_GAME_ID]: 5 }, '2026-11-09');
    expect(weeklyTodo(LANTERN_GAME_ID, week(big(LANTERN_GAME_ID, 3)), lastWeek)).toEqual({ text: '주간 0/3판' });
  });
});

describe('구름 탑 모험의 할 일', () => {
  it('하던 판이 있으면 멈춘 층과 함께 이어하기, 없으면 해 본 사람에게 살 수 있는 강화를 알린다', () => {
    const meta = createTowerMeta();
    expect(towerTodo(meta)).toBeNull();
    const run = createTowerRun({ seed: 1, levels: {} });
    run.floor = 4;
    expect(towerTodo({ ...meta, run })).toEqual({ text: '이어하기 4층' });
    expect(towerTodo({ ...meta, shards: 999 })).toBeNull();
    expect(towerTodo({ ...meta, shards: 999, runs: 1 })).toEqual({ text: '강화 가능' });
    // 7층 대장을 물리쳤으면 업적을 받으라고 하고, 도감의 업적 쪽을 연다.
    expect(towerTodo({ ...meta, runs: 1, best: 7 })).toEqual({ text: '업적 받기', start: { mode: 'codex', codexTab: 3 } });
    expect(towerTodo({ ...meta, runs: 1, best: 7, claimed: ['boss1'] })).toBeNull();
  });
});

describe('아기 용 비행대의 할 일', () => {
  it('별사탕으로 올릴 수 있는 건물이 있을 때만 알리고, 누르면 용 마을을 연다', () => {
    const meta = createDragonMeta();
    expect(dragonTodo(meta)).toBeNull();
    expect(dragonTodo({ ...meta, candy: 40 })).toEqual({ text: '강화 가능', start: { village: true } });
    expect(dragonTodo({ ...meta, candy: 9999, nests: { rock: 5, fire: 5, bolt: 5, hatch: 5, candy: 5 } })).toBeNull();
  });

  it('오늘의 비행을 해 본 사람에게만, 오늘 아직 날지 않았으면 알리고 누르면 오늘의 비행 쪽을 연다', () => {
    const open = { ...createDragonMeta(), stars: [1, 1, 1, 1, ...Array<number>(12).fill(0)] };
    const today = 20_820;
    expect(dragonTodo(open, today)).toBeNull();
    const yesterday = { ...open, daily: { day: today - 1, best: 300, plays: 2 } };
    expect(dragonTodo(yesterday, today)).toEqual({ text: '오늘의 비행 아직', start: { daily: true } });
    expect(dragonTodo({ ...open, daily: { day: today, best: 300, plays: 1 } }, today)).toBeNull();
  });

  it('별사탕으로 들어줄 수 있는 주민의 부탁이 있으면 알리고, 누르면 부탁 화면을 연다', () => {
    const today = 20_820;
    const homed = {
      ...createDragonMeta(),
      stars: [1, 1, ...Array<number>(22).fill(0)],
      homes: [1, 1, ...Array<number>(22).fill(0)],
      nests: { rock: 5, fire: 5, bolt: 5, hatch: 5, candy: 5 },
      candy: 29,
    };
    expect(dragonTodo(homed, today)).toBeNull();
    expect(dragonTodo({ ...homed, candy: 60 }, today)).toEqual({ text: '주민의 부탁', start: { requests: true } });
  });
});

describe('안개섬 등대마을의 할 일', () => {
  const T = Date.parse('2027-01-04T19:00:00+09:00');

  it('마을이 없거나 닫은 지 얼마 안 됐으면 할 일이 없다', () => {
    expect(harborTodo(null, T)).toBeNull();
    expect(harborTodo(createVillage(T), T + 60_000)).toBeNull();
  });

  it('닫아 둔 사이 끝난 공사, 꺼진 등대, 가득 찬 건물을 차례로 알린다', () => {
    const village = createVillage(T);
    village.works = [{ id: 'lumber', left: 100, total: 100 }];
    expect(harborTodo(village, T + 99_000)).toBeNull();
    expect(harborTodo(village, T + 100_000)).toEqual({ text: '공사 끝' });
    village.works = [];
    expect(harborTodo(village, T + AWAY_SECONDS * 1000)).toEqual({ text: '수확 가득' });
    village.levels.light = 3;
    village.stock.oil = 0;
    expect(harborTodo(village, T + 60_000)).toEqual({ text: '기름 부족' });
  });

  it('닫아 둔 사이 끝난 연구를 알리고, 짙은 안개 밤이 열려 있으면 그것을 먼저 알린다', () => {
    const night = Date.parse('2027-01-05T22:00:00+09:00');
    const village = createVillage(night - 5 * 86_400_000);
    village.savedAt = night - 7_200_000;
    village.levels.light = 8;
    village.stock.oil = 1e6;
    joinFirst(village.voyage);
    village.research.work = { id: 'craft', left: 1800, total: 1800 };
    expect(harborTodo(village, night - 3_600_000 - 1)).toEqual({ text: '연구 끝' });
    expect(harborTodo(village, night)).toEqual({ text: '안개 밤' });
  });
});
