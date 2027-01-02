import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import table from './art/sheet.json';
import { CARD_TYPE_ROWS, FOES, ITEM_ROWS, NODE_ROWS, POTION_ROWS, RELIC_ROWS, STATUS_ROWS, TREASURE_ROWS, UPGRADE_ROWS } from './sprites';

const file = (name: string): string => new URL(`./art/${name}.webp`, import.meta.url).pathname;
const names = new Set(Object.keys(table.frames));

describe('구워 둔 그림 모음', () => {
  it('픽셀 그림이 있는 것은 모두 구운 그림도 있다', () => {
    const wanted = [
      'foe-bunny',
      ...Object.keys(FOES).map((id) => `foe-${id}`),
      ...Object.keys(STATUS_ROWS).map((id) => `st-${id}`),
      ...Object.keys(NODE_ROWS).map((id) => `node-${id}`),
      ...Object.keys(TREASURE_ROWS).map((id) => `tr-${id}`),
      ...Object.keys(UPGRADE_ROWS).map((id) => `up-${id}`),
      ...Object.keys(RELIC_ROWS).map((id) => `re-${id}`),
      ...Object.keys(CARD_TYPE_ROWS).map((id) => `ty-${id}`),
      ...Object.keys(POTION_ROWS).map((id) => `po-${id}`),
      ...Object.keys(ITEM_ROWS).map((id) => `it-${id}`),
      ...['ground-0', 'ground-1', 'ground-2', 'pad', 'wall', 'ledge', 'roof', 'door', 'window', 'puff'],
    ];
    expect(wanted.filter((name) => !names.has(name))).toEqual([]);
  });

  it('모음과 하늘 파일이 모두 있고, 처음 받는 양이 1.5MB를 넘지 않는다', () => {
    const files = [...table.sheets, ...table.skies];
    expect(files.filter((name) => !existsSync(file(name)))).toEqual([]);
    expect(files.reduce((sum, name) => sum + statSync(file(name)).size, 0)).toBeLessThan(1.5 * 1024 * 1024);
  });
});
