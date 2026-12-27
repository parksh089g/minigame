/**
 * 아기 용 비행대의 저장: 깬 단계와 단계마다 받은 별.
 * 허브 세이브(core/save.ts)와 따로 기기 안에 둬서 공용 세이브 구조를 건드리지 않는다.
 * 같은 기기의 다른 탭과 서로 덮어쓰지 않게, 읽을 때마다 단계별로 더 많은 별을 남긴다.
 */
import { createStore, get, set, type UseStore } from 'idb-keyval';
import { registerSavePart } from '../../core/bundle';
import { DRAGON_GAME_ID, STAGES } from './data';

export interface DragonMeta {
  /** 단계마다 받은 가장 많은 별(0이면 아직 깨지 못함). 첫 칸이 1단계다. */
  stars: number[];
}

export function createMeta(): DragonMeta {
  return { stars: STAGES.map(() => 0) };
}

/** 저장된 값을 맞는 모양으로 다듬는다. 앞 단계를 깨지 않고 깬 단계는 없는 것으로 본다. */
export function normalizeMeta(raw: unknown): DragonMeta {
  const meta = createMeta();
  const stars: unknown = typeof raw === 'object' && raw !== null ? (raw as { stars?: unknown }).stars : undefined;
  if (!Array.isArray(stars)) return meta;
  for (let i = 0; i < meta.stars.length; i += 1) {
    const value: unknown = stars[i];
    if (typeof value !== 'number' || !(value >= 1)) break;
    meta.stars[i] = Math.min(3, Math.floor(value));
  }
  return meta;
}

/** 할 수 있는 가장 높은 단계 */
export function openStage(meta: DragonMeta): number {
  const cleared = meta.stars.filter((count) => count > 0).length;
  return Math.min(STAGES.length, cleared + 1);
}

/** 단계를 깬 기록을 넣는다. 별은 더 많이 받았을 때만 바뀐다. */
export function withStars(meta: DragonMeta, stage: number, count: number): DragonMeta {
  if (stage < 1 || stage > openStage(meta)) return meta;
  return { stars: meta.stars.map((old, i) => (i === stage - 1 ? Math.max(old, Math.min(3, count)) : old)) };
}

const KEY = 'meta';
const FALLBACK_KEY = 'pocket-arcade:dragon-meta';

class DragonStore {
  data: DragonMeta = createMeta();
  private idb: UseStore | null = null;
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

  /** 단계를 깬 기록을 남긴다. 그사이 다른 탭이 남긴 별은 지우지 않는다. */
  clear(stage: number, count: number): void {
    this.data = withStars(this.data, stage, count);
    const mine = this.data;
    this.writes = this.writes.then(async () => {
      const stored = normalizeMeta(await this.read());
      const merged = { stars: mine.stars.map((value, i) => Math.max(value, stored.stars[i])) };
      this.data = merged;
      await this.write(merged);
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
