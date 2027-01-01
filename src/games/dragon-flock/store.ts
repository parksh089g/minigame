/**
 * 아기 용 비행대의 저장: 단계마다 받은 별, 별사탕, 용 마을의 강화, 끝없는 비행의 기록.
 * 허브 세이브(core/save.ts)와 따로 기기 안에 둬서 공용 세이브 구조를 건드리지 않는다.
 * 같은 기기의 다른 탭과 서로 덮어쓰지 않게, 저장할 때마다 기기의 가장 새것을 읽어 그 위에 고친다.
 */
import { createStore, get, set, type UseStore } from 'idb-keyval';
import { registerSavePart } from '../../core/bundle';
import { createRequests, fulfill, normalizeRequests, type RequestRecord } from './requests';
import { DRAGON_GAME_ID, ENDLESS_OPEN, NEST_MAX, NEST_MORE, NEST_MORE_FROST, NESTS, NO_NESTS, homeCost, nestCost, REGION_SIZE, STAGES, type Nest } from './data';

export interface DragonMeta {
  /** 단계마다 받은 가장 많은 별(0이면 아직 깨지 못함). 첫 칸이 1단계다. */
  stars: number[];
  /** 용 마을에서 쓰는 별사탕 */
  candy: number;
  /** 용 마을 건물의 레벨 */
  nests: Record<Nest, number>;
  /** 끝없는 비행에서 가장 멀리 간 구간 수 */
  endless: number;
  /** 섬마다 집을 고쳤는지(1이면 주민이 돌아왔다). 첫 칸이 1단계의 섬이다. */
  homes: number[];
  /** 되살아나는 모습을 이미 본 섬의 수 */
  seen: number;
  /** 오늘의 비행 기록: 기록이 있는 날(daily.ts의 dayIndexOf, 없으면 0), 그날 가장 멀리 난 거리(m), 그날 난 판 수 */
  daily: DailyRecord;
  /** 주민의 부탁: 그날의 부탁과 들어준 것(requests.ts) */
  requests: RequestRecord;
}

export interface DailyRecord {
  day: number;
  best: number;
  plays: number;
}

export function createMeta(): DragonMeta {
  return { stars: STAGES.map(() => 0), candy: 0, nests: { ...NO_NESTS }, endless: 0, homes: STAGES.map(() => 0), seen: 0, daily: { day: 0, best: 0, plays: 0 }, requests: createRequests() };
}

const countOf = (value: unknown, most: number): number =>
  typeof value === 'number' && value >= 1 ? Math.min(most, Math.floor(value)) : 0;

/** 저장된 값을 맞는 모양으로 다듬는다. 앞 단계를 깨지 않고 깬 단계는 없는 것으로 본다. */
export function normalizeMeta(raw: unknown): DragonMeta {
  const meta = createMeta();
  if (typeof raw !== 'object' || raw === null) return meta;
  const from = raw as { stars?: unknown; candy?: unknown; nests?: unknown; endless?: unknown; homes?: unknown; seen?: unknown; daily?: unknown; requests?: unknown };
  if (Array.isArray(from.stars)) {
    for (let i = 0; i < meta.stars.length; i += 1) {
      const value = countOf(from.stars[i], 3);
      if (value === 0) break;
      meta.stars[i] = value;
    }
  }
  meta.candy = countOf(from.candy, 999_999);
  meta.endless = countOf(from.endless, 9_999);
  if (typeof from.nests === 'object' && from.nests !== null) {
    for (const nest of NESTS) meta.nests[nest] = countOf((from.nests as Record<string, unknown>)[nest], nestMax(meta));
  }
  const revived = clearedCount(meta);
  // 먹구름이 덮인 섬의 집은 고칠 수 없다.
  if (Array.isArray(from.homes)) meta.homes = meta.homes.map((_, i) => (i < revived ? countOf((from.homes as unknown[])[i], 1) : 0));
  meta.seen = countOf(from.seen, revived);
  if (typeof from.daily === 'object' && from.daily !== null) {
    const daily = from.daily as Record<string, unknown>;
    const day = countOf(daily.day, 999_999);
    if (day > 0) meta.daily = { day, best: countOf(daily.best, 999_999), plays: countOf(daily.plays, 999_999) };
  }
  meta.requests = normalizeRequests(from.requests);
  return meta;
}

/** 그날(day)의 오늘의 비행 기록. 다른 날의 기록이면 빈 기록이다. */
export function dailyOn(meta: DragonMeta, day: number): DailyRecord {
  return meta.daily.day === day ? meta.daily : { day, best: 0, plays: 0 };
}

/** 그날(day) 주민(resident)의 부탁을 들어준다. 들어줄 수 없으면 그대로이고 coins는 0이다. */
export function helpResident(meta: DragonMeta, day: number, resident: number): { meta: DragonMeta; coins: number; all: boolean } {
  const result = fulfill(meta.requests, meta.homes, meta.candy, day, resident);
  if (!result) return { meta, coins: 0, all: false };
  return { meta: { ...meta, candy: result.candy, requests: result.record }, coins: result.coins, all: result.all };
}

/** 오늘의 비행 한 판을 그날(day)의 기록에 보탠다. */
export function withDaily(meta: DragonMeta, day: number, score: number): DragonMeta {
  const today = dailyOn(meta, day);
  return { ...meta, daily: { day, best: Math.max(today.best, score), plays: today.plays + 1 } };
}

/** 깬 단계의 수. 색을 되찾은 섬의 수이기도 하다. */
export function clearedCount(meta: DragonMeta): number {
  return meta.stars.filter((count) => count > 0).length;
}

/** 하늘섬에 돌아온 주민의 수 */
export function residentsOf(meta: DragonMeta): number {
  return meta.homes.filter((home) => home > 0).length;
}

export function canFix(meta: DragonMeta, index: number): boolean {
  return meta.stars[index] > 0 && meta.homes[index] === 0 && meta.candy >= homeCost(index);
}

/** 집을 고쳐 주민을 부른다. 별사탕이 모자라거나 이미 고쳤으면 그대로다. */
export function fixHome(meta: DragonMeta, index: number): DragonMeta {
  if (!canFix(meta, index)) return meta;
  return { ...meta, candy: meta.candy - homeCost(index), homes: meta.homes.map((home, i) => (i === index ? 1 : home)) };
}

/** 용 마을에서 지금 할 일이 있는지: 올릴 둥지, 고칠 집 */
export function villageReady(meta: DragonMeta): boolean {
  return NESTS.some((nest) => canBuy(meta, nest)) || meta.homes.some((_, i) => canFix(meta, i));
}

/** 할 수 있는 가장 높은 단계 */
export function openStage(meta: DragonMeta): number {
  return Math.min(STAGES.length, clearedCount(meta) + 1);
}

/** 단계를 깬 기록을 넣는다. 별은 더 많이 받았을 때만 바뀐다. */
export function withStars(meta: DragonMeta, stage: number, count: number): DragonMeta {
  if (stage < 1 || stage > openStage(meta)) return meta;
  return { ...meta, stars: meta.stars.map((old, i) => (i === stage - 1 ? Math.max(old, Math.min(3, count)) : old)) };
}

export function endlessOpen(meta: DragonMeta): boolean {
  return meta.stars[ENDLESS_OPEN - 1] > 0;
}

/** 건물을 올릴 수 있는 끝. 첫 지역을 다 깨면 더 높아지고, 둘째 지역까지 다 깨면 10레벨까지 오른다. */
export function nestMax(meta: DragonMeta): number {
  const cleared = clearedCount(meta);
  return NEST_MAX + (cleared >= REGION_SIZE ? NEST_MORE : 0) + (cleared >= REGION_SIZE * 2 ? NEST_MORE_FROST : 0);
}

export function canBuy(meta: DragonMeta, nest: Nest): boolean {
  const level = meta.nests[nest];
  return level < nestMax(meta) && meta.candy >= nestCost(level + 1);
}

/** 건물을 한 레벨 올린다. 별사탕이 모자라거나 다 올렸으면 그대로다. */
export function buyNest(meta: DragonMeta, nest: Nest): DragonMeta {
  if (!canBuy(meta, nest)) return meta;
  const level = meta.nests[nest] + 1;
  return { ...meta, candy: meta.candy - nestCost(level), nests: { ...meta.nests, [nest]: level } };
}

const KEY = 'meta';
const FALLBACK_KEY = 'pocket-arcade:dragon-meta';

class DragonStore {
  data: DragonMeta = createMeta();
  private idb: UseStore | null = null;
  /** 아직 기기에 적지 못한 고침의 수 */
  private pending = 0;
  private writes: Promise<void> = Promise.resolve();

  /** 기기에 저장된 것을 읽어 온다. 화면을 열 때마다 부른다. */
  async refresh(): Promise<void> {
    await this.writes;
    this.data = normalizeMeta(await this.read());
  }

  save(next: DragonMeta): void {
    this.data = next;
    this.writes = this.writes.then(() => this.write(next));
  }

  /**
   * 지금 것을 고친다. 화면에는 바로 보이고, 저장할 때는 기기의 가장 새것에 같은 고침을 한 번 더 해서
   * 그사이 다른 탭이 남긴 별이나 별사탕을 지우지 않는다.
   */
  update(change: (meta: DragonMeta) => DragonMeta): void {
    this.data = change(this.data);
    this.pending += 1;
    this.writes = this.writes.then(async () => {
      const raw = await this.read();
      const next = raw === undefined ? this.data : change(normalizeMeta(raw));
      await this.write(next);
      this.pending -= 1;
      if (this.pending === 0) this.data = next;
    });
  }

  flush(): Promise<void> {
    return this.writes;
  }

  private async read(): Promise<unknown> {
    try {
      this.idb ??= createStore('pocket-arcade-dragon', 'kv');
      const value: unknown = await get(KEY, this.idb);
      if (value !== undefined) return value;
    } catch {
      this.idb = null;
    }
    try {
      const text = localStorage.getItem(FALLBACK_KEY);
      return text ? JSON.parse(text) : undefined;
    } catch {
      return undefined;
    }
  }

  private async write(meta: DragonMeta): Promise<void> {
    if (this.idb) {
      try {
        await set(KEY, meta, this.idb);
        return;
      } catch {
        // localStorage로 넘어간다.
      }
    }
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(meta));
    } catch {
      // 저장할 곳이 없으면 이번 세션 동안만 유지된다.
    }
  }
}

export const dragonStore = new DragonStore();

registerSavePart(DRAGON_GAME_ID, {
  async read() {
    await dragonStore.refresh();
    return dragonStore.data;
  },
  async write(raw) {
    // 이 게임이 생기기 전에 내보낸 묶음에는 이 게임이 아예 없다. 그때는 지금 것을 그대로 둔다.
    if (raw === undefined) return;
    dragonStore.save(normalizeMeta(raw));
    await dragonStore.flush();
  },
});
