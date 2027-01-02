"""구름 탑 모험의 그림을 굽는다. Blender의 파이썬 모듈이 있어야 한다: pip install bpy pillow numpy

    python3 bake.py all                      모두
    python3 bake.py <묶음> <이름>...          몇 장만. --quick을 붙이면 거칠고 빠르게
    python3 pack.py                          구운 것을 모음으로 묶어 src/games/cloud-tower/art/에 담는다

결과는 OUT(기본 /tmp/cloud-art)에 쌓인다. 묶음은 foes, icons, scenes이다.
"""
import importlib
import os
import sys

import ct  # noqa: F401  (안개섬 공방의 kit과 bpy를 먼저 읽는다)
from names import ALL

OUT = os.environ.get('OUT', '/tmp/cloud-art')
os.makedirs(OUT, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
quick = '--quick' in sys.argv
for name, jobs in ALL.items() if args[0] == 'all' else [(args[0], args[1:] or ALL[args[0]])]:
    shelf = importlib.import_module(name)
    for job in jobs:
        extra = dict(density=4, samples=16) if quick else {}
        shelf.bake(job, 0, OUT, **extra)
        print('baked', name, job, flush=True)
