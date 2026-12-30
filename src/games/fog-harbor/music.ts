/**
 * 안개섬 등대마을의 배경 음악. 악보만 있고, 소리를 내는 일은 core/music.ts가 맡는다.
 * 잔잔한 물결처럼 느린 네 마디짜리 숨을 두 번 쉬는 자장가다. 오래 켜 두는 화면이라 북은 아주 작게 둔다.
 */
import type { Song } from '../../core/score';

const WAVE = {
  d: 'd3 . a3 . d4 . f#4 . a4 . f#4 . d4 . a3 .',
  g: 'g2 . d3 . g3 . b3 . d4 . b3 . g3 . d3 .',
  a: 'a2 . e3 . a3 . c#4 . e4 . c#4 . a3 . e3 .',
  bm: 'b2 . f#3 . b3 . d4 . f#4 . d4 . b3 . f#3 .',
} as const;

export const HARBOR_SONG: Song = {
  bpm: 84,
  bars: 8,
  voices: [
    { wave: 'sine', volume: 0.2, soft: true, bars: [WAVE.d, WAVE.g, WAVE.d, WAVE.a, WAVE.bm, WAVE.g, WAVE.a, WAVE.d] },
    {
      wave: 'triangle',
      volume: 0.2,
      soft: true,
      bars: [
        'f#5*6 e5*2 d5*8',
        'b4*4 d5*4 g5*8',
        'f#5*6 a5*2 f#5*4 d5*4',
        'e5*12 .*4',
        'd5*6 e5*2 f#5*8',
        'g5*4 f#5*4 e5*4 d5*4',
        'e5*6 f#5*2 e5*4 c#5*4',
        'd5*12 .*4',
      ],
    },
  ],
  drums: ['h . . . . . . . h . . . . . . .'],
  drumVolume: 0.1,
};
