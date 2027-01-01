"""안개 짐승 열여섯. 앞(-y)을 본다. 안개에 물든 보랏빛 몸에 눈이 빛난다."""
import math

from kit import *
from props import stone
from people import conch, shell, studio

SMALL = (54, 50, 6)
BIG = (108, 84, 9)
BOSSES = ('turtle', 'queen', 'drake')


def wet(name, color, dark, scale=3, bump=0.3, rough=0.35):
    return mat(name, color, rough, 'noise', dark, scale, bump, coat=0.45, subsurf=0.12)


def eye(at, r, g, iris='#f2c83c', turn=0, lid=None, angry=0.0, glow=0.7):
    """빛나는 눈. lid를 주면 눈두덩이 덮는다."""
    e = group(at, turn, g, r)
    ball((0, 0, 0), 1, mat('iris' + iris, {'#ffe28a':'#f0b62c','#ffe08a':'#f0b62c','#ffe14a':'#f2b81e','#8fe0f0':'#3fb4d8','#ffcf4a':'#f0a41c','#ffcf4a':'#f0a41c','#ffd24a':'#f0a41c','#ffc53d':'#f59a12','#f2c83c':'#eda81c','#ff9a4a':'#f0601c'}.get(iris, iris), 0.08, 'plain', glow=glow, coat=1), e, detail=3)
    ball((0, -0.72, 0), (0.3, 0.34, 0.62), mat('pupil', '#150d18', 0.05, 'plain', coat=1), e, detail=3)
    ball((-0.3, -0.9, 0.38), (0.17, 0.1, 0.17), mat('glint', '#ffffff', 0.3, 'plain', glow=4), e, detail=2)
    if lid:
        cap = shell((0, 0, 0), 1.12, lambda x, y, z: z > 0.22, lid, e, 0.1, sides=32)
        cap.rotation_euler = (math.radians(-12), math.radians(-angry), 0)
    return e


def crab(g):
    body = wet('crab', '#8a5cae', '#45265f', 4, 0.5)
    pale = wet('crabp', '#c9a3d8', '#8a5fa3', 4, 0.3)
    ball((0, 0, 1.35), (1.3, 0.95, 0.8), body, g, 0.05, 4)
    ball((0, -0.3, 1.05), (1.0, 0.7, 0.5), pale, g, 0.03, 4)
    for k in range(9):
        a = math.pi * (0.1 + 0.8 * k / 8)
        rod((math.cos(a) * 1.2, 0.05, 1.45 + math.sin(a) * 0.62), (math.cos(a) * 1.5, 0.05, 1.5 + math.sin(a) * 0.86), 0.11, body, g, 0.01)
    for s in (-1, 1):
        for k in range(3):
            y = -0.35 + k * 0.4
            tube([(s * 1.0, y, 1.1), (s * (1.65 + 0.1 * k), y, 1.5 - 0.2 * k), (s * (2.05 - 0.06 * k), y - 0.1, 0.6), (s * (2.0 - 0.1 * k), y - 0.15, 0.03)], 0.15, body, g, [1, 1, 0.8, 0.2])
        tube([(s * 1.0, -0.5, 1.5), (s * 1.7, -0.7, 1.7), (s * 1.75, -0.8, 2.3)], 0.22, body, g, [0.9, 1.1, 1.0])
        # 집게발
        ball((s * 1.75, -0.85, 2.75), (0.5, 0.36, 0.6), body, g, 0.05, 4)
        tube([(s * 1.45, -0.9, 3.0), (s * 1.3, -0.95, 3.5), (s * 1.62, -0.95, 3.85)], 0.24, body, g, [1, 0.8, 0.05])
        tube([(s * 2.05, -0.9, 3.0), (s * 2.3, -0.95, 3.4), (s * 1.95, -0.95, 3.8)], 0.2, pale, g, [1, 0.8, 0.05])
        rod((s * 0.42, -0.6, 1.9), (s * 0.48, -0.72, 2.5), 0.1, body, g)
        eye((s * 0.48, -0.75, 2.66), 0.28, g, lid=body, angry=s * 24)
    tube([(-0.35, -0.98, 1.05), (-0.12, -1.03, 1.16), (0.12, -1.03, 1.05), (0.35, -0.98, 1.16)], 0.045, mat('mouth', '#2a1433', 0.5, 'plain'), g)


def bell(g, z, r, h, color, dark, ruffle=10, glow=0.5):
    """해파리의 갓"""
    skin = mat('bell' + color, color, 0.12, 'noise', dark, 2, 0.1, glow=glow, coat=1, through=0.12)
    n, m = 72, 20
    verts, faces = [], []
    for j in range(m + 1):
        t = j / m
        a = t * math.pi * 0.58
        for i in range(n):
            b = i / n * math.tau
            wave = 1 + 0.07 * t ** 4 * math.cos(b * ruffle)
            verts.append((math.sin(a) * r * math.cos(b) * wave, math.sin(a) * r * math.sin(b) * wave, z + math.cos(a) * h - 0.14 * r * t ** 6 * math.cos(b * ruffle)))
    for j in range(m):
        for i in range(n):
            k = (i + 1) % n
            faces.append((j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k))
    ob = mesh('bell', verts, faces, skin, smooth=True)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = 0.06 * r
    ob.parent = g
    return skin


def tentacles(g, count, r, z, long, material, width=0.1, frill=0.25):
    for k in range(count):
        a = k / count * math.tau + rng.uniform(-0.1, 0.1)
        x, y = math.cos(a) * r, math.sin(a) * r * 0.8
        points = []
        phase = rng.uniform(0, 6)
        for i in range(7):
            t = i / 6
            points.append((x * (1 + 0.15 * t) + math.sin(t * 6 + phase) * frill * t, y + math.cos(t * 5 + phase) * frill * t, z - long * t * rng.uniform(0.95, 1.0)))
        tube(points, width, material, g, [1, 0.95, 0.85, 0.7, 0.5, 0.3, 0.08])


def jelly(g):
    bell(g, 2.35, 1.7, 1.5, '#8f74e0', '#4a3796')
    tentacles(g, 11, 1.1, 2.2, 1.95, wet('jt', '#b59cf0', '#6a50b8'), 0.1)
    tentacles(g, 5, 0.45, 2.2, 1.7, mat('jt2', '#f0a8dc', 0.3, 'plain', glow=0.5, subsurf=0.3), 0.19, 0.18)
    for s in (-1, 1):
        eye((s * 0.58, -1.42, 2.55), 0.26, g, '#ffe28a')
    for k in range(9):
        a, h = rng.uniform(3.3, 6.1), rng.uniform(0.35, 1.1)
        ball((math.cos(a) * 1.68 * math.cos(h * 0.9), math.sin(a) * 1.68 * math.cos(h * 0.9), 2.4 + math.sin(h * 0.9) * 1.5), 0.075, mat('spot', '#ffd6fa', 0.4, 'plain', glow=3), g, detail=1)


def feathers(g, root, tip, wide, material, count=9, droop=0.5):
    """날개: 깃을 부챗살로 겹친다."""
    root, tip = Vector(root), Vector(tip)
    for k in range(count):
        t = k / (count - 1)
        start = root.lerp(tip, 0.15 + 0.75 * t)
        end = root.lerp(tip, 0.2 + 1.0 * t) + Vector((0, 0.1, -wide * (1 - 0.5 * t) * (1 if t < 0.95 else droop)))
        tube([start, start.lerp(end, 0.4) + Vector((0, -0.05, 0)), end], 0.2, material, g, [0.8, 1.0, 0.1]).scale = (1, 0.45, 1)


def gull(g):
    dark = mat('plume', '#5b5a92', 0.7, 'wood', '#2a2950', 4, 0.5)
    deep = mat('plume2', '#3c3b70', 0.7, 'wood', '#1b1a3c', 4, 0.5)
    pale = mat('belly', '#a9a8d0', 0.75, 'noise', '#6a69a0', 4, 0.4)
    ball((0, 0, 1.8), (0.82, 0.85, 1.05), dark, g, 0.04, 4)
    ball((0, -0.35, 1.6), (0.6, 0.62, 0.8), pale, g, 0.04, 4)
    ball((0, -0.25, 2.75), (0.62, 0.6, 0.56), dark, g, 0.03, 4)
    for s in (-1, 1):
        tube([(s * 0.55, 0.1, 2.25), (s * 1.3, 0.15, 3.0), (s * 2.3, 0.2, 3.7)], 0.2, deep, g, [1.2, 1.0, 0.3])
        feathers(g, (s * 0.55, 0.15, 2.3), (s * 2.3, 0.2, 3.65), 1.5, deep)
        feathers(g, (s * 0.5, 0.05, 2.25), (s * 1.7, 0.1, 3.1), 0.85, dark, 7)
        eye((s * 0.27, -0.72, 2.85), 0.17, g, '#ffcf4a', lid=deep, angry=s * 28)
        for k in (-1, 0, 1):
            tube([(s * 0.35, -0.2, 0.75), (s * 0.35, -0.3, 0.12), (s * 0.35 + k * 0.16, -0.6, 0.06)], 0.06, mat('foot', '#d98a2e', 0.5, 'plain'), g, [1, 1, 0.5])
    beak = mat('beak', '#e0982f', 0.35, 'noise', '#8d5516', 4, 0.2, coat=0.4)
    tube([(0, -0.7, 2.68), (0, -1.15, 2.62), (0, -1.38, 2.38)], 0.19, beak, g, [1, 0.8, 0.05])
    for k in range(4):
        rod((0, -0.1 + k * 0.15, 3.2), (0.05 * k, 0.1 + k * 0.25, 3.65 - 0.08 * k), 0.08, deep, g, 0.01)


def puffer(g):
    body = wet('puff', '#a874c8', '#5a3580', 3, 0.25)
    pale = wet('puffb', '#eadcf0', '#b79ac6', 3, 0.15)
    ball((0, 0, 1.95), (1.65, 1.5, 1.5), body, g, 0.0, 5)
    ball((0, -0.25, 1.62), (1.45, 1.36, 1.25), pale, g, 0.0, 5)
    thorn = mat('thorn', '#5c3f92', 0.4, 'plain', coat=0.4)
    for k in range(90):
        z = 1 - 2 * (k + 0.5) / 90
        a = k * 2.39996
        r = math.sqrt(1 - z * z)
        d = Vector((r * math.cos(a), r * math.sin(a), z))
        if d.y < -0.55 and -0.35 < d.z < 0.5 and abs(d.x) < 0.66:
            continue
        p = Vector((d.x * 1.63, d.y * 1.48, 1.95 + d.z * 1.48))
        rod(p, p + d * 0.4, 0.09, thorn, g, 0.005, 7)
    for s in (-1, 1):
        eye((s * 0.62, -1.3, 2.3), 0.33, g, '#8fe0f0', lid=body, angry=s * 14)
        ball((s * 1.05, -1.1, 1.85), (0.2, 0.1, 0.13), mat('cheek', '#f08fb4', 0.6, 'plain'), g, detail=2)
        sheet([(s * 1.55, 0, 2.2), (s * 2.3, 0.15, 2.65), (s * 2.4, 0.15, 2.0), (s * 2.1, 0.1, 1.5), (s * 1.6, 0, 1.7)], body, g, 0.08)
    lathe([(0.1, 0), (0.24, 0.02), (0.27, 0.12), (0.2, 0.2), (0.1, 0)], mat('lip', '#8a4b96', 0.3, 'plain', coat=0.5), (0, -1.52, 1.82), g, 24).rotation_euler = (math.radians(90), 0, 0)
    ball((0, -1.52, 1.82), (0.15, 0.05, 0.15), mat('mouth', '#2a1433', 0.5, 'plain'), g, detail=2)


def squid(g):
    body = wet('squid', '#5a78c6', '#24356f', 3, 0.3)
    pale = wet('squid2', '#8ea8e6', '#4a62a8', 4, 0.2)
    lathe([(0.02, 4.45), (0.35, 4.1), (0.85, 3.3), (1.0, 2.7), (0.85, 2.1), (0.75, 1.9)][::-1], body, (0, 0, 0), g, 48)
    for s in (-1, 1):
        sheet([(s * 0.25, 0.1, 4.2), (s * 1.5, 0.15, 3.65), (s * 1.45, 0.15, 3.3), (s * 0.75, 0.1, 3.1)], pale, g, 0.1)
    ball((0, -0.02, 1.75), (0.9, 0.85, 0.72), body, g, 0.02, 4)
    for k in range(8):
        a = k / 8 * math.tau + 0.2
        x, y = math.cos(a), math.sin(a)
        curl = rng.uniform(-0.4, 0.4)
        tube([(x * 0.55, y * 0.5, 1.45), (x * 1.0, y * 0.85, 0.95), (x * 1.35 + curl, y * 1.1, 0.4), (x * 1.75 + curl, y * 1.35, 0.14), (x * 1.95 + curl * 1.6, y * 1.4, 0.5)], 0.2, body if k % 2 else pale, g, [1, 0.95, 0.75, 0.5, 0.1])
    for s in (-1, 1):
        eye((s * 0.5, -0.72, 1.9), 0.34, g, '#ffe08a', lid=body, angry=s * 20)
    for _ in range(14):
        a, z = rng.uniform(3.4, 6.0), rng.uniform(2.3, 3.7)
        r = 0.98 - max(0, z - 2.7) * 0.42
        ball((math.cos(a) * r, math.sin(a) * r, z), rng.uniform(0.05, 0.11), mat('dot', '#31488c', 0.3, 'plain', coat=0.4), g, detail=1)


def turtle(g):
    flesh = wet('turtle', '#5f9490', '#264c4c', 3, 0.5, 0.5)
    dome = mat('dome', '#5c4b8c', 0.55, 'stone', '#2b2150', 1.6, 0.6, coat=0.25)
    plate = mat('plate', '#8b79c4', 0.5, 'stone', '#4a3a84', 2.2, 0.7, coat=0.3)
    for s in (-1, 1):
        for y, r in ((-1.3, 1.0), (1.5, 0.85)):
            ball((s * 2.9, y, 0.72), (r, 0.9, 0.85), flesh, g, 0.06, 4)
            for k in range(3):
                ball((s * 2.9 + (k - 1) * 0.5, y - 0.85, 0.28), (0.17, 0.26, 0.2), mat('claw', '#d8d0bc', 0.4, 'noise', '#8f866c', 4, 0.1), g, detail=2)
    shell((0, 0.4, 1.3), (3.9, 3.3, 3.7), lambda x, y, z: z > -0.02, dome, g, 0.25, 0.04, 64)
    lathe([(3.5, 1.1), (4.15, 1.15), (4.25, 1.35), (4.0, 1.55), (3.7, 1.5)], plate, (0, 0.4, 0), g, 64).scale = (1, 0.86, 1)
    for x, y, z, r in ((0, -0.25, 1, 1.15), (-0.62, -0.5, 0.62, 0.95), (0.62, -0.5, 0.62, 0.95), (0, -0.85, 0.5, 0.95), (-0.95, 0.1, 0.4, 0.85), (0.95, 0.1, 0.4, 0.85), (-0.35, 0.3, 0.95, 0.9), (0.45, 0.35, 0.9, 0.9)):
        d = Vector((x, y, z)).normalized()
        p = Vector((d.x * 3.95, 0.4 + d.y * 3.35, 1.3 + d.z * 3.75))
        plate_ob = lathe([(r, -0.1), (r * 0.95, 0.12), (r * 0.72, 0.3), (r * 0.3, 0.38)], plate, p, g, 6, False, 0.06)
        plate_ob.rotation_mode = 'QUATERNION'
        plate_ob.rotation_quaternion = d.to_track_quat('Z', 'Y')
    for x, y, z, s in ((1.9, -0.6, 4.1, 0.7), (2.5, -0.1, 3.6, 0.5), (-2.0, 0.4, 4.3, 0.55)):
        rock((x, y, z), s, stone('#8d8a9c', '#4b485e'), g)
    from props import foliage
    for x, y, z, r in ((-1.5, -0.8, 4.55, 0.55), (-2.3, -0.5, 4.0, 0.45), (1.2, 0.2, 4.9, 0.5)):
        foliage((x, y, z), r, mat('moss', '#6a9a52', 0.85, 'noise', '#27482a', 6, 0.3, vary=0.35), g, 130)
    # 머리
    tube([(0, -2.3, 1.5), (0, -3.0, 1.7), (0, -3.5, 1.75)], 0.95, flesh, g, [1, 1, 1])
    ball((0, -3.7, 1.95), (1.5, 1.25, 1.2), flesh, g, 0.04, 5)
    ball((0, -4.25, 1.55), (1.15, 0.9, 0.7), flesh, g, 0.04, 4)
    tube([(-0.95, -4.55, 1.45), (-0.5, -5.0, 1.32), (0.5, -5.0, 1.32), (0.95, -4.55, 1.45)], 0.07, mat('mouth2', '#173434', 0.5, 'plain'), g)
    for s in (-1, 1):
        eye((s * 0.72, -4.62, 2.25), 0.37, g, '#ffcf4a', turn=s * 10, lid=flesh, angry=s * 26, glow=0.9)
        ball((s * 0.24, -5.1, 1.82), 0.06, mat('mouth2', '#173434', 0.5, 'plain'), g, detail=1)
        tube([(s * 0.35, -4.5, 2.75), (s * 0.8, -4.6, 2.92), (s * 1.25, -4.2, 3.0)], 0.2, flesh, g, [0.5, 1, 0.3])


def hermit(g):
    body = wet('hermit', '#d9785c', '#7c3423', 4, 0.5)
    purple = mat('hshell', '#7d62b0', 0.35, 'noise', '#3a2860', 2.4, 0.5, coat=0.5)
    points, taper = [], []
    for i in range(40):
        t = i / 39
        a = t * math.tau * 2.6 + 2.2
        r = 0.95 * (1 - t) ** 1.1
        points.append((0.45 + math.cos(a) * r, 0.55 + 0.25 * t, 1.75 + math.sin(a) * r * 0.9 + t * 0.35))
        taper.append(max(0.08, 1 - t))
    tube(points, 0.95, purple, g, taper)
    coral = mat('coral', '#e88296', 0.6, 'noise', '#a03f58', 6, 0.6)
    for x, y, z, s in ((-0.3, 0.4, 2.7, 1.0), (0.6, 0.4, 2.9, 1.15), (1.35, 0.5, 2.3, 0.9)):
        for k in range(4):
            a = rng.uniform(-0.8, 0.8) + (k - 1.5) * 0.4
            tip = (x + math.sin(a) * 0.9 * s, y + rng.uniform(-0.2, 0.2), z + math.cos(a) * 1.0 * s)
            tube([(x, y, z - 0.2), (x + math.sin(a) * 0.35 * s, y, z + 0.45 * s), tip], 0.14, coral, g, [1, 0.9, 0.7])
            ball(tip, 0.14, mat('coraltip', '#ffc9cf', 0.6, 'plain'), g, detail=2)
    ball((-0.55, -0.5, 1.05), (0.95, 0.75, 0.62), body, g, 0.05, 4)
    for s in (-1, 1):
        rod((-0.55 + s * 0.3, -0.95, 1.45), (-0.55 + s * 0.36, -1.15, 2.0), 0.08, body, g)
        eye((-0.55 + s * 0.36, -1.18, 2.12), 0.23, g, '#8fe0f0', lid=body, angry=s * 18)
        tube([(-0.55 + s * 0.15, -1.1, 1.3), (-0.55 + s * 0.8, -1.5, 1.7), (-0.55 + s * 1.3, -1.5, 2.3)], 0.03, body, g, [1, 0.8, 0.2])
    for k in range(3):
        for s in (-1, 1):
            tube([(-0.5 + s * 0.6, -0.5 + k * 0.25, 0.9), (-0.5 + s * (1.2 + 0.15 * k), -0.6 + k * 0.3, 1.05), (-0.5 + s * (1.55 + 0.15 * k), -0.75 + k * 0.3, 0.03)], 0.13, body, g, [1, 0.9, 0.2])
    for s, size in ((-1, 1.25), (1, 0.8)):
        x = -0.55 + s * 1.05
        ball((x, -1.35, 0.95), (0.42 * size, 0.34 * size, 0.38 * size), body, g, 0.06, 4)
        tube([(x - 0.15, -1.55, 1.1), (x - 0.28 * size, -1.85, 1.3), (x - 0.05, -2.1, 1.25)], 0.16 * size, body, g, [1, 0.8, 0.05])
        tube([(x + 0.15, -1.55, 1.05), (x + 0.3 * size, -1.85, 1.05), (x + 0.05, -2.1, 1.1)], 0.15 * size, body, g, [1, 0.8, 0.05])


def eel(g):
    skin = wet('eel', '#3d80ae', '#153a5c', 3, 0.25, 0.2)
    points = []
    for i in range(34):
        t = i / 33
        a = t * math.tau * 1.55 - 0.6
        r = 1.55 * (1 - t) ** 0.55 * (1 if t < 0.72 else 0.9) + 0.1
        points.append((math.cos(a) * r, math.sin(a) * r * 0.75 + 0.3, 0.5 + 0.55 * t + max(0, t - 0.5) ** 1.5 * 5.2))
    taper = [min(1, 0.15 + i / 10) for i in range(34)]
    tube(points, 0.52, skin, g, taper)
    end = Vector(points[-1])
    fin = mat('fin', '#7fd0e6', 0.2, 'plain', glow=0.6, through=0.2)
    for i in range(6, 30, 1):
        p = Vector(points[i])
        if i % 2 == 0:
            rod(p + Vector((0, 0, 0.4)), p + Vector((0, 0.05, 0.82)), 0.14, fin, g, 0.01, 6)
    head = end + Vector((0, -0.25, 0.35))
    ball(head, (0.85, 0.95, 0.68), skin, g, 0.02, 4)
    ball(head + Vector((0, -0.55, -0.22)), (0.72, 0.62, 0.4), skin, g, 0.02, 4)
    for s in (-1, 1):
        eye(head + Vector((s * 0.45, -0.7, 0.25)), 0.25, g, '#ffe14a', lid=skin, angry=s * 26, glow=1.0)
        sheet([head + Vector(p) for p in ((s * 0.7, 0, 0.1), (s * 1.35, 0.2, 0.55), (s * 1.3, 0.25, -0.1), (s * 0.75, 0.1, -0.3))], fin, g, 0.05)
    mouth = mat('mouth', '#2a1433', 0.5, 'plain')
    tube([head + Vector(p) for p in ((-0.55, -0.95, -0.2), (0, -1.2, -0.3), (0.55, -0.95, -0.2))], 0.06, mouth, g)
    for x in (-0.36, -0.14, 0.12, 0.34):
        rod(head + Vector((x, -1.12 + abs(x) * 0.25, -0.25)), head + Vector((x, -1.16 + abs(x) * 0.25, -0.45)), 0.05, mat('tooth', '#ffffff', 0.3, 'plain'), g, 0.005, 6)
    bolt = mat('bolt', '#f5b90a', 0.4, 'plain', glow=2)
    for a in (0.9, 2.3, 3.9, 5.2):
        c = Vector((math.cos(a) * 1.9, math.sin(a) * 1.2, rng.uniform(1.4, 2.9)))
        pts = [c, c + Vector((0.16, 0, 0.26)), c + Vector((0.02, 0, 0.3)), c + Vector((0.2, 0, 0.62))]
        for p, q in zip(pts, pts[1:]):
            rod(p, q, 0.035, bolt, g, sides=5)


def ray(g):
    top = wet('ray', '#55639f', '#232d5c', 2.5, 0.25)
    n, m = 30, 24
    verts, faces = [], []
    for j in range(m + 1):
        v = j / m * 2 - 1  # 앞(-1)에서 뒤(1)
        for i in range(n + 1):
            u = i / n * 2 - 1
            reach = 2.45 * (1 - abs(v) ** 1.7) ** 0.75
            x = u * reach
            lift = 0.95 * abs(u) ** 2.2
            thick = 0.62 * (1 - abs(u) ** 0.9) * (1 - v * v)
            verts.append((x, v * 1.3, 2.1 + lift + thick - v * 0.55))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i
            faces.append((a, a + 1, a + n + 2, a + n + 1))
    ob = mesh('ray', verts, faces, top, smooth=True)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = 0.14
    ob.parent = g
    ball((0, -0.35, 2.35), (0.85, 0.95, 0.5), top, g, 0.02, 4)
    tube([(0, 1.1, 1.7), (0.15, 1.5, 1.2), (-0.2, 1.3, 0.6), (0.3, 1.0, 0.25)], 0.16, top, g, [1, 0.7, 0.4, 0.05])
    star = mat('raystar', '#cfe0ff', 0.4, 'plain', glow=3.5)
    for s in (-1, 1):
        eye((s * 0.46, -1.1, 2.75), 0.22, g, '#ffd24a', lid=top, angry=s * 24, glow=1.0)
        sheet([(s * 0.25, -1.3, 2.3), (s * 0.45, -1.75, 2.35), (s * 0.55, -1.35, 2.3)], top, g, 0.1)
        for x, y in ((1.0, -0.2), (1.45, 0.0), (1.85, -0.15), (1.2, 0.45), (0.75, 0.55)):
            z = 2.1 + 0.95 * (x / 2.45) ** 2.2 + 0.62 * (1 - (x / 2.45) ** 0.9) * (1 - (y / 1.3) ** 2) - y / 1.3 * 0.55
            ball((s * x, y, z + 0.05), 0.07, star, g, detail=1)
    tube([(-0.3, -1.32, 2.2), (0, -1.38, 2.14), (0.3, -1.32, 2.2)], 0.035, mat('mouth', '#2a1433', 0.5, 'plain'), g)


def queen(g):
    body = bell(g, 3.9, 3.9, 3.0, '#7747c4', '#37186e', 14, 0.45)
    inner = mat('ruff', '#d79af0', 0.3, 'noise', '#8a4fb8', 3, 0.3, glow=0.5, subsurf=0.2)
    tentacles(g, 18, 3.0, 3.6, 3.3, wet('qt', '#9a72e0', '#4e2f94'), 0.17, 0.4)
    tentacles(g, 9, 1.5, 3.6, 3.1, inner, 0.36, 0.35)
    gold = mat('crown', '#e0ab3c', 0.25, 'noise', '#8a5f1a', 5, 0.15, metal=1)
    lathe([(1.35, 6.25), (1.5, 6.3), (1.55, 6.75), (1.45, 6.8), (1.35, 6.25)], gold, (0, 0, 0), g, 40)
    for k in range(9):
        a = k / 9 * math.tau - math.pi / 2
        p = Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, 6.7))
        rod(p, p * 1.0 + Vector((math.cos(a) * 0.25, math.sin(a) * 0.25, 0.85)), 0.28, gold, g, 0.02, 4)
        ball(p + Vector((math.cos(a) * 0.27, math.sin(a) * 0.27, 0.95)), 0.11, mat('gem' + str(k % 2), ('#f05a7c', '#5ad0d8')[k % 2], 0.05, 'plain', glow=1.2, coat=1), g, detail=2)
    ball((0, -1.55, 6.52), (0.2, 0.1, 0.24), mat('gem0', '#f05a7c', 0.05, 'plain', glow=1.2, coat=1), g, detail=2)
    for s in (-1, 1):
        eye((s * 1.25, -3.25, 4.75), 0.52, g, '#ffe28a', turn=s * 16, lid=body, angry=s * 24, glow=1.0)
    tube([(-0.5, -3.72, 3.95), (0, -3.85, 3.8), (0.5, -3.72, 3.95)], 0.07, mat('mouth', '#2a1433', 0.5, 'plain'), g)
    glow = mat('spot', '#ffd6fa', 0.4, 'plain', glow=4)
    for _ in range(26):
        a, h = rng.uniform(3.2, 6.2), rng.uniform(0.15, 1.25)
        if abs(a - 4.71) < 0.55 and h < 0.7:
            continue
        ball((math.cos(a) * 3.88 * math.cos(h), math.sin(a) * 3.88 * math.cos(h), 3.95 + math.sin(h) * 2.98), rng.uniform(0.07, 0.15), glow, g, detail=1)


def lizard(g):
    skin = wet('lizard', '#c9583a', '#6b2013', 5, 0.7, 0.5)
    pale = wet('lizardb', '#f0c08a', '#b07a48', 4, 0.3, 0.5)
    from props import flame
    ball((0.25, 0.25, 1.1), (1.15, 1.35, 0.85), skin, g, 0.03, 4)
    ball((0.1, -0.1, 0.9), (0.9, 1.15, 0.65), pale, g, 0.02, 4)
    tube([(0.9, 1.0, 1.0), (1.7, 1.1, 0.9), (2.2, 0.7, 1.5), (2.1, 0.5, 2.3)], 0.42, skin, g, [1.1, 0.9, 0.6, 0.3])
    flame((2.1, 0.45, 2.2), 0.42, 1.3, g)
    for s in (-1, 1):
        for y in (-0.55, 0.95):
            tube([(0.2 + s * 0.8, y, 0.95), (0.2 + s * 1.25, y - 0.1, 0.75), (0.2 + s * 1.2, y - 0.3, 0.15)], 0.3, skin, g, [1, 0.95, 0.8])
            for k in (-1, 0, 1):
                ball((0.2 + s * 1.2 + k * 0.16, y - 0.62, 0.1), (0.07, 0.16, 0.07), mat('claw2', '#3a221c', 0.35, 'plain', coat=0.4), g, detail=2)
    ball((-0.2, -0.95, 1.95), (1.05, 0.95, 0.82), skin, g, 0.03, 4)
    ball((-0.2, -1.55, 1.7), (0.78, 0.65, 0.48), skin, g, 0.03, 4)
    ball((-0.2, -1.5, 1.52), (0.7, 0.62, 0.35), pale, g, 0.02, 4)
    tube([(-0.85, -1.7, 1.68), (-0.2, -2.18, 1.58), (0.45, -1.7, 1.68)], 0.04, mat('mouth3', '#3a120c', 0.5, 'plain'), g)
    for s in (-1, 1):
        eye((-0.2 + s * 0.55, -1.55, 2.28), 0.27, g, '#ffc53d', lid=skin, angry=s * 22, glow=1.0)
    for k in range(6):
        t = k / 5
        p = Vector((-0.15 + 0.5 * t, -0.9 + 2.0 * t, 2.72 - 0.9 * t + 0.35 * math.sin(t * 3)))
        rod(p - Vector((0, 0, 0.25)), p + Vector((0.05, 0.22, 0.55 - 0.15 * t)), 0.2, mat('spike', '#f0860a', 0.4, 'plain', glow=0.9), g, 0.01, 6)


def moth(g):
    fuzz = mat('fuzz', '#5f5472', 0.95, 'noise', '#2a2238', 9, 1.0, sheen=0.8)
    wing = mat('wing', '#8a7a94', 0.85, 'noise', '#453a52', 3, 0.5, sheen=0.5)
    wing2 = mat('wing2', '#a89aae', 0.85, 'noise', '#5f5268', 3, 0.5, sheen=0.5)
    ember = mat('ember', '#f2590f', 0.5, 'plain', glow=1.1)
    for s in (-1, 1):
        sheet([(s * 0.3, 0.2, 2.6), (s * 1.2, 0.25, 3.6), (s * 2.2, 0.3, 4.1), (s * 2.55, 0.3, 3.5), (s * 2.3, 0.3, 2.6), (s * 1.5, 0.25, 2.1), (s * 0.4, 0.2, 2.0)], wing, g, 0.07)
        sheet([(s * 0.35, 0.3, 2.1), (s * 1.6, 0.35, 2.15), (s * 1.95, 0.35, 1.4), (s * 1.5, 0.35, 0.75), (s * 0.9, 0.3, 0.9), (s * 0.3, 0.3, 1.5)], wing2, g, 0.07)
        for x, z, r in ((1.72, 3.15, 0.34), (1.25, 1.5, 0.24)):
            ball((s * x, 0.2, z), (r, 0.05, r), ember, g, detail=3)
            ball((s * x, 0.15, z), (r * 0.55, 0.05, r * 0.55), mat('eyespot', '#241a2c', 0.5, 'plain'), g, detail=3)
        for k in range(5):
            t = k / 4
            tube([(s * 0.35, 0.16, 2.35), (s * (1.3 + 0.5 * t), 0.2, 3.5 - 1.1 * t), (s * (2.15 + 0.2 * math.sin(t * 3)), 0.24, 3.95 - 1.3 * t)], 0.022, fuzz, g)
        tube([(s * 0.2, -0.3, 3.1), (s * 0.5, -0.4, 3.7), (s * 0.95, -0.4, 3.95)], 0.05, fuzz, g, [1, 1, 0.5])
        for k in range(6):
            t = k / 5
            c = Vector((s * (0.32 + 0.55 * t), -0.38, 3.4 + 0.5 * t))
            rod(c, c + Vector((s * 0.14, 0, -0.18)), 0.02, fuzz, g, sides=5)
        eye((s * 0.28, -0.62, 2.95), 0.22, g, '#ff9a4a', glow=1.0)
        for z in (1.9, 1.6):
            tube([(s * 0.3, -0.3, z), (s * 0.7, -0.6, z - 0.25), (s * 0.55, -0.8, z - 0.6)], 0.05, fuzz, g, [1, 0.8, 0.3])
    ball((0, -0.15, 2.85), (0.52, 0.5, 0.48), fuzz, g, 0.08, 4)
    ball((0, 0, 2.15), (0.62, 0.55, 0.6), fuzz, g, 0.12, 4)
    ball((0, 0.05, 1.3), (0.48, 0.45, 0.85), fuzz, g, 0.08, 4)
    for z in (1.7, 1.35, 1.0):
        lathe([(0.46, z - 0.05), (0.52, z), (0.46, z + 0.05), (0.46, z - 0.05)], ember, (0, 0.03, 0), g, 24)


def boulder(g):
    core = mat('magma', '#f27405', 0.5, 'noise', '#a32604', 2.5, 0.2, glow=1.5)
    crust = mat('crust', '#6a5f78', 0.9, 'stone', '#2b2536', 2.2, 0.9)
    ball((0, 0, 1.85), (1.62, 1.35, 1.6), core, g, 0.05, 4)
    for k in range(64):
        z = 1 - 2 * (k + 0.5) / 64
        a = k * 2.39996
        r = math.sqrt(1 - z * z)
        d = Vector((r * math.cos(a), r * math.sin(a), z))
        if d.y < -0.6 and 0.05 < d.z < 0.42 and 0.12 < abs(d.x) < 0.55:
            continue
        rock((d.x * 1.62, d.y * 1.34, 1.72 + d.z * 1.58), rng.uniform(0.36, 0.5), crust, g, 0.9)
    for s in (-1, 1):
        eye((s * 0.52, -1.38, 2.25), 0.33, g, '#ffc53d', glow=1.0)
        b = box((0.85, 0.35, 0.28), (s * 0.55, -1.5, 2.55), crust, g, 0.07, (0, s * 20, 0))
        b.name = 'brow'
        rock((s * 1.75, -0.6, 1.0), 0.62, crust, g)
        rock((s * 1.95, -0.95, 0.35), 0.5, crust, g)
        rock((s * 0.85, -0.3, 0.05), 0.55, crust, g)


def drake(g):
    from props import flame
    skin = wet('drake', '#b53d30', '#561311', 2.6, 0.6, 0.45)
    pale = wet('drakeb', '#eeb47a', '#a5683a', 2.5, 0.4, 0.5)
    horn = mat('horn', '#e6d6b4', 0.4, 'wood', '#8f7650', 4, 0.5, coat=0.3)
    ball((0.9, 1.0, 2.5), (3.1, 2.6, 2.1), skin, g, 0.03, 5)
    ball((0.5, 0.2, 2.0), (2.6, 2.3, 1.55), pale, g, 0.02, 5)
    tube([(3.2, 1.8, 2.2), (4.6, 1.6, 1.6), (5.0, 0.9, 2.6), (4.7, 0.6, 4.0)], 1.0, skin, g, [1.1, 0.85, 0.55, 0.28])
    flame((4.7, 0.5, 3.9), 0.8, 2.3, g)
    for s in (-1, 1):
        for x, y, r in ((0.3, -0.9, 1.0), (1.2, 2.0, 0.95)):
            tube([(x + s * 2.0, y, 2.1), (x + s * 2.7, y - 0.3, 1.5), (x + s * 2.5, y - 0.6, 0.45)], 0.78 * r, skin, g, [1.1, 1.0, 0.85])
            for k in (-1, 0, 1):
                tube([(x + s * 2.5 + k * 0.42, y - 1.15, 0.38), (x + s * 2.5 + k * 0.48, y - 1.6, 0.28), (x + s * 2.5 + k * 0.48, y - 1.85, 0.06)], 0.19, horn, g, [1, 0.8, 0.05])
    # 머리
    tube([(0.0, -0.8, 3.2), (-0.5, -1.9, 3.8), (-0.8, -2.5, 4.0)], 1.35, skin, g, [1.1, 1, 0.95])
    h = Vector((-0.9, -2.8, 4.2))
    ball(h, (1.85, 1.6, 1.4), skin, g, 0.03, 5)
    ball(h + Vector((0, -1.25, -0.4)), (1.35, 1.25, 0.8), skin, g, 0.03, 5)
    ball(h + Vector((0, -1.15, -0.72)), (1.2, 1.15, 0.55), pale, g, 0.02, 4)
    dark = mat('mouth3', '#3a120c', 0.5, 'plain')
    tube([h + Vector(p) for p in ((-1.2, -1.5, -0.5), (-0.6, -2.3, -0.62), (0.6, -2.3, -0.62), (1.2, -1.5, -0.5))], 0.07, dark, g)
    for x in (-0.95, -0.5, 0.5, 0.95):
        rod(h + Vector((x, -2.2 + abs(x) * 0.45, -0.5)), h + Vector((x, -2.25 + abs(x) * 0.45, -0.95)), 0.12, mat('tooth', '#fff6e4', 0.3, 'plain'), g, 0.01, 8)
    for s in (-1, 1):
        eye(h + Vector((s * 0.95, -1.05, 0.55)), 0.44, g, '#ffc53d', turn=s * 14, lid=skin, angry=s * 28, glow=1.0)
        tube([h + Vector(p) for p in ((s * 0.9, 0.1, 1.0), (s * 1.5, 0.4, 1.9), (s * 1.35, 0.5, 2.9))], 0.34, horn, g, [1, 0.7, 0.05])
        tube([h + Vector(p) for p in ((s * 1.6, 0, 0.1), (s * 2.3, 0.2, 0.4), (s * 2.7, 0.3, 0.2))], 0.24, horn, g, [1, 0.6, 0.05])
        ball(h + Vector((s * 0.4, -2.38, -0.15)), (0.14, 0.1, 0.1), dark, g, detail=2)
    spike = mat('spike', '#f08a0a', 0.4, 'noise', '#b32a06', 3, 0.2, glow=0.9)
    for k in range(8):
        t = k / 7
        p = Vector((-0.6 + 4.3 * t, -1.6 + 3.2 * t, 5.35 - 2.4 * t ** 1.6 - 0.3 * math.sin(t * 3)))
        rod(p - Vector((0, 0, 0.7)), p + Vector((0.25, 0.3, 1.1 - 0.5 * abs(t - 0.4))), 0.5 - 0.2 * t, spike, g, 0.02, 7)


ART = dict(crab=crab, jelly=jelly, gull=gull, puffer=puffer, squid=squid, turtle=turtle, hermit=hermit, eel=eel, ray=ray, queen=queen, lizard=lizard, moth=moth, boulder=boulder, drake=drake)


def bake(name, tier, folder, density=6, samples=96):
    seed(name)
    size = BIG if name in BOSSES else SMALL
    studio(size, 16)
    g = group((0, 0, 0), 0)
    ART[name](g)
    if name == 'ray':  # 등의 무늬가 보이게 고개를 숙인다.
        g.rotation_euler = (math.radians(20), 0, 0)
        g.location = (0, 0.8, 0.1)
    render(f'{folder}/beast-{name}.png', size[0], size[1], 4 if name in BOSSES and density > 4 else density, samples)
