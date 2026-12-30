import { describe, expect, it } from 'vitest';
import { compile, STEPS_PER_BAR } from '../../core/score';
import { HARBOR_SONG } from './music';

describe('안개섬 등대마을 배경 음악', () => {
  it('악보가 풀리고, 성부의 마디 수가 곡과 맞아떨어진다', () => {
    const compiled = compile(HARBOR_SONG);
    expect(compiled.steps).toHaveLength(HARBOR_SONG.bars * STEPS_PER_BAR);
    expect(compiled.steps[0].length).toBeGreaterThan(0);
    for (const voice of HARBOR_SONG.voices) expect(HARBOR_SONG.bars % voice.bars.length).toBe(0);
    expect(HARBOR_SONG.bars % (HARBOR_SONG.drums?.length ?? 1)).toBe(0);
  });
});
