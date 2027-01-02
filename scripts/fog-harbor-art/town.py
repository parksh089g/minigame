"""마을의 건물 아홉과 등대. 레벨 묶음(tier 1~6)마다 모습이 자란다."""
import math
import sys

from kit import *
from props import *

# (가로, 세로, 바닥에서 아래 끝까지) 논리 픽셀. art.ts의 값과 같아야 한다.
HOUSE = (84, 84, 18)
TOWER = (84, 138, 20)
LAMP_Z = math.cos(math.radians(PITCH)) * UNIT


def plaster(color='#e6d9c0', dark='#b09a7c'):
    return mat('plaster', color, 0.9, 'noise', dark, 2.2, 0.35)


def tiles(color, dark):
    return mat('tile', color, 0.68, 'noise', dark, 3, 0.35, vary=0.3)


RED = ('#b0503f', '#6a2a24')
MOSS = ('#6f8a55', '#37502f')
BLUE = ('#4f7596', '#26405a')
OCHRE = ('#c08a3e', '#74491f')
SLATE = ('#77728c', '#3f3c55')
SAGE = ('#5f9078', '#2c5243')
NAVY = ('#3f5a8c', '#1f2f52')
RUST = ('#c26a43', '#743422')


def plaza(reach=3.1, deep=2.2):
    """여섯째 단계의 바닥: 둥글게 깐 포석"""
    items = []
    for r, n in ((1.0, 22), (0.84, 19), (0.68, 15)):
        for k in range(n):
            a = (k + r) / n * math.tau
            x, y = math.cos(a) * (reach + 0.55) * r, math.sin(a) * (deep + 0.5) * r
            if y < 0.9:
                items.append(((0.62, 0.42, 0.1), (x, y + 0.15, 0.03), Matrix.Rotation(math.atan2(math.cos(a) * deep, -math.sin(a) * reach), 3, 'Z')))
    boxes(items, stone('#c9bfae', '#82786c'), None, 0.04)


def garland(a, b, sag=0.7):
    """두 기둥 사이에 늘어뜨린 꼬마 등불"""
    a, b = Vector(a), Vector(b)
    points = [a.lerp(b, k / 8) - Vector((0, 0, sag * (1 - (k / 4 - 1) ** 2))) for k in range(9)]
    tube(points, 0.022, timber())
    for k, p in enumerate(points[1:-1]):
        color = ('#ffcf5a', '#ff8f7a', '#8fe6d0')[k % 3]
        ball(p - Vector((0, 0, 0.13)), 0.12, mat('bulb' + color, color, 0.4, 'plain', glow=4), detail=2)


def finery(t, spots, flag_at=None):
    """다 자란 건물의 치레: 깃발과 등불, 여섯째 단계에는 포석과 꼬마 등불"""
    if t >= 4 and flag_at:
        flag(flag_at, None, 1.1 if t < 6 else 1.5, {4: '#d9a53c', 5: '#c8503f', 6: '#3f8f9a'}[t])
    if t >= 5:
        for x, y in spots:
            lantern_post((x, y, 0), None, 1.35 if t < 6 else 1.9)
    if t >= 6:
        (ax, ay), (bx, by) = spots
        garland((ax, ay, 1.9), (bx, by, 1.9))


def hut(t):
    wall, roof = plaster(), tiles(*RED)
    yaw = 32
    if t <= 2:
        w = 2.8 if t == 1 else 3.3
        cover = roof if t == 2 else mat('thatch', '#b79a5c', 0.95, 'wood', '#6d5630', 7, 0.9, vary=0.25)
        gable(None, (-0.2, 1.1, 0), w, w + 0.5, 1.5 + 0.2 * t, 1.5 + 0.1 * t, wall, cover, yaw, door=(0, 0.75, 1.25),
              windows=[('front', -1.1, 1.1), ('front', 1.1, 1.1), ('right', 0.2, 1.1)] if t == 2 else [('right', 0.2, 1.05)], chimney=(0.7, 0.8, 0.3))
    else:
        gable(None, (1.5, 2.6, 0), 2.7, 3.0, 2.0, 1.5, wall, roof, yaw, windows=[('front', 0, 1.2), ('right', 0.3, 1.2)], chimney=(0.6, 0.6, 0.3))
        tall = 2.0 if t == 3 else 2.9
        gable(None, (-0.9, 0.9, 0), 3.0, 3.4, tall, 1.6, wall, roof, yaw, door=(0, 0.75, 1.25),
              windows=[('front', -1.0, 1.15), ('front', 1.0, 1.15), ('right', 0.3, 1.2)] + ([('front', -0.7, 2.3), ('front', 0.7, 2.3), ('right', 0.3, 2.3)] if t >= 4 else [('front', 0, 2.5)]), chimney=(-0.6, 0.8, 0.35))
    flowers((-2.6, -0.6, 0), None, '#e7859b', 5)
    flowers((2.4, -1.2, 0), None, '#f0c552', 4)
    if t >= 2:
        fence((1.6, -1.9, 0), (3.2, -0.6, 0), None)
        barrel((-3.0, 0.6, 0), 0.26, 0.6)
    if t >= 3:
        tree((3.3, 1.2, 0), 2.6, kind='leaf')
    finery(t, [(-2.9, -1.2), (1.2, -2.3)], (1.5, 2.6, 3.4))


def lumber(t):
    wall, roof = wood('#a5794f', '#5e3f27'), tiles(*MOSS)
    yaw = 30
    big = min(t, 3)
    tree((-3.0, 2.4, 0), 4.0 + 0.3 * big, tone=0)
    if t >= 2:
        tree((2.9, 3.0, 0), 3.8, tone=1)
    if t >= 3:
        tree((1.2, 4.0, 0), 4.6, tone=2)
        gable(None, (1.7, 2.3, 0), 2.3, 2.6, 1.6, 1.2, wall, roof, yaw, planks=True, windows=[('front', 0, 1.0)])
    gable(None, (-0.6, 1.3, 0), 2.6 + 0.2 * big, 3.0 + 0.2 * big, 1.5 + 0.12 * big + (0.6 if t >= 4 else 0), 1.5, wall, roof, yaw, planks=True,
          door=(-0.3, 0.8, 1.2), windows=[('front', 0.9, 1.05), ('right', 0.2, 1.05)], chimney=(-0.7, 0.9, 0.3) if t >= 2 else None)
    # 통나무 더미
    rows = 1 + big
    for k in range(rows):
        for i in range(rows - k):
            x = 1.0 + (i + k / 2) * 0.44
            log((x + 0.2, -2.1, 0.22 + k * 0.38), (x + 1.3, -0.5, 0.22 + k * 0.38), 0.21)
    # 그루터기와 도끼
    log((-2.3, -1.0, 0), (-2.3, -1.0, 0.42), 0.34)
    rod((-2.3, -1.0, 0.44), (-1.85, -1.15, 1.05), 0.04, wood())
    box((0.34, 0.06, 0.2), (-2.33, -0.98, 0.4), mat('steel', '#b9c0cc', 0.3, 'noise', '#6f7684', 5, 0.1, metal=0.9), rot=(0, -25, 18))
    if t >= 2:
        crate((-3.1, 0.1, 0), 0.55, yaw=15)
    grass((-1.2, -2.0, 0), None, 9)
    finery(t, [(-3.2, -1.0), (0.3, -2.4)], (1.7, 2.3, 2.7))


def fisher(t):
    wall, roof = wood('#c9c4b4', '#7c7a72'), tiles(*BLUE)
    yaw = -30
    big = min(t, 3)
    if t >= 3:
        gable(None, (-1.6, 2.5, 0), 2.3, 2.7, 1.7, 1.3, wall, roof, yaw, planks=True, windows=[('front', 0, 1.1)])
    gable(None, (0.7, 1.3, 0), 2.6 + 0.2 * big, 3.0 + 0.2 * big, 1.5 + 0.12 * big + (0.7 if t >= 4 else 0), 1.5, wall, roof, yaw, planks=True,
          door=(0.2, 0.8, 1.2), windows=[('front', -0.95, 1.05), ('left', 0.2, 1.05)], chimney=(0.7, 0.9, 0.3) if t >= 2 else None)
    # 생선 말리는 대
    for x in (-3.3, -1.5):
        rod((x, -0.7, 0), (x, -0.7, 1.5), 0.05, timber())
    rod((-3.5, -0.7, 1.42), (-1.3, -0.7, 1.42), 0.04, timber())
    for i in range(2 + big):
        fish_body((-3.1 + i * 1.5 / (1 + big), -0.72, 1.02), 0.3, None, (0, 90, 15))
    # 그물과 부표
    net = mat('net', '#8f8a6a', 0.95, 'cloth', '#4c4936', 3, 0.5)
    ball((2.9, -0.7, 0.1), (0.55, 0.45, 0.25), net, rough=0.25)
    for x, y in ((2.6, -1.0), (3.1, -0.9)):
        ball((x, y, 0.34), 0.13, mat('buoy', '#c94f3c', 0.4, 'plain', coat=0.4), detail=2)
    barrel((3.3, 0.5, 0), 0.26, 0.6)
    if t >= 2:
        hull((0.6, -2.0, 0), 2.6, 0.95, 0.42, None, 14)
    grass((-2.6, -1.9, 0), None, 8)
    finery(t, [(-3.5, 0.4), (2.7, -1.9)], (-1.6, 2.5, 2.9))


def oil(t):
    wall, roof = plaster('#e9d6ab', '#b5935c'), tiles(*OCHRE)
    yaw = -30
    big = min(t, 3)
    # 동백나무
    for x, y, s in ((-3.0, 1.3, 1.0), (-2.5, 2.9, 0.85))[:1 if t < 2 else 2]:
        rod((x, y, 0), (x, y, 0.9 * s), 0.1, timber())
        foliage((x, y, 1.5 * s), 0.95 * s, mat('camellia', '#3f7044', 0.45, 'noise', '#18331f', 5, 0.2, vary=0.3, coat=0.3), None, 320, leaf=0.13)
        for _ in range(11):
            a, h = rng.uniform(3.4, 6.1), rng.uniform(-0.5, 0.7)
            ball((x + math.cos(a) * 0.95 * s, y + math.sin(a) * 0.95 * s, 1.5 * s + h * s), 0.11, mat('bloom', '#d23b4e', 0.5, 'plain'), detail=1)
    if t >= 3:
        gable(None, (-1.0, 2.9, 0), 2.3, 2.7, 1.9, 1.3, wall, roof, yaw, windows=[('front', 0, 1.2)])
    gable(None, (0.8, 1.3, 0), 2.7 + 0.15 * big, 3.0 + 0.2 * big, 1.6 + 0.12 * big + (0.7 if t >= 4 else 0), 1.5, wall, roof, yaw,
          door=(0.2, 0.8, 1.2), windows=[('front', -0.95, 1.1), ('left', 0.2, 1.1)], chimney=(0.7, 0.9, 0.3) if t >= 2 else None)
    # 맷돌과 기름 항아리
    lathe([(0.55, 0), (0.6, 0.05), (0.6, 0.35), (0.52, 0.38)], stone(), (-1.9, -1.1, 0))
    lathe([(0.42, 0.38), (0.44, 0.62), (0.1, 0.64)], stone('#a5a2ac'), (-1.9, -1.1, 0))
    rod((-1.9, -1.1, 0.55), (-1.1, -1.5, 0.75), 0.045, wood())
    for x, y, s in ((2.9, -0.4, 0.85), (2.2, -1.2, 0.7), (3.3, -1.3, 0.6), (1.4, -1.7, 0.55))[:1 + big]:
        jar((x, y, 0), s, None)
    grass((-0.4, -2.0, 0), None, 8)
    finery(t, [(-3.3, -0.4), (0.4, -2.3)], (-1.0, 2.9, 3.1))


def quarry(t):
    roof = tiles(*SLATE)
    yaw = -30
    big = min(t, 3)
    cliff = mat('cliff', '#96939f', 0.92, 'stone', '#56546a', 2.2, 0.9)
    for x, y, s in ((-2.6, 2.6, 1.5), (-1.2, 3.6, 1.6), (0.3, 4.0, 1.3))[:1 + (t >= 2) + (t >= 3)]:
        rock((x, y, 0), s, cliff, squash=1.1)
        rock((x - s * 0.7, y - s * 0.5, 0), s * 0.55, cliff)
    gable(None, (1.1, 1.3, 0), 2.5 + 0.15 * big, 2.7 + 0.2 * big, 1.5 + 0.1 * big + (0.7 if t >= 4 else 0), 1.35, plaster('#8d8a98', '#4f4c5e'), roof, yaw, masonry=stone('#a09daa', '#5f5c70'), base=0, frame=False,
          door=(0.2, 0.8, 1.15), windows=[('front', -0.9, 1.05), ('left', 0.1, 1.05)], chimney=(0.6, 0.8, 0.3) if t >= 2 else None)
    # 기중기
    g = group((-2.3, -0.1, 0), -18)
    rod((0, 0, 0), (0, 0, 3.1), 0.09, timber(), g)
    rod((0, 0, 2.9), (1.7, 0, 3.5), 0.075, timber(), g)
    rod((0, 0, 1.7), (1.0, 0, 3.2), 0.05, timber(), g)
    for a in (0.6, 2.7, 4.6):
        rod((math.cos(a) * 0.7, math.sin(a) * 0.7, 0), (0, 0, 0.9), 0.05, timber(), g)
    rope = mat('rope', '#b59a6a', 0.95, 'cloth', '#6f5a38', 5, 0.4)
    rod((1.62, 0, 3.45), (1.62, 0, 1.75), 0.025, rope, g)
    box((0.75, 0.6, 0.5), (1.62, 0, 1.15), stone('#b4b1bd'), g, 0.05, (0, 0, 20))
    for turn in (0, 90):
        box((0.06, 0.66, 0.56), (1.62, 0, 1.12), rope, g, 0, (0, 0, 20 + turn))
    for _ in range(3 + 2 * big):
        rock((rng.uniform(-3.3, -0.9), rng.uniform(-1.9, -0.9), 0), rng.uniform(0.14, 0.32), cliff)
    if t >= 2:
        # 돌을 실은 수레
        c = group((2.0, -1.7, 0), 12)
        box((1.2, 0.75, 0.1), (0, 0, 0.35), wood(), c)
        for s in (-1, 1):
            box((1.2, 0.07, 0.3), (0, s * 0.36, 0.42), wood(), c)
            w = lathe([(0.05, -0.05), (0.3, -0.05), (0.32, 0), (0.3, 0.05), (0.05, 0.05)], timber(), (0, s * 0.47, 0.32), c, 20)
            w.rotation_euler = (math.radians(90), 0, 0)
        for x in (-0.35, 0, 0.35):
            rock((x, rng.uniform(-0.1, 0.1), 0.45), 0.27, cliff, c)
        rod((0.6, 0, 0.4), (1.2, 0, 0.15), 0.04, wood(), c)
    finery(t, [(-3.5, 0.9), (3.3, -0.6)], (1.1, 1.3, 4.6))


def glasshouse(at, w, d, yaw):
    g = group(at, yaw)
    frame = mat('whitewood', '#dfe4da', 0.5, 'wood', '#9aa79a', 3, 0.15)
    glass = mat('glass', '#9fd6cf', 0.08, 'plain', through=0.84, coat=0.6)
    box((w, d, 0.3), (0, 0, 0), stone(), g, 0.04)
    h, top = 1.25, 1.95
    hw, hd = w / 2, d / 2
    mesh('glass', [(-hw, -hd, 0.3), (hw, -hd, 0.3), (hw, -hd, h), (0, -hd, top), (-hw, -hd, h), (-hw, hd, 0.3), (hw, hd, 0.3), (hw, hd, h), (0, hd, top), (-hw, hd, h)],
         [(0, 1, 2, 3, 4), (6, 5, 9, 8, 7), (1, 6, 7, 2), (5, 0, 4, 9), (2, 7, 8, 3), (9, 4, 3, 8)], glass).parent = g
    bars = []
    for y in (-hd, -hd / 3, hd / 3, hd):
        for s in (-1, 1):
            bars.append(((s * hw, y, 0.3), (s * hw, y, h)))
            bars.append(((s * hw, y, h), (0, y, top)))
    for s in (-1, 1):
        bars += [((s * hw, -hd, h), (s * hw, hd, h)), ((-hw, s * hd, h), (hw, s * hd, h)), ((0, s * hd, 0.3), (0, s * hd, top))]
    bars.append(((0, -hd, top), (0, hd, top)))
    for a, b in bars:
        rod(a, b, 0.035, frame, g, sides=6)
    for x in (-0.45, 0.45):
        for k in range(3):
            y = (k - 1) * d * 0.3
            foliage((x * w * 0.55, y, 0.6), 0.3, mat('sprout', '#6fae52', 0.8, 'noise', '#2b5526', 5, 0.2, vary=0.3), g, 60)
            ball((x * w * 0.55, y - 0.1, 0.95), 0.1, mat('petal' + str(k), ('#b48be0', '#f0a0b8', '#f2d25c')[k], 0.6, 'plain', glow=0.3), g, detail=1)
    lamp(at[0], at[1], 1.1, (1, 0.8, 0.5), 10, 0.2)
    return g


def herb(t):
    wall, roof = plaster('#dfe2cc', '#98a382'), tiles(*SAGE)
    yaw = 30
    big = min(t, 3)
    if t >= 3:
        gable(None, (0.9, 3.1, 0), 2.2, 2.4, 2.1, 1.4, wall, roof, yaw, windows=[('front', 0, 1.4), ('right', 0.2, 1.3)])
    gable(None, (-1.3, 1.1, 0), 2.5 + 0.15 * big, 2.8 + 0.2 * big, 1.5 + 0.12 * big + (0.7 if t >= 4 else 0), 1.5, wall, roof, yaw,
          door=(-0.1, 0.75, 1.2), windows=[('front', 0.95, 1.1), ('right', 0.1, 1.1)], chimney=(-0.6, 0.8, 0.35))
    size = (1.5, 1.9) if t == 1 else (1.8, 2.5)
    glasshouse((2.3, 0.3, 0), *size, 30)
    # 약초 밭
    soil = mat('soil', '#6a4a35', 0.95, 'noise', '#3a261b', 6, 0.7)
    for i in range(1 + big):
        x, y = -2.6 + i * 0.95, -1.3 - (i % 2) * 0.35
        box((0.8, 0.5, 0.14), (x, y, 0), soil, bevel=0.05, rot=(0, 0, 30))
        foliage((x, y, 0.3), 0.27, mat('herb' + str(i % 3), ('#7fb35a', '#9db86a', '#6a9c76')[i % 3], 0.8, 'noise', '#35562b', 5, 0.2, vary=0.3), None, 50)
    flowers((1.5, -1.7, 0), None, '#a884d8', 6)
    finery(t, [(-3.5, -0.2), (3.3, -1.3)], (0.9, 3.1, 3.4))


def dock(t):
    wall, roof = wood('#b39a78', '#6b543c'), tiles(*NAVY)
    big = min(t, 3)
    deck = wood('#b08a60', '#6a4b30')
    # 바다로 뻗은 나무 다리
    items = []
    for i in range(17):
        items.append(((0.36, 2.9 + rng.uniform(-0.1, 0.1), 0.1), (-3.3 + i * 0.4, 0.7, 0.55), Matrix.Rotation(rng.uniform(-0.02, 0.02), 3, 'Z')))
    for i in range(4):
        items.append(((1.5, 0.36, 0.1), (-1.9 + rng.uniform(-0.04, 0.04), -0.95 - i * 0.4, 0.52), None))
    boxes(items, deck, None, 0.02)
    for x in (-3.2, -1.1, 1.1, 3.1):
        for y in (-0.6, 2.0):
            rod((x, y, -0.6), (x, y, 0.75), 0.11, timber())
    for x in (-2.55, -1.25):
        rod((x, -2.1, -0.6), (x, -2.1, 1.0), 0.11, timber())
    gable(None, (-1.7, 1.3, 0.6), 2.2 + 0.1 * big, 2.3, 1.4 + 0.1 * big + (0.5 if t >= 4 else 0), 1.25, wall, roof, 24, planks=True, base=0,
          door=(-0.2, 0.7, 1.1), windows=[('front', 0.75, 1.0), ('right', 0, 1.0)])
    if t >= 3:
        gable(None, (1.0, 1.9, 0.6), 1.7, 1.8, 1.2, 1.0, wall, roof, 24, planks=True, base=0, windows=[('front', 0, 0.85)])
        crate((0.9, 0.2, 0.6), 0.5, yaw=20)
    barrel((2.7, 1.3, 0.6), 0.24, 0.55)
    # 돛단배
    b = group((1.45, -1.5, 0), -8)
    scale = 1 + 0.08 * big
    b.scale = (scale,) * 3
    hull((0, 0, -0.1), 3.3, 1.25, 0.62, b, 0, '#7a4630' if t < 4 else '#8c3b34')
    rod((-0.1, 0, 0.1), (-0.1, 0, 4.0), 0.06, timber(), b, 0.04)
    sail((0.0, 0, 0.95), b, 2.9, 1.55, '#eadfc8', '#b8473c' if t >= 2 else None)
    sail((-0.2, 0, 0.95), b, 2.4, -1.15, '#e6d8bd')
    foam = mat('foam', '#dff2f6', 0.5, 'plain', through=0.55)
    lathe([(1.9, 0), (1.55, 0.02), (1.5, 0)], foam, (0, 0, 0), b).scale = (1, 0.5, 1)
    finery(t, [(-3.3, -0.4), (3.1, -0.4)], (1.0, 1.9, 3.1))


def bench(t):
    wall, roof = plaster('#d9c1a2', '#94714f'), tiles(*RUST)
    yaw = 30
    big = min(t, 3)
    iron = mat('iron', '#5d5f6c', 0.35, 'noise', '#2f3039', 6, 0.2, metal=0.9)
    if t >= 3:
        gable(None, (1.5, 2.7, 0), 2.3, 2.6, 1.9, 1.3, wall, roof, yaw, masonry=stone('#a8977f', '#675540'), base=0, frame=False, windows=[('front', 0, 1.2)], chimney=(0.4, 0.5, 0.5))
    gable(None, (-1.1, 1.3, 0), 2.6 + 0.15 * big, 2.9 + 0.1 * big, 1.5 + 0.1 * big + (0.7 if t >= 4 else 0), 1.4, wall, roof, yaw,
          door=(-0.2, 0.9, 1.25), windows=[('front', 0.95, 1.1), ('right', 0.1, 1.1)], chimney=(0.7, 0.7, 0.4))
    # 바깥에 내놓은 작업대
    g = group((1.9, -0.7, 0), 12)
    box((2.1, 0.85, 0.12), (0, 0, 0.8), wood('#b98c5c', '#6f4c2e'), g)
    for x in (-0.9, 0.9):
        for y in (-0.3, 0.3):
            box((0.12, 0.12, 0.8), (x, y, 0), timber(), g)
    box((1.9, 0.7, 0.06), (0, 0, 0.25), wood(), g)
    box((0.5, 0.35, 0.05), (-0.55, -0.1, 0.92), mat('paper', '#ece0c0', 0.9, 'plain'), g, 0, (0, 0, 14))
    rod((0.1, 0.15, 0.96), (0.65, -0.1, 0.96), 0.035, wood(), g)
    box((0.14, 0.34, 0.14), (0.66, -0.1, 0.92), iron, g, 0.02, (0, 0, -24))
    if t >= 2:
        lathe([(0.12, 0), (0.17, 0.1), (0.05, 0.25), (0.05, 0.36)], mat('potion', '#7fd0c8', 0.1, 'plain', glow=0.8, coat=1), (-0.1, 0.2, 0.92), g, 20)
        lathe([(0.1, 0), (0.13, 0.1), (0.04, 0.2), (0.04, 0.3)], mat('potion2', '#c89af0', 0.1, 'plain', glow=0.8, coat=1), (-0.85, 0.22, 0.92), g, 20)
    # 모루
    log((-2.5, -1.2, 0), (-2.5, -1.2, 0.4), 0.3)
    box((0.62, 0.24, 0.16), (-2.5, -1.2, 0.58), iron, None, 0.04, (0, 0, 20))
    box((0.22, 0.2, 0.2), (-2.5, -1.2, 0.4), iron, None, 0.04, (0, 0, 20))
    if t >= 3:
        # 톱니 간판
        c = group((-3.3, 0.0, 1.9), 20)
        rod((0, 0, -1.9), (0, 0, 0), 0.05, timber(), c)
        gear = lathe([(0.12, -0.05), (0.42, -0.05), (0.42, 0.05), (0.12, 0.05)], mat('brass', '#d2a044', 0.3, 'noise', '#85602a', 5, 0.1, metal=1), (0, -0.05, 0.3), c, 24, False)
        gear.rotation_euler = (math.radians(90), 0, 0)
        boxes([((0.16, 0.1, 0.2), (math.cos(k * math.pi / 4) * 0.48, -0.05, 0.3 + math.sin(k * math.pi / 4) * 0.48), Matrix.Rotation(-k * math.pi / 4 + math.pi / 2, 3, 'Y')) for k in range(8)], mat('brass', '#d2a044', 0.3, 'noise', '#85602a', 5, 0.1, metal=1), c)
    finery(t, [(0.3, -1.9), (3.4, 0.3)], (1.5, 2.7, 3.1))


def wall(t):
    """섬 북쪽 바닷가를 막는 돌담"""
    rocky = stone('#a3a0ac', '#5f5d72')
    tall = (1.1, 1.5, 1.8, 2.2, 2.4, 2.6)[t - 1]
    half = 2.9 if t >= 3 else 3.5
    items = []
    row, z = 0, 0.0
    while z < tall - 0.05:
        x = -half - (0.25 if row % 2 else 0)
        while x < half:
            b = rng.uniform(0.45, 0.72)
            lo, hi = max(x, -half), min(x + b, half)
            if hi - lo > 0.1:
                for s in (-1, 1):
                    items.append(((hi - lo - 0.03, 0.36, 0.33), ((lo + hi) / 2, 0.6 + s * 0.28 + rng.uniform(-0.03, 0.03), z + 0.17), None))
            x += b
        z += 0.34
        row += 1
    if t >= 2:
        x = -half + 0.3
        while x < half:
            for s in (-1, 1):
                items.append(((0.5, 0.3, 0.42), (x, 0.6 + s * 0.3, tall + 0.3), None))
            x += 0.9
    boxes(items, rocky, None, 0.05)
    box((half * 2, 0.6, tall - 0.05), (0, 0.6, 0), stone('#77748a'), None, 0)
    if t == 1:
        for k in range(8):
            x = -3.2 + k * 0.92
            rod((x, 0.3, 0), (x - 0.1, -0.1, 1.75), 0.1, timber(), None, 0.02)
    if t >= 2:
        # 성문
        box((1.15, 0.3, 1.25), (0, 0.15, 0), wood('#7a4f30', '#3d2617'), None, 0.02)
        for z in (0.3, 0.9):
            box((1.2, 0.34, 0.1), (0, 0.15, z), mat('iron', '#5d5f6c', 0.35, 'noise', '#2f3039', 6, 0.2, metal=0.9), None, 0.01)
    if t >= 3:
        for s in (-1, 1):
            h = tall + 1.0
            x = s * 3.1
            blocks = []
            for r in range(round(h / 0.34)):
                for k in range(11):
                    a = (k + (0.5 if r % 2 else 0)) / 11 * math.tau
                    blocks.append(((0.3, 0.46, 0.31), (x + math.cos(a) * 0.82, 0.6 + math.sin(a) * 0.82, r * 0.34 + 0.17), Matrix.Rotation(a, 3, 'Z')))
            for k in range(7):
                a = k / 7 * math.tau
                blocks.append(((0.34, 0.5, 0.42), (x + math.cos(a) * 0.86, 0.6 + math.sin(a) * 0.86, h + 0.25), Matrix.Rotation(a, 3, 'Z')))
            boxes(blocks, rocky, None, 0.05)
            lathe([(0.75, 0), (0.75, h)], stone('#77748a'), (x, 0.6, 0))
            # 봉화
            lathe([(0.2, 0), (0.48, 0.35), (0.42, 0.36)], mat('iron', '#4a4450', 0.45, 'plain', metal=0.9), (x, 0.6, h + 0.05))
            flame((x, 0.55, h + 0.35), 0.34, 1.15)
            lamp(x, -0.3, h + 0.9, (1, 0.5, 0.18), 45, 0.3)
    if t >= 4:
        for s in (-1, 1):
            banner = mat('banner' + str(t), {4: '#9a3f45', 5: '#4d4fa0', 6: '#2f7f8a'}[t], 0.85, 'cloth', sheen=0.3)
            sheet([(s * 1.5 - 0.35, 0.05, tall - 0.1), (s * 1.5 + 0.35, 0.05, tall - 0.1), (s * 1.5 + 0.35, 0.0, 0.75), (s * 1.5, 0.0, 0.5), (s * 1.5 - 0.35, 0.0, 0.75)], banner)
            ball((s * 1.5, -0.02, tall * 0.55), (0.15, 0.04, 0.15), mat('brass', '#d9a441', 0.3, 'plain', metal=1), detail=2)
    if t >= 5:
        flag((0, 0.6, tall + 0.1), None, 1.5, '#c8503f' if t == 5 else '#3f8f9a')
    if t >= 6:
        garland((-2.2, 0.2, tall + 0.6), (-0.1, 0.2, tall + 0.6), 0.45)
        garland((0.1, 0.2, tall + 0.6), (2.2, 0.2, tall + 0.6), 0.45)


def light(t, lit=True):
    """등대. 등불의 높이는 art.ts의 lampHeight와 같다."""
    top = (58 + min(4, t) * 11) / LAMP_Z
    base = 1.5 + 0.1 * t
    neck = 0.98
    rocky = stone('#9b97a5', '#56536a')
    # 바위 터
    lathe([(2.75, 0), (2.7, 0.28), (2.5, 0.34)], stone('#7f7c8e'), (0, 0.2, 0))
    blocks = []
    for r, reach in ((0, 2.72), (1, 2.45)):
        n = 24 - r * 2
        for k in range(n):
            a = (k + r * 0.5) / n * math.tau
            blocks.append(((0.5, math.tau * reach / n - 0.04, 0.3), (math.cos(a) * reach, 0.2 + math.sin(a) * reach, 0.16 + r * 0.26), Matrix.Rotation(a, 3, 'Z')))
    boxes(blocks, rocky, None, 0.05)
    lathe([(2.4, 0.4), (2.38, 0.44)], stone('#8a8796'), (0, 0.2, 0))
    floor = 0.44
    shaft = top - 1.15
    # 몸통: 아래는 쌓은 돌, 위는 회칠한 띠
    bands = min(4, t) + 2
    white = mat('lime', '#ece4d4', 0.85, 'noise', '#b7a98f', 1.8, 0.4)
    red = mat('band' + str(t), {5: '#4a4f9a', 6: '#2f7f8a'}.get(t, '#b4453c'), 0.75, 'noise', {5: '#2b2f63', 6: '#154a54'}.get(t, '#7a2b28'), 2, 0.35)
    radius = lambda z: base + (neck - base) * ((z - floor) / (shaft - floor)) ** 0.8
    steps = bands * 2
    for k in range(steps):
        z0 = floor + (shaft - floor) * k / steps
        z1 = floor + (shaft - floor) * (k + 1) / steps
        lathe([(radius(z0), z0), (radius((z0 + z1) / 2), (z0 + z1) / 2), (radius(z1), z1)], red if k % 2 else white, (0, 0.2, 0), sides=64)
    blocks = []
    for r in range(4):
        z = floor + 0.16 + r * 0.32
        n = 20
        for k in range(n):
            a = (k + (r % 2) * 0.5) / n * math.tau
            reach = radius(z) + 0.03
            blocks.append(((0.22, math.tau * reach / n - 0.03, 0.3), (math.cos(a) * reach, 0.2 + math.sin(a) * reach, z), Matrix.Rotation(a, 3, 'Z')))
    boxes(blocks, rocky, None, 0.045)
    # 문과 창
    beam = timber()
    box((0.9, 0.3, 1.35), (0, 0.2 - base - 0.02, floor), wood('#7a4a2c', '#3d2415'), None, 0.04)
    boxes([((0.14, 0.4, 1.5), (s * 0.5, 0.18 - base, floor + 0.75), None) for s in (-1, 1)] + [((1.25, 0.42, 0.16), (0, 0.18 - base, floor + 1.5), None)], beam)
    for k in range(2 + (t >= 3)):
        z = floor + (shaft - floor) * (0.42 + 0.25 * k)
        a = math.radians((-62, -118, -90)[k % 3])
        r = radius(z) - 0.02
        window(None, 'front', 0, 0, 0, 0, beam, (0.42, 0.62)).matrix_world = Matrix.Translation((math.cos(a) * r, 0.2 + math.sin(a) * r, z)) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z')
    # 난간
    iron = mat('iron', '#4b4a5c', 0.4, 'noise', '#292834', 6, 0.15, metal=0.85)
    lathe([(neck, shaft - 0.35), (neck + 0.5, shaft), (neck + 0.55, shaft + 0.05), (neck + 0.55, shaft + 0.16), (neck, shaft + 0.18)], rocky, (0, 0.2, 0))
    rail = neck + 0.47
    for k in range(18):
        a = k / 18 * math.tau
        rod((math.cos(a) * rail, 0.2 + math.sin(a) * rail, shaft + 0.15), (math.cos(a) * rail, 0.2 + math.sin(a) * rail, shaft + 0.65), 0.025, iron, sides=6)
    for z in (0.42, 0.65):
        lathe([(rail - 0.03, shaft + z - 0.03), (rail + 0.03, shaft + z - 0.03), (rail + 0.03, shaft + z + 0.03), (rail - 0.03, shaft + z + 0.03), (rail - 0.03, shaft + z - 0.03)], iron, (0, 0.2, 0))
    # 등롱
    lathe([(0.72, shaft + 0.16), (0.72, shaft + 0.5), (0.68, shaft + 0.52)], red, (0, 0.2, 0))
    glass = mat('lampglass', '#ffe9b8', 0.05, 'plain', through=0.75, coat=1)
    lathe([(0.64, shaft + 0.5), (0.64, shaft + 1.8)], glass, (0, 0.2, 0), sides=8, smooth=False)
    for k in range(8):
        a = k / 8 * math.tau
        rod((math.cos(a) * 0.66, 0.2 + math.sin(a) * 0.66, shaft + 0.5), (math.cos(a) * 0.66, 0.2 + math.sin(a) * 0.66, shaft + 1.8), 0.035, iron, sides=6)
    if lit:
        ball((0, 0.2, shaft + 1.15), (0.34, 0.34, 0.46), mat('beacon', '#ffd277', 0.4, 'plain', glow=22), detail=2)
        lamp(0, -0.9, shaft + 1.15, (1, 0.72, 0.35), 90, 0.4)
        lamp(-1.3, 0.2, shaft + 1.15, (1, 0.72, 0.35), 50, 0.4)
    else:
        ball((0, 0.2, shaft + 1.1), (0.3, 0.3, 0.4), mat('cold', '#6d7486', 0.15, 'plain', coat=1), detail=2)
    cap = tiles(*(RED if t < 5 else OCHRE))
    cap = cap if t < 5 else mat('gilt', '#d8a53e', 0.28, 'noise', '#8f6420', 4, 0.15, metal=0.9)
    lathe([(0.95, shaft + 1.75), (0.98, shaft + 1.82), (0.7, shaft + 2.15), (0.3, shaft + 2.5), (0.07, shaft + 2.68)], cap, (0, 0.2, 0), sides=32)
    ball((0, 0.2, shaft + 2.78), 0.13, mat('brass', '#d9a441', 0.3, 'plain', metal=1), detail=2)
    rod((0, 0.2, shaft + 2.8), (0, 0.2, shaft + 3.25), 0.025, iron)
    if t >= 6:
        # 띠마다 두른 금빛 테와 난간의 등
        gilt = mat('gilt', '#d8a53e', 0.28, 'noise', '#8f6420', 4, 0.15, metal=0.9)
        for k in range(1, steps):
            z = floor + (shaft - floor) * k / steps
            lathe([(radius(z), z - 0.07), (radius(z) + 0.08, z - 0.05), (radius(z) + 0.08, z + 0.05), (radius(z), z + 0.07)], gilt, (0, 0.2, 0), sides=64)
        for k in range(8):
            a = math.radians(-170 + k * 160 / 7)
            ball((math.cos(a) * rail, 0.2 + math.sin(a) * rail, shaft + 0.75), 0.12, mat('bulbr', '#ffcf5a', 0.4, 'plain', glow=5), detail=2)
        garland((-1.25, -2.3, 1.7), (1.25, -2.3, 1.7), 0.5)
    # 딸린 집
    if t >= 2:
        gable(None, (2.35, 0.3, 0.1), 1.9, 2.1, 1.35, 1.05, plaster(), tiles(*RED), -32, door=(0, 0.6, 1.0), windows=[('left', 0, 0.9)], base=0.25, chimney=(0.4, 0.4, 0.2) if t >= 4 else None)
    if t >= 3:
        gable(None, (-2.4, 0.4, 0.1), 1.8, 2.0, 1.25, 1.0, plaster(), tiles(*BLUE), 32, windows=[('front', 0, 0.85), ('right', 0, 0.85)], base=0.25)
    for x, y in ((-1.9, -1.9), (1.7, -2.0)):
        flowers((x, y, 0.2), None, '#e7859b' if x < 0 else '#f0c552', 4, 0.2)
    if t >= 4:
        for s in (-1, 1):
            lantern_post((s * 1.25, -2.3, 0.1), None, 1.3 if t < 6 else 1.65)


BUILDINGS = dict(hut=hut, lumber=lumber, fisher=fisher, oil=oil, quarry=quarry, herb=herb, dock=dock, bench=bench, wall=wall)


def stage(size, shadow=True):
    reset()
    sky((0.46, 0.47, 0.82), 0.8)
    sun(-132, 40, (1, 0.8, 0.58), 3.9, 7)
    camera(*size)
    if shadow:
        ground_shadow()


def bake(name, tier, folder, density=5, samples=96):
    seed(f'{name}{tier}')
    if name.startswith('light'):
        stage(TOWER)
        light(tier, name == 'light')
        render(f'{folder}/{name}-{tier}.png', TOWER[0], TOWER[1], density, samples)
    else:
        stage(HOUSE, name != 'dock')
        if tier >= 6 and name not in ('dock', 'wall'):
            plaza()
        BUILDINGS[name](tier)
        render(f'{folder}/{name}-{tier}.png', HOUSE[0], HOUSE[1], density, samples)
