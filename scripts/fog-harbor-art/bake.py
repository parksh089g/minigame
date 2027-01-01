"""안개섬 등대마을의 그림을 굽는다. Blender의 파이썬 모듈이 있어야 한다: pip install bpy pillow numpy

    python3 bake.py all                      모두 (네 코어에서 한 시간 안팎)
    python3 bake.py <묶음> <이름[:단계]>...   몇 장만. --quick을 붙이면 거칠고 빠르게
    python3 pack.py                          구운 것을 모음으로 묶어 src/games/fog-harbor/art/에 담는다

결과는 OUT(기본 /tmp/fog-art)에 쌓인다. 묶음은 town, people, beasts, world, decor, scenery이다.
"""
import importlib
import os
import sys

import kit  # noqa: F401  (bpy를 먼저 읽는다)
from names import BEASTS, BOSSES, DECOR, HEROES, ICONS, TOWN

ALL = {
    'town': [f'{b}:{t}' for b in [*TOWN, 'light', 'lightoff'] for t in range(1, 7)],
    'people': [*HEROES, *(f'{k}:{i}' for k in ('folk', 'sick') for i in range(6))],
    'beasts': [*BEASTS, *BOSSES],
    'world': ['plot', 'scaffold', 'drift', 'island:152', 'island:123'],
    'decor': DECOR,
    'scenery': [*ICONS, *(f'hex-{h}' for h in ('home', 'cleared', 'open', 'dim', 'far')), *(f'ocean:{i}' for i in (1, 2, 3, 4)), *(f'field:{i}' for i in (1, 2, 3, 4, 9))],
}

OUT = os.environ.get('OUT', '/tmp/fog-art')
os.makedirs(OUT, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
quick = '--quick' in sys.argv
for name, jobs in ALL.items() if args[0] == 'all' else [(args[0], args[1:])]:
    shelf = importlib.import_module(name)
    for job in jobs:
        what, _, tier = job.partition(':')
        extra = dict(density=3, samples=24) if quick else {}
        shelf.bake(what, int(tier) if tier else 0, OUT, **extra)
        print('baked', job, flush=True)
