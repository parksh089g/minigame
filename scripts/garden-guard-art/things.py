"""작은 물건들: 물방울과 동료가 쏘는 것, 씨앗과 열매와 유물 조각, 물총, 강화와 유물의 아이콘.
앞(-y)에서 조금 내려다보고, 바닥 그림자는 두지 않는다. 날아가는 것은 위(+z)를 향하게 세운다(게임이 날아가는 쪽으로 돌린다)."""
import math

from base import *
from friends import flat_leaf, leafy, pot

# 이름: (너비, 높이, 내려다보는 각도, 논리 픽셀당 화소)
SIZE = {
    'drop': (8, 12, 10, 8), 'drop-crit': (11, 16, 10, 8), 'pip': (6, 10, 10, 8), 'seed': (14, 14, 20, 8), 'shard': (14, 14, 20, 8),
    'fruit': (14, 14, 20, 8), 'tongue': (9, 9, 10, 8), 'leaf': (8, 8, 10, 8), 'spray': (10, 10, 10, 8), 'grain': (6, 6, 10, 8),
    'spine': (4, 10, 10, 8), 'pumpkin': (12, 12, 20, 8), 'blade': (12, 8, 10, 8), 'gun': (26, 14, 30, 7), 'storm': (24, 24, 18, 7),
}
UPGRADES = ['power', 'rapid', 'fence', 'mend', 'crit', 'splash', 'chill', 'thorn', 'harvest', 'helper', 'compost', 'pierce', 'fork', 'storm']
RELICS = ['claw', 'dew', 'clover', 'scarecrow', 'bell', 'calendar']
for _name in UPGRADES:
    SIZE[f'up-{_name}'] = (24, 24, 18, 7)
for _name in RELICS:
    SIZE[f'relic-{_name}'] = (24, 24, 18, 7)


def water(name='water', color='#7cc4f8'):
    return mat(name, color, 0.05, 'plain', coat=1.0, subsurf=0.2, glow=0.08)


def droplet(g, at, r, material, tip=2.0):
    """위가 뾰족한 물방울. at은 둥근 쪽의 가운데"""
    prof = []
    for i in range(17):
        t = i / 16
        a = t * math.pi
        z = -math.cos(a) * r
        rr = math.sin(a) * r
        prof.append((rr, z))
    prof[-1] = (0.0, r)
    # 둥근 윗부분 대신 뾰족한 끝을 잇는다.
    prof = [p for p in prof if p[1] <= r * 0.25]
    prof += [(r * 0.55, r * 0.9), (r * 0.25, r * 1.5), (0.0, r * tip)]
    prof = [(0.0, -r)] + prof[1:]
    ob = lathe(prof, material, at, g, 40)
    ob.rotation_euler = (0, 0, 0)
    return ob


def star(g, at, r, material, depth=0.35, yaw=0):
    pts = []
    for i in range(10):
        radius = r if i % 2 == 0 else r * 0.5
        a = math.pi / 2 + i * math.pi / 5
        pts.append((at[0] + math.cos(a) * radius, at[1], at[2] + math.sin(a) * radius))
    ob = sheet(pts, material, g, depth)
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = r * 0.12
    bev.segments = 3
    return ob


def gold():
    return mat('gold', '#ffcf4d', 0.25, 'plain', metal=0.7, coat=0.6)


def wood_m():
    return mat('wood', '#f0c99c', 0.6, 'wood', '#d2a070', 3, 0.15)


def picket(g, x, h, w=0.75, material=None):
    m = material or wood_m()
    hw = w / 2
    pts = [(x - hw, 0, 0), (x + hw, 0, 0), (x + hw, 0, h - hw), (x, 0, h), (x - hw, 0, h - hw)]
    ob = sheet(pts, m, g, 0.35)
    bev = ob.modifiers.new('bevel', 'BEVEL')
    bev.width = 0.08
    bev.segments = 2
    return ob


def seed_shape(g, at, size, material, yaw=0):
    s = ball(at, (size * 0.62, size * 0.38, size), material, g, detail=4)
    s.rotation_euler = (0, math.radians(yaw), 0)
    return s


def seed_m():
    return mat('seed', '#e3b06a', 0.45, 'noise', '#b98440', 4, 0.1, coat=0.4)


def sunhead(g, at, r, faceup=False):
    head = group(at, 0, g)
    petal = mat('petal', '#ffd24d', 0.45, 'noise', '#f4b52a', 3, 0.1, subsurf=0.3, coat=0.2)
    for k in range(14):
        a = k / 14 * math.tau
        p = ball((math.cos(a) * r * 0.78, 0.05, math.sin(a) * r * 0.78), (r * 0.36, r * 0.1, r * 0.17), petal, head, detail=3)
        p.rotation_euler = (0, -a, 0)
    ball((0, -0.03, 0), (r * 0.6, r * 0.25, r * 0.6), mat('disk', '#b87a4a', 0.8, 'stone', '#7a4a2a', 14, 0.5), head, detail=4)
    return head


def sprout_on(g, at, size):
    stem = leafy('stem', '#6cc48a')
    x, y, z = at
    tube([(x, y, z), (x, y, z + size * 0.7)], size * 0.09, stem, g)
    for s in (-1, 1):
        lf = ball((x + s * size * 0.42, y - 0.05, z + size * 0.85), (size * 0.42, size * 0.1, size * 0.24), leafy('mint', '#7ed79a'), g, detail=3)
        lf.rotation_euler = (0, math.radians(-s * 25), 0)


# ───────── 날아가는 것과 줍는 것 ─────────

def drop(g):
    droplet(g, (0, 0, -0.9), 1.0, water())


def drop_crit(g):
    droplet(g, (0, 0, -0.9), 1.0, water('waterc', '#ffd45a'))
    # 가운데 작은 빛
    ball((-0.35, -0.75, -0.5), (0.2, 0.1, 0.32), plain('shine', '#ffffff', 0.3, glow=3), g, detail=2)


def pip(g):
    seed_shape(g, (0, 0, 0), 1.0, mat('pip', '#6b4a36', 0.5, 'noise', '#3e2a1e', 4, 0.1, coat=0.5))
    tube([(0, -0.38, -0.7), (0, -0.4, 0.7)], 0.08, plain('pipl', '#f2e0c0', 0.5), g)


def seed_item(g):
    seed_shape(g, (0, 0, 0), 1.0, seed_m(), -20)
    tube([(-0.15, -0.37, -0.6), (0.2, -0.39, 0.6)], 0.07, plain('seedl', '#fff0cf', 0.5), g)
    sprout_on(g, (0.2, 0, 0.75), 0.6)


def shard(g):
    crystal = mat('shard', '#b9a6f7', 0.08, 'plain', coat=1, subsurf=0.2, glow=0.15)
    verts = [(x * 1.7, y * 1.7, z * 1.7) for x, y, z in [(0, 0, 1.2), (0.75, -0.3, 0.1), (0, -0.65, 0.2), (-0.75, -0.3, 0.1), (-0.5, 0.5, 0.0), (0.5, 0.5, 0.0), (0, -0.1, -1.0)]]
    faces = [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4), (0, 1, 5), (6, 1, 2), (6, 2, 3), (6, 3, 4), (6, 4, 5), (6, 5, 1)]
    mesh('shard', verts, faces, crystal, bevel=0.04).parent = g


def fruit(g):
    red = mat('fruit', '#ff6b6b', 0.25, 'noise', '#e04a52', 3, 0.05, coat=0.8, subsurf=0.2)
    ball((0, 0, -0.1), (0.95, 0.9, 0.88), red, g, detail=4)
    ball((0, 0, 0.72), (0.2, 0.2, 0.1), mat('fruitd', '#c0404a', 0.4, 'plain'), g, detail=2)
    tube([(0, 0, 0.7), (0.05, 0, 1.05)], 0.07, mat('pst', '#8a6a3a', 0.7, 'plain'), g)
    lf = ball((0.35, -0.05, 1.0), (0.35, 0.08, 0.17), leafy('mint', '#7ed79a'), g, detail=3)
    lf.rotation_euler = (0, math.radians(-25), 0)
    ball((-0.35, -0.7, 0.25), (0.18, 0.08, 0.22), plain('shine', '#ffffff', 0.3, glow=2), g, detail=2)


def tongue(g):
    pink = clay('tongue', '#ff8fa8', '#e56a86', subsurf=0.4)
    ball((0, 0, 0), (0.9, 0.75, 0.8), pink, g, detail=4)
    ball((0, -0.35, 0.05), (0.08, 0.5, 0.6), plain('tongued', '#e56a86', 0.5), g, detail=2)


def leaf(g):
    lf = ball((0, 0, 0), (0.55, 0.14, 1.0), mat('mint', '#6fd39a', 0.45, 'noise', '#4cae78', 3, 0.15, coat=0.3), g, detail=4)
    tube([(0, -0.14, -0.9), (0, -0.16, 0.85)], 0.05, plain('vein', '#4cae78', 0.5), g)


def spray(g):
    m = water()
    ball((0, 0, 0), 0.75, m, g, detail=4)
    for a in (40, 140, 250):
        r = math.radians(a)
        ball((math.cos(r) * 0.75, -0.1, math.sin(r) * 0.75), 0.28, m, g, detail=3)


def grain(g):
    seed_shape(g, (0, 0, 0), 0.95, mat('grain', '#f0d28a', 0.45, 'noise', '#c8a050', 4, 0.1, coat=0.4))


def spine(g):
    rod((0, 0, -1.0), (0, 0, 1.0), 0.32, mat('spine', '#9ad07a', 0.35, 'plain', coat=0.6), g, 0.02)


def pumpkin(g):
    orange = mat('pump', '#ffab5c', 0.45, 'noise', '#ef8a3c', 3, 0.08, coat=0.4, subsurf=0.2)
    for k in range(8):
        a = k / 8 * math.tau
        ball((math.cos(a) * 0.3, math.sin(a) * 0.28, -0.15), (0.52, 0.45, 0.62), orange, g, detail=3).rotation_euler = (0, 0, a)
    tube([(0, 0, 0.35), (0.1, 0, 0.75)], 0.11, mat('pst', '#8a9a4a', 0.7, 'plain'), g)


def blade(g):
    m = mat('blade', '#a8ec86', 0.2, 'plain', coat=0.8, glow=0.35, through=0.15)
    pts = []
    for i in range(13):
        t = i / 12
        a = math.pi * (0.1 + 0.8 * t)
        pts.append((math.cos(a) * 1.9, 0, math.sin(a) * 1.0 - 0.6))
    for i in range(12, -1, -1):
        t = i / 12
        a = math.pi * (0.1 + 0.8 * t)
        w = 0.5 * math.sin(math.pi * t)
        pts.append((math.cos(a) * (1.9 - w), 0, math.sin(a) * (1.0 - w) - 0.6))
    ob = mesh('blade', pts, [tuple(range(len(pts)))], m)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = 0.12
    ob.parent = g


def gun(g):
    """물총: 오른쪽을 겨눈다(게임이 돌린다)."""
    pink = mat('gunp', '#ff9fbe', 0.3, 'noise', '#ef7fa4', 3, 0.05, coat=0.8)
    blue = mat('gunb', '#8ec9f7', 0.2, 'plain', coat=0.9, through=0.2)
    white = plain('gunw', '#fff6ee', 0.35, coat=0.6)
    box((3.4, 1.0, 1.05), (-0.2, 0, 0.1), pink, g, 0.35)
    rod((1.4, 0, 0.62), (2.4, 0, 0.62), 0.28, white, g)
    rod((2.4, 0, 0.62), (2.55, 0, 0.62), 0.2, pink, g)
    ball((-0.8, 0, 1.3), (0.7, 0.55, 0.55), blue, g, detail=4)
    box((0.75, 0.75, 1.6), (-1.1, 0, -1.35), pink, g, 0.3, rot=(0, -12, 0))
    rod((-0.2, 0, 0.0), (-0.15, 0, -0.55), 0.13, white, g)


def cloud(g, at, r, material):
    x, y, z = at
    for dx, dz, rr in ((0, 0.2, 1.0), (-0.9, -0.1, 0.72), (0.9, -0.1, 0.78), (-0.4, -0.35, 0.7), (0.45, -0.35, 0.7)):
        ball((x + dx * r, y, z + dz * r), rr * r, material, g, detail=4)


def storm(g):
    cloud(g, (0, 0, 0.5), 0.95, clay('cloud', '#cfc8f6', subsurf=0.3))
    for x, z in ((-0.8, -1.0), (0, -1.35), (0.8, -1.0)):
        droplet(g, (x, -0.3, z - 0.25), 0.22, water(), 2.0).rotation_euler = (0, math.pi, 0)


# ───────── 강화 ─────────

def up_power(g):
    droplet(g, (0, 0, -0.55), 1.15, water('waterd', '#5aa9ee'))


def up_rapid(g):
    for x, z, r in ((-0.95, -0.75, 0.42), (0, -0.2, 0.48), (0.95, 0.35, 0.42)):
        droplet(g, (x, 0, z), r, water())
    for z in (-0.2, 0.25, 0.7):
        rod((-1.7, 0.1, z + 0.4), (-1.2, 0.1, z + 0.4), 0.06, plain('whoosh', '#ffc56a', 0.4), g)


def up_fence(g):
    g.location = (0, 0, -1.2 * g.scale[2])
    for x in (-1.0, 0, 1.0):
        picket(g, x, 2.3)
    box((3.0, 0.2, 0.28), (0, -0.25, 0.8), wood_m(), g, 0.06)


def up_mend(g):
    handle = mat('handle', '#e0a870', 0.6, 'wood', '#b87a48', 3, 0.15)
    metal = mat('metal', '#b8c0d0', 0.3, 'plain', metal=0.9)
    rod((-1.1, 0, -1.3), (0.45, 0, 0.45), 0.2, handle, g)
    box((2.0, 0.8, 0.8), (0.55, 0, 0.1), metal, g, 0.12, rot=(0, 45, 0))


def up_crit(g):
    droplet(g, (-0.35, 0, -0.55), 0.85, water())
    star(g, (0.75, -0.3, 0.65), 0.6, gold())


def up_splash(g):
    droplet(g, (0, 0, 0.05), 0.55, water())
    for x in (-1.0, 1.0):
        droplet(g, (x, 0, -0.05), 0.3, water())
    ball((0, 0.2, -1.1), (1.5, 0.6, 0.18), water('puddle', '#a8d8fb'), g, detail=3)


def up_chill(g):
    droplet(g, (0, 0, -0.55), 1.15, water('ice', '#c2e6ff'))
    snow = plain('snow', '#ffffff', 0.3, glow=0.4)
    for k in range(3):
        a = k * math.pi / 3
        rod((math.cos(a) * 0.5, -1.2, -0.5 + math.sin(a) * 0.5), (-math.cos(a) * 0.5, -1.2, -0.5 - math.sin(a) * 0.5), 0.07, snow, g)


def up_thorn(g):
    g.location = (0, 0, -1.2 * g.scale[2])
    for x in (-0.8, 0.8):
        picket(g, x, 2.0, 0.8)
    thorn_m = mat('thorn', '#7cc47e', 0.4, 'plain', coat=0.5)
    for x, z, s in ((0, 0.9, 1), (0, 1.5, -1), (-0.8, 2.15, 1), (0.8, 2.15, -1)):
        rod((x - 0.3, -0.2, z), (x + 0.35, -0.3, z + 0.25 * s), 0.15, thorn_m, g, 0.01)


def up_harvest(g):
    bag = mat('bag', '#e8c48e', 0.85, 'cloth', '#c8a06a', 3, 0.3, sheen=0.3)
    ball((0, 0, -0.5), (1.05, 0.8, 0.95), bag, g, detail=4)
    lathe([(0.5, 0), (0.62, 0.2), (0.45, 0.35), (0.0, 0.36)], bag, (0, 0, 0.3), g, 32)
    rod((-0.55, -0.35, 0.3), (0.55, -0.35, 0.3), 0.07, plain('tie', '#d66a6a', 0.5), g)
    sprout_on(g, (0, 0, 0.6), 0.9)


def up_helper(g):
    stem = leafy('stem', '#6cc48a')
    tube([(0, 0.1, -1.4), (0, 0.1, 0)], 0.12, stem, g)
    sunhead(g, (0, 0, 0.35), 1.1)


def up_compost(g):
    pot(g, 0.9, 0.85)
    g.location = (0, 0, -1.2 * g.scale[2])
    sprout_on(g, (0, 0, 0.85), 1.1)
    star(g, (1.0, -0.3, 2.0), 0.42, gold())


def up_pierce(g):
    for z in (-0.9, 0.9):
        ball((0, 0.3, z), (0.8, 0.3, 0.38), clay('bugp', '#c9957f'), g, detail=3)
    droplet(g, (0, -0.5, -1.0), 0.32, water())
    tube([(0, -0.5, -1.5), (0, -0.5, 1.4)], 0.1, water('jet', '#a8d8fb'), g, None)
    droplet(g, (0, -0.5, 1.25), 0.34, water())


def up_fork(g):
    for x, z, r in ((-0.95, 0.5, 0.38), (0, 0.8, 0.42), (0.95, 0.5, 0.38)):
        droplet(g, (x, 0, z), r, water())
    jet = water('jet', '#a8d8fb')
    for x in (-0.95, 0, 0.95):
        tube([(0, 0, -1.3), (x * 0.4, 0, -0.5), (x, 0, 0.1)], 0.08, jet, g)


def up_storm(g):
    storm(g)


# ───────── 유물 ─────────

def relic_claw(g):
    bone = mat('claw', '#f0d9b0', 0.4, 'noise', '#d8b88a', 3, 0.05, coat=0.5)
    pts, taper = [], []
    for i in range(12):
        t = i / 11
        a = math.pi * (0.9 - 0.75 * t)
        pts.append((math.cos(a) * 1.2, 0, math.sin(a) * 1.35 - 0.5))
        taper.append(max(0.08, 1 - t))
    tube(pts, 0.42, bone, g, taper)
    ball((-1.05, 0, 0.0), (0.55, 0.42, 0.5), mat('clawfur', '#a8887a', 0.9, 'cloth', '#8a6a5c', 3, 0.3), g, detail=3)


def relic_dew(g):
    lf = ball((0, 0.1, -0.35), (1.55, 0.12, 0.7), mat('mint', '#6fd39a', 0.45, 'noise', '#4cae78', 3, 0.15, coat=0.3), g, detail=4)
    lf.rotation_euler = (0, math.radians(30), 0)
    droplet(g, (-0.05, -0.3, -0.1), 0.5, water())
    star(g, (1.05, -0.3, 1.0), 0.32, gold())


def relic_clover(g):
    m = mat('clover', '#6fd39a', 0.4, 'noise', '#4cae78', 3, 0.1, coat=0.4)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        for s in (-1, 1):
            b = a + s * 0.36
            ball((math.cos(b) * 0.78, -0.02 * s, 0.2 + math.sin(b) * 0.78), (0.42, 0.14, 0.42), m, g, detail=3)
        rod((0, -0.12, 0.2), (math.cos(a) * 1.05, -0.12, 0.2 + math.sin(a) * 1.05), 0.04, plain('vein', '#4cae78', 0.5), g)
    tube([(0, 0.05, 0.2), (0.2, 0.05, -0.7), (0.5, 0.05, -1.3)], 0.08, leafy('stem', '#5fb98a'), g)


def relic_scarecrow(g):
    straw = mat('straw', '#f2cf73', 0.8, 'wood', '#d6a84a', 4, 0.2)
    shirt = mat('shirt', '#ff9fb2', 0.85, 'cloth', '#e0809a', 3, 0.3, sheen=0.3)
    rod((0, 0.1, -1.5), (0, 0.1, 0.6), 0.1, wood_m(), g)
    rod((-1.5, 0.1, -0.05), (1.5, 0.1, -0.05), 0.09, wood_m(), g)
    ball((0, 0, -0.35), (0.6, 0.35, 0.6), shirt, g, detail=3)
    ball((0, -0.05, 0.6), 0.48, clay('head', '#ffe1c0', subsurf=0.3), g, detail=4)
    lathe([(0.0, 0.0), (1.0, 0.0), (0.98, 0.08), (0.45, 0.12), (0.42, 0.45), (0.0, 0.5)], straw, (0, 0, 0.9), g, 40).rotation_euler = (math.radians(-12), 0, 0)
    cute_eyes(g, (0, -0.48, 0.5), 0.36, 0.08)


def relic_bell(g):
    g.location = (0, 0, -0.35 * g.scale[2])
    g.scale = tuple(v * 0.85 for v in g.scale)
    lathe([(0.0, -0.9), (0.98, -0.85), (1.0, -0.55), (0.78, 0.2), (0.45, 0.6), (0.0, 0.66)], gold(), (0, 0, 0), g, 48)
    ball((0, -0.35, -0.55), 0.2, plain('bellin', '#6a4a2a', 0.5), g, detail=2)
    rod((-0.9, -0.6, -0.2), (0.9, -0.6, -0.2), 0.06, mat('goldd', '#e0a830', 0.3, 'plain', metal=0.7), g)
    ribbon = clay('ribbon', '#ff8fb0')
    for s in (-1, 1):
        ball((s * 0.42, -0.1, 0.9), (0.42, 0.2, 0.25), ribbon, g, detail=3).rotation_euler = (0, math.radians(s * 20), 0)
    ball((0, -0.15, 0.85), 0.16, ribbon, g, detail=2)


def relic_calendar(g):
    paper = plain('paper', '#fff6e6', 0.6)
    red = clay('calred', '#ff8f8f')
    box((2.3, 0.3, 2.1), (0, 0, -1.2), paper, g, 0.1)
    box((2.3, 0.34, 0.6), (0, 0, 0.5), red, g, 0.1)
    for x in (-0.6, 0.6):
        rod((x, -0.2, 0.55), (x, -0.2, 1.2), 0.09, mat('ring', '#c8b8a8', 0.3, 'plain', metal=0.8), g)
    dot = clay('caldot', '#f2cf73')
    for i in range(3):
        for j in range(2):
            ball((-0.65 + i * 0.65, -0.2, -0.05 - j * 0.6), (0.18, 0.05, 0.18), dot if (i, j) != (1, 1) else clay('calg', '#6fd39a'), g, detail=2)


ART = {}
for _name in SIZE:
    ART[_name] = globals()['seed_item' if _name == 'seed' else _name.replace('-', '_')]


def bake(name, tier, folder, density=None, samples=96):
    seed(name)
    w, h, pitch, dense = SIZE[name]
    if density is None or density >= 5:
        density = dense
    # 모형은 가로 4(=40픽셀) 칸에 맞춰 만들었다.
    studio(w, h, h / 2, pitch, 1.0, shadow=False)
    if name.startswith(('up-', 'relic-')) or name == 'storm':
        scale = min(w, h) / 44
    elif name == 'gun':
        scale = w / 62
    else:
        scale = min(w / 24, h / 44)
    holder_g = group((0, 0, 0), 0, None, scale)
    ART[name](holder_g)
    render(f'{folder}/{name}.png', w, h, density, samples)
