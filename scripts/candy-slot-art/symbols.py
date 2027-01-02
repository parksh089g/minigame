"""릴의 여섯 그림(체리, 클로버, 종, 말굽, 다이아, 7)과 금화, 행운 조각.
모양과 색은 예전 그림(src/games/candy-slot/art.ts의 LOOK)을 따라서, 색을 가려 봐도 모양으로 알아볼 수 있다."""
import math

from shop import ball, glossy, gold, lathe, mat, mesh, render, rod, seed, slab, smooth_loop, star_points, studio, tube

BOX = 44  # 그림 한 장의 논리 크기


def cherry():
    red = glossy('cherry', '#e0283f', '#8f1830', 0.18, subsurf=0.15)
    stem = mat('stem', '#5a9c3a', 0.5, 'noise', '#2f6a25', 4, 0.1)
    leaf = glossy('leaf', '#4fb347', '#22782c', 0.35)
    joint = (0.25, 0.15, 1.45)
    for at, r in (((-0.72, 0, -0.55), 0.78), ((0.78, -0.25, -0.45), 0.72)):
        ball(at, (r, r, r * 0.95), red, detail=4)
        # 꼭지가 박히는 오목한 자리
        ball((at[0], at[1], at[2] + r * 0.86), (r * 0.22, r * 0.22, r * 0.08), glossy('cherrydark', '#9a1a2c'), detail=2)
        tube([(at[0], at[1], at[2] + r * 0.85), ((at[0] + joint[0]) / 2 - 0.05, (at[1] + joint[1]) / 2, (at[2] + joint[2]) / 2 + 0.35), joint], 0.07, stem)
    leafline = smooth_loop([(0, 0), (0.45, 0.32), (1.0, 0.36), (1.45, 0.05), (0.95, -0.22), (0.4, -0.2)], 6)
    slab(leafline, 0.1, leaf, at=(joint[0] - 0.05, joint[1] - 0.05, joint[2] - 0.1), bevel=0.04, tilt=(0, -14, 8))


def clover():
    green = glossy('clover', '#2fa84a', None, 0.3)
    vein = glossy('cloverdark', '#1f8a3a', None, 0.35)
    dark = mat('cloverstem', '#238a3e', 0.45, 'plain')
    for k in range(4):
        a = math.radians(45 + k * 90)
        ux, uz = math.cos(a), math.sin(a)
        vx, vz = -uz, ux
        # 잎 하나는 둥근 두 봉우리와 가운데로 모이는 끝으로 된 하트 모양이다.
        for side in (-1, 1):
            c = (ux * 0.7 + vx * side * 0.24, -0.05, 0.2 + uz * 0.7 + vz * side * 0.24)
            ball(c, (0.4, 0.16, 0.4), green, detail=3)
        ball((ux * 0.42, -0.07, 0.2 + uz * 0.42), (0.36, 0.15, 0.36), green, detail=3)
        rod((ux * 0.12, -0.2, 0.2 + uz * 0.12), (ux * 0.85, -0.2, 0.2 + uz * 0.85), 0.03, vein)
    ball((0, -0.2, 0.2), (0.17, 0.12, 0.17), vein, detail=2)
    tube([(0, 0.02, 0.1), (0.1, 0.02, -0.7), (0.38, 0.02, -1.5)], 0.11, dark)


def bell():
    metal = gold('#f5c13a', 0.3)
    profile = [(0.0, 1.05), (0.25, 1.04), (0.48, 0.98), (0.62, 0.8), (0.7, 0.45), (0.78, 0.0), (0.92, -0.45), (1.18, -0.78),
               (1.22, -0.92), (1.12, -0.98), (0.0, -0.98)]
    lathe([(r, z) for r, z in profile], metal, sides=64)
    lathe([(1.0, -0.55), (1.04, -0.5), (1.04, -0.42), (0.99, -0.38)], mat('bellband', '#c98d1e', 0.35, 'plain', metal=0.8), sides=64)
    ball((0, 0, 1.2), (0.2, 0.2, 0.2), metal, detail=3)
    ball((0, -0.1, -1.12), 0.26, mat('clapper', '#8a5a14', 0.35, 'plain', metal=0.6), detail=3)


def horseshoe():
    steel = mat('steel', '#a6b3cc', 0.3, 'plain', metal=0.75, coat=0.4)
    outer, inner, top, cz = 1.5, 0.78, 1.45, -0.05
    pts = [(-outer, top)]
    for s in range(33):
        a = math.pi + math.pi * s / 32
        pts.append((outer * math.cos(a), cz + outer * math.sin(a)))
    pts += [(outer, top), (inner, top)]
    for s in range(33):
        a = 2 * math.pi - math.pi * s / 32
        pts.append((inner * math.cos(a), cz + inner * math.sin(a)))
    pts.append((-inner, top))
    slab(pts, 0.4, steel, bevel=0.14)
    hole = mat('nail', '#3d4660', 0.5, 'plain', metal=0.5)
    r = (outer + inner) / 2
    for a in (0.12, 0.34, 0.66, 0.88):
        t = math.pi * a
        ball((r * math.cos(t), -0.2, cz - r * math.sin(t)), (0.08, 0.04, 0.11), hole, detail=2)
    for side in (-1, 1):
        ball((side * r, -0.2, 0.7), (0.08, 0.04, 0.11), hole, detail=2)


def diamond():
    face = mat('gem', '#1f92e6', 0.08, 'plain', coat=1.0, glow=0.05)
    light = mat('gemlight', '#8fd8ff', 0.05, 'plain', coat=1.0, glow=0.2)
    n = 8
    verts = [(0, 0, -1.55)]  # 아래 끝
    ring = []
    for k, (r, z) in enumerate(((1.55, 0.05), (1.02, 0.78))):
        for i in range(n):
            a = math.tau * (i + 0.5 * k) / n + math.pi / 8
            ring.append((r * math.cos(a), r * math.sin(a) * 0.9, z))
    verts += ring
    faces = []
    for i in range(n):  # 아래로 모이는 면
        faces.append((0, 1 + (i + 1) % n, 1 + i))
    for i in range(n):  # 허리에서 위판으로 가는 면(삼각형 둘씩)
        a, b = 1 + i, 1 + (i + 1) % n
        c = 1 + n + i
        faces.append((a, b, c))
        faces.append((b, 1 + n + (i + 1) % n, c))
    faces.append(tuple(1 + n + i for i in range(n)))
    gem = mesh('gem', verts, faces, face)
    gem.data.materials.append(light)
    for poly in gem.data.polygons:
        if poly.normal.z > 0.55:
            poly.material_index = 1
    gem.rotation_euler = (math.radians(-6), 0, 0)
    gem.location = (0, 0, 0.15)


def seven():
    red = glossy('seven', '#e3192f', None, 0.2)
    rim = gold('#ffcf45', 0.25)
    s = 1.45
    shape = [(-0.8, 0.86), (0.82, 0.86), (0.82, 0.5), (0.12, -0.9), (-0.5, -0.9), (0.2, 0.44), (-0.48, 0.44), (-0.48, 0.16), (-0.8, 0.16)]
    shape = [(x * s, y * s) for x, y in shape]
    slab(shape, 0.38, red, at=(0, -0.08, 0), bevel=0.14, offset=-0.02, tilt=(0, 0, -10))
    slab(shape, 0.3, rim, at=(0, 0.1, 0), bevel=0.1, offset=0.2, tilt=(0, 0, -10))


def coin():
    g = gold('#ffd24a', 0.3)
    dark = gold('#d9981c', 0.35)
    r = 1.0
    face = lathe([(0, 0.16), (0.62, 0.16), (0.68, 0.1), (0.8, 0.13), (0.92, 0.2), (r, 0.12), (r, -0.12), (0.92, -0.2), (0, -0.2)], g, sides=64)
    face.rotation_euler = (math.radians(90 - 14), 0, 0)
    d = [(0, 0.34), (0.27, 0), (0, -0.34), (-0.27, 0)]
    sl = slab(d, 0.14, dark, at=(0, -0.2, 0.0), bevel=0.05, tilt=(-14, 0, 0))


def piece():
    purple = mat('piece', '#a98cf5', 0.1, 'plain', coat=1.0, glow=0.15)
    light = mat('piecelight', '#ddd0ff', 0.08, 'plain', coat=1.0, glow=0.3)
    verts = [(0, 0, 1.0), (0, 0, -0.95)]
    n = 6
    for i in range(n):
        a = math.tau * i / n
        verts.append((math.cos(a) * 0.62, math.sin(a) * 0.5, 0.12))
    faces = []
    for i in range(n):
        a, b = 2 + i, 2 + (i + 1) % n
        faces += [(0, a, b), (1, b, a)]
    ob = mesh('piece', verts, faces, purple)
    ob.data.materials.append(light)
    for poly in ob.data.polygons:
        if poly.normal.x < -0.2 and poly.normal.z > 0:
            poly.material_index = 1
    ob.rotation_euler = (0, math.radians(-18), math.radians(20))


MODELS = {'cherry': cherry, 'clover': clover, 'bell': bell, 'horseshoe': horseshoe, 'diamond': diamond, 'seven': seven}
SMALL = {'coin': coin, 'piece': piece}


def bake(name, folder, samples=96, density=10):
    seed(name)
    if name in MODELS:
        studio(BOX, BOX)
        MODELS[name]()
        render(f'{folder}/symbol-{name}.png', BOX, BOX, density, samples)
    else:
        studio(24, 24)
        SMALL[name]()
        render(f'{folder}/{name}.png', 24, 24, density, samples)
