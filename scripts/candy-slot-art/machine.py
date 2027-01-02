"""기계: 빨간 옻칠 몸통(가운데가 뚫린 틀), 그림이 도는 릴 한 줄, 몸통에 박힌 전구(켜짐, 꺼짐).
몸통은 앱이 아홉 조각으로 나눠 기계의 크기에 맞춰 늘려 붙인다(art.ts의 drawMachine)."""
import math

import bpy
from shop import ball, camera, flat_studio, glossy, gold, lathe, mat, render, reset, rod, rounded_rect, seed, sky, sun, tone

# 기계의 논리 크기: 칸 52 셋과 몸통 두께 7 양쪽
CELL = 52
FRAME = 7
SIZE = CELL * 3 + FRAME * 2
U = 0.1  # 논리 1픽셀


def ring_curve(outer, inner, depth, bevel, material, z=0.0):
    data = bpy.data.curves.new('frame', 'CURVE')
    data.dimensions = '2D'
    data.fill_mode = 'BOTH'
    data.extrude = max(0.001, depth / 2 - bevel)
    data.bevel_depth = bevel
    data.bevel_resolution = 5
    for pts in (outer, list(reversed(inner))):
        spline = data.splines.new('POLY')
        spline.points.add(len(pts) - 1)
        for i, (x, y) in enumerate(pts):
            spline.points[i].co = (x, y, 0, 1)
        spline.use_cyclic_u = True
    ob = bpy.data.objects.new('frame', data)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    ob.location = (0, 0, z)
    return ob


def body():
    flat_studio(SIZE, SIZE)
    red = mat('lacquer', '#c81f36', 0.16, 'plain', coat=1.0)
    trim = gold('#ffcf45', 0.25)
    s = SIZE * U
    hole = (SIZE - FRAME * 2) * U
    ring_curve(rounded_rect(s, s, 14 * U, 10), rounded_rect(hole + 0.6 * U, hole + 0.6 * U, 10 * U, 10), 0.5, 0.22, red)
    ring_curve(rounded_rect(hole + 3.6 * U, hole + 3.6 * U, 11 * U, 10), rounded_rect(hole, hole, 9.5 * U, 10), 0.36, 0.09, trim, z=0.12)


def reel():
    """릴 한 줄: 가로로 누운 원통을 앞에서 본 것. 위아래로 갈수록 둥글게 어두워진다."""
    reset()
    sky((0.9, 0.88, 0.95), 0.35)
    sun(-90, 8, (1, 0.96, 0.88), 3.4, 20)
    width, height = CELL, CELL * 3
    camera(width, height, height / 2, pitch=0)
    tone()
    paper = mat('reel', '#fff7e6', 0.55, 'noise', '#f1e3c6', 6, 0.02, coat=0.2)
    groove = mat('groove', '#e6d2ac', 0.6, 'plain')
    r = height * U * 0.62
    prof = [(r, -width * U), (r, width * U)]
    drum = lathe([(r, -width * U * 0.6), (r, width * U * 0.6)], paper, sides=160)
    drum.rotation_euler = (0, math.radians(90), 0)
    drum.location = (0, r, 0)
    for z in (-CELL * U / 2, CELL * U / 2):
        y = r - math.sqrt(r * r - z * z)
        rod((-width * U * 0.6, y - 0.03, z), (width * U * 0.6, y - 0.03, z), 0.035, groove)


def bulb(lit):
    flat_studio(8, 8)
    chrome = mat('socket', '#d7dce6', 0.2, 'plain', metal=0.95)
    lathe([(0.0, 0.0), (0.36, 0.0), (0.4, 0.06), (0.34, 0.1), (0.0, 0.1)], chrome, sides=40)
    if lit:
        glass = mat('bulbon', '#ffe27a', 0.1, 'plain', coat=1.0, glow=1.2)
    else:
        glass = mat('bulboff', '#e39a1c', 0.12, 'plain', coat=1.0, glow=0.15)
    ball((0, 0, 0.1), (0.27, 0.27, 0.2), glass, detail=3)


def bake(name, folder, samples=96, density=6):
    seed(name)
    if name == 'machine':
        body()
        render(f'{folder}/machine.png', SIZE, SIZE, density, samples)
    elif name == 'reel':
        reel()
        render(f'{folder}/reel.png', CELL, CELL * 3, density, samples)
    else:
        bulb(name == 'bulb-on')
        render(f'{folder}/{name}.png', 8, 8, density * 2, samples)
