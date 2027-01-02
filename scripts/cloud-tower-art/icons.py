"""작은 그림: 갈림길, 보물, 유물, 강화, 물약, 상태, 카드 갈래, 그 밖의 표시. 모두 가운데(원점)에 놓고 앞(-y)을 본다.

한 칸은 24 논리 픽셀이고 모형은 반지름 1.1쯤 안에 든다. 작게 보여도 알아보게 모양을 굵고 또렷하게 만든다.
"""
import math

from ct import *  # noqa: F401,F403
from ct import fur, gloss, heart_mesh, plain, puff, shell, star_mesh, studio, eyes, cheeks, smile
from kit import ball, box, group, lathe, mat, render, rng, rod, seed, tube, sheet

SIZE = (24, 24)

# ───────── 재질 ─────────


def gold():
    return plain('gold', '#f5c451', 0.3, metal=0.85)


def steel():
    return plain('steel', '#dfe6f0', 0.2, metal=0.9)


def wood():
    return mat('wood', '#a0683e', 0.6, 'wood', '#5e3a20', 5, 0.25)


def candy(color, dark=None):
    return gloss('candy' + color, color, dark, 0.2, 0.9)


# ───────── 부품 ─────────


def star(g, r=1.0, color='#ffd000', at=(0, 0, 0), rot=(90, 0, 0), glow=0.2, depth=0.35):
    return star_mesh('star', r, 0.47, depth * r, plain('star' + color, color, 0.3, glow=glow, coat=0.7), g, at=at, rot=rot)


def heart(g, size=1.0, color='#ff5a78', at=(0, 0, 0)):
    return heart_mesh('heart', size, size * 0.4, candy(color), g, at=at)


def shield(g, face='#5aa0ff', rim='#2b5fc8', at=(0, 0, 0), size=1.0, boss='#ffffff'):
    """앞을 보는 둥근 방패"""
    s = group(at, 0, g, size)
    outline = []
    for i in range(41):
        t = i / 40
        if t < 0.5:
            a = t * 2
            outline.append((-0.95 + a * 0.0, 0.85 - a * 0.0))
    # 방패 꼴: 위는 평평, 아래로 뾰족
    pts = [(-0.9, 0.85), (-0.45, 0.95), (0, 0.85), (0.45, 0.95), (0.9, 0.85), (0.9, 0.1), (0.62, -0.5), (0, -1.0), (-0.62, -0.5), (-0.9, 0.1)]
    from kit import mesh
    verts = [(0, 0, 0.3)] + [(x, y, 0) for x, y in pts] + [(0, 0, -0.12)]
    n = len(pts)
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(n + 1, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    ob = mesh('shield', verts, faces, candy(face), bevel=0.0)
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.levels = mod.render_levels = 2
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.rotation_euler = (math.radians(90), 0, 0)
    ob.parent = s
    rim_pts = [(x * 1.02, -0.02, y * 1.02) for x, y in pts] + [(pts[0][0] * 1.02, -0.02, pts[0][1] * 1.02)]
    tube(rim_pts, 0.09, candy(rim), s)
    ball((0, -0.22, 0.05), (0.22, 0.1, 0.22), candy(boss), s, detail=2)
    return s


def sword(g, at=(0, 0, 0), angle=45, size=1.0, blade='#e8eef8'):
    s = group(at, 0, g, size)
    s.rotation_euler = (0, math.radians(angle), 0)
    box((0.26, 0.08, 1.5), (0, 0, -0.15), plain('blade' + blade, blade, 0.15, metal=0.9), s, 0.03)
    lathe([(0.0, 0.0), (0.13, 0.0), (0.0, 0.25)], plain('blade' + blade, blade, 0.15, metal=0.9), (0, 0, 1.35), s, 4).rotation_euler = (0, 0, math.radians(45))
    box((0.75, 0.16, 0.14), (0, 0, -0.3), gold(), s, 0.05)
    rod((0, 0, -0.3), (0, 0, -0.8), 0.08, plain('grip', '#7a4a2c', 0.6), s)
    ball((0, 0, -0.85), 0.12, gold(), s, detail=2)
    return s


def card(g, at=(0, 0, 0), face='#4f7ee8', rim='#ffffff', tilt=0, mark='#ffd257', size=1.0):
    c = group(at, 0, g, size)
    c.rotation_euler = (math.radians(90), math.radians(tilt), 0)
    box((1.2, 1.65, 0.1), (0, 0, -0.05), candy(rim), c, 0.06)
    box((1.0, 1.45, 0.1), (0, 0, 0.0), candy(face), c, 0.05)
    star_mesh('cstar', 0.32, 0.47, 0.1, plain('cs' + mark, mark, 0.3, glow=0.3), c, at=(0, 0, 0.1), rot=(0, 0, 0))
    return c


def bottle(g, liquid, round_=True):
    """물약병: 빛깔 있는 물이 병을 채우고, 목만 맑은 유리다."""
    juice = plain('juice' + liquid, liquid, 0.12, glow=0.3, coat=1, subsurf=0.25)
    glass = plain('glass', '#f4fbff', 0.02, through=0.65, coat=1)
    if round_:
        lathe([(0.0, -0.95), (0.55, -0.9), (0.78, -0.55), (0.78, -0.1), (0.5, 0.25), (0.0, 0.3)], juice, (0, 0, 0), g, 48)
        lathe([(0.0, 0.2), (0.45, 0.22), (0.22, 0.42), (0.22, 0.75), (0.0, 0.76)], glass, (0, 0, 0), g, 48)
    else:
        lathe([(0.0, -0.95), (0.5, -0.92), (0.55, -0.8), (0.55, 0.05), (0.25, 0.35), (0.0, 0.36)], juice, (0, 0, 0), g, 48)
        lathe([(0.0, 0.3), (0.27, 0.32), (0.22, 0.42), (0.22, 0.75), (0.0, 0.76)], glass, (0, 0, 0), g, 48)
    lathe([(0.0, 0.6), (0.27, 0.6), (0.29, 0.98), (0.0, 1.0)], mat('cork', '#c99a62', 0.8, 'noise', '#8a6238', 8, 0.4), (0, 0, 0), g, 24)
    ball((-0.3, -0.62, -0.3), (0.1, 0.05, 0.24), plain('gshine', '#ffffff', 0.2, glow=2), g, detail=2)
    ball((-0.18, -0.7, 0.02), (0.05, 0.03, 0.06), plain('gshine', '#ffffff', 0.2, glow=2), g, detail=1)


def tongue(f, r, h, material, at=(0, 0, 0), lean=0.0):
    """불꽃 혀 하나: 아래는 둥글고 위로 휘며 뾰족해진다."""
    x0, y0, z0 = at
    pts, taper = [], []
    for i in range(7):
        t = i / 6
        pts.append((x0 + lean * t * t, y0, z0 + t * h))
        taper.append(max(0.05, math.sin(math.pi * (0.35 + 0.65 * t)) * (1.0 - 0.75 * t)))
    tube(pts, r, material, f, taper)


def flame(g, at=(0, 0, 0), size=1.0, colors=('#ff4a1c', '#ff9a1c', '#ffe45a')):
    f = group(at, 0, g, size)
    outer, mid, core = (plain('fl' + c, c, 0.5, glow=g_) for c, g_ in zip(colors, (0.9, 1.4, 2.2)))
    tongue(f, 0.62, 1.55, outer, (0, 0, 0.35), 0.1)
    tongue(f, 0.35, 0.95, outer, (-0.42, 0.05, 0.25), -0.25)
    tongue(f, 0.35, 1.0, outer, (0.45, 0.05, 0.25), 0.25)
    tongue(f, 0.42, 1.05, mid, (0, -0.28, 0.3), -0.08)
    tongue(f, 0.22, 0.6, core, (0, -0.5, 0.28), 0.05)
    return f


def arrow(g, color, up=True, at=(0, 0, 0), size=1.0):
    a = group(at, 0, g, size)
    m = candy(color)
    d = 1 if up else -1
    box((0.42, 0.35, 0.95), (0, 0, -0.75 if up else -0.2), m, a, 0.1)
    head = lathe([(0.0, 0.0), (0.72, 0.0), (0.0, 0.8)], m, (0, 0, 0.15 if up else -0.15), a, 4)
    head.rotation_euler = (0 if up else math.pi, 0, math.radians(45))
    head.scale = (1, 0.5, 1)
    return a


def drop(g, color, at=(0, 0, 0), size=1.0):
    d = group(at, 0, g, size)
    lathe([(0.0, -0.75), (0.45, -0.68), (0.68, -0.35), (0.62, 0.05), (0.35, 0.45), (0.0, 0.95)], candy(color), (0, 0, 0), d, 40)
    ball((-0.22, -0.55, -0.15), (0.1, 0.05, 0.18), plain('dshine', '#ffffff', 0.2, glow=2), d, detail=2)
    return d


def clover(g, at=(0, 0, 0), size=1.0):
    c = group(at, 0, g, size)
    leaf = candy('#5fcf6a', '#2f8f3c')
    for k in range(4):
        a = 45 + k * 90
        r = math.radians(a)
        heart_mesh('leaf', 0.48, 0.16, leaf, c, at=(math.cos(r) * 0.4, 0, math.sin(r) * 0.4 + 0.15), rot=(90, 90 - a, 0))
    tube([(0, 0.02, 0.15), (0.1, 0.02, -0.4), (0.35, 0.02, -0.9)], 0.07, leaf, c)
    return c


def campfire(g):
    w = wood()
    for k, a in enumerate((20, -20)):
        r = rod((-0.85, 0.2 * (1 if k else -1), -0.75), (0.85, -0.2 * (1 if k else -1), -0.75), 0.18, w, g)
        r.rotation_euler = (0, 0, math.radians(a))
    flame(g, (0, -0.05, -0.75), 1.05)
    for k in range(6):
        a = k / 6 * math.tau
        ball((math.cos(a) * 0.95, math.sin(a) * 0.5, -0.9), (0.2, 0.18, 0.14), mat('rock', '#8a8aa0', 0.8, 'stone', '#555566', 6, 0.5), g, detail=2)


def chest(g):
    w = mat('chest', '#c47a3e', 0.55, 'wood', '#7a4420', 5, 0.3)
    b = gold()
    box((1.9, 1.2, 1.0), (0, 0, -0.85), w, g, 0.08)
    lid = group((0, 0, 0.15), 0, g)
    r = rod((-0.95, 0, 0), (0.95, 0, 0), 0.6, w, lid, sides=24)
    r.scale = (1, 1, 0.75)
    for x in (-0.65, 0.65):
        box((0.18, 1.25, 1.05), (x, 0, -0.87), b, g, 0.04)
        rod((x - 0.09, 0, 0.0), (x + 0.09, 0, 0.0), 0.62, b, lid, sides=24).scale = (1, 1, 0.76)
    box((0.42, 0.14, 0.5), (0, -0.62, -0.25), b, g, 0.06)
    ball((0, -0.7, -0.05), 0.08, plain('hole', '#3a2410', 0.5), g, detail=1)


# ───────── 갈림길 ─────────


def node_fight(g):
    sword(g, (0, 0, 0), 45, 0.95)
    sword(g, (0, 0.1, 0), -45, 0.95)


def node_elite(g):
    """강한 적: 뿔 달린 빨간 얼굴"""
    red = candy('#ef4f5a', '#a8222c')
    ball((0, 0, -0.05), (0.95, 0.75, 0.85), red, g, detail=4)
    horn = candy('#fff2d8', '#d8c0a0')
    for s in (-1, 1):
        lathe([(0.0, 0.0), (0.24, 0.0), (0.0, 0.75)], horn, (s * 0.55, 0, 0.55), g, 24).rotation_euler = (0, math.radians(s * 28), 0)
    eyes(g, 0, -0.66, 0.05, 0.14, gap=0.33, color='#ffe14a', angry=-28, lid=plain('lid', '#5a0a14'))
    smile(g, -0.72, -0.38, 0.22, '#5a0a14', frown=True)
    for s in (-1, 1):
        lathe([(0.0, 0.0), (0.06, 0.0), (0.0, 0.14)], horn, (s * 0.12, -0.72, -0.42), g, 12)


def node_rest(g):
    campfire(g)


def node_shop(g):
    """가게: 줄무늬 차양 아래 가판"""
    box((1.8, 0.9, 0.9), (0, 0.1, -1.0), mat('stall', '#c47a3e', 0.55, 'wood', '#7a4420', 5, 0.3), g, 0.06)
    for k in range(5):
        c = '#ff8fa3' if k % 2 == 0 else '#fff4ea'
        box((0.4, 1.2, 0.2), (-0.8 + k * 0.4, -0.15, 0.42), candy(c), g, 0.05, rot=(-25, 0, 0))
        ball((-0.8 + k * 0.4, -0.72, 0.15), (0.2, 0.12, 0.17), candy(c), g, detail=2)
    for x in (-0.85, 0.85):
        rod((x, 0.0, -0.1), (x, 0.0, 0.5), 0.06, wood(), g)
    ball((-0.4, -0.2, -0.0), 0.2, candy('#ffd257'), g, detail=2)
    bottle_g = group((0.35, -0.2, -0.05), 0, g, 0.28)
    bottle(bottle_g, '#ff5a78')


def node_chest(g):
    chest(g)


def node_event(g):
    """물음표 구름"""
    puff(g, (0, 0.3, -0.5), 0.55, mat('ecloud', '#eef2ff', 0.9, 'cloth', '#b8c0e0', 3, 0.3), 6, 1.4)
    q = candy('#63b8ff', '#2b6fd0')
    pts = [(-0.35, 0, 0.55), (-0.2, 0, 0.9), (0.2, 0, 0.92), (0.38, 0, 0.6), (0.05, 0, 0.3), (0.0, 0, 0.0)]
    tube(pts, 0.17, q, g, [1, 1, 1, 1, 1, 1])
    ball((0, -0.05, -0.35), 0.17, q, g, detail=2)


def node_boss(g):
    """대장: 금관"""
    gd = gold()
    lathe([(0.75, -0.6), (0.82, -0.6), (0.82, -0.2), (0.75, -0.2)], gd, (0, 0, 0), g, 48)
    for k in range(5):
        a = math.radians(-90 + (k - 2) * 38)
        x, y = math.cos(a) * 0.78, math.sin(a) * 0.78
        lathe([(0.0, 0.0), (0.22, 0.0), (0.0, 0.7)], gd, (x, y, -0.25), g, 4)
        ball((x * 1.0, y * 1.0, 0.5), 0.1, gd, g, detail=1)
    for k, c in enumerate(('#ff5a78', '#63b8ff', '#5fcf6a')):
        a = math.radians(-90 + (k - 1) * 38)
        ball((math.cos(a) * 0.84, math.sin(a) * 0.84, -0.4), 0.13, candy(c), g, detail=2)


# ───────── 보물 ─────────


def tr_cushion(g):
    """솜사탕 방석"""
    c = mat('cush', '#ffb3d0', 0.9, 'cloth', '#e07aa8', 3, 0.5, sheen=0.6)
    ball((0, 0, -0.35), (1.0, 0.85, 0.42), c, g, detail=4)
    puff(g, (0, 0, 0.1), 0.45, mat('cotton', '#ffe0f0', 0.95, 'cloth', '#f0a8c8', 3, 0.6, sheen=0.6), 6, 1.0)
    for s in (-1, 1):
        for t in (-1, 1):
            ball((s * 0.85, t * 0.65, -0.35), 0.12, plain('tassel', '#ffd257', 0.4), g, detail=2)


def tr_badge(g):
    shield(g, '#5aa0ff', '#f5c451', size=0.95)


def tr_ribbon(g):
    red = mat('ribbon', '#ff4f6a', 0.5, 'cloth', '#b8223c', 3, 0.2, sheen=0.5)
    for s in (-1, 1):
        lp = group((s * 0.45, 0, 0.15), 0, g)
        lp.rotation_euler = (0, math.radians(s * -20), 0)
        ball((0, 0, 0), (0.55, 0.25, 0.38), red, lp, detail=3)
        tube([(s * 0.1, 0, -0.1), (s * 0.35, -0.05, -0.55), (s * 0.5, -0.05, -0.95)], 0.15, red, g, [1, 1, 0.9]).scale = (1, 0.5, 1)
    ball((0, -0.12, 0.12), (0.22, 0.2, 0.22), red, g, detail=3)


def tr_hourglass(g):
    gd = wood()
    for z in (-0.95, 0.95):
        lathe([(0.0, -0.08), (0.7, -0.08), (0.72, 0.08), (0.0, 0.08)], gd, (0, 0, z), g, 32)
    for x in (-0.6, 0.6):
        rod((x, 0.35, -0.9), (x, 0.35, 0.9), 0.06, gd, g)
    glass = plain('hglass', '#eaf6ff', 0.03, clear=0.85, coat=1)
    lathe([(0.0, -0.88), (0.5, -0.85), (0.5, -0.5), (0.1, 0.0), (0.5, 0.5), (0.5, 0.85), (0.0, 0.88)], glass, (0, 0, 0), g, 40)
    sand = plain('sand', '#ffcf6a', 0.6, glow=0.2)
    lathe([(0.0, -0.85), (0.46, -0.83), (0.44, -0.55), (0.0, -0.35)], sand, (0, 0, 0), g, 32)
    lathe([(0.0, 0.1), (0.2, 0.25), (0.35, 0.45), (0.0, 0.5)], sand, (0, 0, 0), g, 32)


def tr_candy(g):
    """반짝 사탕: 양 끝을 비튼 사탕"""
    ball((0, 0, 0), (0.6, 0.55, 0.55), candy('#ff6ab0', '#c8306f'), g, detail=4)
    stripe = candy('#ffffff')
    for k in range(3):
        a = -0.4 + k * 0.4
        lathe([(0.0, -0.04), (0.6, -0.04), (0.6, 0.04), (0.0, 0.04)], stripe, (0, 0, 0), g, 40).rotation_euler = (0, math.radians(70), math.radians(a * 60))
    for s in (-1, 1):
        w = lathe([(0.05, 0.0), (0.18, 0.05), (0.45, 0.45), (0.0, 0.5)], candy('#ffd257'), (s * 0.5, 0, 0), g, 6)
        w.rotation_euler = (0, math.radians(90 * s), 0)


def tr_glove(g):
    green = mat('glove', '#6ac86a', 0.8, 'cloth', '#3a8a3a', 4, 0.4)
    ball((0, 0, -0.1), (0.62, 0.38, 0.72), green, g, detail=4)
    for k in range(3):
        ball((-0.32 + k * 0.32, -0.02, 0.62), (0.17, 0.17, 0.3), green, g, detail=3)
    ball((0.65, -0.05, -0.05), (0.18, 0.17, 0.32), green, g, detail=3).rotation_euler = (0, math.radians(-40), 0)
    lathe([(0.62, -0.9), (0.68, -0.85), (0.66, -0.65), (0.6, -0.62)], plain('cuff', '#fff4ea', 0.8), (0, 0, 0), g, 32).scale = (1, 0.65, 1)
    spike = plain('gspike', '#ffffff', 0.4)
    for k in range(7):
        a = rng.uniform(0, math.tau)
        x, z = math.cos(a) * 0.55, math.sin(a) * 0.62 - 0.1
        rod((x, -0.2, z), (x * 1.45, -0.3, z * 1.35 + 0.05), 0.06, spike, g, 0.005, sides=6)


def tr_piggy(g):
    pink = gloss('pig', '#ffa8c0', '#e0708f', 0.35, 0.6)
    ball((0, 0.05, 0), (0.95, 0.82, 0.78), pink, g, detail=4)
    ball((0, -0.78, -0.05), (0.32, 0.18, 0.24), pink, g, detail=3)
    for s in (-1, 1):
        ball((s * 0.1, -0.93, -0.05), (0.05, 0.03, 0.07), plain('nost', '#a8405a', 0.5), g, detail=1)
        lathe([(0.0, 0.0), (0.2, 0.0), (0.0, 0.35)], pink, (s * 0.45, -0.1, 0.62), g, 16).rotation_euler = (math.radians(-15), math.radians(s * 20), 0)
        for t in (-1, 1):
            rod((s * 0.5, t * 0.4, -0.6), (s * 0.5, t * 0.4, -0.95), 0.14, pink, g)
    eyes(g, 0, -0.68, 0.25, 0.08, gap=0.3)
    box((0.5, 0.08, 0.08), (0, 0.05, 0.76), plain('slot', '#5a2034', 0.6), g, 0.02)
    ball((0, 0.05, 0.98), (0.22, 0.05, 0.22), gold(), g, detail=2)


def tr_clover(g):
    clover(g, (0, 0, 0.05), 1.15)


def tr_feather(g):
    w = plain('feather', '#fbf7ff', 0.7, sheen=0.6, subsurf=0.2)
    f = group((0, 0, 0), 0, g)
    f.rotation_euler = (0, math.radians(-40), 0)
    rod((0, -0.05, -1.2), (0, -0.05, 1.1), 0.04, plain('quill', '#d8c8b0', 0.5), f)
    for k in range(14):
        t = k / 13
        z = -0.7 + t * 1.7
        wdt = 0.55 * math.sin(math.pi * (0.15 + 0.85 * t)) + 0.05
        for s in (-1, 1):
            tube([(0, 0, z), (s * wdt * 0.6, 0, z + 0.12), (s * wdt, 0, z + 0.3)], 0.09, w, f, [1, 0.9, 0.3]).scale = (1, 0.35, 1)
    ball((0, -0.1, 0.2), (0.12, 0.05, 0.3), plain('fblue', '#8ab8ff', 0.6), f, detail=2)


def tr_honey(g):
    pot = gloss('pot', '#e89a48', '#a85a20', 0.35, 0.5)
    lathe([(0.0, -0.9), (0.6, -0.88), (0.88, -0.45), (0.85, 0.05), (0.55, 0.38), (0.6, 0.5), (0.0, 0.5)], pot, (0, 0, 0), g, 48)
    hn = plain('honey', '#ffc630', 0.1, glow=0.3, coat=1, subsurf=0.4)
    lathe([(0.0, 0.4), (0.58, 0.44), (0.62, 0.62), (0.3, 0.75), (0.0, 0.78)], hn, (0, 0, 0), g, 40)
    for x in (-0.4, 0.1, 0.42):
        tube([(x, -0.5, 0.42), (x * 1.05, -0.72, 0.1), (x * 1.08, -0.76, -0.15 - abs(x) * 0.3)], 0.1, hn, g, [1, 0.9, 1.2])
    box((1.0, 0.1, 0.35), (0, -0.82, -0.55), plain('label', '#fff4ea', 0.7), g, 0.04, rot=(-10, 0, 0))
    rod((0.35, -0.2, 0.6), (0.9, -0.3, 1.15), 0.05, wood(), g)


def tr_pouch(g):
    bag = mat('pouch', '#8a5cc8', 0.85, 'cloth', '#5a3490', 4, 0.5, sheen=0.4)
    ball((0, 0, -0.3), (0.85, 0.75, 0.72), bag, g, detail=4)
    lathe([(0.35, 0.3), (0.55, 0.55), (0.62, 0.7), (0.45, 0.75)], bag, (0, 0, 0), g, 32)
    lathe([(0.37, 0.28), (0.42, 0.34), (0.38, 0.42), (0.33, 0.36)], plain('string', '#ffd257', 0.5), (0, 0, 0), g, 32)
    for k, (x, z) in enumerate(((-0.35, -0.2), (0.3, -0.45), (0.1, 0.05))):
        ball((x, -0.7, z), (0.15, 0.05, 0.13), plain('pdot', '#b8ff8a', 0.4, glow=0.8), g, detail=2)
    for x in (-0.2, 0.15, 0.4):
        ball((x, 0.0, 0.85 + rng.uniform(0, 0.2)), 0.1 + rng.uniform(0, 0.05), plain('spore', '#c8ff9a', 0.3, glow=1.5, clear=0.3), g, detail=2)


def tr_kettle(g):
    k = plain('kettle', '#7ad0c8', 0.3, coat=0.8)
    lathe([(0.0, -0.75), (0.7, -0.72), (0.88, -0.35), (0.8, 0.1), (0.45, 0.35), (0.0, 0.4)], k, (0, 0, 0), g, 48)
    ball((0, 0, 0.45), 0.13, gold(), g, detail=2)
    tube([(0.7, 0, 0.2), (1.05, 0, 0.35), (1.15, 0, 0.55)], 0.14, k, g, [1.3, 1, 0.7])
    tube([(-0.62, 0, 0.15), (-1.05, 0, 0.1), (-1.0, 0, -0.35), (-0.75, 0, -0.45)], 0.08, gold(), g)
    for k2 in range(3):
        ball((1.15 + k2 * 0.12, -0.05, 0.75 + k2 * 0.22), 0.1 + k2 * 0.03, plain('steam', '#ffffff', 0.5, clear=0.5, glow=0.6), g, detail=2)
    heart_mesh('kheart', 0.25, 0.06, candy('#ff5a78'), g, at=(0, -0.82, -0.2))


def tr_bigStar(g):
    star(g, 1.05, '#ffd000', glow=0.2)
    eyes(g, 0, -0.42, 0.0, 0.08, gap=0.22)
    cheeks(g, 0.36, -0.38, -0.12, 0.07)


def tr_sleepyMoon(g):
    moon = plain('moon', '#ffd84a', 0.35, glow=0.3, coat=0.5)
    pts, taper = [], []
    for i in range(13):
        a = math.radians(110 + i * 25)
        pts.append((math.cos(a) * 0.72 + 0.1, 0, math.sin(a) * 0.72 - 0.05))
        taper.append(0.12 + 0.88 * math.sin(math.pi * i / 12))
    tube(pts, 0.36, moon, g, taper)
    # 잠든 눈
    line = plain('mline', '#5a4020', 0.6)
    tube([(-0.62, -0.36, -0.0), (-0.52, -0.38, -0.08), (-0.42, -0.36, 0.0)], 0.035, line, g)
    cheeks(g, 0.0, -0.32, -0.55, 0.0001)
    hat = mat('nightcap', '#6a7ae8', 0.8, 'cloth', '#3a48b0', 4, 0.3)
    lathe([(0.0, 0.0), (0.34, 0.0), (0.0, 0.85)], hat, (-0.35, 0, 0.55), g, 24).rotation_euler = (0, math.radians(50), 0)
    ball((0.3, 0, 0.98), 0.14, plain('pom', '#ffffff', 0.9), g, detail=2)
    for k, (x, z) in enumerate(((0.55, 0.55), (0.85, 0.9))):
        tube([(x, -0.3, z), (x + 0.15, -0.3, z), (x, -0.3, z - 0.15), (x + 0.15, -0.3, z - 0.15)], 0.03, plain('zz', '#ffffff', 0.5, glow=1), g)


def tr_marble(g):
    ball((0, 0, 0), 0.9, mat('marble', '#ff7aa8', 0.05, 'noise', '#63b8ff', 1.5, 0.0, coat=1, clear=0.2), g, detail=4)
    for k, c in enumerate(('#ff5a78', '#ffb347', '#ffe14a', '#5fcf6a', '#63b8ff', '#a87aff')):
        a = k / 6 * math.tau
        tube([(math.cos(a) * 0.2, -0.3, math.sin(a) * 0.2), (math.cos(a + 0.6) * 0.55, -0.55, math.sin(a + 0.6) * 0.55), (math.cos(a + 1.2) * 0.75, -0.35, math.sin(a + 1.2) * 0.75)], 0.09, plain('m' + c, c, 0.2, glow=0.5), g)
    ball((-0.35, -0.72, 0.35), (0.16, 0.06, 0.16), plain('mshine', '#ffffff', 0.2, glow=3), g, detail=2)


# ───────── 유물 ─────────


def re_seed(g):
    pot = gloss('flowerpot', '#e0875a', '#a0502c', 0.5, 0.2)
    lathe([(0.0, -0.95), (0.5, -0.95), (0.65, -0.2), (0.75, -0.15), (0.75, 0.05), (0.0, 0.05)], pot, (0, 0, 0), g, 40)
    lathe([(0.0, -0.0), (0.66, 0.0), (0.0, 0.06)], mat('soil', '#5a3a22', 0.9, 'noise', '#3a2414', 6, 0.5), (0, 0, 0), g, 32)
    leaf = candy('#6ad06a', '#2f8f3c')
    tube([(0, 0, 0), (0.02, 0, 0.45), (0, 0, 0.7)], 0.06, leaf, g)
    for s in (-1, 1):
        ball((s * 0.32, -0.05, 0.75), (0.35, 0.1, 0.2), leaf, g, detail=3).rotation_euler = (0, math.radians(s * -25), 0)
    heart_mesh('seedheart', 0.22, 0.05, candy('#ff5a78'), g, at=(0, -0.72, -0.45))


def re_scarf(g):
    red = mat('scarf', '#ff5a5a', 0.85, 'cloth', '#b82a3a', 4, 0.4, sheen=0.5)
    stripe = mat('scarfw', '#fff4ea', 0.85, 'cloth', '#d8c8b8', 4, 0.4, sheen=0.5)
    ring = lathe([(0.55, -0.2), (0.78, -0.18), (0.82, 0.18), (0.55, 0.22), (0.55, -0.2)], red, (0, 0, 0.3), g, 48)
    ring.rotation_euler = (math.radians(15), 0, 0)
    for k, m in enumerate((red, stripe, red, stripe, red)):
        box((0.42, 0.14, 0.22), (0.35, -0.6, -0.05 - k * 0.2), m, g, 0.06, rot=(0, -8, 0))
    for k in range(4):
        rod((0.2 + k * 0.1, -0.6, -1.0), (0.2 + k * 0.1, -0.6, -1.15), 0.03, stripe, g)


def re_acorn(g):
    a = group((0, 0, -0.1), 0, g, 1.1)
    ball((0, 0, -0.15), (0.62, 0.58, 0.72), plain('gacorn', '#f5c451', 0.25, metal=0.85), a, detail=4)
    shell((0, 0, 0.05), (0.7, 0.66, 0.6), lambda x, y, z: z > 0.2, plain('gcap', '#c8902c', 0.5, metal=0.7), a, 0.12)
    rod((0, 0, 0.6), (0.1, 0, 0.85), 0.07, plain('gcap', '#c8902c', 0.5, metal=0.7), a)
    ball((-0.22, -0.52, -0.05), (0.08, 0.04, 0.18), plain('ashine', '#ffffff', 0.2, glow=3), a, detail=2)


def re_shell(g):
    """조개 방패"""
    c = gloss('clam', '#ffc8a8', '#e8906a', 0.35, 0.6)
    s = group((0, 0, 0.05), 0, g)
    s.rotation_euler = (math.radians(90), 0, 0)
    for k in range(9):
        a = math.radians(-64 + k * 16)
        r = group((0, -0.75, 0), 0, s)
        r.rotation_euler = (0, 0, a)
        ball((0, 0.85, 0), (0.2, 0.9, 0.18), c, r, detail=3)
    ball((0, -0.78, 0.05), (0.38, 0.22, 0.15), c, s, detail=3)
    ball((0, 0.0, -0.1), (0.2, 0.2, 0.15), gloss('pearl', '#ffffff', '#d8e0f0', 0.1, 1), g, detail=3)


def re_coupon(g):
    t = group((0, 0, 0), 0, g)
    t.rotation_euler = (math.radians(90), math.radians(-12), 0)
    box((1.9, 1.1, 0.08), (0, 0, -0.04), candy('#8ad8ff', '#4aa0e0'), t, 0.05)
    box((1.6, 0.8, 0.1), (0, 0, 0.0), candy('#fff8ea'), t, 0.04)
    for k in range(5):
        ball((-0.4 + k * 0.2, 0, 0.06), 0.05, plain('punch', '#4aa0e0', 0.5), t, detail=1)
    star_mesh('cstar', 0.25, 0.47, 0.06, plain('cpstar', '#ffb347', 0.3, glow=0.3), t, at=(0.55, 0.05, 0.08), rot=(0, 0, 0))
    heart_mesh('cheart', 0.2, 0.05, candy('#ff5a78'), t, at=(-0.55, 0.05, 0.08), rot=(0, 0, 0))


def re_net(g):
    """구름 그물: 구름 조각이 담긴 그물 주머니"""
    puff(g, (0, 0, -0.25), 0.55, mat('ncloud', '#eef4ff', 0.9, 'cloth', '#b8c8e8', 3, 0.3), 6, 1.2)
    line = plain('net', '#c89a62', 0.6)
    for k in range(7):
        a = math.radians(-160 + k * 23)
        tube([(math.cos(a) * 0.9, -0.2, math.sin(a) * 0.6 - 0.25), (math.cos(a) * 0.6, -0.45, math.sin(a) * 0.9 - 0.2)], 0.03, line, g)
    lathe([(0.9, 0.2), (0.95, 0.25), (0.9, 0.3), (0.85, 0.25), (0.9, 0.2)], wood(), (0, 0, 0), g, 40).scale = (1, 0.55, 1)
    rod((0.85, 0, 0.25), (1.15, 0, 1.0), 0.07, wood(), g)


# ───────── 강화와 카드 갈래 ─────────


def up_hp(g):
    heart(g, 0.95)


def up_gold(g):
    konpeito(g, 1.0)


def up_rest(g):
    campfire(g)


def up_choice(g):
    card(g, (-0.55, 0.15, -0.05), '#ef4f5a', tilt=-20, size=0.85)
    card(g, (0.55, 0.15, -0.05), '#5fcf6a', tilt=20, size=0.85)
    card(g, (0, -0.1, 0.05), '#4f7ee8', size=0.9)


def up_relic(g):
    clover(g, (0, 0, 0.05), 1.15)


def up_pack1(g):
    pack(g, '#4f7ee8', '#ffd257')


def up_pack2(g):
    pack(g, '#ef4f5a', '#ffb347')


def pack(g, color, band):
    box((1.35, 0.5, 1.8), (0, 0, -0.9), candy(color), g, 0.12)
    box((1.38, 0.52, 0.3), (0, 0, -0.15), candy(band), g, 0.06)
    star(g, 0.32, '#ffffff', at=(0, -0.28, 0.35), depth=0.25)
    for s in (-1, 1):
        box((1.1, 0.05, 0.08), (0, s * 0.0 - 0.27, -0.95 + s * 0.35), plain('pline', '#ffffff', 0.5), g, 0.02)


def ty_attack(g):
    sword(g, (0, 0, 0), 45, 1.0)


def ty_skill(g):
    shield(g, size=0.92)


def ty_power(g):
    spark(g)


def spark(g, color='#ffd000', size=1.0):
    s = group((0, 0, 0), 0, g, size)
    star_mesh('spark', 1.05, 0.28, 0.25, plain('spark' + color, color, 0.3, glow=0.2, coat=0.6), s, points=4)
    star_mesh('spark2', 0.35, 0.3, 0.12, plain('sparkw', '#ffffff', 0.3, glow=2), s, points=4, at=(0.75, -0.1, 0.7))


def konpeito(g, size=1.0):
    """별사탕: 오돌토돌한 별 모양 사탕"""
    c = group((0, 0, 0), 0, g, size)
    star(c, 0.95, '#ffd000', glow=0.2, depth=0.5)
    for k in range(5):
        a = math.pi / 2 + k / 5 * math.tau
        ball((math.cos(a) * 0.55, -0.3, math.sin(a) * 0.55), 0.13, plain('knub', '#ffe040', 0.3, glow=0.2), c, detail=2)
    ball((-0.2, -0.4, 0.25), (0.1, 0.04, 0.12), plain('kshine', '#ffffff', 0.2, glow=3), c, detail=1)


# ───────── 물약 ─────────

POTIONS = {
    'berry': ('#ff4f6a', True), 'fire': ('#ff8a3a', False), 'cloud': ('#8ad8ff', False), 'toad': ('#7ae05a', False),
    'thunder': ('#ffd23f', True), 'brave': ('#c05ae8', False), 'star': ('#b8f4ff', True), 'wise': ('#5ae0b0', True),
}


def potion(name):
    def build(g):
        liquid, round_ = POTIONS[name]
        bottle(g, liquid, round_)
        if name == 'star':
            star(g, 0.18, '#fff2a0', at=(0.1, -0.5, -0.5), glow=2, depth=0.3)
        if name == 'thunder':
            tube([(0.1, -0.72, -0.2), (-0.1, -0.75, -0.45), (0.1, -0.75, -0.5), (-0.08, -0.72, -0.78)], 0.05, plain('zap', '#ffffff', 0.3, glow=2), g)
    return build


# ───────── 상태 ─────────


def st_strength(g):
    flame(g, (0, 0, -0.9), 1.25)


def st_tough(g):
    shield(g, '#b8c4d8', '#6a7890', size=0.95, boss='#f5c451')


def st_vuln(g):
    shield(g, '#ffb347', '#d8742a', size=0.95, boss='#ffb347')
    crack = plain('crack', '#3a1a10', 0.6)
    tube([(0.05, -0.36, 0.9), (-0.15, -0.37, 0.4), (0.15, -0.37, 0.0), (-0.1, -0.35, -0.5)], 0.07, crack, g)


def st_weak(g):
    """움츠림: 휘어진 칼"""
    s = group((0, 0, 0), 0, g)
    s.rotation_euler = (0, math.radians(30), 0)
    blade = plain('wblade', '#c8d0dc', 0.3, metal=0.7)
    tube([(0, 0, -0.35), (0.05, 0, 0.3), (0.35, 0, 0.75), (0.75, 0, 0.75)], 0.12, blade, s, [1, 1, 0.9, 0.3]).scale = (1, 0.4, 1)
    box((0.7, 0.16, 0.14), (0, 0, -0.42), plain('wguard', '#a08a5a', 0.5), s, 0.05)
    rod((0, 0, -0.45), (0, 0, -0.9), 0.08, plain('grip', '#7a4a2c', 0.6), s)
    arrow(g, '#8a6ae0', False, (-0.6, -0.2, -0.3), 0.5)


def st_poison(g):
    drop(g, '#8ae05a', (0, 0, -0.05), 1.15)
    for s in (-1, 1):
        ball((s * 0.22, -0.78, 0.0), (0.08, 0.04, 0.1), plain('peye', '#1a2a10', 0.3), g, detail=1)


def st_thorns(g):
    vine = candy('#5fa84a', '#2f6a2a')
    tube([(-1.0, 0, -0.5), (-0.4, 0, -0.2), (0.2, 0, -0.55), (0.9, 0, -0.25)], 0.16, vine, g)
    spike = candy('#fff2d8', '#d8c0a0')
    for x, up in ((-0.75, 1), (-0.2, 1), (0.35, 1), (-0.45, -1), (0.6, -1)):
        z = -0.3 - 0.1 * up + 0.1
        lathe([(0.0, 0.0), (0.16, 0.0), (0.0, 0.7)], spike, (x, 0, z), g, 12).rotation_euler = (0, 0 if up > 0 else math.pi, 0)


def st_guard(g):
    """껍질: 초록 거북 등딱지"""
    shell((0, 0, -0.5), (1.0, 0.85, 1.0), lambda x, y, z: z > 0.0, mat('gshell', '#5fb85a', 0.5, 'stone', '#2f7a34', 3, 0.5, coat=0.3), g, 0.1)
    line = plain('gline', '#2f6a2a', 0.6)
    for k in range(5):
        a = math.radians(200 + k * 35)
        tube([(0, -0.6, 0.15), (math.cos(a) * 0.8, -0.55 + math.sin(a) * 0.0, -0.1 + math.sin(a) * 0.35 + 0.35)], 0.04, line, g)
    lathe([(0.98, -0.55), (1.08, -0.5), (1.0, -0.42)], candy('#ffd257'), (0, 0, 0), g, 40)


def st_growth(g):
    re_seed(g)


def st_busy(g):
    card(g, (-0.35, 0.1, 0.05), '#4f7ee8', tilt=-15, size=0.8)
    card(g, (0.25, -0.1, -0.05), '#5fcf6a', tilt=12, size=0.8)
    plus = candy('#ffffff')
    box((0.55, 0.15, 0.16), (0.7, -0.35, 0.45), plus, g, 0.05)
    box((0.16, 0.15, 0.55), (0.7, -0.35, 0.25), plus, g, 0.05)


def st_toxin(g):
    puff(g, (0, 0, -0.2), 0.6, plain('toxin', '#a8e07a', 0.8, subsurf=0.3, glow=0.2), 7, 1.2)
    for x in (-0.4, 0.3):
        ball((x, -0.6, -0.05), (0.08, 0.04, 0.1), plain('teye', '#2a3a1a', 0.3), g, detail=1)


def st_pump(g):
    heart(g, 0.9, '#ff5aa8')
    for s in (-1, 1):
        tube([(s * 0.95, -0.2, 0.5), (s * 1.15, -0.2, 0.7)], 0.06, plain('beat', '#ffffff', 0.3, glow=1.5), g)
        tube([(s * 1.0, -0.2, 0.2), (s * 1.25, -0.2, 0.22)], 0.06, plain('beat', '#ffffff', 0.3, glow=1.5), g)


# ───────── 그 밖의 표시 ─────────


def it_candy(g):
    konpeito(g, 1.05)


def it_shard(g):
    """구름 조각: 빛나는 하늘색 결정"""
    crystal = plain('shard', '#8ae8ff', 0.05, clear=0.35, coat=1, glow=0.6)
    lathe([(0.0, -1.0), (0.55, -0.15), (0.45, 0.35), (0.0, 1.05)], crystal, (0, 0, 0), g, 6)
    lathe([(0.0, -0.5), (0.28, -0.05), (0.22, 0.2), (0.0, 0.55)], crystal, (0.6, 0.2, -0.35), g, 6)
    ball((-0.15, -0.35, 0.25), (0.08, 0.04, 0.18), plain('sshine', '#ffffff', 0.2, glow=3), g, detail=1)


def it_mana(g):
    """마력 구슬: 가운데에 숫자가 놓이므로 무늬 없이 둥글고 빛난다."""
    ball((0, 0, 0), 1.0, plain('mana', '#3a78f0', 0.15, coat=1, glow=0.35, subsurf=0.4), g, detail=4)
    lathe([(0.98, -0.1), (1.08, 0.0), (0.98, 0.1)], gold(), (0, 0, 0), g, 48).rotation_euler = (math.radians(90), 0, 0)
    ball((-0.42, -0.7, 0.45), (0.2, 0.08, 0.14), plain('mshine', '#ffffff', 0.2, glow=2.5), g, detail=2)


def it_heart(g):
    heart(g, 0.95)


def it_shield(g):
    shield(g, size=0.95)


def it_sword(g):
    sword(g, (0, 0, 0), 45, 1.0)


def it_buff(g):
    arrow(g, '#5fcf6a', True, (0, 0, 0.1), 1.0)


def it_debuff(g):
    arrow(g, '#ef4f5a', False, (0, 0, -0.1), 1.0)


def it_deck(g):
    card(g, (0.12, 0.12, 0.08), '#4f7ee8', size=1.0)
    card(g, (0, 0, 0), '#4f7ee8', size=1.0)


def it_discard(g):
    card(g, (0, 0, 0), '#8a8aa8', mark='#c8c8d8', size=1.0)
    x = candy('#ef4f5a')
    for a in (45, -45):
        box((1.0, 0.15, 0.2), (0, -0.3, 0), x, g, 0.06, rot=(0, a, 0))


def it_spark(g):
    spark(g)


ICONS = {}
for _prefix, _names in (
    ('node', ['fight', 'elite', 'rest', 'shop', 'chest', 'event', 'boss']),
    ('tr', ['cushion', 'badge', 'ribbon', 'hourglass', 'candy', 'glove', 'piggy', 'clover', 'feather', 'honey', 'pouch', 'kettle', 'bigStar', 'sleepyMoon', 'marble']),
    ('re', ['seed', 'scarf', 'acorn', 'shell', 'coupon', 'net']),
    ('up', ['hp', 'gold', 'rest', 'choice', 'relic', 'pack1', 'pack2']),
    ('ty', ['attack', 'skill', 'power']),
    ('st', ['strength', 'tough', 'vuln', 'weak', 'poison', 'thorns', 'guard', 'growth', 'busy', 'toxin', 'pump']),
    ('it', ['candy', 'shard', 'mana', 'heart', 'shield', 'sword', 'buff', 'debuff', 'deck', 'discard', 'spark']),
):
    for _n in _names:
        ICONS[f'{_prefix}-{_n}'] = globals()[f'{_prefix}_{_n}']
for _n in POTIONS:
    ICONS[f'po-{_n}'] = potion(_n)

# 크게 보이는 것(쉼터 그림, 상자, 물음표)은 더 곱게 굽는다.
FINE = {'node-rest', 'node-chest', 'node-event'}


def bake(name, tier, folder, density=8, samples=96):
    seed(name)
    studio(SIZE, 18, 12, shadow=False)
    g = group((0, 0, 0), 0)
    ICONS[name](g)
    render(f'{folder}/{name}.png', SIZE[0], SIZE[1], density * (2 if name in FINE else 1), samples)
