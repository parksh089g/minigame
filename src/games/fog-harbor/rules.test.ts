import { describe, expect, it } from 'vitest';
import { rankDayOf, rankDayStart } from '../../online/protocol';
import { play, REGULAR } from './bot';
import { joinFirst } from './heroes';
import { AWAY_SECONDS, BUILDINGS, FESTIVAL, JOBS, LIGHT_NEEDS, LIGHT_SECONDS, QUEST_SHELLS, QUESTS, RESOURCES, TOP_LEVEL, BUILDING } from './data';
import {
  advance,
  autoAssign,
  boostOf,
  build,
  buildBlock,
  catchUp,
  claimQuest,
  costOf,
  createVillage,
  employed,
  formatAmount,
  formatTime,
  goalOf,
  harvest,
  housing,
  isDark,
  moodTarget,
  normalizeVillage,
  oilSeconds,
  openCrate,
  openFestival,
  pileCap,
  reputationOf,
  rollQuests,
  rush,
  secondsFor,
  setWorkers,
  weatherOf,
  type Village,
} from './rules';

const T = Date.parse('2027-01-04T19:00:00+09:00');
const HOUR = 3600;

/** 등대와 건물이 모두 그 레벨이고 자원이 넉넉한 마을 */
function grown(level: number): Village {
  const village = createVillage(T);
  for (const id of BUILDINGS) village.levels[id] = level >= BUILDING[id].unlock ? level : 0;
  for (const resource of RESOURCES) village.stock[resource] = 1e7;
  village.people = housing(level);
  autoAssign(village, 'clear');
  return village;
}

describe('마을의 시간', () => {
  it('일하는 만큼 건물에 쌓이고, 거두면 창고로 간다', () => {
    const village = createVillage(T);
    village.levels.lumber = 1;
    setWorkers(village, 'lumber', 2);
    advance(village, 60, T + 60_000);
    expect(village.piles.wood).toBeGreaterThan(15);
    const before = village.stock.wood;
    const got = harvest(village, 'wood');
    expect(village.stock.wood).toBe(before + got);
    expect(harvest(village, 'wood')).toBe(0);
  });

  it('잘게 흘리나 한꺼번에 흘리나 거의 같다', () => {
    const a = grown(4);
    const b = structuredClone(a);
    advance(a, HOUR, T + HOUR * 1000);
    for (let second = 1; second <= HOUR; second += 1) advance(b, 1, T + second * 1000);
    for (const resource of RESOURCES) expect(Math.abs(a.piles[resource] - b.piles[resource])).toBeLessThan(a.piles[resource] * 0.02 + 5);
    expect(a.mood).toBeCloseTo(b.mood, 0);
  });

  it('닫아 둔 동안은 여덟 시간까지만 흐르고, 공사는 끝까지 간다', () => {
    const village = grown(9);
    village.works = [{ id: 'light', left: 10 * HOUR, total: 10 * HOUR }];
    const twin = structuredClone(village);
    catchUp(twin, T + AWAY_SECONDS * 1000);
    expect(twin.works).toHaveLength(1);
    const away = catchUp(village, T + 30 * HOUR * 1000);
    expect(village.levels.light).toBe(10);
    expect(away.events).toContainEqual({ kind: 'built', id: 'light', level: 10 });
    expect(village.piles).toEqual(twin.piles);
    expect(village.savedAt).toBe(T + 30 * HOUR * 1000);
  });

  it('기기의 시계가 뒤로 가면 아무 일도 없다', () => {
    const village = grown(5);
    const before = structuredClone(village);
    const away = catchUp(village, T - HOUR * 1000);
    expect(away.events).toEqual([]);
    expect({ ...village, savedAt: T }).toEqual(before);
  });

  it('건물에는 정해진 만큼만 쌓인다', () => {
    const village = grown(6);
    village.festival.left = FESTIVAL.seconds;
    advance(village, 20 * HOUR, T + 20 * HOUR * 1000);
    expect(village.piles.stone).toBeLessThanOrEqual(pileCap(village, 'stone'));
  });

  it('기름이 떨어지면 불이 꺼져 기분과 일이 줄지만, 마을은 다시 일어설 수 있다', () => {
    const village = grown(6);
    village.stock.oil = 0;
    setWorkers(village, 'oil', 0);
    expect(isDark(village)).toBe(true);
    const lit = grown(6);
    expect(boostOf(village)).toBeLessThan(boostOf(lit));
    advance(village, 8 * HOUR, T + 8 * HOUR * 1000);
    expect(village.sick).toBeGreaterThan(0);
    expect(village.sick).toBeLessThanOrEqual(village.people / 3);
    autoAssign(village, 'clear');
    advance(village, HOUR, T + 9 * HOUR * 1000);
    expect(isDark(village)).toBe(false);
  });

  it('보통 빛이면 알아서 맡긴 마을은 여덟 시간 동안 불이 꺼지지도 굶지도 않는다', () => {
    for (let level = 2; level <= TOP_LEVEL; level += 1) {
      const village = grown(level);
      village.stock.oil = 0;
      village.stock.fish = 0;
      autoAssign(village, 'clear');
      expect(oilSeconds(village), `등대 ${level}`).toBe(Infinity);
      const events = advance(village, AWAY_SECONDS, T + AWAY_SECONDS * 1000);
      expect(events.some((event) => event.kind === 'dark'), `등대 ${level}`).toBe(false);
      expect(village.piles.fish, `등대 ${level}`).toBeGreaterThan(0);
    }
  });

  it('짙은 안개에는 환하게 켜야 아무도 앓지 않고, 약초집이 앓는 사람을 낫게 한다', () => {
    let day = rankDayOf(T) + 1;
    while (weatherOf({ founded: 0 }, day) !== 'thick') day += 1;
    const until = rankDayStart(day) + 8 * HOUR * 1000;
    const dim = grown(7);
    const bright = grown(7);
    for (const village of [dim, bright]) village.founded = 0;
    setWorkers(dim, 'herb', 0);
    bright.lamp = 'bright';
    advance(dim, 8 * HOUR, until);
    advance(bright, 8 * HOUR, until);
    expect(dim.sick).toBeGreaterThan(0);
    expect(bright.sick).toBe(0);
    expect(moodTarget(dim, 'thick')).toBeLessThan(moodTarget(bright, 'thick'));
    dim.lamp = 'bright';
    setWorkers(dim, 'lumber', 0);
    setWorkers(dim, 'herb', 4);
    advance(dim, 2 * HOUR, until + 2 * HOUR * 1000);
    expect(dim.sick).toBe(0);
  });
});

describe('날씨', () => {
  it('첫날은 맑고, 짙은 안개는 화요일과 금요일에만 오며, 세 날씨가 고루 온다', () => {
    const founded = rankDayOf(T);
    expect(weatherOf({ founded }, founded)).toBe('clear');
    const days = Array.from({ length: 400 }, (_, index) => weatherOf({ founded }, founded + 1 + index));
    days.forEach((weather, index) => {
      // 1970년 1월 1일은 목요일이다.
      const weekday = (founded + 1 + index + 4) % 7;
      expect(weather === 'thick').toBe(weekday === 2 || weekday === 5);
    });
    for (const weather of ['clear', 'haze', 'thick']) expect(days.filter((item) => item === weather).length).toBeGreaterThan(50);
  });
});

describe('짓기', () => {
  it('값을 치르고 시간이 지나면 레벨이 오르고, 새 일터에는 쉬는 주민이 들어간다', () => {
    const village = createVillage(T);
    expect(build(village, 'lumber')).toBe(true);
    expect(build(village, 'lumber')).toBe(false);
    expect(village.levels.lumber).toBe(0);
    advance(village, 10, T + 10_000);
    expect(village.levels.lumber).toBe(1);
    expect(village.workers.lumber).toBe(2);
  });

  it('등대 레벨을 넘거나, 잠겼거나, 갖출 것이 모자라거나, 두 곳이 공사 중이면 지을 수 없다', () => {
    const village = createVillage(T);
    expect(buildBlock(village, 'light')).toBe('needs');
    expect(buildBlock(village, 'quarry')).toBe('locked');
    expect(buildBlock(village, 'hut')).toBe('light');
    build(village, 'lumber');
    village.stock.wood = 500;
    build(village, 'fisher');
    village.levels.light = 3;
    expect(buildBlock(village, 'hut')).toBe('busy');
    const top = grown(TOP_LEVEL);
    expect(buildBlock(top, 'light')).toBe('top');
    const poor = grown(5);
    poor.stock.wood = 0;
    poor.levels.hut = 4;
    expect(buildBlock(poor, 'hut')).toBe('cost');
  });

  it('등대에 필요한 건물은 언제나 그때의 등대로 지을 수 있고, 값은 레벨마다 오른다', () => {
    LIGHT_NEEDS.forEach((needs, index) => {
      const light = index + 1;
      for (const [id, level] of Object.entries(needs)) {
        expect(level, `${id} ${light}`).toBeLessThanOrEqual(light);
        expect(BUILDING[id as keyof typeof BUILDING].unlock, id).toBeLessThanOrEqual(light);
      }
    });
    expect(LIGHT_NEEDS).toHaveLength(TOP_LEVEL - 1);
    expect(LIGHT_SECONDS).toHaveLength(TOP_LEVEL);
    for (const id of BUILDINGS) {
      for (let level = 2; level <= TOP_LEVEL; level += 1) {
        expect(costOf(id, level).wood ?? 0).toBeGreaterThan(costOf(id, level - 1).wood ?? 0);
        expect(secondsFor(id, level)).toBeGreaterThan(id === 'light' && level === 2 ? 0 : secondsFor(id, level - 1) - 1);
      }
    }
  });

  it('별조개로 공사를 바로 끝낸다. 모자라면 그대로다', () => {
    const village = grown(6);
    build(village, 'light');
    village.levels.light = 6;
    const need = Math.ceil(village.works[0]?.left / 300);
    village.shells = need - 1;
    expect(rush(village, 'light')).toEqual([]);
    village.shells = need;
    expect(rush(village, 'light')).toEqual([{ kind: 'built', id: 'light', level: 7 }]);
    expect(village.shells).toBe(0);
  });

  it('평판은 등대가 크게 올리고, 지을 때마다 는다', () => {
    const village = createVillage(T);
    const before = reputationOf(village);
    village.levels.lumber = 1;
    expect(reputationOf(village)).toBe(before + 1);
    village.levels.light = 2;
    expect(Math.floor(reputationOf(village) / 1000)).toBe(2);
  });
});

describe('일자리와 의뢰', () => {
  it('사람 수와 일자리를 넘겨 맡길 수 없다', () => {
    const village = grown(3);
    for (const id of JOBS) setWorkers(village, id, 99);
    expect(employed(village)).toBeLessThanOrEqual(village.people);
    setWorkers(village, 'lumber', -3);
    expect(village.workers.lumber).toBe(0);
  });

  it('의뢰는 날마다 세 개이고, 채우면 한 번만 받는다. 시계를 뒤로 돌려도 다시 나오지 않는다', () => {
    const village = grown(4);
    rollQuests(village, T + 24 * HOUR * 1000);
    expect(village.quests.list).toHaveLength(3);
    const quest = village.quests.list[0];
    expect(claimQuest(village, 0)).toBe(0);
    quest.done = QUESTS[quest.id].goal;
    const shells = village.shells;
    expect(claimQuest(village, 0)).toBe(QUEST_SHELLS);
    expect(claimQuest(village, 0)).toBe(0);
    expect(village.shells).toBe(shells + QUEST_SHELLS);
    rollQuests(village, T);
    expect(village.quests.list[0]).toBe(quest);
  });

  it('축제는 하루 한 번이고 모두 두 배로 만든다', () => {
    const village = grown(4);
    const before = boostOf(village);
    expect(openFestival(village, T)).toBe(true);
    expect(boostOf(village)).toBeCloseTo(before * 2);
    expect(openFestival(village, T + 1000)).toBe(false);
    expect(openFestival(village, T + 24 * HOUR * 1000)).toBe(true);
  });

  it('상자에는 지금 만들 수 있는 자원만 들어 있다', () => {
    const village = createVillage(T);
    village.levels.lumber = 1;
    for (let index = 0; index < 20; index += 1) expect(openCrate(village, () => index / 20).resource).toBe('wood');
  });

  it('다음 할 일은 늘 할 수 있는 것을 가리킨다', () => {
    const village = createVillage(T);
    expect(goalOf(village)).toEqual({ text: '벌목장을 지어요', target: 'lumber' });
    build(village, 'lumber');
    expect(goalOf(village).target).toBe('fisher');
    expect(goalOf(grown(TOP_LEVEL)).target === null || goalOf(grown(TOP_LEVEL)).target === 'people').toBe(true);
  });
});

describe('저장된 값', () => {
  it('저장했다 읽으면 그대로다', () => {
    const village = grown(7);
    // 선착장이 있는 마을에는 첫 영웅들이 있다.
    joinFirst(village.voyage);
    build(village, 'light');
    catchUp(village, T + HOUR * 1000);
    expect(normalizeVillage(JSON.parse(JSON.stringify(village)))).toEqual(village);
  });

  it('망가진 값은 맞는 범위로 다듬고, 마을이 아니면 버린다', () => {
    expect(normalizeVillage(null)).toBeNull();
    expect(normalizeVillage({ levels: {} })).toBeNull();
    const fixed = normalizeVillage({
      savedAt: T,
      levels: { light: 99, hut: 50, lumber: -3 },
      people: 1e9,
      workers: { lumber: 40, fisher: 'x' },
      stock: { wood: -5, oil: Number.NaN },
      works: [{ id: 'light', left: 5 }, { id: 'nope' }, null],
      quests: { day: 1e9, list: [{ id: 'nope' }] },
    });
    if (!fixed) throw new Error('마을이 없다');
    expect(fixed.levels.light).toBe(TOP_LEVEL);
    expect(fixed.levels.lumber).toBe(0);
    expect(fixed.workers.lumber).toBe(0);
    expect(fixed.people).toBe(housing(TOP_LEVEL));
    expect(fixed.stock.wood).toBe(0);
    expect(fixed.works).toEqual([]);
  });
});

describe('글', () => {
  it('큰 수와 시간을 짧게 적는다', () => {
    expect(['9999', '1.2만', '123만']).toEqual([9999.7, 12_999, 1_234_567].map(formatAmount));
    expect(['5초', '1분 30초', '20분', '1시간', '2시간 5분']).toEqual([4.2, 90, 1210, 3600, 7500].map(formatTime));
  });
});

describe('걸리는 날수', () => {
  it('첫날 한 시간이면 등대 5레벨, 하루 네 번 들르면 사흘 안팎에 10레벨, 두 주 안에 15레벨, 다섯 주 안팎에 20레벨이다', () => {
    const { reached, darkVisits } = play(REGULAR, 42);
    expect(reached[1] * 60).toBeLessThan(4);
    expect(reached[4]).toBeLessThan(1.1);
    expect(reached[4]).toBeGreaterThan(0.4);
    expect(reached[9] / 24).toBeGreaterThan(2);
    expect(reached[9] / 24).toBeLessThan(4.5);
    expect(reached[14] / 24).toBeGreaterThan(7);
    expect(reached[14] / 24).toBeLessThan(14);
    expect(reached[19] / 24).toBeGreaterThan(24);
    expect(reached[19] / 24).toBeLessThan(40);
    expect(darkVisits).toBe(0);
  });

  it('하루 한 번, 잠깐만 들러도 막히지 않고 3주 안에 10레벨이 된다', () => {
    const { reached } = play({ firstMinutes: 15, hours: [21], visitMinutes: 4, lamp: 'normal', careful: false, voyage: 'none' }, 21);
    expect(reached.length).toBeGreaterThanOrEqual(10);
  });
});
