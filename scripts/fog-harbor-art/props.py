"""집과 나무처럼 여러 곳에 쓰는 물건"""
import math

from mathutils import Matrix, Vector

from kit import ball, box, boxes, group, hexc, lamp, lathe, mat, mesh, rng, rock, rod, sheet, tube


def wood(color='#8a5f3e', dark='#4a2f1e', **more):
    return mat('wood', color, 0.72, 'wood', dark, scale=4, bump=0.5, vary=0.16, **more)


def timber():
    return mat('timber', '#6a4630', 0.75, 'wood', '#38241a', scale=5, bump=0.6, vary=0.15)


def stone(color='#8f8f9c', dark='#55556a'):
    return mat('stone', color, 0.88, 'stone', dark, scale=3.2, bump=0.7, vary=0.22)


def window_glow():
    return mat('pane', '#ffb04a', 0.4, 'plain', glow=5)


GLASS = ('#9fc4d8', 0.08)


def shingles(a, b, c, d, material, parent, row=0.34, wide=0.36, thick=0.07):
    """지붕 한 면: a-b가 처마, d-c가 용마루. 널을 줄지어 겹쳐 얹는다."""
    a, b, c, d = (Vector(p) for p in (a, b, c, d))
    along = (b - a)
    up = ((d + c) - (a + b)) / 2
    normal = along.cross(up).normalized()
    if normal.z < 0:
        normal = -normal
    x = along.normalized()
    y = up.normalized()
    turn = Matrix((x, y, normal)).transposed()
    tilt = turn @ Matrix.Rotation(math.radians(-6), 3, 'X')
    rows = max(2, round(up.length / row))
    step = up.length / rows
    items = []
    for r in range(rows):
        t = (r + 0.5) / rows
        left, right = a.lerp(d, t), b.lerp(c, t)
        length = (right - left).length
        count = max(2, round(length / wide))
        w = length / count
        for i in range(-1 if r % 2 else 0, count):
            lo = max(0, (i + (0.5 if r % 2 else 0)) * w)
            hi = min(length, lo + w if i >= 0 or not r % 2 else 0.5 * w)
            if hi - lo < 0.06:
                continue
            mid = left + x * ((lo + hi) / 2) + normal * (thick * 0.9 + rng.uniform(0, 0.02)) + y * rng.uniform(-0.03, 0.02)
            items.append(((hi - lo - 0.025, step * 1.35, thick), mid, tilt @ Matrix.Rotation(rng.uniform(-0.025, 0.025), 3, 'Z')))
    return boxes(items, material, parent, bevel=0.018)


def gable(parent, at, w, d, h, roof, wall, tiles, yaw=0, eave=0.28, frame=True, base=0.3, door=None, windows=(), chimney=None,
          planks=False, masonry=None, beam=None):
    """박공집. 앞면(-y)이 박공이고 (w, d, h)가 벽, roof가 지붕 높이다. windows: (면, 가로 자리, 높이)"""
    g = group(at, yaw, parent)
    beam = beam or timber()
    hw, hd = w / 2, d / 2
    # 벽
    verts = [(-hw, -hd, 0), (hw, -hd, 0), (hw, -hd, h), (0, -hd, h + roof), (-hw, -hd, h),
             (-hw, hd, 0), (hw, hd, 0), (hw, hd, h), (0, hd, h + roof), (-hw, hd, h)]
    faces = [(0, 1, 2, 3, 4), (6, 5, 9, 8, 7), (1, 6, 7, 2), (5, 0, 4, 9), (2, 7, 8, 3), (9, 4, 3, 8)]
    mesh('walls', verts, faces, wall).parent = g
    if planks:
        # 벽에 두른 널
        items = []
        z = 0.1
        while z < h:
            for side in (-1, 1):
                items.append(((w + 0.06, 0.06, 0.2), (0, side * (hd + 0.02), z + 0.1), Matrix.Rotation(math.radians(6 * side), 3, 'X')))
                items.append(((0.06, d + 0.06, 0.2), (side * (hw + 0.02), 0, z + 0.1), Matrix.Rotation(math.radians(-6 * side), 3, 'Y')))
            z += 0.21
        while z < h + roof - 0.15:
            span = w * (h + roof - z) / roof
            items.append(((span, 0.06, 0.2), (0, -hd - 0.02, z + 0.1), Matrix.Rotation(math.radians(-6), 3, 'X')))
            z += 0.21
        boxes(items, wall, g, 0.01)
    if masonry:
        # 돌을 쌓은 벽. 줄마다 반 칸씩 어긋난다.
        items, z, row = [], 0.0, 0
        while z < h + roof - 0.2:
            tall = 0.3
            for along_x in (True, False):
                half, far = (hw, hd) if along_x else (hd, hw)
                if z >= h:
                    if not along_x:
                        continue
                    half = hw * (h + roof - z - 0.15) / roof
                u = -half - (0.2 if row % 2 else 0)
                while u < half - 0.05:
                    b = rng.uniform(0.42, 0.66)
                    lo, hi = max(u, -half), min(u + b, half)
                    if hi - lo > 0.08:
                        for s in (-1, 1):
                            at2 = ((lo + hi) / 2, s * (far + rng.uniform(0, 0.03)), z + tall / 2)
                            size = (hi - lo - 0.03, 0.12, tall - 0.03)
                            items.append((size, at2, None) if along_x else ((size[1], size[0], size[2]), (at2[1], at2[0], at2[2]), None))
                    u += b
            z += tall
            row += 1
        boxes(items, masonry, g, 0.035)
    if base:
        items = []
        for side in (-1, 1):
            x = -hw - 0.05
            while x < hw:
                b = rng.uniform(0.28, 0.5)
                items.append(((b - 0.03, 0.2, base * rng.uniform(0.8, 1.1)), (min(x + b / 2, hw), side * (hd + 0.03), base / 2), None))
                x += b
            y = -hd - 0.05
            while y < hd:
                b = rng.uniform(0.28, 0.5)
                items.append(((0.2, b - 0.03, base * rng.uniform(0.8, 1.1)), (side * (hw + 0.03), min(y + b / 2, hd), base / 2), None))
                y += b
        boxes(items, stone(), g, 0.05)
    if frame:
        t = 0.15
        items = []
        for x in (-1, 1):
            for y in (-1, 1):
                items.append(((t, t, h), (x * hw, y * hd, h / 2), None))
        for y in (-1, 1):
            items.append(((w + t, t, t), (0, y * hd, h), None))
        for x in (-1, 1):
            items.append(((t, d + t, t), (x * hw, 0, h), None))
        # 박공의 가새
        items.append(((t * 0.9, t * 0.7, roof), (0, -hd - 0.02, h + roof / 2 - 0.1), None))
        for s in (-1, 1):
            items.append(((t * 0.8, t * 0.6, w * 0.36), (s * w * 0.2, -hd - 0.02, h + roof * 0.27), Matrix.Rotation(s * -0.75, 3, 'Y')))
        boxes(items, beam, g, 0.02)
    # 지붕
    slope = roof / hw
    ex = hw + eave
    low = h - slope * eave
    y0, y1 = -hd - eave, hd + eave
    top = h + roof
    shingles((-ex, y0, low), (-ex, y1, low), (0, y1, top), (0, y0, top), tiles, g)
    shingles((ex, y1, low), (ex, y0, low), (0, y0, top), (0, y1, top), tiles, g)
    boxes([((0.2, y1 - y0 + 0.1, 0.13), (0, 0, top + 0.1), None)], beam, g, 0.04)
    # 박공널
    length = math.hypot(ex, top - low)
    angle = math.atan2(top - low, ex)
    for s in (-1, 1):
        boxes([((length, 0.09, 0.2), (s * ex / 2, y, (low + top) / 2), Matrix.Rotation(s * angle, 3, 'Y')) for y in (y0, y1)], beam, g, 0.02)
    if door is not None:
        dx, dw, dh = door
        boxes([((dw / 3 - 0.02, 0.1, dh), (dx + (i - 1) * dw / 3, -hd - 0.06, dh / 2 + 0.05), None) for i in range(3)], wood('#7a4a2c', '#3d2415'), g)
        boxes([((0.12, 0.16, dh + 0.1), (dx + s * (dw / 2 + 0.06), -hd - 0.06, dh / 2 + 0.05), None) for s in (-1, 1)]
              + [((dw + 0.36, 0.2, 0.14), (dx, -hd - 0.07, dh + 0.14), None)], beam, g, 0.02)
        ball((dx + dw * 0.3, -hd - 0.14, dh * 0.5), 0.05, mat('brass', '#d9a441', 0.3, 'plain', metal=1), g, detail=1)
        box((dw + 0.5, 0.45, 0.12), (dx, -hd - 0.3, 0), stone(), g, 0.04)
    for face, u, z in windows:
        window(g, face, u, z, hw, hd, beam)
    if chimney:
        cx, cy, ch = chimney
        items = []
        z = h
        while z < top + ch:
            for s in (-1, 1):
                items.append(((rng.uniform(0.2, 0.26), 0.44, 0.15), (cx + s * 0.11, cy, z), None))
            z += 0.16
        items.append(((0.58, 0.58, 0.12), (cx, cy, z), None))
        boxes(items, mat('brick', '#a86a50', 0.9, 'stone', '#66392c', 4, 0.6, vary=0.25), g, 0.025)
    return g


def window(parent, face, u, z, hw, hd, beam, size=(0.46, 0.56)):
    """불 켜진 창. face: 'front'(-y), 'left', 'right'"""
    wide, tall = size
    g = group({'front': (u, -hd - 0.02, z), 'left': (-hw - 0.02, u, z), 'right': (hw + 0.02, u, z)}[face],
              {'front': 0, 'left': -90, 'right': 90}[face], parent)
    box((wide, 0.05, tall), (0, 0, -tall / 2), window_glow(), g, 0)
    t = 0.075
    boxes([((t, 0.12, tall + 0.1), (s * wide / 2, -0.02, 0), None) for s in (-1, 1)]
          + [((wide + 0.16, 0.14, t), (0, -0.02, s * tall / 2), None) for s in (-1, 1)]
          + [((0.04, 0.09, tall), (0, -0.02, 0), None), ((wide, 0.09, 0.04), (0, -0.02, 0.05), None)], beam, g, 0.012)
    return g


def tree(at, size, parent=None, kind='pine', tone=0):
    """나무. size는 높이"""
    g = group(at, rng.uniform(0, 360), parent)
    if kind == 'pine':
        rod((0, 0, 0), (0, 0, size * 0.5), size * 0.045, timber(), g, size * 0.03)
        leaf = mat(f'pine{tone}', ('#4f7a4a', '#3f6b4c', '#5f8648')[tone % 3], 0.9, 'noise', '#1c3826', 5, 0.5, vary=0.35)
        items, tiers = [], 7
        for k in range(tiers):
            t = k / (tiers - 1)
            z = size * (0.2 + 0.72 * t)
            r = size * 0.27 * (1 - t) + size * 0.03
            count = int(16 - 8 * t)
            for i in range(count):
                a = (i + rng.uniform(-0.3, 0.3) + k * 0.5) / count * math.tau
                long = r * rng.uniform(0.85, 1.2)
                turn = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(math.radians(28 + rng.uniform(-8, 8)), 3, 'Y')
                items.append((long, turn, z, a))
        needles(items, size, leaf, g)
    else:
        rod((0, 0, 0), (0, 0, size * 0.55), size * 0.06, timber(), g, size * 0.035)
        leaf = mat(f'leaf{tone}', ('#6f9a4a', '#82a552', '#5b8c50')[tone % 3], 0.85, 'noise', '#2c4d25', 6, 0.4, vary=0.35)
        foliage((0, 0, size * 0.68), size * 0.33, leaf, g, 420)
    return g


def needles(items, size, material, parent):
    """소나무의 처진 가지: 끝이 뾰족한 넙적한 조각"""
    verts, faces, tones = [], [], []
    for long, turn, z, _ in items:
        w = size * 0.075
        s = len(verts)
        for p in ((0, 0, 0.05 * size), (long * 0.55, -w, 0), (long, 0, -0.01 * size), (long * 0.55, w, 0), (long * 0.5, 0, 0.045 * size), (long * 0.5, 0, -0.03 * size)):
            verts.append(turn @ Vector(p) + Vector((0, 0, z)))
        faces += [(s, s + 1, s + 4), (s + 1, s + 2, s + 4), (s + 2, s + 3, s + 4), (s + 3, s, s + 4), (s, s + 5, s + 1), (s + 1, s + 5, s + 2), (s + 2, s + 5, s + 3), (s + 3, s + 5, s)]
        tones += [rng.random()] * 8
    mesh('needles', verts, faces, material, tones=tones).parent = parent


def foliage(at, radius, material, parent, count=300, squash=0.85, leaf=0.16):
    """잎 조각이 모인 둥근 덤불"""
    verts, faces, tones = [], [], []
    at = Vector(at)
    lumps = [Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.8))).normalized() * radius * 0.42 for _ in range(7)]
    for _ in range(count):
        n = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.2, 1))).normalized()
        lump = rng.choice(lumps)
        c = lump + n * radius * rng.uniform(0.5, 0.68)
        c.z *= squash
        face = (n + Vector((rng.gauss(0, 0.4), rng.gauss(0, 0.4), rng.gauss(0, 0.4)))).normalized()
        u = face.orthogonal().normalized()
        u.rotate(Matrix.Rotation(rng.uniform(0, 6.3), 3, face))
        v = face.cross(u)
        size = radius * leaf * 2 * rng.uniform(0.7, 1.3)
        s = len(verts)
        verts += [at + c - u * size * 0.5, at + c - v * size * 0.3 + face * size * 0.08, at + c + u * size * 0.55, at + c + v * size * 0.3 + face * size * 0.08]
        faces.append((s, s + 1, s + 2, s + 3))
        tones.append(rng.random())
    mesh('foliage', verts, faces, material, tones=tones).parent = parent
    core = mat('core', '#26401f', 0.95, 'plain')
    for lump in lumps:
        ball(at + Vector((lump.x, lump.y, lump.z * squash)), (radius * 0.5, radius * 0.5, radius * 0.5 * squash), core, parent, 0.1, 2)


def barrel(at, r, h, parent=None, lying=None):
    g = group(at, 0, parent)
    items = []
    for i in range(12):
        a = i / 12 * math.tau
        items.append(((0.1 * r / 0.2, r * 0.5, h), (math.cos(a) * r * 0.9, math.sin(a) * r * 0.9, h / 2), Matrix.Rotation(a, 3, 'Z')))
    boxes(items, wood('#9a6a42', '#55351f'), g, 0.02)
    band = mat('iron', '#5a5a66', 0.4, 'noise', '#33333d', 6, 0.2, metal=0.9)
    for z in (0.18, 0.82):
        lathe([(r * 1.04, h * z - 0.035), (r * 1.09, h * z - 0.03), (r * 1.09, h * z + 0.03), (r * 1.04, h * z + 0.035)], band, (0, 0, 0), g, 24)
    lathe([(r * 0.9, h - 0.05), (r * 0.9, h - 0.03)], wood(), (0, 0, 0), g, 24)
    if lying is not None:
        g.rotation_euler = (math.radians(90), 0, math.radians(lying))
    return g


def crate(at, size, parent=None, yaw=0):
    g = group(at, yaw, parent)
    s = size
    box((s * 0.9, s * 0.9, s * 0.9), (0, 0, s * 0.05), wood('#a5764a', '#5f3f26'), g, 0.01)
    t = s * 0.13
    edges = []
    for a in (-1, 1):
        for b in (-1, 1):
            edges += [((t, t, s), (a * (s - t) / 2, b * (s - t) / 2, s / 2), None),
                      ((s, t, t), (0, a * (s - t) / 2, s / 2 + b * (s - t) / 2), None),
                      ((t, s, t), (a * (s - t) / 2, 0, s / 2 + b * (s - t) / 2), None)]
    for face in (-1, 1):
        edges.append(((s * 1.1, t * 0.7, t * 0.8), (0, face * (s - t * 0.8) / 2, s / 2), Matrix.Rotation(0.78, 3, 'Y')))
        edges.append(((t * 0.7, s * 1.1, t * 0.8), (face * (s - t * 0.8) / 2, 0, s / 2), Matrix.Rotation(0.78, 3, 'X')))
    boxes(edges, wood('#c08f5c', '#7a5433'), g, 0.012)
    return g


def log(a, b, r, parent=None):
    a, b = Vector(a), Vector(b)
    rod(a, b, r, mat('bark', '#6b4a33', 0.95, 'wood', '#2f2018', 7, 0.9), parent, sides=14)
    axis = (b - a).normalized()
    for end, s in ((a, -1), (b, 1)):
        rod(end, end + axis * s * 0.012, r * 0.88, mat('cut', '#e0b57c', 0.8, 'noise', '#a87444', 9, 0.1), parent, sides=14)


def lantern_post(at, parent=None, h=1.5, power=14):
    g = group(at, 0, parent)
    box((0.3, 0.3, 0.15), (0, 0, 0), stone(), g, 0.04)
    rod((0, 0, 0), (0, 0, h), 0.05, timber(), g)
    rod((0, 0, h), (0.3, 0, h + 0.04), 0.035, timber(), g)
    hang_lamp((0.3, 0, h - 0.12), g, power)
    return g


def hang_lamp(at, parent, power=12, size=1.0):
    g = group(at, 0, parent, size)
    iron = mat('iron', '#4a4450', 0.45, 'plain', metal=0.9)
    lathe([(0.02, 0.1), (0.11, 0.03), (0.11, 0.0)], iron, (0, 0, 0), g, 8, False)
    lathe([(0.075, -0.2), (0.085, 0.0)], mat('flame', '#ffb84d', 0.5, 'plain', glow=14), (0, 0, 0), g, 8, False)
    lathe([(0.1, -0.24), (0.1, -0.2)], iron, (0, 0, 0), g, 8, False)
    if power:
        lamp(at[0], at[1] - 0.25, at[2] - 0.1, power=power, size=0.1).parent = parent
    return g


def flag(at, parent, h=1.3, color='#d8a03a'):
    x, y, z = at
    rod(at, (x, y, z + h), 0.035, timber(), parent)
    cloth = mat('flag', color, 0.8, 'cloth', sheen=0.3)
    n = 8
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        wave = math.sin(t * 5) * 0.08 * t
        tall = 0.24 * (1 - t * 0.75)
        verts += [(x + t * 0.9, y + wave, z + h - 0.24 + tall - 0.04 * t), (x + t * 0.9, y + wave, z + h - 0.24 - tall - 0.04 * t)]
    for i in range(n):
        faces.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
    ob = mesh('flag', verts, faces, cloth, smooth=True)
    ob.parent = parent


def grass(at, parent, count=8, size=0.22, spread=0.2, color='#7fa04e'):
    """풀 한 포기"""
    m = mat('blade', color, 0.9, 'noise', '#3f5f2c', 3, 0, vary=0.3)
    verts, faces, tones = [], [], []
    at = Vector(at)
    for _ in range(count):
        a = rng.uniform(0, 6.3)
        p = at + Vector((rng.gauss(0, spread), rng.gauss(0, spread), 0))
        side = Vector((math.cos(a), math.sin(a), 0)) * size * 0.1
        tip = p + Vector((rng.gauss(0, 0.35), rng.gauss(0, 0.35), 1)) * size * rng.uniform(0.7, 1.3)
        s = len(verts)
        verts += [p - side, p + side, tip]
        faces.append((s, s + 1, s + 2))
        tones.append(rng.random())
    mesh('grass', verts, faces, m, tones=tones).parent = parent


def flowers(at, parent, color='#e88aa0', count=5, spread=0.25):
    m = mat('petal', color, 0.7, 'plain')
    for _ in range(count):
        x, y = at[0] + rng.gauss(0, spread), at[1] + rng.gauss(0, spread)
        ball((x, y, at[2] + 0.2), (0.07, 0.07, 0.045), m, parent, detail=1)
    grass(at, parent, count * 3, 0.24, spread)


def fish_body(at, size, parent, turn=(0, 0, 0), color='#7fa6bd'):
    g = group(at, 0, parent)
    g.rotation_euler = tuple(math.radians(r) for r in turn)
    skin = mat('fish', color, 0.28, 'noise', '#3c5c74', 8, 0.15, coat=0.6)
    ball((0, 0, 0), (size, size * 0.2, size * 0.42), skin, g, detail=2)
    sheet([(size * 0.8, 0, 0), (size * 1.5, 0, size * 0.42), (size * 1.3, 0, 0), (size * 1.5, 0, -size * 0.42)], skin, g, size * 0.06)
    return g


def hull(at, long, wide, tall, parent, yaw=0, color='#8a5a38'):
    """나룻배의 몸통. 앞뒤가 뾰족하고 안이 비었다."""
    g = group(at, yaw, parent)
    n, m = 18, 8
    for inner, material in ((0, mat('hull', color, 0.6, 'wood', '#442818', 4, 0.5)), (1, mat('deck', '#b58a5c', 0.8, 'wood', '#6d4a2e', 4, 0.5))):
        verts, faces = [], []
        for i in range(n + 1):
            t = i / n * 2 - 1
            half = wide / 2 * (1 - abs(t) ** 2.6) * (0.9 if inner else 1)
            rise = 0.35 * tall * t * t
            for j in range(m + 1):
                a = j / m * math.pi
                depth = tall * (1 - 0.15 * abs(t)) * (0.55 if inner else 1)
                verts.append((t * long / 2 * (0.96 if inner else 1), -math.cos(a) * half, rise + tall - math.sin(a) ** 0.7 * depth))
        for i in range(n):
            for j in range(m):
                a = i * (m + 1) + j
                faces.append((a, a + 1, a + m + 2, a + m + 1))
        ob = mesh('hull', verts, faces, material, smooth=True)
        ob.parent = g
    for s in (-1, 1):
        tube([(t * long / 2, s * wide / 2 * (1 - abs(t) ** 2.6), tall + 0.35 * tall * t * t) for t in (-1, -0.8, -0.5, -0.2, 0.2, 0.5, 0.8, 1)], 0.05, timber(), g)
    for x in (-0.22, 0.2):
        box((0.22, wide * 0.92, 0.06), (x * long, 0, tall * 0.72), wood(), g)
    return g


def sail(at, parent, tall, wide, color='#efe3cc', stripe=None, yaw=0):
    """바람을 머금은 세모 돛"""
    g = group(at, yaw, parent)
    n = 10
    for part, c in ((0, color), (1, stripe)):
        if c is None:
            continue
        verts, faces = [], []
        for i in range(n + 1):
            t = i / n
            lo, hi = (0, 1) if part == 0 else (0.36, 0.6)
            for j in range(7):
                u = lo + (hi - lo) * j / 6
                w = wide * (1 - t)
                verts.append((w * u, -math.sin(u * math.pi) * math.sin(t * math.pi) * wide * 0.28 - (0.02 * part), t * tall))
        for i in range(n):
            for j in range(6):
                a = i * 7 + j
                faces.append((a, a + 1, a + 8, a + 7))
        mesh('sail', verts, faces, mat('sail' + c, c, 0.9, 'cloth', None, 2, 0.1, sheen=0.2), smooth=True).parent = g
    return g


def fence(a, b, parent, h=0.55):
    a, b = Vector(a), Vector(b)
    count = max(2, round((b - a).length / 0.55))
    items = []
    axis = (b - a).normalized()
    turn = axis.to_track_quat('X', 'Z').to_matrix()
    for i in range(count + 1):
        p = a.lerp(b, i / count)
        items.append(((0.1, 0.1, h * rng.uniform(0.95, 1.1)), p + Vector((0, 0, h / 2)), Matrix.Rotation(rng.uniform(-0.05, 0.05), 3, 'Y')))
    for z in (0.35, 0.75):
        items.append((((b - a).length, 0.05, 0.08), (a + b) / 2 + Vector((0, 0, h * z)), turn))
    boxes(items, wood('#a07a54', '#5e4029'), parent, 0.01)


def jar(at, size, parent, color='#b96f42'):
    clay = mat('clay', color, 0.5, 'noise', '#6e3a22', 2.5, 0.2, coat=0.3)
    s = size
    return lathe([(0.26 * s, 0), (0.44 * s, 0.25 * s), (0.5 * s, 0.55 * s), (0.4 * s, 0.85 * s), (0.24 * s, 1.0 * s), (0.22 * s, 1.08 * s), (0.3 * s, 1.16 * s), (0.2 * s, 1.15 * s), (0.18 * s, 1.0 * s)], clay, at, parent, 32)


def flame(at, wide, tall, parent=None):
    """일렁이는 불꽃: 바깥은 주황, 속은 노랑"""
    for color, scale, glow in (('#ea5a02', 1.0, 1.3), ('#f5a306', 0.68, 1.8), ('#ffe36e', 0.36, 2.4)):
        m = mat('fire' + color, color, 0.5, 'plain', glow=glow)
        for k, (dx, lean, size) in enumerate(((0, 0.1, 1.0), (-0.5, -0.3, 0.62), (0.5, 0.35, 0.68))):
            w, h = wide * scale * size, tall * scale * size
            x, y, z = at[0] + dx * wide * 0.8, at[1] - 0.12 * (1 - scale), at[2]
            tube([(x, y, z), (x + lean * w * 0.3, y, z + h * 0.3), (x - lean * w * 0.6, y, z + h * 0.65), (x + lean * w, y, z + h)], w * 0.62, m, parent, [0.7, 1.0, 0.55, 0.02])
