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

/** 전투: 같은 조의 나란한 단조로, 빠르고 또렷하게 */
export const BATTLE_SONG: Song = {
  bpm: 132,
  bars: 4,
  voices: [
    {
      wave: 'triangle',
      volume: 0.26,
      gate: 0.5,
      bars: [
        'b2 . b2 . b3 . b2 . b2 . b2 . b3 . a3 .',
        'g2 . g2 . g3 . g2 . g2 . g2 . g3 . a3 .',
        'e2 . e2 . e3 . e2 . e2 . e2 . e3 . g3 .',
        'f#2 . f#2 . f#3 . f#2 . f#2 . f#3 . a#3 . c#4 .',
      ],
    },
    {
      wave: 'square',
      volume: 0.09,
      gate: 0.7,
      bars: ['b4*3 d5*3 f#5*4 e5*2 d5*4', 'b4*3 d5*3 g5*4 f#5*2 d5*4', 'e5*3 g5*3 b5*4 a5*2 g5*4', 'f#5*6 e5*2 c#5*4 a#4*4'],
    },
  ],
  drums: ['k . h . s . h . k . k . s . h .'],
  drumVolume: 0.22,
};
