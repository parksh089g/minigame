import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import table from './art/sheet.json';
import { BUILDINGS, DECORS } from './data';
import { BEASTS, HEROES, RELICS } from './hero-data';

const file = (name: string): string => new URL(`./art/${name}.webp`, import.meta.url).pathname;
const names = new Set(Object.keys(table.frames));

describe('구워 둔 그림 모음', () => {
  it('건물은 여섯 단계 모두, 영웅과 짐승과 주민은 하나도 빠짐없이 들어 있다', () => {
    const wanted = [
      ...[...BUILDINGS, 'lightoff'].flatMap((id) => [1, 2, 3, 4, 5, 6].map((tier) => `${id}-${tier}`)),
      ...HEROES.map((id) => `hero-${id}`),
      ...BEASTS.map((id) => `beast-${id}`),
      ...[0, 1, 2, 3, 4, 5].flatMap((kind) => [`folk-${kind}`, `sick-${kind}`]),
      ...['home', 'cleared', 'open', 'dim', 'far'].map((look) => `hex-${look}`),
      ...['plot', 'scaffold', 'drift', 'icon-hand', 'icon-iron', 'icon-shield', 'icon-lantern', 'icon-coat', 'icon-charm'],
      ...DECORS.map((id) => `decor-${id}`),
      ...RELICS.map((id) => `icon-${id}`),
    ];
    expect(wanted.filter((name) => !names.has(name))).toEqual([]);
  });

  it('모음과 바탕 그림 파일이 모두 있고, 처음 받는 양이 3.5MB를 넘지 않는다', () => {
    const backdrops = ['island-152', 'island-123', 'ocean-1', 'ocean-2', 'ocean-3', 'ocean-4', 'field-1', 'field-2', 'field-3', 'field-4', 'field-night'];
    const files = [...table.sheets, ...backdrops];
    expect(files.filter((name) => !existsSync(file(name)))).toEqual([]);
    expect(files.reduce((sum, name) => sum + statSync(file(name)).size, 0)).toBeLessThan(3.5 * 1024 * 1024);
  });
});
