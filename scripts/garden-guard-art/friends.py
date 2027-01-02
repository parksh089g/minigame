"""텃밭을 지키는 동료 열. 앞(-y)을 보고 선다. 칸은 30 × 38(논리 픽셀)이고 발이 아래 끝에서 3 위에 닿는다.
모형은 너비 3(=30픽셀) 안팎, 키 3.6 안팎이다."""
import math

from base import *

ALLIES = ['sunflower', 'frog', 'mint', 'can', 'sparrow', 'cactus', 'pumpkin', 'hedgehog', 'mantis', 'toad']
W, H, FOOT = 30, 38, 3
TILT = 24  # 동료는 텃밭보다 낮은 눈높이에서 본다.


def leafy(name='leaf', color='#7fd39a'):
    return mat(name, color, 0.5, 'noise', shade(color, 0.8), 3, 0.1, coat=0.25, subsurf=0.25)


def pot(g, top=1.1, r=0.9, color='#f3a98a'):
    """테라코타 화분. top은 흙이 담긴 높이"""
    clayp = mat('pot' + color, color, 0.7, 'noise', shade(color, 0.82), 4, 0.15)
    lathe([(0.0, 0.0), (r * 0.72, 0.0), (r * 0.9, top * 0.78), (r * 1.05, top * 0.8), (r * 1.08, top), (r * 0.9, top), (r * 0.88, top * 0.92), (0.0, top * 0.92)], clayp, (0, 0, 0), g, 48)
    ball((0, 0, top * 0.92), (r * 0.88, r * 0.88, 0.08), mat('soil', '#8d6448', 0.95, 'stone', '#5e3f2c', 6, 0.4), g, detail=3)


def leaf(g, root, tip, width, material, lift=0.0):
    """끝이 뾰족한 잎 한 장"""
    root, tip = Vector(root), Vector(tip)
    mid = root.lerp(tip, 0.5) + Vector((0, 0, lift))
    tube([root, mid, tip], width, material, g, [0.2, 1.0, 0.05]).scale = (1, 1, 1)
    ob = g.children[-1] if g.children else None
    return ob


def flat_leaf(g, root, tip, width, material, lift=0.0):
    """납작한 잎: 관을 만든 뒤 두께 쪽으로 눌러 둔다."""
    root, tip = Vector(root), Vector(tip)
    axis = (tip - root).normalized()
    side = axis.cross(Vector((0, 0, 1)))
    if side.length < 0.1:
        side = Vector((1, 0, 0))
    side.normalize()
    normal = side.cross(axis)
    n = 9
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        w = width * math.sin(math.pi * t) ** 0.8
        c = root.lerp(tip, t) + normal * (lift * math.sin(math.pi * t))
        verts += [c + side * w, c - side * w]
    for i in range(n):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    ob = mesh('leaf', verts, faces, material, smooth=True)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = 0.05
    mod.offset = 0
    sub = ob.modifiers.new('sub', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    ob.parent = g
    return ob


def sunflower(g):
    stem = leafy('stem', '#6cc48a')
    tube([(0, 0.1, 0), (0.05, 0.1, 1.0), (0, 0.15, 1.9)], 0.13, stem, g)
    flat_leaf(g, (0, 0.1, 0.7), (-1.05, -0.2, 1.05), 0.32, leafy(), 0.15)
    flat_leaf(g, (0, 0.1, 0.5), (1.0, -0.15, 0.75), 0.3, leafy(), 0.15)
    head = group((0, 0, 2.55), 0, g)
    head.rotation_euler = (math.radians(-18), 0, 0)
    petal = mat('petal', '#ffd24d', 0.45, 'noise', '#f4b52a', 3, 0.1, subsurf=0.3, coat=0.2)
    for k in range(16):
        a = k / 16 * math.tau
        p = ball((math.cos(a) * 0.9, 0.05, math.sin(a) * 0.9), (0.42, 0.1, 0.2), petal, head, detail=3)
        p.rotation_euler = (0, -a, 0)
    ball((0, -0.03, 0), (0.72, 0.28, 0.72), mat('disk', '#b87a4a', 0.8, 'stone', '#7a4a2a', 14, 0.5), head, detail=4)
    cute_eyes(head, (0, -0.35, -0.3), 0.55, 0.13, look=(0, -1, 0))


def frog(g):
    skin = clay('frog', '#8fdca2', '#4fae6a')
    belly = clay('frogb', '#eaf7c8', '#c8dd96')
    ball((0, 0.05, 0.95), (1.2, 1.0, 0.95), skin, g, detail=4)
    ball((0, -0.55, 0.78), (0.8, 0.5, 0.6), belly, g, detail=4)
    ball((0, -0.1, 1.75), (1.1, 0.85, 0.7), skin, g, detail=4)
    for s in (-1, 1):
        ball((s * 0.55, -0.25, 2.3), (0.42, 0.4, 0.4), skin, g, detail=4)
        ball((s * 0.55, -0.55, 2.38), (0.27, 0.15, 0.3), plain('eye', INK, 0.05, coat=1), g, detail=3)
        ball((s * 0.55 - 0.08, -0.69, 2.48), (0.08, 0.04, 0.08), plain('shine', '#ffffff', 0.3, glow=3), g, detail=2)
        ball((s * 0.8, -0.78, 1.55), (0.2, 0.08, 0.12), plain('blush', '#ff9fb6', 0.7, subsurf=0.3), g, detail=2)
        ball((s * 0.95, -0.55, 0.12), (0.38, 0.5, 0.12), skin, g, detail=3)
        ball((s * 0.55, -0.9, 0.5), (0.2, 0.2, 0.38), skin, g, detail=3)
    tube([(-0.35, -0.83, 1.6), (0, -0.9, 1.45), (0.35, -0.83, 1.6)], 0.04, plain('mouth', INK, 0.5), g)


def mint(g):
    pot(g, 1.0, 0.85, '#a9d8f0')
    leaf_m = mat('mint', '#6fd39a', 0.45, 'noise', '#4cae78', 3, 0.15, coat=0.3)
    vein = leafy('mints', '#4fae7c')
    for x, z in [(0, 2.0), (-0.45, 1.55), (0.45, 1.6)]:
        tube([(0, 0, 0.9), (x * 0.5, 0, (z + 0.9) / 2), (x, 0, z)], 0.06, vein, g)
    # 잎: 둥근 잎을 마주나게 겹쳐 수북한 포기로 만든다.
    for x, z, a, r in [(0, 2.45, 0, 0.42), (-0.35, 2.2, 35, 0.4), (0.35, 2.2, -35, 0.4), (-0.7, 1.75, 60, 0.38), (0.7, 1.8, -60, 0.38),
                       (-0.3, 1.5, 20, 0.36), (0.3, 1.45, -20, 0.36), (0, 1.85, 0, 0.4), (-0.75, 1.3, 75, 0.32), (0.75, 1.3, -75, 0.32)]:
        lf = ball((x, -0.2 - 0.1 * (z < 1.6), z), (r * 0.75, 0.09, r), leaf_m, g, detail=3)
        lf.rotation_euler = (math.radians(-25), math.radians(a), 0)
    # 화분에 얼굴
    cute_eyes(g, (0, -0.86, 0.35), 0.55, 0.13)


def can(g):
    g.scale = (0.86, 0.86, 0.86)
    g.location = (-0.22, 0, 0)
    tin = mat('can', '#8ec9f7', 0.3, 'noise', '#6aaee6', 3, 0.05, metal=0.35, coat=0.6)
    dark = mat('cand', '#5ea3e0', 0.3, 'noise', '#4a8ac8', 3, 0.05, metal=0.35, coat=0.6)
    lathe([(0, 0), (0.95, 0), (1.0, 0.1), (1.0, 1.75), (0.92, 1.85), (0.0, 1.85)], tin, (0, 0, 0), g, 48)
    lathe([(0.8, 1.84), (0.92, 1.84), (0.92, 1.95), (0.8, 1.95), (0.8, 1.84)], dark, (0, 0, 0), g, 40)
    # 손잡이와 주둥이
    tube([(-0.2, 0.85, 1.7), (0, 1.15, 2.6), (0.2, 0.85, 1.7)], 0.1, dark, g)
    tube([(0.8, -0.1, 0.5), (1.3, -0.15, 1.3), (1.55, -0.2, 2.0)], 0.13, tin, g, [1.2, 0.9, 0.8])
    lathe([(0.1, 0), (0.28, 0.18), (0.3, 0.22), (0.0, 0.24)], dark, (1.6, -0.2, 2.0), g, 24).rotation_euler = (0, math.radians(35), 0)
    ball((0.2, 0.9, 1.95), 0.001, tin, g)
    cute_eyes(g, (-0.15, -1.0, 0.85), 0.6, 0.15)


def sparrow(g):
    plume = mat('sparrow', '#c9905e', 0.85, 'cloth', '#a06a3e', 3, 0.3, sheen=0.6, subsurf=0.15)
    pale = mat('sparrowb', '#f6e6cf', 0.85, 'cloth', '#dcc2a2', 3, 0.3, sheen=0.6, subsurf=0.15)
    dark = mat('sparrowd', '#7a5238', 0.85, 'cloth', '#5a3a28', 3, 0.3, sheen=0.5)
    ball((0, 0.1, 1.15), (0.95, 0.9, 0.95), plume, g, detail=4)
    ball((0, -0.35, 1.0), (0.72, 0.5, 0.72), pale, g, detail=4)
    ball((0, -0.05, 2.15), (0.75, 0.72, 0.7), plume, g, detail=4)
    ball((0, 0.05, 2.5), (0.55, 0.55, 0.32), dark, g, detail=3)
    for s in (-1, 1):
        w = ball((s * 0.85, 0.2, 1.3), (0.3, 0.75, 0.6), dark, g, detail=3)
        w.rotation_euler = (math.radians(20), math.radians(s * 15), 0)
        for k in (-1, 0, 1):
            rod((s * 0.3, -0.2, 0.3), (s * 0.3 + k * 0.15, -0.5, 0.02), 0.045, plain('foot', '#e3a05a', 0.5), g)
        rod((s * 0.3, -0.1, 0.35), (s * 0.3, -0.15, 0.02), 0.05, plain('foot', '#e3a05a', 0.5), g)
    tube([(0, 0.7, 1.0), (0, 1.15, 1.2)], 0.25, dark, g, [1, 0.5]).scale = (1.6, 1, 0.5)
    rod((0, -0.62, 2.0), (0, -0.95, 1.95), 0.13, plain('beak', '#f2b04a', 0.4, coat=0.5), g, 0.01)
    cute_eyes(g, (0, -0.62, 1.95), 0.72, 0.14)


def cactus(g):
    pot(g, 0.95, 0.9, '#f3b18f')
    skin = clay('cactus', '#86cf8e', '#4f9e5e', rough=0.55)
    body = lathe([(0.0, 0.85), (0.6, 0.86), (0.72, 1.3), (0.72, 2.4), (0.6, 2.85), (0.3, 3.05), (0.0, 3.1)], skin, (0, 0, 0), g, 40)
    for s in (-1, 1):
        tube([(s * 0.6, 0, 1.75), (s * 1.05, 0, 1.75), (s * 1.1, 0, 2.35)], 0.25, skin, g, [1, 1, 0.85])
        ball((s * 1.1, 0, 2.4), 0.21, skin, g, detail=3)
    spine = plain('spine', '#fff6d8', 0.4)
    for k in range(26):
        a = rng.uniform(0.2, math.pi - 0.2) + math.pi
        z = rng.uniform(1.2, 2.9)
        rod((math.cos(a) * 0.7, math.sin(a) * 0.7, z), (math.cos(a) * 0.85, math.sin(a) * 0.85, z + 0.05), 0.02, spine, g, 0.005)
    flower = mat('cflower', '#ff8fb0', 0.4, 'plain', subsurf=0.3)
    for k in range(5):
        a = k / 5 * math.tau
        ball((math.cos(a) * 0.15, math.sin(a) * 0.15, 3.12), (0.14, 0.14, 0.07), flower, g, detail=2)
    ball((0, 0, 3.15), 0.07, plain('cfc', '#ffe07a', 0.4), g, detail=2)
    cute_eyes(g, (0, -0.72, 1.85), 0.5, 0.13)


def pumpkin(g):
    orange = mat('pump', '#ffab5c', 0.45, 'noise', '#ef8a3c', 3, 0.08, coat=0.4, subsurf=0.2)
    for k in range(8):
        a = k / 8 * math.tau
        ball((math.cos(a) * 0.45, math.sin(a) * 0.4, 0.85), (0.7, 0.62, 0.82), orange, g, detail=4).rotation_euler = (0, 0, a)
    stem = leafy('pstem', '#7cc47e')
    tube([(0, 0, 1.6), (0.05, 0, 1.95), (0.3, 0, 2.15)], 0.13, mat('pst', '#8a9a4a', 0.7, 'wood', '#5a6a2a', 4, 0.2), g)
    # 덩굴과 잎
    tube([(0.2, 0.05, 1.7), (0.9, 0, 2.2), (1.2, -0.1, 1.7), (0.95, -0.2, 1.4)], 0.05, stem, g)
    flat_leaf(g, (-0.1, 0.1, 1.65), (-1.1, 0.1, 2.3), 0.42, leafy('pleaf', '#8fd48c'), 0.15)
    flat_leaf(g, (0.1, 0.1, 1.65), (0.95, 0.25, 2.5), 0.38, leafy('pleaf', '#8fd48c'), 0.15)
    cute_eyes(g, (0, -1.02, 0.75), 0.7, 0.16)


def hedgehog(g):
    fur = mat('hedge', '#f1dcc0', 0.85, 'cloth', '#d8bc98', 3, 0.3, sheen=0.5, subsurf=0.2)
    spine = mat('hspine', '#a87a5a', 0.6, 'wood', '#6e4a34', 4, 0.2)
    ball((0, 0.05, 1.05), (1.15, 1.05, 1.0), fur, g, detail=4)
    count = 0
    while count < 90:
        n = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        # 등과 머리 위에만 가시가 난다. 얼굴(앞 아래)과 배는 비운다.
        if n.z < -0.05 or n.y < -0.35 + 0.5 * n.z * 0:
            continue
        if n.y < 0.1 and n.z < 0.55:
            continue
        count += 1
        base = Vector((0, 0.05, 1.05)) + Vector((n.x * 1.05, n.y * 0.95, n.z * 0.9))
        rod(base, base + (n + Vector((0, 0.35, 0))).normalized() * 0.55, 0.1, spine, g, 0.01)
    ball((0, -0.85, 0.9), (0.55, 0.45, 0.45), fur, g, detail=3)
    ball((0, -1.3, 0.88), 0.11, plain('nose', INK, 0.2, coat=1), g, detail=2)
    for s in (-1, 1):
        ball((s * 0.55, -0.5, 0.15), (0.2, 0.28, 0.13), fur, g, detail=2)
        ball((s * 0.65, 0.05, 1.85), (0.22, 0.12, 0.22), fur, g, detail=2)
    cute_eyes(g, (0, -0.98, 1.05), 0.62, 0.14, mouth=False)


def mantis(g):
    skin = clay('mantis', '#9be08a', '#5aae52')
    deep = clay('mantisd', '#73c46a', '#3f8a3c')
    # 배와 가슴
    ball((0, 0.55, 0.75), (0.5, 0.95, 0.45), deep, g, detail=4).rotation_euler = (math.radians(-15), 0, 0)
    tube([(0, 0.0, 0.8), (0, -0.15, 1.6), (0, -0.2, 2.2)], 0.24, skin, g, [1, 0.9, 1.0])
    # 세모난 머리
    ball((0, -0.25, 2.65), (0.72, 0.5, 0.45), skin, g, detail=4)
    for s in (-1, 1):
        ball((s * 0.58, -0.35, 2.75), (0.3, 0.3, 0.32), plain('meye', '#c8f07a', 0.1, coat=1, glow=0.15), g, detail=3)
        ball((s * 0.62, -0.6, 2.75), (0.11, 0.06, 0.13), plain('eye', INK, 0.05, coat=1), g, detail=2)
        ball((s * 0.58, -0.6, 2.86), (0.05, 0.03, 0.05), plain('shine', '#ffffff', 0.3, glow=3), g, detail=2)
        ball((s * 0.32, -0.7, 2.45), (0.12, 0.05, 0.08), plain('blush', '#ff9fb6', 0.7, subsurf=0.3), g, detail=2)
        # 접은 앞발: 팔꿈치에서 꺾여 낫처럼 선다.
        tube([(s * 0.2, -0.3, 1.9), (s * 0.75, -0.6, 1.45), (s * 0.85, -0.85, 2.3)], 0.13, skin, g, [1, 1, 0.3])
        tube([(s * 0.85, -0.85, 2.3), (s * 0.7, -0.95, 2.6), (s * 0.55, -0.9, 2.5)], 0.08, skin, g, [1, 0.6, 0.1])
        for k, y in enumerate((0.3, 0.8)):
            leg(g, (s * 0.25, y, 0.7), (s * 0.9, y - 0.1, 0.9), (s * 1.15, y + 0.1 * k - 0.3, 0.03), 0.06, deep)
        feeler(g, (s * 0.2, -0.55, 3.0), (s * 0.7, -0.6, 3.5), 0.03, deep, 0.05)
        w = ball((s * 0.25, 0.75, 1.15), (0.3, 0.9, 0.1), glass('mwing', '#e6ffd6'), g, detail=3)
        w.rotation_euler = (math.radians(-20), math.radians(s * 20), 0)
    tube([(-0.15, -0.72, 2.5), (0, -0.76, 2.44), (0.15, -0.72, 2.5)], 0.03, plain('mouth', INK, 0.5), g)


def toad(g):
    skin = clay('toad', '#c7b07a', '#8e7a48')
    belly = clay('toadb', '#f3e7c2', '#d6c496')
    wart = clay('toadw', '#a8925e', '#7a683c')
    ball((0, 0.1, 1.0), (1.35, 1.1, 1.0), skin, g, detail=4)
    ball((0, -0.6, 0.85), (0.95, 0.55, 0.65), belly, g, detail=4)
    ball((0, -0.05, 1.8), (1.25, 0.95, 0.75), skin, g, detail=4)
    for k in range(14):
        a = rng.uniform(0, math.pi)
        h = rng.uniform(0.3, 1.3)
        ball((math.cos(a) * 1.15 * math.cos(h * 0.8), 0.2 + math.sin(a) * 0.6, 1.2 + math.sin(h) * 0.75), rng.uniform(0.08, 0.14), wart, g, detail=2)
    for s in (-1, 1):
        ball((s * 0.62, -0.2, 2.35), (0.44, 0.42, 0.4), skin, g, detail=4)
        ball((s * 0.62, -0.52, 2.42), (0.28, 0.15, 0.3), plain('eye', INK, 0.05, coat=1), g, detail=3)
        ball((s * 0.62 - 0.08, -0.66, 2.52), (0.08, 0.04, 0.08), plain('shine', '#ffffff', 0.3, glow=3), g, detail=2)
        ball((s * 0.95, -0.75, 1.6), (0.2, 0.08, 0.12), plain('blush', '#ff9fb6', 0.7, subsurf=0.3), g, detail=2)
        ball((s * 1.05, -0.6, 0.12), (0.42, 0.55, 0.13), skin, g, detail=3)
        ball((s * 0.6, -1.0, 0.5), (0.22, 0.22, 0.4), skin, g, detail=3)
    # 왕관: 두꺼비는 큰 동료다.
    gold = mat('gold', '#ffd15c', 0.25, 'plain', metal=0.8, coat=0.5)
    lathe([(0.42, 0), (0.46, 0.3), (0.42, 0.31), (0.37, 0.04)], gold, (0, 0.05, 2.45), g, 40)
    for k in range(5):
        a = k / 5 * math.tau + 0.3
        ball((math.cos(a) * 0.44, 0.05 + math.sin(a) * 0.44, 2.82), 0.08, gold, g, detail=2)
    tube([(-0.45, -0.88, 1.62), (0, -0.96, 1.5), (0.45, -0.88, 1.62)], 0.045, plain('mouth', INK, 0.5), g)


ART = {name: globals()[name] for name in ALLIES}


def bake(name, tier, folder, density=6, samples=96):
    seed(name)
    studio(W, H, FOOT, TILT)
    g = group((0, 0, 0), 0)
    ART[name](g)
    render(f'{folder}/ally-{name}.png', W, H, density, samples)
