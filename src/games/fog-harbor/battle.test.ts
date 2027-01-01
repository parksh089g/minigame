import { describe, expect, it } from 'vitest';
import { canCast, finishByHand, finishFight, pressSkill, startFight, stepFight, windingFoe, type FightEvent, type FightSetup } from './battle';
import { BEASTS, FIGHT, HUNT, NIGHT_PACKS, TILES, type HeroId } from './hero-data';
import { heroPower } from './heroes';
import { isFight } from './voyage';

const FULL: readonly HeroId[] = ['haram', 'maru', 'nari', 'dodam', 'yeoul'];
/** 그 칸에 갈 무렵의 편성: 만난 영웅 수만큼 */
const partyFor = (need: number): readonly HeroId[] => (need < 500 ? FULL.slice(0, 3) : need < 900 ? FULL.slice(0, 4) : FULL);
/** 편성의 힘이 짐승의 힘의 share배가 되게 한 전투 */
const at = (ids: readonly HeroId[], beasts: FightSetup['beasts'], share: number): FightSetup => ({
  party: ids.map((id) => ({ id, level: 1, star: 1 })),
  beasts,
  need: (ids.length * heroPower({ level: 1, star: 1 })) / share,
});
const NEW: readonly (readonly HeroId[])[] = [
  ['bau', 'maru', 'sora', 'nari', 'haram'],
  ['maru', 'dodam', 'danbi', 'mir', 'yeoul'],
  ['bau', 'dodam', 'sora', 'danbi', 'mir'],
];
/** 네 번째 바다에서 만난 영웅을 넣은 편성 */
const LATE: readonly (readonly HeroId[])[] = [
  ['hangyeol', 'maru', 'gaon', 'saeron', 'haram'],
  ['hangyeol', 'bau', 'gaon', 'danbi', 'mir'],
  ['dodam', 'bau', 'saeron', 'yeoul', 'sora'],
];
const fights = TILES.filter(isFight);

describe('전투', () => {
  it('우연이 없어서 같은 전투는 늘 같은 결과로 끝난다', () => {
    const run = (): unknown => {
      const fight = startFight(at(FULL, ['crab', 'puffer', 'squid'], 1));
      finishFight(fight);
      return JSON.parse(JSON.stringify(fight));
    };
    expect(run()).toEqual(run());
  });

  it.each(fights.map((tile) => [tile.id, tile] as const))('%s: 적힌 힘이면 자동으로 이기고, 한참 모자라면 진다', (_, tile) => {
    const ids = partyFor(tile.need);
    expect(finishFight(startFight(at(ids, tile.beasts, 1.02)))).toBe(true);
    expect(finishFight(startFight(at(ids, tile.beasts, 0.6)))).toBe(false);
    const other: HeroId[] = ['maru', 'dodam', 'nari', 'yeoul', 'chorong'];
    if (ids.length === 5) expect(finishFight(startFight(at(other, tile.beasts, 1.05)))).toBe(true);
    // 새 바다에서는 새로 만난 영웅으로 바꿔도 된다.
    if (tile.sea > 1) for (const party of tile.sea > 3 ? [...NEW, ...LATE] : NEW) expect(finishFight(startFight(at(party, tile.beasts, 1.1))), party.join()).toBe(true);
  });

  it('떠도는 짐승도 적힌 힘이면 자동으로 이긴다', () => {
    for (const beasts of [HUNT.packs, NIGHT_PACKS].flatMap((packs) => Object.values(packs).flat())) for (const count of [3, 4, 5]) expect(finishFight(startFight(at(FULL.slice(0, count), beasts, 1.05)))).toBe(true);
  });

  it('직접 누르면 평균 15~30% 약한 힘으로도 이긴다', () => {
    const edge = (tile: (typeof fights)[number], finish: typeof finishFight): number => {
      let lose = 0.4;
      let win = 1.4;
      for (let step = 0; step < 10; step += 1) {
        const middle = (lose + win) / 2;
        if (finish(startFight(at(partyFor(tile.need), tile.beasts, middle)))) win = middle;
        else lose = middle;
      }
      return win;
    };
    const gains = fights.map((tile) => edge(tile, finishFight) / edge(tile, finishByHand) - 1);
    const mean = gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
    expect(mean).toBeGreaterThan(0.12);
    expect(mean).toBeLessThan(0.3);
    expect(Math.min(...gains)).toBeGreaterThan(-0.02);
  });

  it('비슷한 힘끼리는 15초에서 50초 사이에 끝난다', () => {
    for (const tile of fights) {
      const fight = startFight(at(partyFor(tile.need), tile.beasts, 1.1));
      finishFight(fight);
      expect(fight.time).toBeGreaterThan(12);
      expect(fight.time).toBeLessThan(50);
    }
  });

  it('차지 않은 기술은 눌러도 아무 일이 없고, 차고 나서 기다리면 저절로 쓴다', () => {
    const fight = startFight(at(FULL, ['crab'], 0.8));
    expect(canCast(fight, 0)).toBe(false);
    expect(pressSkill(fight, 0)).toEqual([]);
    const events: FightEvent[] = [];
    while (fight.time < 10 && !events.some((event) => event.kind === 'skill')) events.push(...stepFight(fight));
    expect(events.find((event) => event.kind === 'skill')).toMatchObject({ byHand: false, from: { who: 'maru' } });
    expect(fight.time).toBeCloseTo(4 + FIGHT.autoWait, 0);
  });

  it('적이 힘을 모을 때 직접 누르면 큰 공격이 끊기고, 저절로 쓰는 기술은 그동안 기다린다', () => {
    const fight = startFight(at(FULL, ['puffer', 'crab'], 0.9));
    while (!windingFoe(fight)) stepFight(fight);
    const events: FightEvent[] = [];
    while (!fight.allies.some((_, index) => canCast(fight, index))) events.push(...stepFight(fight));
    expect(windingFoe(fight)).toBeDefined();
    expect(events.some((event) => event.kind === 'skill')).toBe(false);
    const pressed = pressSkill(fight, fight.allies.findIndex((_, index) => canCast(fight, index)));
    expect(pressed[0].kind).toBe('broken');
    expect(windingFoe(fight)).toBeUndefined();
    expect(fight.broken).toBe(1);
    const after: FightEvent[] = [];
    for (let step = 0; step < 30; step += 1) after.push(...stepFight(fight));
    expect(after.some((event) => event.kind === 'big')).toBe(false);
  });

  it('어떤 짐승도 혼자 무한히 버티지 않는다: 시간이 다 되면 물러난다', () => {
    for (const id of BEASTS) {
      const fight = startFight(at(['haram'], [id], 0.2));
      finishFight(fight);
      expect(fight.time).toBeLessThanOrEqual(FIGHT.limit + 0.2);
    }
  });
});
