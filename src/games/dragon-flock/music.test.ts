import { describe, expect, it } from 'vitest';
import { compile, STEPS_PER_BAR } from '../../core/score';
import { BOSS_SONG, EMBER_SONG, FROST_SONG, REGION_SONGS, SKY_SONG } from './music';
import { REGIONS } from './data';

describe('아기 용 비행대 배경 음악', () => {
  it.each([['하늘길', SKY_SONG], ['서리 하늘', FROST_SONG], ['노을 화산', EMBER_SONG], ['대장', BOSS_SONG]] as const)('%s: 악보가 풀리고, 성부의 마디 수가 곡과 맞아떨어진다', (_, song) => {
    const compiled = compile(song);
    expect(compiled.steps).toHaveLength(song.bars * STEPS_PER_BAR);
    expect(compiled.steps[0].length).toBeGreaterThan(0);
    for (const voice of song.voices) expect(song.bars % voice.bars.length).toBe(0);
    expect(song.bars % (song.drums?.length ?? 1)).toBe(0);
  });

  it('지역마다 하늘길 음악이 있다', () => {
    expect(REGION_SONGS).toHaveLength(REGIONS.length);
  });
});
