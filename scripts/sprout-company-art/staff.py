"""직원 열두 친구. 책상 뒤에 앉아 앞(-y)을 본다. 책상에 가려 윗몸만 보인다.

자세는 둘: idle(두 손을 책상에 얹고 일한다), cheer(두 손을 번쩍 든다).
"""
import math

from common import ball, clay, glossy, glow, group, lathe, mat, rod, studio, tube, render, seed
from mathutils import Matrix, Vector  # common이 bpy를 먼저 읽어야 찾는다.

FIGURE = (48, 46, 2)  # 논리 너비, 높이, 바닥
INK = '#3b2c35'


class Body:
    """몸통 타원체. 겉면의 점을 찾는 데 쓴다."""

    def __init__(self, center, radii):
        self.c = Vector(center)
        self.r = Vector(radii)

    def front(self, x, z, push=0.0):
        """정면에서 (x, z)에 있는 겉면의 점. push만큼 바깥으로 나온다."""
        u = (x - self.c.x) / self.r.x
        w = (z - self.c.z) / self.r.z
        inside = max(0.0, 1 - u * u - w * w)
        y = self.c.y - self.r.y * math.sqrt(inside)
        normal = Vector((u / self.r.x, -math.sqrt(inside) / self.r.y, w / self.r.z)).normalized()
        return Vector((x, y, z)) + normal * push


def eyes(g, body, z, gap=0.52, size=1.15, happy=False):
    dark = glossy('#2b1f26')
    shine = glow('#ffffff', 3)
    for s in (-1, 1):
        x = body.c.x + s * gap
        p = body.front(x, z, 0.02)
        if happy:
            # 웃는 눈: 위로 굽은 선
            a, m, b = body.front(x - 0.17 * size, z - 0.04, 0.03), body.front(x, z + 0.12, 0.05), body.front(x + 0.17 * size, z - 0.04, 0.03)
            tube([a, m, b], 0.05 * size, dark, g)
        else:
            ball(p, (0.15 * size, 0.08, 0.2 * size), dark, g, detail=3)
            ball(body.front(x - 0.05, z + 0.08, 0.1), (0.05 * size, 0.03, 0.06 * size), shine, g, detail=2)


def blush(g, body, z, gap=0.95, color='#ff9fb0'):
    pink = mat('blush', color, 0.7, 'plain', subsurf=0.2)
    for s in (-1, 1):
        ball(body.front(body.c.x + s * gap, z, 0.0), (0.2, 0.06, 0.12), pink, g, detail=2)


def smile(g, body, z, wide=0.22, open_=False):
    ink = mat('ink', INK, 0.6, 'plain')
    if open_:
        ball(body.front(body.c.x, z - 0.05, 0.01), (0.2, 0.08, 0.15), mat('mouth', '#c2475f', 0.5, 'plain'), g, detail=3)
        return
    pts = [body.front(body.c.x - wide, z + 0.05, 0.03), body.front(body.c.x - wide * 0.45, z - 0.06, 0.04),
           body.front(body.c.x + wide * 0.45, z - 0.06, 0.04), body.front(body.c.x + wide, z + 0.05, 0.03)]
    tube(pts, 0.04, ink, g)


def arms(g, body, skin, pose, reach=1.0, thick=0.26, hand=None):
    """짧고 통통한 두 팔. idle은 책상 위로, cheer는 머리 위로"""
    for s in (-1, 1):
        shoulder = Vector((body.c.x + s * body.r.x * 0.82, body.c.y - 0.1, body.c.z - body.r.z * 0.05))
        if pose == 'cheer':
            tip = Vector((s * (body.r.x + 0.2), body.c.y - 0.45, body.c.z + body.r.z * 1.1))
            mid = shoulder.lerp(tip, 0.5) + Vector((s * 0.4, 0, -0.15))
        else:
            tip = Vector((s * (body.r.x * 0.62) * reach, body.c.y - body.r.y - 0.55, 0.95))
            mid = shoulder.lerp(tip, 0.5) + Vector((s * 0.25, 0, 0.05))
        tube([shoulder, mid, tip], thick, skin, g, [1.0, 0.95, 0.9])
        ball(tip, thick * 1.25, hand or skin, g, detail=3)


def lean(pose):
    return 0.0 if pose == 'cheer' else 0.0


# ───────── 친구들 ─────────


def sprout(g, pose):
    skin = clay('#9be3c9', '#6cc9a8')
    b = Body((0, 0, 1.6), (1.75, 1.45, 1.55))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    stem = mat('stem', '#5fbf6a', 0.5, 'plain', subsurf=0.2)
    leaf = mat('leaf', '#7fd36f', 0.45, 'noise', '#4fae55', 5, 0.1, subsurf=0.25)
    top = b.c.z + b.r.z
    tube([(0, 0, top - 0.15), (0.02, 0, top + 0.35), (0.05, 0, top + 0.55)], 0.08, stem, g)
    for s in (-1, 1):
        ball((s * 0.42, 0, top + 0.62), (0.46, 0.16, 0.24), leaf, g, detail=3, rot=(0, s * 24, s * 8))
    eyes(g, b, 1.65)
    blush(g, b, 1.3)
    smile(g, b, 1.28, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def drop(g, pose):
    skin = mat('water', '#9dd6ff', 0.15, 'plain', coat=0.8, subsurf=0.35)
    prof = []
    for i in range(25):
        t = i / 24
        # 아래는 둥글고 위는 뾰족한 물방울
        a = t * math.pi
        r = 1.65 * math.sin(a) * (1 - 0.55 * t) ** 1.2 if t < 1 else 0
        z = 1.55 - 1.55 * math.cos(a) * 1.0 + t * t * 1.5
        prof.append((max(r, 0.001), z))
    prof[0] = (0.001, 0.0)
    prof[-1] = (0.001, prof[-1][1])
    lathe(prof, skin, (0, 0, 0), g, 48)
    b = Body((0, 0, 1.55), (1.55, 1.45, 1.55))
    ball(b.front(-0.55, 2.3, 0.02), (0.18, 0.06, 0.32), glow('#ffffff', 1.2), g, detail=2, rot=(0, -20, 0))
    eyes(g, b, 1.5)
    blush(g, b, 1.15, color='#ff9fc0')
    smile(g, b, 1.1, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def duck(g, pose):
    skin = clay('#fffdf6', '#e8e2d2')
    b = Body((0, 0, 1.6), (1.7, 1.45, 1.6))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    beak = clay('#ffa64d', '#e07b22', 0.45)
    ball(b.front(0, 1.3, 0.05), (0.55, 0.32, 0.2), beak, g, detail=3)
    ball(b.front(0, 1.16, 0.0), (0.42, 0.22, 0.12), clay('#f08a35'), g, detail=3)
    tuft = clay('#ffe07a')
    top = b.c.z + b.r.z
    for dx, tilt in ((-0.15, -25), (0.12, 20)):
        ball((dx, 0, top + 0.12), (0.12, 0.1, 0.34), tuft, g, detail=2, rot=(0, tilt, 0))
    eyes(g, b, 1.8, gap=0.6)
    blush(g, b, 1.35, gap=1.05)
    arms(g, b, skin, pose)


def chick(g, pose):
    skin = clay('#ffe08a', '#f2c55a')
    b = Body((0, 0, 1.55), (1.7, 1.45, 1.55))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    beak = clay('#ff9d42', '#e07b22', 0.45)
    ball(b.front(0, 1.35, 0.04), (0.3, 0.26, 0.2), beak, g, detail=3)
    top = b.c.z + b.r.z
    for dx, tilt in ((-0.22, -30), (0, 0), (0.22, 30)):
        ball((dx, 0, top + 0.12), (0.1, 0.09, 0.3), skin, g, detail=2, rot=(0, tilt, 0))
    eyes(g, b, 1.72, gap=0.58)
    blush(g, b, 1.35, gap=1.0)
    if pose == 'cheer':
        smile(g, b, 1.0, open_=True)
    arms(g, b, skin, pose)


def dog(g, pose):
    skin = clay('#f6cfa3', '#e2ad78')
    brown = clay('#b07a4e', '#875634')
    b = Body((0, 0, 1.6), (1.75, 1.45, 1.55))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    for s in (-1, 1):
        ball((s * 1.55, -0.1, 2.05), (0.42, 0.3, 0.8), brown, g, detail=3, rot=(0, s * -22, 0))
    ball(b.front(0.5, 1.75, -0.05), (0.52, 0.2, 0.5), brown, g, detail=3)
    ball(b.front(0, 1.22, 0.02), (0.62, 0.34, 0.42), clay('#fff1de'), g, detail=3)
    ball(b.front(0, 1.42, 0.35), (0.2, 0.12, 0.14), glossy('#3a2a2a'), g, detail=3)
    eyes(g, b, 1.78, gap=0.55)
    blush(g, b, 1.3, gap=1.08)
    smile(g, b, 1.12, 0.16, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def ghost(g, pose):
    skin = mat('ghost', '#ffffff', 0.35, 'plain', subsurf=0.4, coat=0.3)
    prof = [(0.001, 3.25), (0.6, 3.18), (1.1, 2.95), (1.45, 2.55), (1.62, 2.0), (1.66, 1.2), (1.7, 0.4), (1.75, 0.0), (0.001, 0.0)]
    lathe(prof, skin, (0, 0, 0), g, 48)
    b = Body((0, 0, 1.8), (1.68, 1.66, 1.6))
    eyes(g, b, 2.05, gap=0.5)
    blush(g, b, 1.62, gap=0.9, color='#ffc2d1')
    smile(g, b, 1.55, 0.15, open_=pose == 'cheer')
    arms(g, b, skin, pose, thick=0.24)


def cat(g, pose):
    skin = clay('#ffb27a', '#f08f52')
    b = Body((0, 0, 1.55), (1.75, 1.45, 1.5))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    inner = clay('#ffd4c2')
    for s in (-1, 1):
        lathe([(0.5, 0), (0.001, 0.85)], skin, (s * 1.0, 0.05, 2.75), g, 24).rotation_euler = (0, math.radians(s * 18), 0)
        lathe([(0.3, 0), (0.001, 0.55)], inner, (s * 1.02, -0.18, 2.82), g, 24).rotation_euler = (0, math.radians(s * 18), 0)
    stripe = clay('#e8884a')
    for dx in (-0.35, 0, 0.35):
        ball((dx, -0.55, 2.92), (0.1, 0.5, 0.18), stripe, g, detail=2)
    ball(b.front(0, 1.2, 0.0), (0.55, 0.25, 0.35), clay('#fff0e2'), g, detail=3)
    ball(b.front(0, 1.38, 0.2), (0.12, 0.08, 0.09), clay('#ff7f9a'), g, detail=2)
    eyes(g, b, 1.7, gap=0.62)
    ink = mat('ink', INK, 0.6, 'plain')
    for s in (-1, 1):
        for dz in (-0.05, 0.12):
            tube([b.front(s * 0.9, 1.3 + dz, 0.02), b.front(s * 1.35, 1.32 + dz * 1.6, 0.18)], 0.02, ink, g)
    smile(g, b, 1.12, 0.14, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def bear(g, pose):
    skin = clay('#c99a70', '#a9774c')
    b = Body((0, 0, 1.55), (1.75, 1.45, 1.5))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    for s in (-1, 1):
        ball((s * 1.2, 0.1, 2.85), (0.5, 0.3, 0.48), skin, g, detail=3)
        ball((s * 1.2, -0.12, 2.85), (0.27, 0.12, 0.26), clay('#f2c9a5'), g, detail=3)
    ball(b.front(0, 1.2, 0.0), (0.62, 0.3, 0.44), clay('#f6dcc0'), g, detail=3)
    ball(b.front(0, 1.4, 0.3), (0.2, 0.12, 0.14), glossy('#3a2a2a'), g, detail=3)
    eyes(g, b, 1.75, gap=0.62)
    blush(g, b, 1.3, gap=1.12)
    smile(g, b, 1.08, 0.14, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def rabbit(g, pose):
    skin = clay('#fff0f3', '#f1d2da')
    b = Body((0, 0, 1.5), (1.7, 1.42, 1.45))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    inner = clay('#ffb3c5')
    for s in (-1, 1):
        ball((s * 0.6, 0.05, 3.45), (0.36, 0.24, 1.05), skin, g, detail=3, rot=(0, s * 12, 0))
        ball((s * 0.6, -0.14, 3.45), (0.18, 0.1, 0.78), inner, g, detail=3, rot=(0, s * 12, 0))
    eyes(g, b, 1.62, gap=0.6)
    blush(g, b, 1.25, gap=1.0)
    ball(b.front(0, 1.33, 0.05), (0.13, 0.08, 0.1), clay('#ff7fa3'), g, detail=2)
    smile(g, b, 1.12, 0.13, open_=pose == 'cheer')
    arms(g, b, skin, pose)


def frog(g, pose):
    skin = clay('#8fd67a', '#63b352')
    b = Body((0, 0, 1.45), (1.85, 1.45, 1.42))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    for s in (-1, 1):
        ball((s * 0.85, -0.2, 2.75), (0.58, 0.55, 0.55), skin, g, detail=3)
        eye = Body((s * 0.85, -0.2, 2.75), (0.58, 0.55, 0.55))
        ball(eye.front(s * 0.85, 2.78, 0.02), (0.36, 0.1, 0.38), clay('#ffffff'), g, detail=3)
        ball(eye.front(s * 0.85, 2.76, 0.1), (0.18, 0.08, 0.22), glossy('#2b1f26'), g, detail=3)
        ball(eye.front(s * 0.85 - 0.05, 2.86, 0.16), (0.05, 0.03, 0.06), glow('#ffffff', 3), g, detail=2)
    blush(g, b, 1.6, gap=1.2)
    ink = mat('ink', INK, 0.6, 'plain')
    if pose == 'cheer':
        smile(g, b, 1.5, open_=True)
    else:
        pts = [b.front(-0.7, 1.75, 0.03), b.front(-0.3, 1.55, 0.04), b.front(0.3, 1.55, 0.04), b.front(0.7, 1.75, 0.03)]
        tube(pts, 0.045, ink, g)
    ball(b.front(0, 1.0, 0.0), (0.9, 0.3, 0.55), clay('#d9f2b8'), g, detail=3)
    arms(g, b, skin, pose)


def penguin(g, pose):
    skin = clay('#566699', '#3d4a78')
    b = Body((0, 0, 1.65), (1.7, 1.45, 1.6))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    white = clay('#ffffff', '#e6e9f2')
    for s in (-1, 1):
        ball(b.front(s * 0.5, 1.6, -0.45), (0.78, 0.5, 0.95), white, g, detail=3)
    ball(b.front(0, 0.9, -0.5), (1.2, 0.6, 0.8), white, g, detail=3)
    face = Body((0, -0.35, 1.6), (1.55, 1.25, 1.45))
    eyes(g, face, 1.78, gap=0.55)
    blush(g, face, 1.35, gap=0.95)
    ball(face.front(0, 1.42, 0.08), (0.3, 0.26, 0.16), clay('#ffb14a', '#e88a1e'), g, detail=3)
    if pose == 'cheer':
        smile(g, face, 1.1, open_=True)
    arms(g, b, skin, pose, thick=0.24)


def fox(g, pose):
    skin = clay('#ff9a4d', '#e2742a')
    b = Body((0, 0, 1.55), (1.75, 1.45, 1.5))
    ball(b.c, tuple(b.r), skin, g, detail=4)
    white = clay('#fff6ec')
    dark = clay('#6a3b22')
    for s in (-1, 1):
        ear = lathe([(0.55, 0), (0.001, 1.0)], skin, (s * 1.0, 0.05, 2.7), g, 24)
        ear.rotation_euler = (0, math.radians(s * 22), 0)
        tip = lathe([(0.24, 0), (0.001, 0.38)], dark, (s * 1.0, 0.05, 2.7), g, 24)
        tip.rotation_euler = (0, math.radians(s * 22), 0)
        tip.location = Vector((s * 1.0, 0.05, 2.7)) + Matrix.Rotation(math.radians(s * 22), 3, 'Y') @ Vector((0, 0, 0.66))
        ball(b.front(s * 0.62, 1.15, -0.05), (0.72, 0.3, 0.55), white, g, detail=3)
    ball(b.front(0, 1.4, 0.25), (0.16, 0.1, 0.12), glossy('#2b1f26'), g, detail=3)
    eyes(g, b, 1.78, gap=0.62)
    smile(g, b, 1.15, 0.13, open_=pose == 'cheer')
    arms(g, b, skin, pose)


STAFF = dict(sprout=sprout, drop=drop, duck=duck, chick=chick, dog=dog, ghost=ghost, cat=cat, bear=bear, rabbit=rabbit,
             frog=frog, penguin=penguin, fox=fox)


def bake(name, pose, folder, density=6, samples=96):
    seed(name)
    studio(FIGURE)
    STAFF[name](group((0, 0, 0), 0), pose)
    render(f'{folder}/staff-{name}-{pose}.png', FIGURE[0], FIGURE[1], density, samples)
