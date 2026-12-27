/**
 * 아기 용 비행대의 배경 음악. 악보만 있고, 소리를 내는 일은 core/music.ts가 맡는다.
 * 하늘길은 바람을 타듯 넓게 오르내리는 가락, 대장은 같은 장단을 빠르고 낮게 몰아치는 가락이다.
 */
import type { Song } from '../../core/score';

const WIND = {
  f: 'f3 . c4 . a3 . c4 . f3 . c4 . a3 . c4 .',
  c: 'c3 . g3 . e3 . g3 . c3 . g3 . e3 . g3 .',
  g: 'g3 . d4 . b3 . d4 . g3 . d4 . b3 . d4 .',
  am: 'a3 . e4 . c4 . e4 . a3 . e4 . c4 . e4 .',
} as const;

/** 하늘길: 화음은 F, C, G, Am으로 두 번 돌고, 둘째 바퀴의 가락이 더 높이 날아오른다. */
export const SKY_SONG: Song = {
  bpm: 112,
  bars: 8,
  voices: [
    { wave: 'triangle', volume: 0.24, gate: 0.6, bars: [WIND.f, WIND.c, WIND.g, WIND.am, WIND.f, WIND.c, WIND.g, WIND.c] },
    {
      wave: 'triangle',
      volume: 0.26,
      bars: [
        'a4*2 c5*2 f5*4 e5*2 c5*6',
        'g4*2 c5*2 e5*4 d5*2 c5*6',
        'b4*2 d5*2 g5*4 f5*2 d5*6',
        'c5*2 e5*2 a5*6 .*6',
        'a5*4 f5*2 c5*2 f5*2 a5*6',
        'g5*4 e5*2 c5*2 e5*2 g5*6',
        'f5*2 d5*2 b4*2 d5*2 g5*4 f5*4',
        'e5*2 d5*2 c5*8 .*4',
      ],
    },
    { wave: 'sine', volume: 0.12, soft: true, bars: ['f4*16', 'e4*16', 'd4*16', 'c4*16'] },
  ],
  drums: ['k . h . s . h . k . h . s . h .', 'k . h . s . h . k k h . s . h h'],
  drumVolume: 0.3,
};

/** 대장: 낮은 음을 잇달아 두드리고, 짧은 가락이 두 마디마다 묻고 답한다. */
export const BOSS_SONG: Song = {
  bpm: 138,
  bars: 4,
  voices: [
    {
      wave: 'triangle',
      volume: 0.3,
      gate: 0.5,
      bars: ['a2 . a2 a3 . a2 . a2 a2 . a2 a3 . a2 . a2', 'f2 . f2 f3 . f2 . f2 g2 . g2 g3 . g2 . g2'],
    },
    {
      wave: 'square',
      volume: 0.06,
      gate: 0.5,
      bars: ['a4 . c5 . e5 . c5 . a4 . e5 . d5 . c5 .', 'f5 . e5 . c5 . a4 . b4 . d5 . g5*4', 'a5 . e5 . c5 . e5 . a5 . g5 . e5 . c5 .', 'f5 . a5 . c6 . a5 . b5 . g5 . d5*4'],
    },
  ],
  drums: ['k . h . s . h . k . h k s . h .'],
  drumVolume: 0.4,
};
