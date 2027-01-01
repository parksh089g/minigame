import { describe, expect, it } from 'vitest';
import { rankDayOf, rankDayStart } from '../../online/protocol';
import { play, REGULAR } from './bot';
import { DECORS, BUILDING, BUILDINGS, NIGHT, RESEARCH, RESEARCH_NEEDS, RESEARCH_TOP, RESEARCHES, RESOURCES, SICK, TOP_LEVEL } from './data';
import { beginNight, finishAgain, finishWave, guardOf, holdNow, missedNight, nightPhase, nightReward, settleNights, untilNight, wallPower, WAVES, waveNeed, waveSetup } from './night';
import { finishFight, startFight } from './battle';
import { benchFor, canStudy, rushStudy, startStudy, studyBlock, studyCost, studySeconds } from './research';
import { harborGoal } from './goal';
import { TILES } from './hero-data';
import { advance, autoAssign, buildSeconds, catchUp, createVillage, goalOf, housing, madePerMinute, normalizeVillage, rushCost, secondsFor, setWorkers, usedPerMinute, type Village } from './rules';
import { joinFirst } from './heroes';
import { teamPower } from './voyage';

const HOUR = 3_600_000;
/** 2027년 1월 4일 월요일 */
const MONDAY = Date.parse('2027-01-04T12:00:00+09:00');
const at = (day: number, hour: number): number => rankDayStart(rankDayOf(MONDAY) + day) + hour * HOUR;

/** 월요일 전에 세운, 모든 건물이 그 레벨인 마을 */
function grown(level: number): Village {
  const village = createVillage(MONDAY - 10 * 24 * HOUR);
  for (const id of BUILDINGS) village.levels[id] = level >= BUILDING[id].unlock ? level : 0;
  for (const resource of RESOURCES) village.stock[resource] = 1e8;
  village.people = housing(level);
  village.savedAt = MONDAY;
  joinFirst(village.voyage);
  settleNights(village, MONDAY);
  return village;
}
const strong = (village: Village): void => {
  for (const id of village.voyage.party) village.voyage.heroes[id].level = 60;
};

describe('짙은 안개 밤의 때', () => {
  it('화요일과 금요일 밤 아홉 시부터 자정까지 직접 지킬 수 있고, 한 번 치르면 끝난다', () => {
    const village = grown(8);
    expect(nightPhase(village, at(0, 22))).toBe('none');
    expect(nightPhase(village, at(1, 10))).toBe('later');
    expect(nightPhase(village, at(1, 21.1))).toBe('open');
    expect(nightPhase(village, at(4, 23.9))).toBe('open');
    expect(untilNight(village, at(0, 21))).toBe(24 * 3600);
    expect(untilNight(village, at(1, 22))).toBe(0);
    expect(holdNow(village, at(1, 22))?.day).toBe(rankDayOf(at(1, 22)));
    expect(nightPhase(village, at(1, 23))).toBe('done');
    expect(holdNow(village, at(1, 23))).toBeNull();
    expect(untilNight(village, at(1, 23))).toBe(70 * 3600);
  });

  it('등대가 낮거나 영웅이 없으면 오지 않는다', () => {
    expect(nightPhase(grown(NIGHT.from - 1), at(1, 22))).toBe('none');
    const alone = grown(8);
    alone.voyage.party = [];
    expect(nightPhase(alone, at(1, 22))).toBe('none');
    expect(settleNights(alone, at(9, 12))).toEqual([]);
  });

  it('처음 부른 날보다 앞선 밤은 치르지 않고, 오래 비우면 가까운 두 밤만 치른다. 시계를 뒤로 돌려도 다시 오지 않는다', () => {
    const fresh = grown(8);
    fresh.night.done = 0;
    expect(settleNights(fresh, at(30, 12))).toEqual([]);
    expect(settleNights(fresh, at(30, 13))).toEqual([]);
    const village = grown(8);
    expect(settleNights(village, at(1, 23.9))).toEqual([]);
    const reports = settleNights(village, at(29, 12));
    expect(reports.map(({ day }) => day - rankDayOf(MONDAY))).toEqual([25, 22].reverse());
    expect(settleNights(village, at(29, 13))).toEqual([]);
    expect(settleNights(village, at(3, 13))).toEqual([]);
    expect(nightPhase(village, at(4, 22))).toBe('done');
  });
});

describe('짙은 안개 밤의 싸움', () => {
  it('지키는 힘이 물결의 세기만큼이면 저절로 막는다', () => {
    for (const light of [6, 8, 9, 11, 12, 15]) {
      const village = grown(light);
      for (let wave = 0; wave < WAVES; wave += 1) {
        // 지키는 힘이 물결의 세기와 같아지도록 영웅을 키운다.
        for (let level = 1; guardOf(village).total < waveNeed(village, wave) * 1.02; level += 1) for (const id of village.voyage.party) village.voyage.heroes[id].level = level;
        expect(finishFight(startFight(waveSetup(village, wave))), `등대 ${light} 물결 ${wave}`).toBe(true);
      }
    }
  });

  it('방벽과 환한 등불과 쉬는 영웅이 지키는 힘을 더한다', () => {
    const village = grown(9);
    const before = guardOf(village);
    expect(before.total).toBe(before.party + before.wall);
    village.lamp = 'bright';
    expect(guardOf(village).total).toBeGreaterThan(before.total);
    village.research.levels.mortar = 5;
    expect(guardOf(village).wall / before.wall).toBeCloseTo(1.4, 2);
    village.voyage.joined.push('bau');
    expect(guardOf(village).rest).toBeGreaterThan(0);
    expect(wallPower(village, 10)).toBeGreaterThan(wallPower(village, 9));
    expect(wallPower(village, 0)).toBe(0);
  });

  it('놓친 물결만큼 주민이 앓을 뿐 자원도 주민도 줄지 않고, 막은 만큼 더 받는다', () => {
    const weak = grown(10);
    const { stock, people } = structuredClone(weak);
    const lost = holdNow(weak, at(1, 22));
    expect(lost?.held).toBe(0);
    expect(weak.sick).toBeGreaterThan(0);
    expect(weak.sick).toBeLessThanOrEqual(weak.people * SICK.most);
    expect(weak.people).toBe(people);
    for (const resource of RESOURCES) expect(weak.stock[resource]).toBeGreaterThanOrEqual(stock[resource]);
    const village = grown(10);
    strong(village);
    const shells = village.shells;
    const won = holdNow(village, at(1, 22));
    expect(won).toMatchObject({ held: WAVES, sick: 0, byHand: false });
    expect(village.shells).toBe(shells + NIGHT.shells[WAVES]);
    for (let held = 1; held <= WAVES; held += 1) {
      expect(nightReward(village, held, MONDAY).goods?.wood ?? 0).toBeGreaterThan(nightReward(village, held - 1, MONDAY).goods?.wood ?? 0);
    }
  });

  it('직접 지키면 물결마다 이어지고, 하다 만 밤은 막은 물결부터 저절로 이어진다', () => {
    const village = grown(10);
    expect(finishWave(village, true, at(1, 22))).toBeNull();
    expect(finishWave(village, true, at(1, 22.1))).toBeNull();
    expect(finishWave(village, true, at(1, 22.2))).toMatchObject({ held: 3, byHand: true });
    const lost = grown(10);
    finishWave(lost, true, at(1, 22));
    expect(finishWave(lost, false, at(1, 22.1))).toMatchObject({ held: 1, byHand: true });
    const left = grown(10);
    finishWave(left, true, at(1, 23));
    const read = normalizeVillage(JSON.parse(JSON.stringify({ ...left, savedAt: at(1, 23) })));
    expect(read?.night).toEqual(left.night);
    expect(settleNights(left, at(2, 9))).toMatchObject([{ held: 1, byHand: true }]);
    // 밤이 지난 뒤에 끝난 싸움은 적지 않는다.
    expect(finishWave(left, true, at(2, 0.1))).toBeNull();
  });
});

describe('작업대의 연구', () => {
  it('작업대 레벨을 따라 한 번에 하나씩 하고, 끝나면 단계가 오른다', () => {
    const village = grown(6);
    village.levels.bench = 1;
    expect(canStudy(village)).toBe(true);
    expect(startStudy(village, 'craft')).toBe(true);
    expect(studyBlock(village, 'wick')).toBe('busy');
    const events = advance(village, 3600, MONDAY + HOUR);
    expect(events).toContainEqual({ kind: 'studied', id: 'craft', level: 1 });
    expect(studyBlock(village, 'craft')).toBe('bench');
    village.levels.bench = benchFor(2);
    village.stock.wood = 0;
    expect(studyBlock(village, 'craft')).toBe('cost');
    expect(canStudy(grown(5))).toBe(false);
  });

  it('닫아 둔 동안에도 끝까지 가고, 별조개로 당길 수 있다', () => {
    const village = grown(TOP_LEVEL);
    village.research.levels.craft = RESEARCH_TOP - 1;
    startStudy(village, 'craft');
    const work = village.research.work;
    if (!work) throw new Error('연구가 없다');
    work.left = 20 * 3600;
    const twin = structuredClone(village);
    const price = rushCost(work);
    catchUp(village, MONDAY + 21 * HOUR);
    expect(village.research).toMatchObject({ levels: { craft: RESEARCH_TOP }, work: null });
    expect(studyBlock(village, 'craft')).toBe('top');
    twin.shells = price - 1;
    expect(rushStudy(twin)).toEqual([]);
    twin.shells += 1;
    expect(rushStudy(twin)).toContainEqual({ kind: 'studied', id: 'craft', level: RESEARCH_TOP });
    expect(twin.shells).toBe(0);
  });

  it('연구마다 적힌 대로 마을이 나아진다', () => {
    const village = grown(10);
    setWorkers(village, 'lumber', 3);
    const wood = madePerMinute(village, 'wood');
    const oil = usedPerMinute(village, 'oil');
    const power = teamPower(village);
    village.research.levels = { craft: 10, wick: 10, frame: 10, drill: 10, mortar: 10 };
    expect(madePerMinute(village, 'wood') / wood).toBeCloseTo(1 + RESEARCH.craft.each * 10);
    expect(usedPerMinute(village, 'oil') / oil).toBeCloseTo(1 - RESEARCH.wick.each * 10);
    expect(buildSeconds(village, 'light', 11) / secondsFor('light', 11)).toBeCloseTo(1 - RESEARCH.frame.each * 10);
    expect(teamPower(village) / power).toBeCloseTo(1 + RESEARCH.drill.each * 10);
  });

  it('필요한 작업대와 값과 시간은 단계마다 오르고, 작업대를 돕는 영웅이 있으면 빨리 끝난다', () => {
    const village = grown(TOP_LEVEL);
    expect(RESEARCH_NEEDS[RESEARCH_TOP - 1]).toBeLessThanOrEqual(TOP_LEVEL);
    for (const id of RESEARCHES) {
      for (let level = 1; level < RESEARCH_TOP; level += 1) {
        expect(benchFor(level + 1)).toBeGreaterThan(benchFor(level));
        expect(studySeconds(village, level + 1)).toBeGreaterThanOrEqual(studySeconds(village, level));
        const sum = (value: number): number => RESOURCES.reduce((total, key) => total + (studyCost(id, value)[key] ?? 0), 0);
        expect(sum(level + 1)).toBeGreaterThan(sum(level));
        expect(sum(level)).toBeGreaterThan(0);
      }
    }
    const before = studySeconds(village, 9);
    village.voyage.joined.push('sora');
    expect(studySeconds(village, 9)).toBeLessThan(before);
  });

  it('저장된 연구와 밤은 맞는 범위로 다듬고, 2단계의 저장도 읽힌다', () => {
    const village = grown(12);
    startStudy(village, 'drill');
    const saved = JSON.parse(JSON.stringify(village)) as Record<string, unknown>;
    expect(normalizeVillage(saved)?.research).toEqual(village.research);
    const broken = normalizeVillage({ ...saved, research: { levels: { craft: 99, wick: 'x' }, work: { id: 'nope' } }, night: { done: 1e9, held: 9, fighting: { day: 'x' } } });
    expect(broken?.research).toEqual({ levels: { craft: RESEARCH_TOP, wick: 0, frame: 0, drill: 0, mortar: 0 }, work: null });
    expect(broken?.night).toEqual({ done: rankDayOf(MONDAY), held: 3, again: null, fighting: null });
    delete saved.research;
    delete saved.night;
    const old = normalizeVillage(saved);
    expect(old?.night.done).toBe(0);
    expect(old?.research.work).toBeNull();
  });
});

describe('할 일 줄', () => {
  it('몰려온 밤을 가장 먼저 알리고, 마을이 기다릴 때는 연구를 권한다', () => {
    const village = grown(9);
    expect(harborGoal(village, at(1, 22)).target).toBe('night');
    expect(harborGoal(village, at(0, 12))).toEqual(goalOf(village));
    // 공사도 일자리도 다 찬 마을. 자원은 연구할 만큼만 있다.
    autoAssign(village, 'clear');
    village.works = [];
    village.stock.wood = 5000;
    village.stock.stone = 5000;
    village.stock.fish = 5000;
    expect(goalOf(village).waiting).toBe(true);
    expect(harborGoal(village, at(0, 12)).target).toBe('research');
    startStudy(village, 'craft');
    village.voyage.cleared = TILES.map((tile) => tile.id);
    expect(harborGoal(village, at(1, 12)).target).toBe('night');
    expect(harborGoal(village, at(0, 12)).target).toBe('decor');
    village.decor = [...DECORS];
    expect(harborGoal(village, at(0, 12))).toEqual(goalOf(village));
  });
});

describe('자정을 넘긴 밤과 놓친 밤', () => {
  it('자정 전에 나섰으면 자정이 지나도 끝까지 지킬 수 있고, 너무 늦으면 남은 물결은 저절로 치른다', () => {
    const village = grown(10);
    strong(village);
    expect(beginNight(village, at(1, 23.98))).toBe(true);
    expect(settleNights(village, at(2, 0.05))).toEqual([]);
    expect(nightPhase(village, at(2, 0.05))).toBe('open');
    expect(untilNight(village, at(2, 0.05))).toBe(0);
    expect(finishWave(village, true, at(2, 0.05))).toBeNull();
    expect(finishWave(village, true, at(2, 0.1))).toBeNull();
    expect(finishWave(village, true, at(2, 0.15))).toMatchObject({ held: WAVES, byHand: true, day: rankDayOf(at(1, 12)) });
    expect(settleNights(village, at(2, 9))).toEqual([]);
    const slow = grown(10);
    beginNight(slow, at(1, 23.98));
    expect(nightPhase(slow, at(2, 0.6))).not.toBe('open');
    expect(settleNights(slow, at(2, 0.6))).toHaveLength(1);
    // 나서지 않은 밤은 자정에 끝난다.
    expect(beginNight(grown(10), at(2, 0.05))).toBe(false);
  });

  it('놓친 밤은 다음 날 한 번 다시 막아서, 더 막은 만큼 받고 그만큼 낫는다', () => {
    const village = grown(10);
    const [lost] = settleNights(village, at(2, 9));
    expect(lost).toMatchObject({ held: 0, byHand: false });
    expect(missedNight(village, at(2, 9))?.now).toBe(0);
    const read = normalizeVillage(JSON.parse(JSON.stringify({ ...village, savedAt: at(2, 9) })));
    expect(read?.night).toEqual(village.night);
    village.works = [{ id: 'light', left: 9e9, total: 9e9 }];
    const { shells, sick } = village;
    expect(sick).toBeGreaterThan(0);
    expect(finishAgain(village, true, at(2, 10))).toBeNull();
    expect(finishAgain(village, true, at(2, 10))).toBeNull();
    const report = finishAgain(village, true, at(2, 10));
    expect(report).toMatchObject({ held: WAVES, again: true, sick: -sick });
    expect(village.sick).toBe(0);
    expect(village.shells).toBe(shells + NIGHT.shells[WAVES] - NIGHT.shells[0]);
    expect(finishAgain(village, true, at(2, 11))).toBeNull();
  });

  it('다음 날이 지났거나, 직접 나섰거나, 다 막은 밤은 다시 막지 않는다', () => {
    const late = grown(10);
    settleNights(late, at(2, 9));
    expect(missedNight(late, at(3, 9))).toBeNull();
    const old = grown(10);
    settleNights(old, at(3, 9));
    expect(missedNight(old, at(3, 9))).toBeNull();
    const tried = grown(10);
    finishWave(tried, false, at(1, 22));
    settleNights(tried, at(2, 9));
    expect(missedNight(tried, at(2, 9))).toBeNull();
    const safe = grown(10);
    strong(safe);
    expect(settleNights(safe, at(2, 9))).toMatchObject([{ held: WAVES }]);
    expect(missedNight(safe, at(2, 9))).toBeNull();
  });
});

describe('밤의 빠르기', () => {
  it('꾸준히 하면 늘 한 물결은 막고, 저절로 두어서는 다 막지 못하는 밤이 있다', () => {
    const auto = play(REGULAR, 16).nights;
    const hand = play({ ...REGULAR, voyage: 'hand' }, 16).nights;
    expect(Math.min(...auto.map(({ held }) => held))).toBeGreaterThanOrEqual(1);
    expect(auto.some(({ held }) => held < WAVES)).toBe(true);
    const mean = (list: typeof auto): number => list.reduce((sum, { held }) => sum + held, 0) / list.length;
    expect(mean(hand)).toBeGreaterThanOrEqual(mean(auto));
  });
});
