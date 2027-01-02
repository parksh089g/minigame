"""영웅 열셋과 주민 여섯. 앞(-y)을 보고 선다. 키는 4.4쯤이고 머리가 크다."""
import math

from kit import *
from props import barrel, flame, lantern_post, log, stone, timber, wood  # noqa: F401
from mathutils import noise

HERO = (48, 54, 5)
FOLK = (20, 26, 3)
TILT = 14  # 사람은 마을보다 낮은 눈높이에서 본다.


def studio(size, tilt=TILT, power=1.0):
    reset()
    sky((0.5, 0.52, 0.85), 0.75)
    sun(-108, 50, (1, 0.84, 0.66), 3.6 * power, 9)
    sun(38, 30, (0.55, 0.6, 1), 1.6 * power, 12)  # 뒤에서 드는 푸른 빛이 가장자리를 띄운다.
    camera(*size, pitch=tilt)
    ground_shadow()


def skin(sick=False):
    return mat('skin', '#b9c79a' if sick else '#eebb97', 0.5, 'plain', subsurf=0.35)


def cloth(color, dark=None):
    return mat('cloth', color, 0.85, 'cloth', dark, 2.2, 0.35, sheen=0.35)


def leather(color='#6b4630', dark='#35211a'):
    return mat('leather', color, 0.5, 'noise', dark, 5, 0.3, coat=0.15)


def metal(color='#aab0bf', dark='#5b6072'):
    return mat('metal', color, 0.28, 'noise', dark, 6, 0.15, metal=0.95)


def brass():
    return mat('brassy', '#d9a441', 0.28, 'noise', '#8a6226', 5, 0.1, metal=1)


def hair_mat(color, dark):
    return mat('hair', color, 0.45, 'wood', dark, 7, 0.7)


def shell(center, size, keep, material, parent=None, thick=0.08, lumpy=0.0, sides=56):
    """공 껍데기에서 keep(방향)이 참인 곳만 남긴다: 두건, 머리카락, 모자"""
    sx, sy, sz = (size,) * 3 if isinstance(size, (int, float)) else size
    verts, faces, index = [], [], {}
    rows = sides // 2
    off = Vector((rng.uniform(-9, 9),) * 3)
    for j in range(rows + 1):
        phi = j / rows * math.pi
        for i in range(sides):
            a = i / sides * math.tau
            v = Vector((math.sin(phi) * math.cos(a), math.sin(phi) * math.sin(a), math.cos(phi)))
            k = 1 + lumpy * noise.noise(v * 2.6 + off)
            index[j, i] = len(verts)
            verts.append((center[0] + v.x * sx * k, center[1] + v.y * sy * k, center[2] + v.z * sz * k))
    for j in range(rows):
        for i in range(sides):
            n = (i + 1) % sides
            phi, a = (j + 0.5) / rows * math.pi, (i + 0.5) / sides * math.tau
            if keep(math.sin(phi) * math.cos(a), math.sin(phi) * math.sin(a), math.cos(phi)):
                faces.append((index[j, i], index[j + 1, i], index[j + 1, n], index[j, n]))
    ob = mesh('shell', verts, faces, material, smooth=True)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = thick
    mod.offset = 1
    ob.parent = parent
    return ob


HEAD = 3.02


def face(g, sick=False, brow='#4a3428', mouth='smile', look=0.0, woman=False):
    flesh = skin(sick)
    ball((0, 0, HEAD), (0.86, 0.8, 0.86), flesh, g, detail=4)
    ball((0, -0.1, HEAD - 0.32), (0.66, 0.62, 0.5), flesh, g, detail=4)
    for s in (-1, 1):
        ball((s * 0.84, 0.05, HEAD - 0.06), (0.13, 0.17, 0.22), flesh, g, detail=3)
    ball((0, -0.86, HEAD - 0.16), (0.1, 0.11, 0.09), flesh, g, detail=3)
    dark = mat('eye', '#2a1a1c', 0.06, 'plain', coat=1)
    shine = mat('shine', '#ffffff', 0.3, 'plain', glow=2.5)
    line = mat('line' + brow, brow, 0.7, 'plain')
    for s in (-1, 1):
        x = s * 0.33 + look
        if sick:
            tube([(x - 0.13, -0.79, HEAD - 0.0), (x, -0.83, HEAD - 0.05), (x + 0.13, -0.79, HEAD)], 0.028, dark, g)
        else:
            ball((x, -0.755, HEAD - 0.0), (0.125, 0.07, 0.17), dark, g, detail=3)
            ball((x - 0.045, -0.822, HEAD + 0.06), (0.042, 0.02, 0.05), shine, g, detail=2)
            if woman:
                tube([(x - s * 0.1, -0.79, HEAD + 0.15), (x + s * 0.08, -0.78, HEAD + 0.16), (x + s * 0.19, -0.73, HEAD + 0.09)], 0.026, dark, g)
        lift = -0.05 if mouth == 'firm' else 0.0
        tube([(x - s * 0.16, -0.77, HEAD + 0.28 + lift), (x, -0.79, HEAD + 0.35), (x + s * 0.16, -0.74, HEAD + 0.28 - lift * 0.5)], 0.032, line, g)
        ball((s * 0.52, -0.62, HEAD - 0.27), (0.15, 0.06, 0.09), mat('blush', '#e88c78' if not sick else '#a9bd84', 0.7, 'plain', subsurf=0.3), g, detail=2)
    lips = mat('lips', '#9a4a42', 0.6, 'plain')
    if mouth == 'smile':
        tube([(-0.2, -0.76, HEAD - 0.36), (-0.1, -0.79, HEAD - 0.47), (0.1, -0.79, HEAD - 0.47), (0.2, -0.76, HEAD - 0.36)], 0.028, lips, g)
    elif mouth == 'firm':
        tube([(-0.12, -0.77, HEAD - 0.45), (0.12, -0.77, HEAD - 0.45)], 0.025, lips, g)
    elif mouth == 'open':
        ball((0, -0.74, HEAD - 0.46), (0.11, 0.05, 0.08), lips, g, detail=2)


def torso(g, coat, trim, legs='#4d3f4a', boots=None, long=0.0, belt=True, broad=1.0):
    """몸통, 다리, 장화. long: 겉옷이 내려오는 길이"""
    trousers = cloth(legs)
    for s in (-1, 1):
        rod((s * 0.3, 0, 0.95), (s * 0.32, 0, 0.3), 0.25 * broad, trousers, g, 0.2)
        shoe = boots or leather()
        lathe([(0.2, 0.06), (0.24, 0.14), (0.23, 0.46), (0.27, 0.5), (0.27, 0.56), (0.2, 0.57)], shoe, (s * 0.32, 0.02, 0), g, 24)
        ball((s * 0.33, -0.14, 0.13), (0.22, 0.34, 0.15), shoe, g, detail=3)
    low = 0.95 - long
    b = broad
    lathe([(0.62 * b + long * 0.25, low), (0.66 * b + long * 0.22, low + 0.04), (0.6 * b, 1.1), (0.56 * b, 1.35), (0.6 * b, 1.75), (0.52 * b, 2.1), (0.3 * b, 2.32), (0.25, 2.4)], coat, (0, 0, 0), g, 40)
    lathe([(0.69 * b + long * 0.22, low + 0.0), (0.7 * b + long * 0.22, low + 0.1), (0.64 * b + long * 0.2, low + 0.14)], trim, (0, 0, 0), g, 40)
    if belt:
        lathe([(0.585 * b, 1.2), (0.625 * b, 1.22), (0.62 * b, 1.38), (0.58 * b, 1.4)], leather(), (0, 0, 0), g, 40)
        box((0.24, 0.06, 0.22), (0, -0.62 * b, 1.19), brass(), g, 0.03)
    lathe([(0.3, 2.22), (0.42, 2.26), (0.4, 2.4), (0.28, 2.42)], trim, (0, 0, 0), g, 32)


def arm(g, side, hand, sleeve, elbow=None, broad=1.0, glove=None):
    """어깨에서 손까지. hand는 손의 자리"""
    a = Vector((side * 0.52 * broad, 0, 2.02))
    c = Vector(hand)
    e = Vector(elbow) if elbow else a.lerp(c, 0.5) + Vector((side * 0.18, 0.1, -0.12))
    tube([a, a.lerp(e, 0.6), e, e.lerp(c, 0.5), c], 0.2, sleeve, g, [1.05, 1.05, 1.0, 0.95, 0.9])
    cuff = (c - e).normalized()
    rod(c - cuff * 0.1, c + cuff * 0.02, 0.215, sleeve, g)
    ball(c + cuff * 0.1, (0.17, 0.17, 0.18), glove or skin(), g, detail=3)


def front_open(width, low, high=0.99):
    """얼굴 쪽이 열린 두건이나 머리카락"""
    return lambda x, y, z: not (y < -0.1 and abs(x) < width and low < z < high) and z > -0.75


def beanie(g, material, trim, pom=None, tall=1.0):
    shell((0, 0.02, HEAD + 0.12), (0.95, 0.9, 0.9 * tall), lambda x, y, z: z > 0.1, material, g, 0.05)
    lathe([(0.9, HEAD + 0.18), (1.0, HEAD + 0.2), (1.02, HEAD + 0.34), (0.98, HEAD + 0.42), (0.88, HEAD + 0.43)], trim, (0, 0.02, 0), g, 40)
    if pom:
        ball((0, 0.02, HEAD + 0.12 + 0.98 * tall), 0.2, pom, g, 0.12, 3)


def long_hair(g, color, dark, back=-0.9, fringe=0.34):
    m = hair_mat(color, dark)
    shell((0, 0.06, HEAD + 0.04), (0.95, 0.92, 0.96), lambda x, y, z: (y > -0.12 and z > back) or z > fringe + 0.25 * abs(x), m, g, 0.06, 0.06)
    return m


def haram(g):
    """노란 비옷에 등불을 든 등대지기"""
    coat = mat('oilskin', '#d9a22c', 0.38, 'noise', '#9a6a16', 2, 0.2, coat=0.5)
    trim = mat('oiltrim', '#a8741a', 0.45, 'noise', '#6e480e', 2, 0.2, coat=0.4)
    torso(g, coat, trim, long=0.25)
    face(g)
    shell((0, 0.08, HEAD + 0.05), (1.03, 1.0, 1.04), front_open(0.72, -0.9, 0.52), coat, g, 0.08)
    lathe([(0.98, HEAD + 0.42), (1.38, HEAD + 0.33), (1.4, HEAD + 0.38), (1.0, HEAD + 0.54), (0.98, HEAD + 0.42)], trim, (0, 0.02, 0), g, 48)
    hair = hair_mat('#5b3a26', '#2c1a10')
    for x in (-0.3, 0.02, 0.32):
        ball((x, -0.68, HEAD + 0.42), (0.24, 0.16, 0.13), hair, g, rot=(0, 20 - x * 60, 0))
    for z in (1.0, 1.55, 1.95):
        ball((0.0, -0.62, z), 0.06, brass(), g, detail=2)
    arm(g, 1, (1.15, -0.45, 1.75), coat)
    arm(g, -1, (-0.9, -0.25, 1.2), coat)
    iron = metal('#5b5a6b', '#2f2e3a')
    at = (1.28, -0.55, 0.95)
    tube([(at[0] - 0.2, at[1], at[2] + 0.62), (at[0], at[1], at[2] + 0.92), (at[0] + 0.2, at[1], at[2] + 0.62)], 0.025, iron, g)
    lathe([(0.3, 0), (0.3, 0.08), (0.24, 0.1)], iron, at, g, 8, False)
    lathe([(0.22, 0.1), (0.24, 0.3), (0.22, 0.5)], mat('lampglow', '#ffc35a', 0.3, 'plain', glow=5), at, g, 16)
    lathe([(0.28, 0.5), (0.3, 0.54), (0.1, 0.68), (0.06, 0.72)], iron, at, g, 8, False)
    for k in range(4):
        a = k * math.pi / 2 + 0.78
        rod((at[0] + math.cos(a) * 0.25, at[1] + math.sin(a) * 0.25, at[2] + 0.08), (at[0] + math.cos(a) * 0.25, at[1] + math.sin(a) * 0.25, at[2] + 0.52), 0.022, iron, g, sides=6)
    lamp(at[0], at[1] - 0.5, at[2] + 0.4, (1, 0.65, 0.3), 12, 0.2).parent = g


def maru(g):
    """돌 방패를 든 석공"""
    coat = cloth('#6d5f9c', '#3e3560')
    torso(g, coat, cloth('#4b4174'), '#57504e', broad=1.15)
    face(g, mouth='firm', brow='#3b2a22')
    hair = hair_mat('#5d4030', '#2a1b14')
    shell((0, 0.05, HEAD + 0.05), (0.94, 0.9, 0.93), lambda x, y, z: (y > 0 and z > -0.5) or z > 0.42, hair, g, 0.06, 0.1)
    lathe([(0.9, HEAD + 0.3), (0.97, HEAD + 0.32), (0.96, HEAD + 0.52), (0.88, HEAD + 0.54)], cloth('#b5483f', '#6f2824'), (0, 0.02, 0), g, 40)
    lathe([(0.66, HEAD - 0.75), (0.5, HEAD - 0.86)], hair, (0, 0.06, 0), g)
    box((0.95, 0.1, 1.0), (0, -0.66, 0.85), leather('#7c5638', '#3f2a1c'), g, 0.05)
    arm(g, -1, (-0.95, -0.72, 1.6), coat, broad=1.15, glove=leather())
    arm(g, 1, (1.05, -0.25, 1.3), coat, broad=1.15, glove=leather())
    # 방패
    s = group((-1.05, -1.0, 1.35), 12, g)
    blocks = []
    for r in range(6):
        for c in range(5):
            x, z = (c - 2 + (0.5 if r % 2 else 0)) * 0.34, (r - 2.5) * 0.3
            if (x / 0.78) ** 2 + (z / 0.92) ** 2 < 1:
                blocks.append(((0.31, 0.2 + rng.uniform(0, 0.05), 0.27), (x, 0, z), None))
    boxes(blocks, stone('#a7a4b2', '#5f5d72'), s, 0.05)
    ball((0, 0.05, 0), (0.86, 0.12, 1.0), stone('#6c6a7c'), s)
    ball((0, -0.14, 0), (0.2, 0.12, 0.2), brass(), s)
    # 정과 망치
    rod((1.1, -0.35, 0.95), (1.1, -0.35, 1.95), 0.055, wood(), g)
    box((0.6, 0.28, 0.28), (1.1, -0.35, 1.9), metal(), g, 0.05)


def nari(g):
    """붉은 두건을 두른 작살꾼"""
    coat = cloth('#3f76a3', '#1f4564')
    torso(g, coat, cloth('#e6dcc6', '#a59a80'), '#3d4358')
    face(g, woman=True, brow='#3b2420')
    hair = long_hair(g, '#4b2d24', '#1f110d', -0.75)
    scarf = cloth('#bf3f3d', '#6f1f22')
    shell((0, 0.03, HEAD + 0.1), (1.0, 0.95, 0.94), lambda x, y, z: z > 0.32 - 0.1 * y, scarf, g, 0.05)
    for a in (0, 1):
        tube([(-0.8, 0.45, HEAD + 0.3), (-1.15, 0.5, HEAD + 0.1 - a * 0.1), (-1.25 - a * 0.1, 0.45, HEAD - 0.35 - a * 0.2)], 0.13, scarf, g, [0.7, 1.1, 0.3])
    tube([(0.62, 0.4, HEAD - 0.3), (0.86, 0.3, HEAD - 0.9), (0.7, 0.1, HEAD - 1.35)], 0.17, hair, g, [1, 1, 0.3])
    arm(g, 1, (1.1, -0.5, 1.75), coat, glove=leather())
    arm(g, -1, (-0.85, -0.3, 1.25), coat)
    rod((1.18, -0.6, 0.05), (1.18, -0.6, 4.1), 0.06, wood('#9c6f47', '#53351f'), g)
    steel = metal()
    tip = rod((1.18, -0.6, 4.05), (1.18, -0.6, 4.75), 0.15, steel, g, 0.01, 8)
    tip.scale = (1, 1, 1)
    for s in (-1, 1):
        rod((1.18 + s * 0.05, -0.6, 4.15), (1.18 + s * 0.3, -0.6, 3.85), 0.05, steel, g, 0.01)
    rope = mat('rope', '#d8c08c', 0.95, 'cloth', '#8a7146', 5, 0.3)
    for z in (3.6, 3.68, 3.76):
        lathe([(0.06, z), (0.1, z + 0.04), (0.06, z + 0.08)], rope, (1.18, -0.6, 0), g, 16)


def dodam(g):
    """통나무 방패를 든 나무꾼"""
    coat = cloth('#4f7d54', '#264529')
    torso(g, coat, cloth('#35593c'), '#5b4636', broad=1.15)
    face(g, mouth='none', brow='#7a4a28')
    beard = hair_mat('#a8683a', '#5e3318')
    ball((0, -0.42, HEAD - 0.62), (0.6, 0.46, 0.5), beard, g, 0.14, 4, freq=2.4)
    for s in (-1, 1):
        ball((s * 0.5, -0.3, HEAD - 0.38), (0.3, 0.42, 0.42), beard, g, 0.14, 4, freq=2.4)
        ball((s * 0.18, -0.84, HEAD - 0.33), (0.2, 0.1, 0.08), beard, g, 0.08, 3, rot=(0, s * 18, 0))
    beanie(g, cloth('#3d6b47', '#1d3a25'), cloth('#e4dac2', '#a29678'), cloth('#e4dac2', '#a29678'), 0.95)
    arm(g, -1, (-0.95, -0.7, 1.6), coat, broad=1.15)
    arm(g, 1, (1.1, -0.35, 1.45), coat, broad=1.15)
    s = group((-1.1, -1.0, 1.35), 12, g)
    log((0, 0.1, 0), (0, -0.1, 0), 0.95, s)
    for r in (0.3, 0.52, 0.72):
        ring = lathe([(r - 0.012, 0), (r, 0.012), (r + 0.012, 0), (r - 0.012, 0)], mat('ring', '#a5713f', 0.9, 'plain'), (0, -0.115, 0), s, 40)
        ring.rotation_euler = (math.radians(90), 0, 0)
    for k in range(10):
        a = k / 10 * math.tau
        ball((math.cos(a) * 0.9, -0.1, math.sin(a) * 0.9), 0.07, metal('#7b7d8c'), s, detail=2)
    rod((1.2, -0.45, 0.5), (1.2, -0.45, 2.5), 0.06, wood(), g)
    ax = mesh('axe', [(0, -0.04, 0.25), (0, 0.04, 0.25), (0.62, 0, 0.42), (0.7, 0, 0.0), (0.58, 0, -0.35), (0, -0.04, -0.08), (0, 0.04, -0.08)],
              [(0, 2, 3, 4, 5), (1, 6, 4, 3, 2), (0, 1, 2), (5, 4, 6), (0, 5, 6, 1)], metal())
    ax.location = (1.2, -0.45, 2.2)
    ax.parent = g


def yeoul(g):
    """물안경을 올려 쓴 잠수부"""
    suit = mat('suit', '#2f7f86', 0.35, 'noise', '#17474e', 3, 0.15, coat=0.35)
    torso(g, suit, mat('suit2', '#1f4f68', 0.4, 'noise', '#112c3c', 3, 0.1, coat=0.3), '#1f4f68', boots=mat('rubber', '#22384a', 0.35, 'plain', coat=0.4))
    face(g, woman=True, brow='#24324f')
    long_hair(g, '#31508c', '#14223f', -0.55, 0.36)
    for s in (-1, 1):
        ball((s * 0.84, -0.2, HEAD - 0.25), (0.16, 0.2, 0.55), hair_mat('#31508c', '#14223f'), g, 0.05)
    band = mat('strap', '#d9a22c', 0.45, 'plain', coat=0.3)
    lathe([(0.97, HEAD + 0.45), (1.02, HEAD + 0.47), (0.98, HEAD + 0.62), (0.92, HEAD + 0.63)], band, (0, 0.05, 0), g, 40)
    for s in (-1, 1):
        rim = lathe([(0.24, 0), (0.33, 0), (0.33, 0.14), (0.24, 0.14), (0.24, 0)], brass(), (s * 0.36, -0.82, HEAD + 0.54), g, 28)
        rim.rotation_euler = (math.radians(68), 0, math.radians(s * 14))
        ball((s * 0.36, -0.84, HEAD + 0.56), (0.25, 0.08, 0.24), mat('lens', '#6fc0dc', 0.03, 'plain', coat=1, glow=0.25), g, rot=(-20, 0, s * 14))
    arm(g, 1, (1.1, -0.45, 1.7), suit)
    arm(g, -1, (-0.85, -0.3, 1.2), suit)
    steel = metal('#9fb6c8', '#4f6476')
    rod((1.18, -0.55, 0.05), (1.18, -0.55, 3.5), 0.055, steel, g)
    tube([(0.85, -0.55, 4.2), (0.85, -0.55, 3.75), (0.9, -0.55, 3.55), (1.18, -0.55, 3.5), (1.46, -0.55, 3.55), (1.51, -0.55, 3.75), (1.51, -0.55, 4.2)], 0.05, steel, g)
    for x in (0.85, 1.18, 1.51):
        rod((x, -0.55, 4.05 if x != 1.18 else 3.5), (x, -0.55, 4.45 if x != 1.18 else 4.6), 0.075 if x != 1.18 else 0.06, steel, g, 0.005)


def chorong(g):
    """잎사귀 두건에 반딧불 병을 든 약초꾼"""
    dress = cloth('#d9929c', '#8e4f5c')
    torso(g, dress, cloth('#f0e6d2', '#b0a486'), '#6b5146', long=0.35)
    face(g, woman=True, brow='#6b432a')
    hair = hair_mat('#9c6238', '#55311a')
    for x, r in ((-0.35, 24), (0.05, 0), (0.42, -26)):
        ball((x, -0.66, HEAD + 0.42), (0.3, 0.2, 0.16), hair, g, 0.05, rot=(0, r, 0))
    for s in (-1, 1):
        ball((s * 0.72, -0.34, HEAD - 0.15), (0.16, 0.24, 0.5), hair, g, 0.06)
    leaf = mat('leafcap', '#6f9f43', 0.6, 'wood', '#38591f', 3, 0.5, coat=0.15)
    shell((0, 0.08, HEAD + 0.06), (1.04, 1.0, 1.04), front_open(0.74, -0.9, 0.5), leaf, g, 0.06, 0.05)
    sheet([(0.0, 0.1, HEAD + 1.0), (0.45, -0.1, HEAD + 1.25), (1.0, 0.1, HEAD + 1.45), (0.55, 0.3, HEAD + 1.05)], leaf, g, 0.05)
    tube([(0, 0.1, HEAD + 1.0), (0.1, 0.1, HEAD + 1.3), (-0.05, 0.1, HEAD + 1.5)], 0.045, leaf, g)
    arm(g, 1, (1.0, -0.6, 1.5), dress)
    arm(g, -1, (-0.85, -0.3, 1.2), dress)
    at = (1.12, -0.85, 1.05)
    lathe([(0.3, 0), (0.36, 0.08), (0.36, 0.55), (0.24, 0.72), (0.24, 0.8)], mat('jarglass', '#cfeee6', 0.04, 'plain', through=0.72, coat=1), at, g, 32)
    lathe([(0.26, 0.78), (0.28, 0.95), (0.2, 0.97)], wood('#a9794c', '#5f3f26'), at, g, 24)
    for dx, dy, dz in ((-0.14, -0.1, 0.2), (0.12, -0.12, 0.35), (-0.04, -0.16, 0.52), (0.16, 0.0, 0.16)):
        ball((at[0] + dx, at[1] + dy, at[2] + dz), 0.065, mat('firefly', '#d9f26a', 0.4, 'plain', glow=9), g, detail=2)
    lamp(at[0], at[1] - 0.5, at[2] + 0.4, (0.8, 1, 0.4), 6, 0.2).parent = g
    box((0.5, 0.3, 0.5), (-0.62, -0.5, 0.85), leather('#8a6240', '#4a3120'), g, 0.06, (0, 0, -35))


def sora(g):
    """고둥 나팔을 든 나팔수"""
    coat = cloth('#e9e4d8', '#a8a493')
    navy = cloth('#3b6f86', '#1c3d4e')
    torso(g, coat, navy, '#3b5a78')
    face(g, woman=True, brow='#a05a24')
    hair = long_hair(g, '#d98a3c', '#84481a', -0.9, 0.3)
    for s in (-1, 1):
        ball((s * 0.9, 0.05, HEAD - 0.4), (0.24, 0.36, 0.62), hair, g, 0.08)
    # 세일러 모자와 깃
    shell((0, 0.04, HEAD + 0.5), (0.72, 0.68, 0.5), lambda x, y, z: z > 0.1, coat, g, 0.05)
    lathe([(0.76, HEAD + 0.5), (0.86, HEAD + 0.56), (0.9, HEAD + 0.78), (0.82, HEAD + 0.8), (0.76, HEAD + 0.5)], coat, (0, 0.04, 0), g, 40)
    lathe([(0.3, 2.2), (0.72, 2.02), (0.74, 2.08), (0.34, 2.36)], navy, (0, 0, 0), g, 40)
    for s in (-1, 1):
        sheet([(0, -0.62, 1.95), (s * 0.3, -0.66, 2.08), (s * 0.28, -0.68, 1.75)], cloth('#c8453c', '#7a2622'), g, 0.06)
    arm(g, 1, (0.85, -0.95, 1.85), coat)
    arm(g, -1, (-0.85, -0.35, 1.25), coat)
    conch(g, (1.05, -1.1, 1.95), 0.62, 25)


def conch(parent, at, size, turn):
    """고둥"""
    g = group(at, turn, parent, size)
    g.rotation_euler = (math.radians(0), math.radians(-35), math.radians(turn))
    m = mat('conch', '#eccdb0', 0.35, 'noise', '#b87a5c', 2.5, 0.25, coat=0.5)
    points, taper = [], []
    for i in range(46):
        t = i / 45
        a = t * math.tau * 3.4
        r = 0.62 * (1 - t) ** 1.2 + 0.02
        points.append((-0.3 + t * 2.0, math.cos(a) * r * 0.55, math.sin(a) * r * 0.55))
        taper.append(max(0.06, (1 - t) ** 1.1))
    tube(points, 0.5, m, g, taper)
    mouth = lathe([(0.2, 0), (0.75, 0.35), (0.85, 0.5), (0.72, 0.44), (0.15, 0.1)], mat('conchin', '#e5937c', 0.3, 'plain', coat=0.6), (-0.3, 0, 0), g, 36)
    mouth.rotation_euler = (0, math.radians(-90), 0)
    mouth.scale = (1, 1.3, 1)
    return g


def bau(g):
    """앞치마를 두르고 큰 망치를 든 대장장이"""
    coat = cloth('#a8563c', '#5c2a1c')
    torso(g, coat, cloth('#7d3b28'), '#463c44', broad=1.25)
    face(g, mouth='firm', brow='#1f1a22')
    hair = hair_mat('#2f2833', '#120e15')
    shell((0, 0.05, HEAD + 0.05), (0.94, 0.9, 0.95), lambda x, y, z: (y > 0.05 and z > -0.5) or z > 0.45, hair, g, 0.07, 0.14)
    lathe([(0.9, HEAD + 0.34), (0.98, HEAD + 0.36), (0.97, HEAD + 0.54), (0.88, HEAD + 0.56)], cloth('#d9a22c', '#8b6212'), (0, 0.02, 0), g, 40)
    ball((0, -0.55, HEAD - 0.72), (0.36, 0.26, 0.2), hair, g, 0.14, 4, freq=2.5)
    apron = leather('#6a4a36', '#2f1f18')
    shell((0, 0, 1.35), (0.82, 0.78, 1.0), lambda x, y, z: y < -0.45 and -0.75 < z < 0.62, apron, g, 0.05)
    arm(g, -1, (-1.1, -0.55, 1.55), skin(), broad=1.25, glove=leather())
    for s in (-1, 1):
        ball((s * 0.68, 0, 2.02), (0.34, 0.3, 0.3), coat, g)
    arm(g, 1, (1.1, -0.4, 1.35), skin(), broad=1.25, glove=leather())
    rod((-1.2, -0.65, 0.1), (-1.2, -0.65, 3.0), 0.085, wood(), g)
    box((1.25, 0.66, 0.66), (-1.2, -0.65, 2.75), metal('#7d8296', '#3a3d4c'), g, 0.09)
    for s in (-1, 1):
        box((0.1, 0.74, 0.74), (-1.2 + s * 0.42, -0.65, 2.71), brass(), g, 0.03)
    for k in range(4):
        ball((0.95 + rng.uniform(-0.2, 0.3), -0.75, 1.1 + rng.uniform(0, 0.5)), 0.035, mat('spark', '#ffb04a', 0.5, 'plain', glow=10), g, detail=1)


def danbi(g):
    """폭죽 통을 멘 폭죽 장인"""
    coat = cloth('#c8466a', '#6f2038')
    torso(g, coat, cloth('#f0c552', '#a07a1e'), '#4d3a5c')
    face(g, woman=True, brow='#3b2647', mouth='open')
    hair = long_hair(g, '#5a3b70', '#281735', -0.5, 0.34)
    for s in (-1, 1):
        ball((s * 0.66, 0.15, HEAD + 0.86), (0.4, 0.38, 0.38), hair, g, 0.1)
        lathe([(0.2, -0.05), (0.26, 0), (0.2, 0.06)], cloth('#f0c552', '#a07a1e'), (s * 0.52, 0.1, HEAD + 0.66), g, 20)
    for x, color in ((0.75, '#d24a4a'), (1.1, '#e0a92e'), (1.45, '#3f9a92')):
        rod((x, 0.45, 1.2), (x, 0.45, 2.7), 0.04, wood(), g)
        rod((x, 0.45, 2.5), (x, 0.45, 3.5), 0.15, mat('tube' + color, color, 0.5, 'cloth', None, 2, 0.1), g)
        rod((x, 0.45, 3.5), (x, 0.45, 3.95), 0.2, cloth('#f0e6d2', '#b0a486'), g, 0.01)
    arm(g, -1, (-1.05, -0.6, 1.95), coat)
    arm(g, 1, (0.85, -0.45, 1.3), coat)
    rod((-1.12, -0.75, 1.85), (-1.25, -0.85, 3.0), 0.035, wood(), g)
    glow = mat('sparkler', '#ffd66a', 0.4, 'plain', glow=10)
    c = Vector((-1.25, -0.85, 3.05))
    ball(c, 0.12, glow, g, detail=2)
    for k in range(16):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 0.5), rng.gauss(0, 1))).normalized()
        rod(c + d * 0.16, c + d * rng.uniform(0.35, 0.62), 0.016, glow, g, 0.004, 5)
    lamp(c.x, c.y - 0.5, c.z, (1, 0.75, 0.35), 10, 0.2).parent = g


def mir(g):
    """별이 달린 모자를 쓰고 별자리판을 든 별지기"""
    robe = cloth('#35488f', '#161f4a')
    gold = mat('goldtrim', '#d9a93f', 0.45, 'cloth', '#8a641c', 3, 0.2, metal=0.5)
    torso(g, robe, gold, long=0.6, belt=False)
    face(g, brow='#c9cbd9')
    silver = hair_mat('#d5d8e6', '#8c90a8')
    for s in (-1, 1):
        ball((s * 0.8, 0.0, HEAD - 0.35), (0.22, 0.4, 0.62), silver, g, 0.08)
    ball((0, 0.35, HEAD - 0.3), (0.85, 0.62, 0.8), silver, g, 0.05)
    lathe([(0.9, HEAD + 0.3), (1.55, HEAD + 0.22), (1.58, HEAD + 0.28), (0.95, HEAD + 0.46)], robe, (0, 0.02, 0), g, 48)
    lathe([(0.96, HEAD + 0.38), (1.0, HEAD + 0.42), (0.94, HEAD + 0.62), (0.9, HEAD + 0.62)], gold, (0, 0.02, 0), g, 40)
    tube([(0, 0.02, HEAD + 0.45), (0.0, 0.05, HEAD + 0.95), (0.15, 0.1, HEAD + 1.35), (0.55, 0.1, HEAD + 1.5)], 0.92, robe, g, [1, 0.66, 0.34, 0.03])
    star = mat('star', '#ffe08a', 0.4, 'plain', glow=3)
    for x, y, z in ((-0.35, -0.72, 0.78), (0.3, -0.6, 0.95), (0.05, -0.36, 1.3)):
        ball((x, y, HEAD + z), (0.07, 0.04, 0.07), star, g, detail=1)
    arm(g, 1, (1.0, -0.65, 1.6), robe)
    arm(g, -1, (-0.9, -0.3, 1.25), robe)
    d = group((1.15, -0.95, 1.6), 0, g)
    d.rotation_euler = (math.radians(74), 0, math.radians(-8))
    lathe([(0.0, 0), (0.7, 0), (0.72, 0.06), (0.62, 0.1), (0.0, 0.1)], gold, (0, 0, 0), d, 48)
    lathe([(0.0, 0.1), (0.6, 0.1), (0.6, 0.115), (0.0, 0.116)], mat('night', '#141d4a', 0.25, 'plain', coat=0.6), (0, 0, 0), d, 48)
    dots = [(-0.3, 0.2), (-0.05, -0.15), (0.2, 0.25), (0.35, -0.1), (-0.25, -0.3)]
    for x, y in dots:
        ball((x, y, 0.13), 0.055, star, d, detail=1)
    for a, b in zip(dots, dots[1:4]):
        rod((*a, 0.13), (*b, 0.13), 0.014, star, d, sides=5)


def hangyeol(g):
    """낡은 갑옷에 성문 모양 방패를 든 성문지기"""
    plate = metal('#8f9db4', '#48536a')
    coat = cloth('#2f6a73', '#163a42')
    torso(g, coat, cloth('#d9c48a', '#8a7340'), '#3d4656', boots=metal('#6d7a90', '#39425a'), long=0.3, broad=1.18)
    face(g, mouth='firm', brow='#8d919e')
    hair = hair_mat('#a9adb9', '#666b7c')
    ball((0, -0.5, HEAD - 0.66), (0.44, 0.34, 0.34), hair, g, 0.12, 4, freq=2.4)
    for s in (-1, 1):
        ball((s * 0.18, -0.84, HEAD - 0.34), (0.2, 0.09, 0.07), hair, g, 0.06, 3, rot=(0, s * 16, 0))
    # 투구와 볏
    shell((0, 0.04, HEAD + 0.1), (1.0, 0.95, 0.98), lambda x, y, z: z > 0.3 or (y > 0 and z > -0.5) or (abs(x) > 0.82 and z > -0.5), plate, g, 0.07)
    lathe([(0.95, HEAD + 0.34), (1.05, HEAD + 0.37), (1.03, HEAD + 0.52), (0.93, HEAD + 0.55)], brass(), (0, 0.02, 0), g, 40)
    plume = cloth('#c4543f', '#74281e')
    tube([(0, -0.35, HEAD + 1.0), (0, 0.05, HEAD + 1.38), (0, 0.55, HEAD + 1.25), (0, 0.95, HEAD + 0.7)], 0.2, plume, g, [0.5, 1.1, 1.0, 0.2])
    for s in (-1, 1):
        ball((s * 0.74, 0, 2.05), (0.4, 0.38, 0.32), plate, g)
    shell((0, 0, 1.62), (0.74, 0.72, 0.72), lambda x, y, z: z > -0.55 and y < 0.4, plate, g, 0.05)
    arm(g, -1, (-0.95, -0.72, 1.55), coat, broad=1.18, glove=plate)
    arm(g, 1, (1.1, -0.4, 1.5), coat, broad=1.18, glove=plate)
    # 성문 방패: 위가 둥근 나무 문에 쇠띠
    s = group((-1.02, -1.02, 1.3), 10, g)
    gate = wood('#8a5b3a', '#43291a')
    for k in range(5):
        x = (k - 2) * 0.33
        tall = 1.95 + 0.42 * math.cos(x * 1.5)
        box((0.31, 0.15, tall), (x, 0, -1.0), gate, s, 0.03)
    for z in (-0.72, 0.1, 0.78):
        box((1.72, 0.2, 0.15), (0, -0.01, z), metal('#5c6478', '#2c3242'), s, 0.03)
    for x in (-0.66, 0, 0.66):
        for z in (-0.64, 0.18, 0.86):
            ball((x, -0.13, z), 0.06, brass(), s, detail=2)
    # 창
    rod((1.2, -0.5, 0.05), (1.2, -0.5, 4.0), 0.06, wood('#9c6f47', '#53351f'), g)
    rod((1.2, -0.5, 3.95), (1.2, -0.5, 4.65), 0.2, metal('#c3cbd8', '#6b7488'), g, 0.01, 4)
    lathe([(0.07, 3.85), (0.15, 3.92), (0.07, 4.0)], brass(), (1.2, -0.5, 0), g, 16)


def gaon(g):
    """챙 넓은 모자에 갈고리 밧줄을 감은 보물 사냥꾼"""
    coat = leather('#8f6238', '#4a2e18')
    torso(g, coat, cloth('#dccfa8', '#978a62'), '#55604a', long=0.15)
    face(g, woman=True, brow='#2c1d18')
    hair = long_hair(g, '#33221f', '#130b0a', -0.6, 0.36)
    tube([(-0.62, 0.3, HEAD - 0.35), (-0.9, 0.1, HEAD - 0.95), (-0.72, -0.25, HEAD - 1.5)], 0.18, hair, g, [1, 1, 0.25])
    hat = cloth('#6a5b3c', '#372e1c')
    lathe([(0.92, HEAD + 0.38), (1.5, HEAD + 0.34), (1.56, HEAD + 0.42), (1.0, HEAD + 0.52)], hat, (0, 0.02, 0), g, 48)
    lathe([(0.96, HEAD + 0.44), (0.9, HEAD + 0.95), (0.55, HEAD + 1.16), (0, HEAD + 1.1)], hat, (0, 0.02, 0), g, 40)
    lathe([(0.96, HEAD + 0.5), (1.01, HEAD + 0.53), (0.97, HEAD + 0.7), (0.92, HEAD + 0.71)], cloth('#3fa39a', '#1d5a56'), (0, 0.02, 0), g, 40)
    lathe([(0.34, 2.2), (0.66, 2.12), (0.6, 2.42), (0.36, 2.5)], cloth('#3fa39a', '#1d5a56'), (0, 0, 0), g, 32)
    arm(g, 1, (1.1, -0.5, 1.85), coat, glove=leather('#4f3524', '#24170f'))
    arm(g, -1, (-0.9, -0.45, 1.3), coat, glove=leather('#4f3524', '#24170f'))
    rope = mat('rope', '#dcc48c', 0.95, 'cloth', '#8a7146', 5, 0.3)
    for k in range(4):
        ring = lathe([(0.4, -0.05), (0.47, 0), (0.4, 0.05), (0.33, 0), (0.4, -0.05)], rope, (-1.05 + k * 0.03, -0.72 - k * 0.07, 1.1), g, 28)
        ring.rotation_euler = (math.radians(82), 0, math.radians(8 * k))
    # 세 갈래 갈고리
    steel = metal('#b6bfcd', '#566074')
    at = Vector((1.25, -0.62, 3.15))
    tube([(1.12, -0.55, 1.5), (1.2, -0.58, 2.1), (1.25, -0.62, 2.7)], 0.05, rope, g)
    rod(at - Vector((0, 0, 0.5)), at + Vector((0, 0, 0.45)), 0.08, steel, g)
    for a in (-90, 30, 150):
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)) * 0.6, 0))
        tube([at + Vector((0, 0, 0.4)), at + d * 0.45 + Vector((0, 0, 0.7)), at + d * 0.78 + Vector((0, 0, 0.35)), at + d * 0.8 + Vector((0, 0, -0.1))], 0.08, steel, g, [1, 1, 0.9, 0.1])
    ball((0.45, -0.66, 1.3), (0.16, 0.1, 0.2), leather('#5b3c27', '#2a1a10'), g)


def saeron(g):
    """외알 안경을 쓰고 큰 회중시계를 든 시계공"""
    coat = cloth('#7a5a94', '#3c2a50')
    torso(g, coat, brass(), '#3f3a4c', long=0.35)
    face(g, brow='#8a5a30')
    hair = hair_mat('#c58a4a', '#6f4620')
    shell((0, 0.05, HEAD + 0.05), (0.95, 0.91, 0.94), lambda x, y, z: (y > -0.05 and z > -0.55) or z > 0.5, hair, g, 0.08, 0.2)
    for x, r in ((-0.4, 30), (-0.1, 8), (0.22, -18), (0.5, -36)):
        ball((x, -0.6, HEAD + 0.56), (0.27, 0.22, 0.2), hair, g, 0.08, rot=(0, r, 0))
    # 챙 모자 대신 머리에 올린 확대경
    lathe([(0.95, HEAD + 0.52), (1.0, HEAD + 0.55), (0.95, HEAD + 0.68), (0.9, HEAD + 0.68)], leather('#5b3c27', '#2a1a10'), (0, 0.04, 0), g, 40)
    for s, r in ((-1, 0.2), (1, 0.27)):
        rim = lathe([(r - 0.05, 0), (r + 0.05, 0), (r + 0.05, 0.2), (r - 0.05, 0.2), (r - 0.05, 0)], brass(), (s * 0.34, -0.84, HEAD + 0.66), g, 28)
        rim.rotation_euler = (math.radians(66), 0, math.radians(s * 14))
        ball((s * 0.34, -0.88, HEAD + 0.69), (r, 0.07, r), mat('lens', '#8fe0c8', 0.03, 'plain', coat=1, glow=0.4), g, rot=(-22, 0, s * 14))
    shell((0, 0, 1.5), (0.68, 0.66, 0.9), lambda x, y, z: y < -0.5 and -0.6 < z < 0.6, cloth('#e6d9b8', '#a5946a'), g, 0.04)
    arm(g, 1, (1.0, -0.7, 1.6), coat)
    arm(g, -1, (-0.95, -0.4, 1.4), coat)
    # 회중시계
    d = group((1.16, -1.0, 1.72), 0, g)
    d.rotation_euler = (math.radians(80), 0, math.radians(-8))
    lathe([(0, -0.1), (0.66, -0.1), (0.76, 0), (0.74, 0.12), (0.62, 0.15), (0.6, 0.08), (0, 0.08)], brass(), (0, 0, 0), d, 48)
    lathe([(0, 0.09), (0.6, 0.09), (0.6, 0.1), (0, 0.1)], mat('dial', '#fbf3dc', 0.5, 'plain', glow=0.25), (0, 0, 0), d, 48)
    ink = mat('ink', '#2c2436', 0.5, 'plain')
    for k in range(12):
        a = k / 12 * math.tau
        box((0.04, 0.12, 0.02), (math.cos(a) * 0.49, math.sin(a) * 0.49, 0.1), ink, d, 0, (0, 0, math.degrees(a) + 90))
    rod((0, 0, 0.13), (0.0, 0.42, 0.13), 0.03, ink, d)
    rod((0, 0, 0.13), (0.26, 0.1, 0.13), 0.035, ink, d)
    lathe([(0.1, -0.06), (0.16, 0), (0.1, 0.06)], brass(), (0, 0.84, 0), d, 20)
    # 태엽 열쇠 지팡이
    rod((-1.05, -0.5, 0.05), (-1.05, -0.5, 2.6), 0.055, wood('#6d4a34', '#33211a'), g)
    for s in (-1, 1):
        ring = lathe([(0.13, -0.06), (0.25, -0.06), (0.25, 0.06), (0.13, 0.06), (0.13, -0.06)], brass(), (-1.05 + s * 0.25, -0.5, 2.85), g, 28)
        ring.rotation_euler = (math.radians(90), 0, 0)
    ball((-1.05, -0.5, 2.7), 0.13, brass(), g, detail=3)


HEROES = dict(haram=haram, maru=maru, nari=nari, dodam=dodam, yeoul=yeoul, chorong=chorong, sora=sora, bau=bau, danbi=danbi, mir=mir, hangyeol=hangyeol, gaon=gaon, saeron=saeron)

FOLK_LOOK = [
    ('#a8433c', '#d9a86c', '#4f4136'), ('#3f6c96', '#d8ccb4', '#4a4450'), ('#c8962e', '#4f8a78', '#57463a'),
    ('#4f7d54', '#b87a78', '#3f4a5c'), ('#6d5f9c', '#cfa94c', '#4d4038'), ('#b0683a', '#6f9ab8', '#45404e'),
]


def folk(kind, sick):
    hat, coat, legs = FOLK_LOOK[kind]
    g = group((0, 0, 0), 12 if kind % 2 else -12, None, 0.5)
    c = cloth(coat)
    torso(g, c, cloth(hat), legs, broad=1.05 if kind % 2 else 0.95, long=0.3 if kind in (1, 4) else 0)
    face(g, sick, woman=kind % 2 == 1)
    hair = hair_mat(('#5d4030', '#8a5632', '#2f2833')[kind % 3], '#241610')
    shell((0, 0.06, HEAD + 0.03), (0.95, 0.9, 0.95), lambda x, y, z: (y > 0 and z > (-0.85 if kind % 2 else -0.35)) or z > 0.42, hair, g, 0.06, 0.1)
    if kind % 3 == 0:
        beanie(g, cloth(hat), cloth('#e4dac2', '#a29678'), cloth('#e4dac2', '#a29678'))
    elif kind % 3 == 1:
        straw = mat('straw', '#d6b46a', 0.9, 'wood', '#8f6f34', 8, 0.5)
        lathe([(0.5, HEAD + 0.95), (0.86, HEAD + 0.85), (0.92, HEAD + 0.42), (1.55, HEAD + 0.3), (1.56, HEAD + 0.34), (0.96, HEAD + 0.5)], straw, (0, 0.02, 0), g, 40)
        lathe([(0.9, HEAD + 0.46), (0.97, HEAD + 0.48), (0.94, HEAD + 0.64), (0.88, HEAD + 0.64)], cloth(hat), (0, 0.02, 0), g, 40)
    else:
        shell((0, 0.05, HEAD + 0.08), (1.02, 0.97, 1.0), front_open(0.7, -0.9, 0.45), cloth(hat), g, 0.06)
    arm(g, 1, (0.95, -0.3, 1.2), c)
    arm(g, -1, (-0.95, -0.3, 1.2), c)
    if sick:
        lathe([(0.35, 2.15), (0.6, 2.2), (0.62, 2.45), (0.4, 2.55)], cloth('#8a8f6a', '#4c5038'), (0, 0, 0), g, 32)


def bake(name, tier, folder, density=6, samples=96):
    seed(name)
    if name in HEROES:
        studio(HERO)
        HEROES[name](group((0, 0, 0), -8))
        render(f'{folder}/hero-{name}.png', HERO[0], HERO[1], density, samples)
        return
    studio(FOLK, 24)
    folk(tier, name == 'sick')
    render(f'{folder}/{name}-{tier}.png', FOLK[0], FOLK[1], density + 2, samples)
