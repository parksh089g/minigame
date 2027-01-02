"""텃밭 지키기의 그림을 굽는다. Blender의 파이썬 모듈이 있어야 한다: pip install bpy pillow numpy

    python3 bake.py all                      모두
    python3 bake.py <묶음> <이름>...          몇 장만. --quick을 붙이면 거칠고 빠르게
    python3 pack.py                          구운 것을 모음으로 묶어 src/games/garden-guard/art/에 담는다

결과는 OUT(기본 /tmp/garden-art)에 쌓인다. 묶음은 bugs, friends, things, ground이다.
"""
import importlib
import os
import sys

import base  # noqa: F401  (bpy를 먼저 읽는다)

OUT = os.environ.get('OUT', '/tmp/garden-art')
os.makedirs(OUT, exist_ok=True)


def jobs(shelf):
    return list(importlib.import_module(shelf).ART)


SHELVES = ['bugs', 'friends', 'things', 'ground']
args = [a for a in sys.argv[1:] if not a.startswith('--')]
quick = '--quick' in sys.argv
todo = [(s, jobs(s)) for s in SHELVES] if args[0] == 'all' else [(args[0], args[1:] or jobs(args[0]))]
for name, items in todo:
    shelf = importlib.import_module(name)
    for item in items:
        extra = dict(density=3, samples=16) if quick else {}
        shelf.bake(item, 0, OUT, **extra)
        print('baked', name, item, flush=True)
