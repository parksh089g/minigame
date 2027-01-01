"""안개 지도의 바다와 육각 칸, 전투가 벌어지는 땅, 자원과 물건의 작은 그림"""
import math

from kit import *
from props import *
from people import conch
from world import water
from mathutils import noise

WIDE, TALL = 240, 560

# 바다마다, 그리고 밤의 빛깔: 물(깊은 곳, 가운데, 얕은 곳), 하늘빛, 햇빛
SEAS = {
    1: (('#232f66', '#34548c', '#4d86a6'), (0.42, 0.42, 0.85), (1, 0.86, 0.72)),
    2: (('#2c2a66', '#2f6a86', '#4aa59c'), (0.55, 0.42, 0.85), (1, 0.82, 0.8)),
    3: (('#33223f', '#5a3a52', '#8f5a50'), (0.62, 0.4, 0.55), (1, 0.66, 0.42)),
    4: (('#171a3c', '#232a58', '#35487a'), (0.25, 0.27, 0.62), (0.62, 0.72, 1)),
}


def backdrop(look, power=3.2):
    reset()
    _, air, light = SEAS[look]
    sky(air, 0.75 if look < 4 else 0.55)
    sun(-132, 34, light, power if look < 4 else 2.0, 7)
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


def field(look):
    """전투가 벌어지는 땅. 가운데는 비우고 가장자리에만 물건을 둔다."""
    seed(look + 20)
    backdrop(look, 3.0)
    sin = math.sin(math.radians(PITCH))
    long = TALL / UNIT / sin + 4
    low, high, bump = {1: ('#7d6a52', '#b8a27a', 0.5), 2: ('#5f6f78', '#b3a894', 0.6), 3: ('#2c2530', '#5c4b52', 1.2), 4: ('#2f4733', '#5d7a4b', 0.7)}[look]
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
    # 웅덩이
    if look in (1, 2):
        pool = mat('pool', '#3f7c96' if look == 1 else '#3c8f92', 0.05, 'plain', coat=1)
        for _ in range(16):
            x, y = rng.choice((-1, 1)) * rng.uniform(4, 12), rng.uniform(-long / 2, long / 2)
            ob = ball((x, y, -0.28), (rng.uniform(0.9, 2.2), rng.uniform(1.0, 2.6), 0.3), pool, None, 0.16, 4)
            ob.name = 'pool'
    edges = [(rng.choice((-1, 1)) * rng.uniform(8.3, 12.2), (k / 46 - 0.5) * long) for k in range(46)]
    gray = stone(*{1: ('#8f8b9c', '#4d4a62'), 2: ('#8a93a0', '#485064'), 3: ('#4a414d', '#1f1a24'), 4: ('#7d7b90', '#3c3a52')}[look])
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


ICONS = {'hand': i_hand, 'wood': i_wood, 'fish': i_fish, 'stone': i_stone, 'oil': i_oil, 'shell': i_shell, 'chest': i_chest, 'story': i_story, 'harpoon': i_harpoon, 'compass': i_compass,
         'hammer': i_hammer, 'wall': i_wall, 'frame': i_frame, 'flask': i_flask, 'star': i_star, 'star-off': i_star_off, 'moon': i_moon}


def bake(name, tier, folder, density=3, samples=64):
    seed(name + str(tier))
    if name in ('ocean', 'field'):
        (ocean if name == 'ocean' else field)(tier)
        render(f'{folder}/{name}-{tier}.png', WIDE, TALL, min(density, 2.5), samples)
    elif name.startswith('hex-'):
        tile(name[4:])
        render(f'{folder}/{name}.png', 44, 44, 5, samples)
    else:
        icon(name)
        render(f'{folder}/icon-{name}.png', 40, 40, 3.2, samples)
