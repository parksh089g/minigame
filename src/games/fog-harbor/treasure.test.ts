import { describe, expect, it } from 'vitest';
import { finishFight, startFight } from './battle';
import { BUILDINGS, TOP_LEVEL } from './data';
import { harborGoal } from './goal';
import { bossOf, GEAR_IRON, GEAR_TOP, GEARS, HUNT, RELIC, RELIC_TOP, RELICS, TILES, type GearId, type HeroId } from './hero-data';
import { heroPower, noGear, relicBonus, seaDone } from './heroes';
import { claimQuest, createVillage, buildSeconds, madePerMinute, normalizeVillage, questShells, setWorkers, usedPerMinute, type Village } from './rules';
import { wallPower } from './night';
import { anyForge, canForge, clearTile, forge, forgeBlock, gearCost, huntReward, isFight, raiseRelic, relicCost, relicText, teamPower, tileOf } from './voyage';

const T = Date.parse('2027-01-05T12:00:00+09:00');

/** 모든 건물이 그 레벨이고, 앞의 세 바다에서는 우두머리만 이긴 마을 */
function far(level = 16): Village {
  const village = createVillage(T);
  for (const id of BUILDINGS) village.levels[id] = level;
  village.stock = { wood: 1e9, fish: 1e9, stone: 1e9, oil: 1e9 };
  village.people = 20;
  const read = normalizeVillage({ ...JSON.parse(JSON.stringify(village)), voyage: { cleared: [bossOf(1), bossOf(2), bossOf(3)] } });
  if (!read) throw new Error('마을을 읽지 못했다');
  return read;
}

const clearSea = (village: Village, sea: number): void => {
  village.levels.light = TOP_LEVEL;
  for (let tries = 0; tries < 12; tries += 1) for (const tile of TILES) if (tile.sea === sea) clearTile(village, tile);
};

describe('장비', () => {
  it('세 번째 바다를 지나야 벼릴 수 있고, 무쇠와 자원이 함께 든다', () => {
    const early = createVillage(T);
    expect(canForge(early.voyage)).toBe(false);
    expect(forgeBlock(early, 'haram', 'tool')).toBe('locked');
    const village = far();
    expect(forgeBlock(village, 'haram', 'tool')).toBe('iron');
    village.voyage.iron = 100;
    expect(forgeBlock(village, 'sora', 'tool')).toBe('locked');
    const { fish } = village.stock;
    const power = teamPower(village);
    expect(forge(village, 'haram', 'tool')).toBe(true);
    expect(village.voyage.iron).toBe(100 - GEAR_IRON[0]);
    expect(village.stock.fish).toBe(fish - (gearCost(1).goods.fish ?? 0));
    expect(teamPower(village)).toBeGreaterThan(power);
    village.voyage.iron = 1e5;
    while (forge(village, 'haram', 'tool'));
    expect(village.voyage.heroes.haram.gear.tool).toBe(GEAR_TOP);
    expect(forgeBlock(village, 'haram', 'tool')).toBe('top');
    village.stock.oil = 0;
    expect(forgeBlock(village, 'haram', 'coat')).toBe('cost');
  });

  it('어느 칸을 벼려도 늘어난 힘만큼 센 짐승을 이긴다', () => {
    const party: readonly HeroId[] = ['haram', 'maru', 'nari', 'dodam', 'yeoul'];
    const fights = TILES.filter(isFight).filter((tile) => tile.sea === 4);
    const wins = (gear: Record<GearId, number>, share: number): number =>
      fights.filter((tile) => {
        const members = party.map((id) => ({ id, level: 1, star: 1, gear }));
        return finishFight(startFight({ party: members, beasts: tile.beasts, need: members.reduce((sum, member) => sum + heroPower(member), 0) / share }));
      }).length;
    for (const slot of GEARS) expect(wins({ ...noGear(), [slot]: GEAR_TOP }, 1), slot).toBe(fights.length);
    expect(wins({ tool: GEAR_TOP, coat: GEAR_TOP, charm: GEAR_TOP }, 1)).toBe(fights.length);
  });

  it('떠도는 짐승은 벼릴 수 있게 된 뒤로 무쇠도 주고, 벼릴 것이 있으면 할 일 줄이 알려 준다', () => {
    const village = far();
    expect(huntReward(village, T).iron).toBe(HUNT.iron);
    village.voyage.cleared = [bossOf(1)];
    expect(huntReward(village, T).iron).toBeUndefined();
    const ready = far(TOP_LEVEL);
    clearSea(ready, 4);
    ready.levels.bench = 0;
    setWorkers(ready, 'herb', 99);
    for (const id of ['lumber', 'fisher', 'oil', 'quarry'] as const) setWorkers(ready, id, 99);
    for (const sea of [1, 2, 3]) clearSea(ready, sea);
    ready.voyage.iron = 99;
    ready.levels.bench = TOP_LEVEL;
    for (const id of Object.keys(ready.research.levels)) ready.research.levels[id as keyof typeof ready.research.levels] = 12;
    expect(anyForge(ready)).toBe(true);
    expect(harborGoal(ready, T - 86_400_000).target).toBe('heroes');
  });
});

describe('유물', () => {
  it('바다의 안개를 다 걷으면 그 바다의 유물을, 네 번째 바다에서는 칸에서도 찾는다', () => {
    const village = far(TOP_LEVEL);
    expect(Object.values(village.voyage.relics).every((level) => level === 0)).toBe(true);
    clearSea(village, 1);
    expect(seaDone(village.voyage, 1)).toBe(true);
    expect(RELICS.filter((id) => village.voyage.relics[id] > 0)).toEqual(['lens']);
    clearSea(village, 4);
    expect(RELICS.filter((id) => village.voyage.relics[id] > 0).sort()).toEqual([...RELICS].filter((id) => id !== 'bell' && id !== 'spark').sort());
  });

  it('바다를 다 밝힌 칸의 보상에 유물이 적힌다. 유물 칸이 마지막이 되는 바다는 없다', () => {
    const village = far(TOP_LEVEL);
    clearSea(village, 2);
    const last = tileOf('2:5:1.5');
    if (!last) throw new Error('칸이 없다');
    village.voyage.cleared = village.voyage.cleared.filter((id) => id !== last.id);
    village.voyage.relics.bell = 0;
    expect(clearTile(village, last)?.relic).toBe('bell');
    expect(village.voyage.relics.bell).toBe(1);
  });

  it('별조개로 닦으면 단계가 오르고, 찾지 못한 유물은 닦을 수 없다', () => {
    const village = far();
    village.shells = 1000;
    expect(raiseRelic(village, 'map')).toBe(false);
    village.voyage.relics.map = 1;
    const cost = relicCost(village.voyage, 'map') ?? 0;
    expect(raiseRelic(village, 'map')).toBe(true);
    expect(village.shells).toBe(1000 - cost);
    while (raiseRelic(village, 'map'));
    expect(village.voyage.relics.map).toBe(RELIC_TOP);
    expect(relicCost(village.voyage, 'map')).toBeNull();
  });

  it('유물마다 적힌 일을 한다', () => {
    const plain = far();
    plain.workers.lumber = 3;
    const shiny = far();
    shiny.workers.lumber = 3;
    for (const id of RELICS) shiny.voyage.relics[id] = 2;
    expect(usedPerMinute(shiny, 'oil')).toBeLessThan(usedPerMinute(plain, 'oil'));
    expect(madePerMinute(shiny, 'wood')).toBeGreaterThan(madePerMinute(plain, 'wood'));
    expect(buildSeconds(shiny, 'light', 17)).toBeLessThan(buildSeconds(plain, 'light', 17));
    expect(wallPower(shiny)).toBeGreaterThan(wallPower(plain));
    expect(teamPower(shiny) / teamPower(plain)).toBeCloseTo(1 + relicBonus(shiny.voyage, 'spark') + relicBonus(shiny.voyage, 'crown'), 2);
    expect(questShells(shiny)).toBe(questShells(plain) + 2);
    shiny.quests.list[0] = { id: 'harvest', done: 10, claimed: false };
    expect(claimQuest(shiny, 0)).toBe(questShells(shiny));
    expect(relicText('lens', 2)).toBe('등대가 기름을 6% 덜 써요');
    expect(relicText('pouch', 3)).toBe('의뢰마다 별조개를 3개 더 받아요');
  });
});

describe('저장된 장비와 유물', () => {
  it('저장했다 읽으면 그대로이고, 유물이 생기기 전에 다 밝힌 바다의 유물도 찾는다', () => {
    const village = far(TOP_LEVEL);
    clearSea(village, 1);
    village.voyage.iron = 50;
    village.shells = 99;
    forge(village, 'maru', 'coat');
    raiseRelic(village, 'lens');
    const saved = JSON.parse(JSON.stringify(village));
    const read = normalizeVillage(saved)?.voyage;
    expect(read?.iron).toBe(village.voyage.iron);
    expect(read?.relics).toEqual(village.voyage.relics);
    expect(read?.heroes.maru.gear).toEqual({ ...noGear(), coat: 1 });
    delete saved.voyage.relics;
    delete saved.voyage.iron;
    for (const hero of Object.values(saved.voyage.heroes) as Record<string, unknown>[]) delete hero.gear;
    const old = normalizeVillage(saved)?.voyage;
    expect(old?.relics.lens).toBe(1);
    expect(old?.iron).toBe(0);
    expect(old?.heroes.maru.gear).toEqual(noGear());
  });

  it('찾지 못한 유물이 적혀 있으면 버리고, 단계는 끝을 넘지 않는다', () => {
    const village = far(TOP_LEVEL);
    clearSea(village, 1);
    const saved = JSON.parse(JSON.stringify(village));
    saved.voyage.relics = { lens: 99, crown: 5 };
    const relics = normalizeVillage(saved)?.voyage.relics;
    expect(relics?.lens).toBe(RELIC_TOP);
    expect(relics?.crown).toBe(0);
    expect(RELIC.crown.sea).toBe(4);
  });
});
