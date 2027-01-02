"""안개 지도의 바다와 육각 칸, 전투가 벌어지는 땅, 자원과 물건의 작은 그림"""
import math

from kit import *
from props import *
from people import conch
from world import water
from mathutils import noise

WIDE, TALL = 240, 560
NIGHT = 9  # 마을을 지키는 밤의 싸움터

# 바다마다, 그리고 밤의 빛깔: 물(깊은 곳, 가운데, 얕은 곳), 하늘빛, 햇빛
SEAS = {
    1: (('#232f66', '#34548c', '#4d86a6'), (0.42, 0.42, 0.85), (1, 0.86, 0.72)),
    2: (('#2c2a66', '#2f6a86', '#4aa59c'), (0.55, 0.42, 0.85), (1, 0.82, 0.8)),
    3: (('#33223f', '#5a3a52', '#8f5a50'), (0.62, 0.4, 0.55), (1, 0.66, 0.42)),
    4: (('#17324e', '#1f5f72', '#3f958f'), (0.34, 0.5, 0.72), (0.9, 0.95, 0.9)),
    NIGHT: (('#171a3c', '#232a58', '#35487a'), (0.25, 0.27, 0.62), (0.62, 0.72, 1)),
}


def backdrop(look, power=3.2):
    reset()
    _, air, light = SEAS[look]
    sky(air, 0.75 if look < NIGHT else 0.55)
    sun(-132, 34, light, power if look < NIGHT else 2.0, 7)
    camera(WIDE, TALL, TALL / 2)


def ocean(look):
    """위에서 비스듬히 본 바다"""
    seed(look)
    backdrop(look)
    long = TALL / UNIT / math.sin(math.radians(PITCH)) + 4
    n, m = 120, 300
    verts, near, faces = [], [], []
    for j in range(m + 1):
        for i in range(n + 1):
            x, y = (i / n - 0.5) * 27, (j / m - 0.5) * long
            verts.append((x, y, 0))
            near.append(0.42 + 0.3 * noise.noise(Vector((x * 0.12, y * 0.07, look))) + 0.12 * noise.noise(Vector((x * 0.5, y * 0.3, look + 5))))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i
            faces.append((a, a + 1, a + n + 2, a + n + 1))
    deep, mid, shallow = SEAS[look][0]
    ob = mesh('sea', verts, faces, water(deep, mid, shallow, False), smooth=True)
    ob.data.attributes.new('near', 'FLOAT', 'POINT').data.foreach_set('value', near)
    if look == 4:
        sunken(long)


def sunken(long):
    """물 위로 지붕과 탑만 남은 도시. 칸이 놓이는 가운데를 비우고 가장자리에 둔다."""
    from town import tiles
    walls = mat('drowned', '#8f9c9c', 0.85, 'noise', '#46585c', 2, 0.5)
    roofs = [tiles(*c) for c in (('#4d8087', '#1f4249'), ('#8a5a52', '#47262a'), ('#6b7690', '#333b52'))]
    for k in range(22):
        y = (k / 21 - 0.5) * (long - 3) + rng.uniform(-1.3, 1.3)
        side = -1 if k % 2 else 1
        x = side * rng.uniform(8.0, 12.2)
        if k % 5 == 2:
            g = group((x, y, -0.6), rng.uniform(0, 60))
            items = []
            for r in range(7):
                for c in range(8):
                    a = (c + (r % 2) * 0.5) / 8 * math.tau
                    items.append(((0.3, 0.68, 0.42), (math.cos(a) * 0.85, math.sin(a) * 0.85, r * 0.45 + 0.2), Matrix.Rotation(a, 3, 'Z')))
            boxes(items, stone('#98a3a8', '#495a62'), g, 0.05)
            lathe([(0.8, 0), (0.8, 3.1)], walls, (0, 0, 0), g, 24)
            rod((0, 0, 3.1), (0, 0, 4.9), 1.2, roofs[k % 3], g, 0.02, 10)
            ball((0, -0.86, 2.4), (0.2, 0.08, 0.28), mat('ghostlight', '#8ff0e6', 0.4, 'plain', glow=4), g, detail=2)
        else:
            gable(None, (x, y, -1.7 - rng.uniform(0, 0.5)), rng.uniform(2.4, 3.2), rng.uniform(2.8, 3.8), 1.6, 1.5, walls, roofs[k % 3], rng.uniform(-50, 50), base=0, chimney=(0.6, 0.6, 0.4) if k % 3 == 0 else None)
    for k in range(9):
        x, y = rng.choice((-1, 1)) * rng.uniform(3, 8), rng.uniform(-long / 2, long / 2)
        ball((x, y, -0.32), (rng.uniform(0.7, 1.3), rng.uniform(0.9, 1.6), 0.3), mat('weedbed', '#2f6f62', 0.5, 'noise', '#16413e', 4, 0.3), None, 0.2, 3)


def field(look):
    """전투가 벌어지는 땅. 가운데는 비우고 가장자리에만 물건을 둔다."""
    seed(look + 20)
    backdrop(look, 3.0)
    sin = math.sin(math.radians(PITCH))
    long = TALL / UNIT / sin + 4
    low, high, bump = {1: ('#7d6a52', '#b8a27a', 0.5), 2: ('#5f6f78', '#b3a894', 0.6), 3: ('#2c2530', '#5c4b52', 1.2), 4: ('#4a5f5c', '#8f9a8a', 0.5), NIGHT: ('#2f4733', '#5d7a4b', 0.7)}[look]
    n, m = 110, 260
    verts, faces = [], []
    for j in range(m + 1):
        for i in range(n + 1):
            x, y = (i / n - 0.5) * 27, (j / m - 0.5) * long
            side = max(0, abs(x) - 9) * 0.35
            z = 0.22 * noise.noise(Vector((x * 0.3, y * 0.2, look))) + 0.09 * noise.noise(Vector((x * 1.1, y * 0.8, look))) + side * noise.noise(Vector((x * 0.5, y * 0.4, 9)))
            verts.append((x, y, z))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i
            faces.append((a, a + 1, a + n + 2, a + n + 1))
    mesh('ground', verts, faces, mat('ground', high, 0.92, 'noise', low, 0.55, bump), smooth=True)
    mesh('grit', *grit(n * 14, long), mat('grit', high, 0.95, 'stone', low, 5, 0.3, vary=0.4))
    if look == 4:
        # 물이 찰랑이는 광장의 포석
        items = []
        y = -long / 2
        row = 0
        while y < long / 2:
            x = -8.8 + rng.uniform(0, 1)
            while x < 8.8:
                wide = rng.uniform(1.5, 2.6)
                # 가장자리로 갈수록 포석이 사라진다.
                if rng.random() < 0.9 - 0.06 * max(0, abs(x) - 4):
                    items.append(((wide - 0.1, 1.72, 0.12), (x + wide / 2, y, 0.16 + rng.uniform(-0.05, 0.05)), Matrix.Rotation(rng.uniform(-0.03, 0.03), 3, 'X')))
                x += wide
            y += 1.82
            row += 1
        boxes(items, stone('#a5a99f', '#7b837f'), None, 0.07)
    # 웅덩이
    if look in (1, 2, 4):
        pool = mat('pool', {1: '#3f7c96', 2: '#3c8f92', 4: '#2f8088'}[look], 0.05, 'plain', coat=1)
        for _ in range(16):
            x, y = rng.choice((-1, 1)) * rng.uniform(4, 12), rng.uniform(-long / 2, long / 2)
            ob = ball((x, y, -0.28), (rng.uniform(0.9, 2.2), rng.uniform(1.0, 2.6), 0.3), pool, None, 0.16, 4)
            ob.name = 'pool'
    edges = [(rng.choice((-1, 1)) * rng.uniform(8.3, 12.2), (k / 46 - 0.5) * long) for k in range(46)]
    gray = stone(*{1: ('#8f8b9c', '#4d4a62'), 2: ('#8a93a0', '#485064'), 3: ('#4a414d', '#1f1a24'), 4: ('#94a2a6', '#48585f'), NIGHT: ('#7d7b90', '#3c3a52')}[look])
    for k, (x, y) in enumerate(edges):
        if k % 2 == 0:
            rock((x, y, -0.1), rng.uniform(0.5, 1.5), gray, squash=1.0)
            rock((x + rng.uniform(-1, 1), y - 0.8, -0.05), rng.uniform(0.2, 0.5), gray)
        elif look == 1:
            tube([(x, y, 0), (x + 0.3, y, 0.4), (x + 0.1, y, 0.9), (x + 0.5, y, 1.4)], 0.09, mat('weed', '#4f7a52', 0.5, 'plain', coat=0.3), None, [1, 0.9, 0.7, 0.1])
            barrel((x, y + 1, 0), 0.4, 0.9) if k % 10 == 1 else None
        elif look == 2:
            c = mat('reef' + str(k % 3), ('#d9738a', '#e0a05c', '#9c7fd0')[k % 3], 0.7, 'noise', '#6d3350', 6, 0.5)
            for _ in range(6):
                a = rng.uniform(-0.9, 0.9)
                tube([(x, y, 0), (x + math.sin(a) * 0.6, y, 0.8), (x + math.sin(a) * 1.3, y + rng.uniform(-0.3, 0.3), 1.2 + math.cos(a) * 0.8)], 0.17, c, None, [1.1, 0.9, 0.7])
        elif look == 3:
            glow = mat('vent', '#f26a08', 0.5, 'noise', '#8f1a02', 3, 0.1, glow=2.0)
            points = [(x + rng.uniform(-0.5, 0.5) * i, y + i * 0.9, 0.06) for i in range(5)]
            tube(points, 0.13, glow, None, [0.4, 1, 1.2, 0.8, 0.1])
            lamp(x, y + 1.5, 0.8, (1, 0.4, 0.1), 30, 0.4)
        elif look == 4:
            # 부러진 기둥과 푸른 등
            tall = rng.uniform(1.6, 4.2)
            lathe([(0.62, 0), (0.62, 0.3), (0.44, 0.4), (0.4, tall), (0.4, tall + 0.05)], gray, (x, y, 0), None, 14, False)
            if k % 4 == 1:
                lathe([(0.42, tall), (0.62, tall + 0.2), (0.62, tall + 0.4), (0.0, tall + 0.42)], gray, (x, y, 0), None, 14, False)
                ball((x, y, tall + 0.72), 0.28, mat('ghostlight', '#8ff0e6', 0.4, 'plain', glow=8), None, detail=3)
                lamp(x * 0.92, y - 0.6, tall + 0.9, (0.45, 0.95, 0.95), 60, 0.4)
            for _ in range(3):
                a = rng.uniform(0, 6)
                tube([(x + math.cos(a) * 0.6, y - 0.5, 0), (x + math.cos(a) * 0.8, y - 0.6, 0.6), (x + math.cos(a) * 0.6, y - 0.6, 1.1), (x + math.cos(a) * 0.9, y - 0.6, 1.6)], 0.09, mat('weed', '#3f7f6a', 0.5, 'plain', coat=0.3), None, [1, 0.9, 0.7, 0.1])
        elif k % 6 == 1:
            lantern_post((x * 0.95, y, 0), None, 2.2, 60)
        else:
            foliage((x, y, 0.5), rng.uniform(0.7, 1.1), mat('nbush', '#47704a', 0.85, 'noise', '#1c3826', 6, 0.3, vary=0.35), None, 130)


def grit(count, long):
    verts, faces = [], []
    for _ in range(count):
        x, y, s = rng.uniform(-13, 13), rng.uniform(-long / 2, long / 2), rng.uniform(0.03, 0.11)
        z = 0.22 * noise.noise(Vector((x * 0.3, y * 0.2, 1))) * 0
        k = len(verts)
        verts += [(x - s, y - s, z), (x + s, y - s * 0.6, z), (x + s * 0.5, y + s, z), (x, y, z + s * 1.2)]
        faces += [(k, k + 1, k + 3), (k + 1, k + 2, k + 3), (k + 2, k, k + 3)]
    return verts, faces


# ───────── 육각 칸 ─────────

LOOKS = ('home', 'cleared', 'open', 'dim', 'far')


def hexes(r, z):
    return [(math.cos(k * math.pi / 3 - math.pi / 2) * r, math.sin(k * math.pi / 3 - math.pi / 2) * r, z) for k in range(6)]


def tile(look):
    reset()
    sky((0.5, 0.5, 0.9), 0.8)
    sun(128, 38, (1, 0.88, 0.72), 3.4, 8)
    camera(44, 44, 22, pitch=89.5)
    rim = {'home': mat('gold', '#e0b04a', 0.35, 'noise', '#8f6420', 3, 0.2, metal=0.9), 'cleared': mat('rimstone', '#c9c6bd', 0.7, 'stone', '#85808a', 3, 0.5),
           'open': mat('gold', '#e0b04a', 0.35, 'noise', '#8f6420', 3, 0.2, metal=0.9), 'dim': mat('slate', '#6d6796', 0.7, 'stone', '#3f3a66', 3, 0.5), 'far': mat('slate2', '#4b4676', 0.8, 'stone', '#2c284c', 3, 0.5)}[look]
    outer, inner = 1.93, 1.68
    verts = hexes(outer, 0) + hexes(outer - 0.04, 0.22) + hexes(inner + 0.04, 0.22) + hexes(inner, 0.0)
    faces = [(a * 6 + k, a * 6 + (k + 1) % 6, (a + 1) * 6 + (k + 1) % 6, (a + 1) * 6 + k) for a in range(3) for k in range(6)]
    mesh('rim', verts, faces, rim, 0.03)
    n = 46
    verts, near, faces = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            verts.append(((i / n - 0.5) * 3.6, (j / n - 0.5) * 3.7, 0.03))
            near.append({'home': 0.9, 'cleared': 0.8}.get(look, 0.4) + 0.25 * noise.noise(Vector((i * 0.07, j * 0.07, 1))))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            c = ((i + 0.5) / n - 0.5) * 3.6, ((j + 0.5) / n - 0.5) * 3.7
            if all(c[0] * math.cos(k * math.pi / 3) + c[1] * math.sin(k * math.pi / 3) < inner * 0.9 for k in range(6)):
                faces.append((a, a + 1, a + n + 2, a + n + 1))
    colors = ('#2d6f96', '#3f9db4', '#8fd6cf') if look in ('home', 'cleared') else ('#21466e', '#3a7199', '#6fa9c4') if look == 'open' else ('#3d3d7c', '#6a62a8', '#9c90d4')
    sea = mesh('pond', verts, faces, water(*colors, False), smooth=True)
    sea.data.attributes.new('near', 'FLOAT', 'POINT').data.foreach_set('value', near)
    if look == 'home':
        ball((0, 0, -0.1), (1.15, 1.1, 0.3), mat('sandy', '#dcc88c', 0.95, 'noise', '#a88c58', 5, 0.5), None, 0.12, 4)
        ball((0, 0.05, -0.05), (0.85, 0.8, 0.38), mat('lawn', '#7fa351', 0.95, 'noise', '#3f6430', 5, 0.7), None, 0.15, 4)
    if look in ('open', 'dim', 'far'):
        color, dark, count, r = {'open': ('#d9d6ee', '#9a93c8', 16, 0.34), 'dim': ('#8a7fc4', '#534a8c', 34, 0.44), 'far': ('#5f569c', '#332d64', 46, 0.5)}[look]
        cloud = mat('cloud' + look, color, 1.0, 'noise', dark, 2.5, 0.4, subsurf=0.3)
        for _ in range(count):
            a, d = rng.uniform(0, math.tau), math.sqrt(rng.uniform(0.35 if look == 'open' else 0, 1)) * (1.66 - r)
            x, y = math.cos(a) * d, math.sin(a) * d
            ball((x, y, 0.02), (r * rng.uniform(0.7, 1.1), r * rng.uniform(0.6, 0.9), r * rng.uniform(0.5, 0.8)), cloud, None, 0.25, 3)


# ───────── 작은 그림 ─────────


def icon(name):
    reset()
    sky((0.75, 0.78, 0.95), 0.95)
    sun(-125, 48, (1, 0.9, 0.76), 3.4, 10)
    sun(40, 30, (0.6, 0.66, 1), 1.0, 12)
    camera(40, 40, 20, pitch=24)
    g = group((0, 0, 0), 0)
    ICONS[name](g)


def i_wood(g):
    for x, z in ((-0.75, -0.95), (0.75, -0.95), (0, 0.28)):
        log((x - 0.5, -1.2, z), (x + 0.5, 1.3, z), 0.72, g)


def i_fish(g):
    f = fish_body((-0.3, 0, 0), 1.35, g, (0, -14, 0), '#8fb9d2')
    ball((-0.85, -0.25, 0.14), 0.13, mat('fisheye', '#151c28', 0.05, 'plain', coat=1), f, detail=2)
    sheet([(-0.1, -0.05, 0.5), (0.35, 0, 1.05), (0.6, 0, 0.35)], mat('fin', '#5d8fb0', 0.4, 'plain', coat=0.4), f, 0.06)


def i_stone(g):
    gray = stone('#aaa7b6', '#64627a')
    rock((-0.45, 0.2, -1.2), 1.15, gray, g, 1.0)
    rock((0.85, -0.4, -1.3), 0.72, gray, g, 1.0)
    rock((-0.35, -1.0, -1.35), 0.45, gray, g, 0.9)


def i_oil(g):
    jar((0, 0, -1.65), 2.6, g, '#c87a3c')
    ball((0, 0, 1.28), (0.5, 0.5, 0.1), mat('oil', '#f0b429', 0.05, 'plain', coat=1, glow=0.4), g, detail=3)
    tube([(0.45, -0.3, 1.25), (0.75, -0.5, 1.0), (0.95, -0.7, 0.1)], 0.16, mat('oil', '#f0b429', 0.05, 'plain', coat=1, glow=0.4), g, [0.7, 0.8, 1.3])


def i_shell(g):
    pink = mat('scallop', '#e57f98', 0.35, 'noise', '#b04a68', 2, 0.2, coat=0.6)
    pale = mat('scallop2', '#f7cfd4', 0.35, 'plain', coat=0.6)
    for k in range(9):
        a = math.radians(-64 + k * 16)
        tube([(0, 0.05, -1.25), (math.sin(a) * 0.9, -0.5, -1.25 + math.cos(a) * 1.3), (math.sin(a) * 1.55, -0.1, -1.25 + math.cos(a) * 2.6)], 0.27, pink if k % 2 else pale, g, [0.5, 1.0, 0.95])
    box((1.2, 0.5, 0.42), (0, 0, -1.6), pink, g, 0.12)
    ball((0, -0.62, -0.95), 0.33, mat('pearl', '#fff3dc', 0.1, 'plain', coat=1, glow=0.3), g, detail=3)


def i_chest(g):
    b = group((0, 0, -1.35), 24, g)
    box((2.5, 1.7, 1.3), (0, 0, 0), wood('#9a6238', '#55311a'), b, 0.05)
    lid = lathe([(0.0, -1.25), (0.86, -1.25), (0.86, 1.25), (0.0, 1.25)], wood('#a86d40', '#5f381f'), (0, 0, 1.3), b, 32)
    lid.rotation_euler = (0, math.radians(90), 0)
    gold = mat('gold', '#e0b04a', 0.3, 'noise', '#8f6420', 3, 0.2, metal=1)
    for x in (-1.0, 1.0):
        box((0.24, 1.78, 1.32), (x, 0, 0), gold, b, 0.03)
        ring = lathe([(0.84, -0.12), (0.92, -0.12), (0.92, 0.12), (0.84, 0.12)], gold, (x, 0, 1.3), b, 32)
        ring.rotation_euler = (0, math.radians(90), 0)
    box((2.58, 1.78, 0.18), (0, 0, 1.2), gold, b, 0.03)
    box((0.55, 0.2, 0.65), (0, -0.92, 0.85), gold, b, 0.06)
    ball((0, -1.04, 1.2), 0.1, mat('hole', '#2a1a10', 0.5, 'plain'), b, detail=1)


def i_story(g):
    paper = mat('paper', '#ecdcb4', 0.9, 'noise', '#b99c66', 3, 0.3)
    b = group((0, 0, 0), 10, g)
    box((2.1, 0.08, 2.4), (0, 0, -1.2), paper, b, 0.02)
    for z in (-1.25, 1.25):
        rod((-1.2, -0.08, z), (1.2, -0.08, z), 0.27, paper, b)
        for s in (-1, 1):
            rod((s * 1.2, -0.08, z), (s * 1.45, -0.08, z), 0.13, wood('#9a6238', '#55311a'), b)
    ink = mat('ink', '#6d4a30', 0.9, 'plain')
    for z, w in ((0.7, 1.4), (0.3, 1.5), (-0.1, 1.2), (-0.5, 1.45)):
        box((w, 0.04, 0.1), ((w - 1.5) / 2, -0.06, z), ink, b, 0)
    lathe([(0, 0), (0.3, 0), (0.3, 0.1), (0, 0.12)], mat('wax', '#b8342e', 0.3, 'plain', coat=0.6), (0.6, -0.06, -0.85), b, 20).rotation_euler = (math.radians(90), 0, 0)


def i_harpoon(g):
    steel = mat('metal', '#b9bfce', 0.25, 'noise', '#5b6072', 6, 0.1, metal=0.95)
    for s in (-1, 1):
        a, b = Vector((-s * 1.3, 0.2 * s, -1.5)), Vector((s * 0.95, 0.2 * s, 0.95))
        rod(a, b, 0.14, wood('#9c6f47', '#53351f'), g)
        d = (b - a).normalized()
        rod(b, b + d * 1.05, 0.36, steel, g, 0.02, 4)
        rod(b - d * 0.15, b + d * 0.05, 0.2, mat('gold', '#e0b04a', 0.3, 'noise', '#8f6420', 3, 0.2, metal=1), g)


def i_compass(g):
    gold = mat('gold', '#e0b04a', 0.3, 'noise', '#8f6420', 3, 0.2, metal=1)
    d = group((0, 0, 0), 0, g)
    d.rotation_euler = (math.radians(62), 0, 0)
    lathe([(0, -0.3), (1.6, -0.3), (1.72, -0.1), (1.72, 0.2), (1.45, 0.25), (1.4, 0.05), (0, 0.05)], gold, (0, 0, 0), d, 48)
    lathe([(0, 0.06), (1.38, 0.06), (1.38, 0.08), (0, 0.08)], mat('dial', '#f5ecd6', 0.6, 'plain'), (0, 0, 0), d, 48)
    for s, c in ((1, '#c8352f'), (-1, '#3d4a72')):
        mesh('needle', [(-0.25, 0, 0.14), (0.25, 0, 0.14), (0, s * 1.2, 0.14), (0, 0, 0.3)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mat('needle' + c, c, 0.3, 'plain', coat=0.5)).parent = d
    for k in range(12):
        a = k / 12 * math.tau
        box((0.07, 0.2, 0.03), (math.cos(a) * 1.22, math.sin(a) * 1.22, 0.08), mat('tick', '#6d5a48', 0.8, 'plain'), d, 0, (0, 0, math.degrees(a) + 90))


def i_hammer(g):
    steel = mat('metal', '#9aa0b2', 0.28, 'noise', '#4f5468', 6, 0.15, metal=0.95)
    b = group((0, 0, 0), 0, g)
    b.rotation_euler = (0, math.radians(38), 0)
    rod((0, 0, -1.9), (0, 0, 1.1), 0.17, wood('#a5754a', '#5b3b24'), b)
    box((1.9, 0.75, 0.8), (0, 0, 0.75), steel, b, 0.1)
    for s in (-1, 1):
        box((0.3, 0.9, 0.95), (s * 0.95, 0, 0.67), steel, b, 0.08)


def i_wall(g):
    items = []
    for r in range(4):
        for c in range(4):
            x = (c - 1.5) * 0.85 + (0.42 if r % 2 else 0) - 0.2
            if -1.7 < x < 1.7:
                items.append(((0.8, 0.9, 0.55), (x, 0, -1.3 + r * 0.6), None))
    for x in (-1.3, 0, 1.3):
        items.append(((0.72, 0.9, 0.6), (x, 0, 1.15), None))
    boxes(items, stone('#aaa7b6', '#64627a'), g, 0.07)


def i_frame(g):
    pole, board = wood('#a87a4e', '#5d3f27'), wood('#c29766', '#775233')
    for x in (-1.3, 0, 1.3):
        rod((x, 0, -1.7), (x, 0, 1.7), 0.15, pole, g)
    for z in (-0.5, 0.9):
        box((3.3, 0.7, 0.2), (0, -0.1, z), board, g, 0.03)
    rod((-1.3, -0.2, -1.6), (1.3, -0.2, -0.5), 0.1, pole, g)


def i_flask(g):
    glass = mat('flaskglass', '#c9ecf2', 0.03, 'plain', through=0.6, coat=1)
    lathe([(0.9, -1.6), (1.35, -1.3), (1.25, -0.7), (0.45, 0.45), (0.4, 1.3), (0.55, 1.4)], glass, (0, 0, 0), g, 40)
    lathe([(0.85, -1.52), (1.25, -1.28), (1.17, -0.75), (0.85, -0.25)], mat('brew', '#9a4fd8', 0.1, 'plain', glow=0.6, coat=1), (0, 0, 0), g, 40)
    lathe([(0.36, 1.2), (0.45, 1.75), (0.4, 1.8)], wood('#b98c5c', '#6f4c2e'), (0, 0, 0), g, 24)
    for x, z in ((-0.4, -0.9), (0.35, -0.6), (0.0, -1.15)):
        ball((x, -0.9, z), 0.13, mat('bubble', '#eac8ff', 0.2, 'plain', glow=1), g, detail=2)


def i_star(g, color=('#f0b429', '#b87410'), metal=0.6):
    m = mat('starry', color[0], 0.28, 'noise', color[1], 2, 0.1, metal=metal, coat=0.6)
    pts = []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        r = 1.75 if k % 2 == 0 else 0.82
        pts.append((math.cos(a) * r, 0, math.sin(a) * r - 0.1))
    verts = pts + [(0, -0.6, -0.1), (0, 0.6, -0.1)]
    faces = [(k, (k + 1) % 10, 10) for k in range(10)] + [((k + 1) % 10, k, 11) for k in range(10)]
    mesh('star', verts, faces, m, 0.07).parent = g


def i_star_off(g):
    i_star(g, ('#a9a3ba', '#7d778f'), 0.1)


def i_moon(g):
    m = mat('moonrock', '#ffc93c', 0.55, 'noise', '#e09a1e', 2, 0.3)
    points = [(math.cos(t) * 1.25 + 0.3, 0, math.sin(t) * 1.25) for t in [math.radians(60 + k * 24) for k in range(11)]]
    tube(points, 0.55, m, g, [0.05, 0.4, 0.7, 0.9, 1.0, 1.05, 1.0, 0.9, 0.7, 0.4, 0.05])
    for x, z, r in ((1.1, 0.9, 0.16), (1.35, -0.1, 0.11), (0.75, 0.15, 0.09)):
        ball((x, 0, z), r, mat('tiny', '#ffe9a8', 0.4, 'plain', glow=1.5), g, detail=1)


def i_hand(g):
    # 장갑 낀 손: 검지가 위를 가리킨다.
    glove = mat('glove', '#fff4e2', 0.45, 'noise', '#ecd6bd', 3, 0.12, coat=0.3)
    cuff = mat('cuff', '#e8a93a', 0.5, 'noise', '#c07f22', 3, 0.2)
    b = group((0, 0, 0), 0, g)
    b.rotation_euler = (0, math.radians(-22), 0)
    ball((0, 0, -0.55), (0.92, 0.55, 0.85), glove, b)
    rod((-0.42, -0.05, -0.2), (-0.42, -0.05, 1.45), 0.33, glove, b)
    ball((-0.42, -0.05, 1.45), 0.33, glove, b)
    for x, z in ((0.14, 0.2), (0.55, 0.06), (0.86, -0.2)):
        ball((x, -0.22, z), (0.29, 0.46, 0.34), glove, b)
    rod((-0.72, -0.3, -0.75), (-0.05, -0.62, -0.28), 0.27, glove, b)
    ball((-0.05, -0.62, -0.28), 0.28, glove, b)
    lathe([(0.0, -1.95), (0.72, -1.95), (0.8, -1.8), (0.8, -1.3), (0.7, -1.18), (0.0, -1.18)], cuff, (0, 0, 0), b)


def i_iron(g):
    steel = mat('ingot', '#8d97ab', 0.3, 'noise', '#474f63', 4, 0.25, metal=0.9)
    for x, y, z, yaw in ((-0.72, 0, -1.5, 14), (0.78, 0.1, -1.5, -8), (0.02, -0.2, -0.55, 6)):
        b = group((x, y, z), yaw, g)
        mesh('bar', [(-0.85, -1.0, 0), (0.85, -1.0, 0), (0.85, 1.0, 0), (-0.85, 1.0, 0), (-0.58, -0.8, 0.85), (0.58, -0.8, 0.85), (0.58, 0.8, 0.85), (-0.58, 0.8, 0.85)],
             [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], steel, 0.08).parent = b


GOLD = ('#e0b04a', 0.3, 'noise', '#8f6420', 3, 0.2)


def gold():
    return mat('gold', *GOLD, metal=1)


def i_shield(g):
    points = [(-1.35, 1.35), (0, 1.65), (1.35, 1.35), (1.35, 0.1), (0.8, -1.1), (0, -1.75), (-0.8, -1.1), (-1.35, 0.1)]
    sheet([(x, 0, z) for x, z in points], mat('face', '#4f7f9c', 0.35, 'noise', '#24455c', 2, 0.2, coat=0.3), g, 0.2)
    tube([(x, -0.12, z) for x, z in points + points[:1]], 0.19, gold(), g, closed=False)
    for a, b in (((0, -0.14, 1.5), (0, -0.14, -1.55)), ((-1.25, -0.14, 0.45), (1.25, -0.14, 0.45))):
        rod(a, b, 0.12, gold(), g)
    ball((0, -0.2, 0.45), 0.36, gold(), g, detail=3)


def i_lantern(g):
    iron = mat('metal', '#6a6f82', 0.35, 'noise', '#333748', 5, 0.15, metal=0.9)
    lathe([(0, -1.6), (1.05, -1.6), (1.05, -1.3), (0.85, -1.2)], iron, (0, 0, 0), g, 8, False)
    lathe([(0.72, -1.2), (0.78, -0.3), (0.72, 0.6)], mat('lampglow', '#ffc35a', 0.3, 'plain', glow=3), (0, 0, 0), g, 24)
    lathe([(0.95, 0.55), (1.1, 0.7), (0.4, 1.25), (0.2, 1.3)], iron, (0, 0, 0), g, 8, False)
    for k in range(6):
        a = k / 6 * math.tau + 0.26
        rod((math.cos(a) * 0.88, math.sin(a) * 0.88, -1.25), (math.cos(a) * 0.88, math.sin(a) * 0.88, 0.6), 0.08, iron, g)
    tube([(-0.35, 0, 1.25), (-0.4, 0, 1.75), (0.4, 0, 1.75), (0.35, 0, 1.25)], 0.1, iron, g)


def i_coat(g):
    cloth_ = mat('coaty', '#d9a22c', 0.5, 'noise', '#9a6a16', 2, 0.2, coat=0.4)
    trim = mat('coatt', '#8a5f1a', 0.6, 'noise', '#563a0e', 2, 0.2)
    lathe([(1.15, -1.6), (1.18, -1.5), (0.85, 0.2), (0.95, 0.85), (0.55, 1.2), (0.4, 1.35)], cloth_, (0, 0, 0), g, 40).scale = (1, 0.6, 1)
    for s in (-1, 1):
        tube([(s * 0.75, 0, 0.9), (s * 1.3, -0.05, 0.3), (s * 1.5, -0.1, -0.6)], 0.38, cloth_, g, [1.1, 1, 0.95])
        rod((s * 1.46, -0.1, -0.45), (s * 1.53, -0.1, -0.75), 0.42, trim, g)
    lathe([(0.4, 1.15), (0.62, 1.2), (0.55, 1.5), (0.36, 1.5)], trim, (0, 0, 0), g, 32).scale = (1, 0.75, 1)
    rod((0, -0.62, -1.5), (0, -0.5, 1.1), 0.05, trim, g)
    for z in (-0.9, -0.2, 0.5):
        ball((0.16, -0.62, z), 0.12, gold(), g, detail=2)


def i_charm(g):
    bag = mat('bag', '#b8405a', 0.8, 'cloth', '#6b1c30', 3, 0.3, sheen=0.3)
    box((1.9, 0.5, 2.0), (0, 0, -1.7), bag, g, 0.22)
    mesh('flap', [(-0.95, -0.26, 0.28), (0.95, -0.26, 0.28), (0.6, -0.1, 0.85), (-0.6, -0.1, 0.85), (-0.95, 0.26, 0.28), (0.95, 0.26, 0.28), (0.6, 0.1, 0.85), (-0.6, 0.1, 0.85)],
         [(0, 1, 2, 3), (5, 4, 7, 6), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7)], bag, 0.08).parent = g
    box((1.1, 0.1, 1.2), (0, -0.28, -1.4), mat('label', '#f5e6bf', 0.8, 'plain'), g, 0.05)
    s = group((0, -0.42, -0.72), 0, g, 0.3)
    i_star(s)
    for k in (-1, 1):
        tube([(0, -0.1, 0.85), (k * 0.7, -0.15, 1.25), (k * 0.55, -0.15, 1.75), (0, -0.1, 1.05)], 0.11, gold(), g)
        rod((k * 0.15, -0.2, 0.75), (k * 0.35, -0.3, 0.1), 0.08, gold(), g)


def i_lens(g):
    d = group((-0.2, 0, 0.25), 0, g)
    d.rotation_euler = (math.radians(80), 0, 0)
    lathe([(1.15, -0.15), (1.4, -0.15), (1.4, 0.15), (1.15, 0.15), (1.15, -0.15)], gold(), (0, 0, 0), d, 48)
    for r, c in ((1.15, '#7fd6e6'), (0.8, '#a9ecf2'), (0.45, '#e6fdff')):
        lathe([(0, 0.05 + (1.15 - r) * 0.25), (r, 0.02 + (1.15 - r) * 0.25), (r, 0)], mat('glass' + c, c, 0.05, 'plain', coat=1, glow=0.5), (0, 0, 0), d, 48)
    rod((0.75, 0, -0.75), (1.55, 0, -1.65), 0.2, wood('#8a5b3a', '#43291a'), g)


def i_bell(g):
    lathe([(0, 1.35), (0.35, 1.3), (0.62, 0.9), (0.8, -0.2), (1.35, -1.0), (1.4, -1.15), (1.2, -1.15)], mat('coralbell', '#e8848c', 0.35, 'noise', '#a83a52', 3, 0.3, coat=0.5), (0, 0, 0), g, 40)
    lathe([(0.82, -0.35), (0.98, -0.45), (1.05, -0.65), (0.98, -0.62)], gold(), (0, 0, 0), g, 40)
    ball((0, -0.1, -1.35), 0.34, gold(), g, detail=3)
    tube([(-0.3, 0, 1.25), (-0.35, 0, 1.8), (0.35, 0, 1.8), (0.3, 0, 1.25)], 0.12, gold(), g)


def i_spark(g):
    flame((0, 0, -0.9), 1.5, 3.0, g)
    lathe([(0, -1.7), (0.8, -1.7), (1.3, -1.0), (1.35, -0.75), (1.1, -0.75), (0, -1.0)], mat('bowl', '#5b5568', 0.5, 'noise', '#2c2836', 4, 0.3, metal=0.6), (0, 0, 0), g, 32)


def i_clock(g):
    d = group((0, 0, -0.2), 0, g)
    d.rotation_euler = (math.radians(74), 0, 0)
    lathe([(0, -0.25), (1.35, -0.25), (1.55, 0), (1.5, 0.25), (1.28, 0.3), (1.24, 0.12), (0, 0.12)], gold(), (0, 0, 0), d, 48)
    lathe([(0, 0.13), (1.24, 0.13), (1.24, 0.14), (0, 0.15)], mat('dial', '#fbf3dc', 0.5, 'plain'), (0, 0, 0), d, 48)
    ink = mat('ink', '#3a2c3c', 0.5, 'plain')
    for k in range(12):
        a = k / 12 * math.tau
        box((0.1, 0.24, 0.04), (math.cos(a) * 1.0, math.sin(a) * 1.0, 0.14), ink, d, 0, (0, 0, math.degrees(a) + 90))
    rod((0, 0, 0.2), (0, 0.85, 0.2), 0.08, ink, d)
    rod((0, 0, 0.2), (0.55, 0.25, 0.2), 0.09, ink, d)
    lathe([(0.2, -0.1), (0.34, 0), (0.2, 0.1)], gold(), (0, 1.75, 0), d, 24)


def i_map(g):
    paper = mat('chart', '#efdca8', 0.9, 'noise', '#b8945a', 3, 0.3)
    xs = (-1.6, -0.55, 0.55, 1.6)
    for k in range(3):
        a, b = (0.25 if k % 2 else -0.2), (-0.2 if k % 2 else 0.25)
        sheet([(xs[k], a, -1.2), (xs[k + 1], b, -1.2), (xs[k + 1], b, 1.25), (xs[k], a, 1.25)], paper, g, 0.07)
    sea = mat('chartsea', '#4f97ad', 0.8, 'plain')
    for x, z, r in ((-0.95, 0.5, 0.36), (0.4, -0.45, 0.42), (1.1, 0.65, 0.26)):
        ball((x, -0.22, z), (r, 0.07, r * 0.75), sea, g, 0.2, 3)
    red = mat('route', '#c8352f', 0.6, 'plain')
    for k in range(5):
        ball((-0.75 + k * 0.36, -0.3, -0.75 + abs(k - 2) * 0.1), 0.09, red, g, detail=2)
    for s in (-1, 1):
        rod((0.92, -0.32, -0.55 - s * 0.25), (1.42, -0.32, -0.55 + s * 0.25), 0.09, red, g)


def i_key(g):
    k = group((0, 0, 0), 0, g)
    k.rotation_euler = (0, math.radians(40), 0)
    ring = lathe([(0.4, -0.16), (0.78, -0.16), (0.78, 0.16), (0.4, 0.16), (0.4, -0.16)], gold(), (0, 0, 1.25), k, 32)
    ring.rotation_euler = (math.radians(90), 0, 0)
    rod((0, 0, 0.6), (0, 0, -2.0), 0.2, gold(), k)
    for z, w in ((-1.85, 0.85), (-1.35, 0.6)):
        box((w, 0.24, 0.32), (w / 2, 0, z), gold(), k, 0.05)
    ball((0, -0.1, 1.25), 0.3, mat('gemk', '#3fc0c8', 0.05, 'plain', glow=0.8, coat=1), k, detail=3)


def i_pouch(g):
    bag = mat('pouch', '#a9744a', 0.85, 'noise', '#5f3a22', 3, 0.5)
    lathe([(0, -1.6), (1.0, -1.55), (1.45, -0.9), (1.3, -0.1), (0.6, 0.55), (0.55, 0.75), (1.0, 1.2), (0.85, 1.2), (0.4, 0.8)], bag, (0, 0, 0), g, 40)
    lathe([(0.56, 0.5), (0.72, 0.62), (0.56, 0.76)], gold(), (0, 0, 0), g, 32)
    s = group((0, -1.5, -0.65), 0, g, 0.42)
    i_shell(s)


def i_crown(g):
    lathe([(1.25, -1.2), (1.4, -1.1), (1.4, -0.55), (1.25, -0.5), (1.25, -1.2)], gold(), (0, 0, 0), g, 40)
    for k in range(7):
        a = k / 7 * math.tau - math.pi / 2
        p = Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, -0.65))
        rod(p, p + Vector((math.cos(a) * 0.2, math.sin(a) * 0.2, 1.5)), 0.42, gold(), g, 0.04, 4)
        ball(p + Vector((math.cos(a) * 0.22, math.sin(a) * 0.22, 1.6)), 0.2, mat('gemc' + str(k % 2), ('#3fc0c8', '#f05a7c')[k % 2], 0.05, 'plain', glow=0.9, coat=1), g, detail=2)
    ball((0, -1.42, -0.82), (0.26, 0.12, 0.26), mat('gemc0', '#3fc0c8', 0.05, 'plain', glow=0.9, coat=1), g, detail=2)


ICONS = {'iron': i_iron, 'shield': i_shield, 'lantern': i_lantern, 'coat': i_coat, 'charm': i_charm, 'lens': i_lens, 'bell': i_bell, 'spark': i_spark,
         'clock': i_clock, 'map': i_map, 'key': i_key, 'pouch': i_pouch, 'crown': i_crown, 'hand': i_hand, 'wood': i_wood, 'fish': i_fish, 'stone': i_stone, 'oil': i_oil, 'shell': i_shell, 'chest': i_chest, 'story': i_story, 'harpoon': i_harpoon, 'compass': i_compass,
         'hammer': i_hammer, 'wall': i_wall, 'frame': i_frame, 'flask': i_flask, 'star': i_star, 'star-off': i_star_off, 'moon': i_moon}


def bake(name, tier, folder, density=3, samples=64):
    seed(name + str(tier))
    if name in ('ocean', 'field'):
        (ocean if name == 'ocean' else field)(tier)
        render(f'{folder}/{name}-{"night" if tier == NIGHT else tier}.png', WIDE, TALL, min(density, 2.5), samples)
    elif name.startswith('hex-'):
        tile(name[4:])
        render(f'{folder}/{name}.png', 44, 44, 5, samples)
    else:
        icon(name)
        render(f'{folder}/icon-{name}.png', 40, 40, 3.2, samples)
