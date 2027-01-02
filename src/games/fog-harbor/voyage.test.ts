import { describe, expect, it } from 'vitest';
import { BACK_MOST, bossOf, FRONT_MOST, HEROES, HERO, HUNT, SEAS, TILES, TOWN_SKILL } from './hero-data';
import { canStar, createVoyage, farthestSea, huntsLeft, join, levelCap, levelCost, noGear, partyPower, raiseStar, toggleParty, townSkill } from './heroes';
import { play, REGULAR } from './bot';
import { BUILDINGS, RESOURCES, TOP_LEVEL } from './data';
import { advance, build, createVillage, goalOf, housing, madePerMinute, normalizeVillage, setWorkers, usedPerMinute, type Village } from './rules';
import { clearTile, voyageGoal, huntOf, isFight, nextTile, tileOf, tileState, touches, train, trainBlock, winHunt } from './voyage';

const T = Date.parse('2027-01-05T12:00:00+09:00');
const DAY = 86_400_000;
const FIRST = TILES.filter((tile) => tile.sea === 1);

/** 선착장까지 지은 마을 */
function sailing(light = 3): Village {
  const village = createVillage(T);
  for (const id of BUILDINGS) village.levels[id] = id === 'light' ? light : id === 'dock' ? 0 : Math.max(1, light - 1);
  village.people = housing(village.levels.hut);
  village.stock = { wood: 1e6, fish: 1e6, stone: 1e6, oil: 1e6 };
  build(village, 'dock');
  advance(village, 60, T + 60_000);
  return village;
}

const clearAll = (village: Village): void => {
  village.levels.light = TOP_LEVEL;
  for (let tries = 0; tries < TILES.length; tries += 1) for (const tile of TILES) clearTile(village, tile);
};

describe('안개 지도', () => {
  it('칸의 id가 겹치지 않고, 모든 칸이 등대에서 이어진다', () => {
    expect(new Set(TILES.map((tile) => tile.id)).size).toBe(TILES.length);
    const village = sailing();
    clearAll(village);
    expect(village.voyage.cleared).toHaveLength(TILES.length - SEAS.length);
    expect([...village.voyage.joined].sort()).toEqual([...HEROES].sort());
  });

  it('멀리 갈수록 등대가 높아야 하고, 싸우지 않는 칸만으로 우두머리에 닿을 수 없다', () => {
    for (const a of TILES) for (const b of TILES) if (touches(a, b) && a.row < b.row) expect(a.light).toBeGreaterThanOrEqual(b.light);
    const village = sailing(10);
    for (let tries = 0; tries < TILES.length; tries += 1) for (const tile of TILES) if (!isFight(tile)) clearTile(village, tile);
    for (const boss of TILES.filter((tile) => tile.kind === 'boss')) expect(tileState(village, boss)).toBe('far');
  });

  it('선착장을 지으면 영웅 셋이 함께하고, 옆 칸부터 갈 수 있다', () => {
    const village = sailing();
    expect(village.voyage.party).toEqual(['haram', 'maru', 'nari']);
    expect(TILES.filter((tile) => tileState(village, tile) === 'open').map((tile) => tile.row)).toEqual([6, 6, 5, 5]);
    const far = FIRST[FIRST.length - 1];
    expect(clearTile(village, far)).toBeNull();
  });

  it('앞 바다의 우두머리를 이겨야 다음 바다가 열리고, 바다마다 우두머리가 하나다', () => {
    const village = sailing(TOP_LEVEL);
    const first = tileOf('2:6:1');
    if (!first) throw new Error('칸이 없다');
    expect(tileState(village, first)).toBe('far');
    expect(farthestSea(village.voyage)).toBe(1);
    village.voyage.cleared.push(bossOf(1));
    expect(tileState(village, first)).toBe('open');
    expect(farthestSea(village.voyage)).toBe(2);
    for (const { id } of SEAS) expect(TILES.filter((tile) => tile.sea === id && tile.kind === 'boss').map((tile) => tile.id)).toEqual([bossOf(id)]);
    // 우두머리를 이기지 않은 저장에 적힌 다음 바다의 칸은 버린다.
    const saved = { ...JSON.parse(JSON.stringify(village)), voyage: { cleared: ['1:6:1', '2:6:1'] } };
    expect(normalizeVillage(saved)?.voyage.cleared).toEqual(['1:6:1']);
  });

  it('새로 만난 영웅은 편성에서 가장 어린 영웅만큼 자라서 온다', () => {
    const { voyage } = sailing();
    for (const id of voyage.party) voyage.heroes[id].level = 9;
    voyage.heroes.maru.level = 7;
    join(voyage, 'sora');
    expect(voyage.heroes.sora.level).toBe(7);
  });

  it('등대 빛이 닿지 않는 칸은 길이 이어져도 갈 수 없다', () => {
    const village = sailing(3);
    for (let tries = 0; tries < 5; tries += 1) for (const tile of FIRST) if (tile.row >= 5) clearTile(village, tile);
    const next = FIRST.filter((tile) => tile.row === 4);
    expect(next.every((tile) => tileState(village, tile) === 'dim')).toBe(true);
    village.levels.light = 4;
    expect(next.every((tile) => tileState(village, tile) === 'open')).toBe(true);
  });

  it('보상은 한 번만 받고, 이야기는 고른 쪽의 것을 받는다', () => {
    const village = sailing();
    const chest = tileOf('1:6:-1');
    if (!chest || chest.kind !== 'chest') throw new Error('상자가 없다');
    const { wood } = village.stock;
    clearTile(village, chest);
    expect(village.stock.wood).toBe(wood + (chest.reward.goods?.wood ?? 0));
    expect(clearTile(village, chest)).toBeNull();
    const story = tileOf('1:5:-1.5');
    if (!story || story.kind !== 'story') throw new Error('이야기가 없다');
    const { shells } = village;
    expect(clearTile(village, story, 1)).toBe(story.choices[1].reward);
    expect(village.shells).toBe(shells + (story.choices[1].reward.shells ?? 0));
  });

  it('걷은 안개와 영웅의 특기만큼 마을이 더 만들고 기름을 덜 쓴다', () => {
    const village = sailing(4);
    setWorkers(village, 'quarry', 2);
    const stone = madePerMinute(village, 'stone');
    const oil = usedPerMinute(village, 'oil');
    village.voyage.heroes.maru.level = 11;
    village.voyage.heroes.haram.star = 2;
    expect(madePerMinute(village, 'stone') / stone).toBeCloseTo((1 + TOWN_SKILL.base + 0.05) / (1 + TOWN_SKILL.base));
    expect(usedPerMinute(village, 'oil')).toBeLessThan(oil);
    const before = madePerMinute(village, 'stone');
    village.voyage.cleared.push('1:6:-1');
    expect(madePerMinute(village, 'stone') / before).toBeCloseTo(1.01);
    expect(townSkill({ level: 99, star: 3 })).toBe(TOWN_SKILL.most);
  });

  it('할 일 줄은 마을에서 기다릴 때만 탐험을 권한다', () => {
    const village = sailing();
    village.works = [];
    expect(voyageGoal(village)).toEqual(goalOf(village));
    village.stock = { wood: 0, fish: 100, stone: 0, oil: 1e6 };
    for (const id of ['lumber', 'fisher', 'oil', 'quarry'] as const) setWorkers(village, id, 9);
    setWorkers(village, 'herb', 9);
    expect(goalOf(village).waiting).toBe(true);
    expect(voyageGoal(village).target).toBe('map');
  });
});

describe('영웅', () => {
  it('편성은 앞줄 둘, 뒷줄 셋까지이고 마지막 한 명은 뺄 수 없다', () => {
    const village = sailing();
    clearAll(village);
    const { voyage } = village;
    expect(voyage.party.filter((id) => HERO[id].role === 'shield')).toHaveLength(FRONT_MOST);
    expect(voyage.party.filter((id) => HERO[id].role !== 'shield')).toHaveLength(BACK_MOST);
    const out = voyage.joined.find((id) => !voyage.party.includes(id));
    if (!out) throw new Error('빠진 영웅이 없다');
    expect(toggleParty(voyage, out)).toBe('full');
    for (const id of [...voyage.party].slice(1)) expect(toggleParty(voyage, id)).toBeNull();
    expect(toggleParty(voyage, voyage.party[0])).toBe('last');
  });

  it('레벨은 선착장 레벨을 따라 막히고, 값은 레벨마다 오른다', () => {
    const village = sailing();
    const power = partyPower(village.voyage);
    while (train(village, 'nari'));
    expect(village.voyage.heroes.nari.level).toBe(levelCap(1));
    expect(trainBlock(village, 'nari')).toBe('cap');
    expect(partyPower(village.voyage)).toBeGreaterThan(power);
    for (let level = 1; level < 30; level += 1) for (const key of RESOURCES) expect(levelCost(level + 1)[key] ?? 0).toBeGreaterThanOrEqual(levelCost(level)[key] ?? 0);
    expect(train(village, 'chorong')).toBe(false);
  });

  it('조각이 모이면 별을 달고, 만나지 못한 영웅은 달 수 없다', () => {
    const { voyage } = sailing();
    voyage.heroes.haram.shards = 36;
    voyage.heroes.yeoul.shards = 99;
    expect(raiseStar(voyage, 'yeoul')).toBe(false);
    expect(raiseStar(voyage, 'haram')).toBe(true);
    expect(raiseStar(voyage, 'haram')).toBe(true);
    expect(voyage.heroes.haram).toMatchObject({ star: 3, shards: 1 });
    expect(canStar({ level: 1, star: 3, shards: 999, gear: noGear() })).toBe(false);
  });
});

describe('떠도는 안개 짐승', () => {
  it('한 칸이라도 이긴 뒤에 나오고, 하루 세 번이며 시계를 뒤로 돌려도 다시 나오지 않는다', () => {
    const village = sailing();
    expect(huntOf(village, T)).toBeNull();
    const first = tileOf('1:6:1');
    if (!first) throw new Error('칸이 없다');
    clearTile(village, first);
    for (let round = 0; round < HUNT.aDay; round += 1) expect(winHunt(village, T)?.shards?.count).toBe(HUNT.shards);
    expect(winHunt(village, T)).toBeNull();
    expect(huntsLeft(village.voyage, T - 3 * DAY)).toBe(0);
    expect(huntsLeft(village.voyage, T + DAY)).toBe(HUNT.aDay);
  });
});

describe('저장된 탐험', () => {
  it('저장했다 읽으면 그대로이고, 1단계의 저장도 읽힌다', () => {
    const village = sailing(6);
    clearAll(village);
    village.levels.light = 6;
    train(village, 'maru');
    winHunt(village, T);
    toggleParty(village.voyage, 'yeoul');
    const saved = JSON.parse(JSON.stringify(village)) as Record<string, unknown>;
    const read = normalizeVillage(saved);
    expect(read?.voyage.cleared.slice().sort()).toEqual(village.voyage.cleared.slice().sort());
    expect(read?.voyage.heroes).toEqual(village.voyage.heroes);
    expect(read?.voyage.party.slice().sort()).toEqual(village.voyage.party.slice().sort());
    expect(read?.voyage.hunts).toEqual(village.voyage.hunts);
    delete saved.voyage;
    delete (saved.levels as Record<string, unknown>).dock;
    const old = normalizeVillage(saved);
    expect(old?.voyage).toEqual(createVoyage());
    expect(old?.levels.light).toBe(6);
  });

  it('망가진 값은 맞는 범위로 다듬는다', () => {
    const village = sailing();
    const saved = { ...JSON.parse(JSON.stringify(village)), voyage: { cleared: ['1:6:1', 'nope', 3], party: ['chorong', 'maru', 'maru'], heroes: { nari: { level: 1e9, star: 77, shards: -5 } }, hunts: { day: 1e9, won: 99 } } };
    const voyage = normalizeVillage(saved)?.voyage;
    expect(voyage?.cleared).toEqual(['1:6:1']);
    expect(voyage?.party).toEqual(['maru']);
    expect(voyage?.heroes.nari).toEqual({ level: levelCap(1), star: 3, shards: 0, gear: noGear() });
    expect(voyage?.hunts.won).toBe(HUNT.aDay);
  });
});

describe('탐험의 빠르기', () => {
  it('자동으로만 해도 사흘 안에 우두머리를 이기고, 직접 누르면 더 일찍 이긴다', () => {
    const boss = (voyage: 'auto' | 'hand'): number => play({ ...REGULAR, voyage }, 10).cleared.find(({ id }) => id === '1:0:0')?.hours ?? Infinity;
    const auto = boss('auto');
    expect(auto).toBeGreaterThan(24);
    expect(auto).toBeLessThan(72);
    expect(boss('hand')).toBeLessThan(auto);
  });

  it('두 번째 바다는 한 주, 세 번째 바다는 세 주, 네 번째 바다는 여섯 주 안에 지난다', () => {
    const { cleared } = play({ ...REGULAR, voyage: 'hand' }, 42);
    const days = SEAS.map(({ id }) => (cleared.find((tile) => tile.id === bossOf(id))?.hours ?? Infinity) / 24);
    expect(days[1]).toBeGreaterThan(3);
    expect(days[1]).toBeLessThan(7);
    expect(days[2]).toBeGreaterThan(8);
    expect(days[2]).toBeLessThan(21);
    expect(days[3]).toBeGreaterThan(28);
    expect(days[3]).toBeLessThan(42);
  });

  it('탐험을 하지 않아도 갈 곳이 막히지 않는다', () => {
    expect(nextTile(createVillage(T))).toBeNull();
    expect(play({ ...REGULAR, voyage: 'none' }, 60).reached).toHaveLength(TOP_LEVEL);
  });
});
