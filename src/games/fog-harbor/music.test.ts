import { describe, expect, it } from 'vitest';
import { compile, STEPS_PER_BAR } from '../../core/score';
import { BATTLE_SONG, HARBOR_SONG } from './music';

describe('안개섬 등대마을 배경 음악', () => {
  it.each([['마을', HARBOR_SONG], ['전투', BATTLE_SONG]] as const)('%s: 악보가 풀리고, 성부의 마디 수가 곡과 맞아떨어진다', (_, song) => {
    const compiled = compile(song);
    expect(compiled.steps).toHaveLength(song.bars * STEPS_PER_BAR);
    expect(compiled.steps[0].length).toBeGreaterThan(0);
    for (const voice of song.voices) expect(song.bars % voice.bars.length).toBe(0);
    expect(song.bars % (song.drums?.length ?? 1)).toBe(0);
  });
});
