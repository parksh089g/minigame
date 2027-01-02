"""행운 슬롯의 그림을 굽는다. Blender의 파이썬 모듈이 있어야 한다: pip install bpy pillow numpy
재질과 모양 도구는 안개섬의 공방(scripts/fog-harbor-art/kit.py)을 함께 쓴다.

    python3 bake.py all                 모두 (네 코어에서 몇 분)
    python3 bake.py <이름>...            몇 장만. --quick을 붙이면 거칠고 빠르게
    python3 pack.py                     구운 것을 모음으로 묶어 src/games/candy-slot/art/에 담는다

결과는 OUT(기본 /tmp/candy-slot-art)에 쌓인다.
"""
import os
import sys

import felt
import icons
import machine
import symbols

SHELVES = [
    (symbols, [*symbols.MODELS, *symbols.SMALL]),
    (icons, list(icons.MODELS)),
    (machine, ['machine', 'reel', 'bulb-on', 'bulb-off']),
]

OUT = os.environ.get('OUT', '/tmp/candy-slot-art')
os.makedirs(OUT, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
quick = '--quick' in sys.argv
extra = dict(samples=24) if quick else {}
for shelf, names in SHELVES:
    for name in names:
        if args[0] == 'all' or name in args:
            shelf.bake(name, OUT, **extra)
            print('baked', name, flush=True)
if args[0] == 'all' or 'felt' in args:
    felt.bake(f'{OUT}/felt.png')
    print('baked felt', flush=True)
