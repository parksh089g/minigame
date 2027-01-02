import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import table from './art/sheet.json';
import { ALLY_ORDER, ENEMIES, RELICS, UPGRADES } from './data';

const file = (name: string): string => new URL(`./art/${name}.webp`, import.meta.url).pathname;
const names = new Set(Object.keys(table.frames));

describe('구워 둔 텃밭 그림', () => {
  it('벌레와 동료, 강화와 유물의 아이콘이 하나도 빠짐없이 들어 있다', () => {
    const wanted = [
      ...Object.keys(ENEMIES),
      ...ALLY_ORDER.map((id) => `ally-${id}`),
      ...Object.keys(UPGRADES).map((id) => `up-${id}`),
      ...Object.keys(RELICS).map((id) => `relic-${id}`),
      ...['drop', 'drop-crit', 'pip', 'seed', 'shard', 'fruit', 'tongue', 'leaf', 'spray', 'grain', 'spine', 'pumpkin', 'blade', 'gun', 'storm', 'mound'],
    ];
    expect(wanted.filter((name) => !names.has(name))).toEqual([]);
  });

  it('모음과 바탕 그림 파일이 모두 있고, 받는 양이 1.5MB를 넘지 않는다', () => {
    const files = [...table.sheets, 'field', 'garden', 'fence'];
    expect(files.filter((name) => !existsSync(file(name)))).toEqual([]);
    expect(files.reduce((sum, name) => sum + statSync(file(name)).size, 0)).toBeLessThan(1.5 * 1024 * 1024);
  });
});
