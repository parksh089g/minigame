"""새싹 컴퍼니의 그림을 굽는다. Blender의 파이썬 모듈이 있어야 한다: pip install bpy pillow numpy

    python3 bake.py all                      모두 (네 코어에서 20분 안팎)
    python3 bake.py <묶음> <이름>...          몇 장만. --quick을 붙이면 거칠고 빠르게
    python3 pack.py                          구운 것을 묶어 src/games/sprout-company/art/에 담는다

결과는 OUT(기본 /tmp/sprout-art)에 쌓인다. 묶음은 staff(이름:자세), desk(모양:폭), pc, prop, room이다.
"""
import os
import sys

import common  # noqa: F401  (bpy를 먼저 읽는다)
import office
import room
import staff
from sc_names import COMPUTERS, DESK_STYLES, DESK_WIDTHS, POSES, PROPS, ROOMS, STAFF

ALL = {
    'staff': [f'{n}:{p}' for n in STAFF for p in POSES],
    'desk': [f'{s}:{w}' for s in DESK_STYLES for w in DESK_WIDTHS],
    'pc': COMPUTERS,
    'prop': PROPS,
    'room': ROOMS,
}

OUT = os.environ.get('OUT', '/tmp/sprout-art')
os.makedirs(OUT, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('--')]
quick = '--quick' in sys.argv
for shelf, jobs in ALL.items() if args[0] == 'all' else [(args[0], args[1:])]:
    for job in jobs:
        extra = dict(samples=24) if quick else {}
        if shelf == 'staff':
            name, pose = job.split(':')
            staff.bake(name, pose, OUT, **extra)
        elif shelf == 'desk':
            style, width = job.split(':')
            office.bake_desk(style, office.DESKS[width], OUT, **extra)
        elif shelf == 'pc':
            office.bake_computer(job if job == 'notebook' else int(job), OUT, **extra)
        elif shelf == 'prop':
            office.bake_prop(job, OUT, **extra)
        else:
            room.bake(job, OUT, **extra)
        print('baked', shelf, job, flush=True)
