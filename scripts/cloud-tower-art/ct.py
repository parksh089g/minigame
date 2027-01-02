"""구름 탑 모험 그림 공방의 공통 도구. 안개섬 등대마을의 공방(scripts/fog-harbor-art)의 kit을 그대로 빌려 쓴다.

단위: 1 = 화면의 논리 픽셀 10. x는 오른쪽, y는 안쪽, z는 높이. 모든 것은 앞(-y)을 본다.
"""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../fog-harbor-art'))

from kit import *  # noqa: E402,F401,F403
from kit import ball, camera, ground_shadow, group, mat, reset, rod, sky, sun, tube  # noqa: E402
from people import shell  # noqa: E402,F401


def studio(size, tilt=14, foot=3, power=1.0, shadow=True):
    """밤하늘 아래 포근한 조명. 앞 왼쪽 위에서 따뜻한 빛, 뒤에서 푸른 빛이 가장자리를 띄운다.
    작은 그림이 어두운 바탕에서 또렷하도록 안개섬보다 색을 조금 더 살린다."""
    scene = reset()
    scene.view_settings.look = os.environ.get('LOOK', 'AgX - Punchy')
    scene.view_settings.exposure = 0.1
    sky((0.55, 0.58, 0.95), 0.8)
    sun(-112, 48, (1, 0.88, 0.72), 3.4 * power, 9)
    sun(40, 28, (0.55, 0.65, 1), 1.8 * power, 14)
    camera(size[0], size[1], foot, pitch=tilt)
    if shadow:
        ground_shadow()


def fur(name, color, dark=None, scale=6, bump=0.35):
    return mat(name, color, 0.8, 'cloth', dark, scale, bump, sheen=0.6, subsurf=0.08)


def gloss(name, color, dark=None, rough=0.25, coat=0.6):
    return mat(name, color, rough, 'noise', dark, 3, 0.08, coat=coat)


def plain(name, color, rough=0.5, **more):
    return mat(name, color, rough, 'plain', **more)


def eyes(g, x, y, z, r, gap=None, color='#1c1424', angry=0.0, lid=None, tall=1.25):
    """반짝이는 동그란 두 눈. angry는 눈썹이 기우는 정도(도)."""
    gap = gap if gap is not None else x
    dark = plain('eye' + color, color, 0.05, coat=1)
    shine = plain('shine', '#ffffff', 0.3, glow=3)
    for s in (-1, 1):
        ball((s * gap, y, z), (r, r * 0.55, r * tall), dark, g, detail=3)
        ball((s * gap - r * 0.32, y - r * 0.5, z + r * 0.42), (r * 0.34, r * 0.15, r * 0.38), shine, g, detail=2)
        ball((s * gap + r * 0.3, y - r * 0.52, z - r * 0.45), (r * 0.14, r * 0.08, r * 0.14), shine, g, detail=1)
        if angry:
            a = math.radians(angry)
            dx, dz = math.cos(a) * r * 1.1, math.sin(a) * r * 1.1
            tube([(s * gap - s * dx, y - r * 0.2, z + r * 1.55 + dz), (s * gap + s * dx, y - r * 0.2, z + r * 1.55 - dz)], r * 0.24, lid or dark, g)


def cheeks(g, gap, y, z, r, color='#ff8fa3'):
    blush = plain('blush' + color, color, 0.7, subsurf=0.3)
    for s in (-1, 1):
        ball((s * gap, y, z), (r, r * 0.35, r * 0.62), blush, g, detail=2)


def smile(g, y, z, w, color='#3a2030', frown=False):
    line = plain('mouth' + color, color, 0.6)
    d = -1 if frown else 1
    tube([(-w, y + 0.02, z + 0.02 * d * w * 10), (-w * 0.4, y, z - 0.35 * w * d), (w * 0.4, y, z - 0.35 * w * d), (w, y + 0.02, z + 0.02 * d * w * 10)], w * 0.16, line, g)


def star_mesh(name, r, inner, depth, material, parent=None, points=5, at=(0, 0, 0), rot=(90, 0, 0)):
    """통통한 별: 가운데가 볼록한 다섯 꼭지 별. rot 기본값은 앞(-y)을 보게 세운다."""
    from kit import mesh
    verts = [(0, 0, depth), (0, 0, -depth)]
    n = points * 2
    for i in range(n):
        a = math.pi / 2 + i / n * math.tau
        rr = r if i % 2 == 0 else r * inner
        verts.append((math.cos(a) * rr, math.sin(a) * rr, 0))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 2 + i, 2 + j))
        faces.append((1, 2 + j, 2 + i))
    ob = mesh(name, verts, faces, material, bevel=r * 0.08)
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.levels = mod.render_levels = 1
    ob.location = at
    ob.rotation_euler = tuple(math.radians(v) for v in rot)
    ob.parent = parent
    return ob


def heart_mesh(name, size, depth, material, parent=None, at=(0, 0, 0), rot=(90, 0, 0)):
    """통통한 하트"""
    from kit import mesh
    outline = []
    for i in range(48):
        t = i / 48 * math.tau
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        outline.append((x / 17 * size, y / 17 * size + size * 0.1))
    verts = [(0, 0, depth), (0, 0, -depth)] + [(x, y, 0) for x, y in outline]
    faces = []
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 2 + i, 2 + j))
        faces.append((1, 2 + j, 2 + i))
    ob = mesh(name, verts, faces, material)
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.levels = mod.render_levels = 2
    ob.location = at
    ob.rotation_euler = tuple(math.radians(v) for v in rot)
    ob.parent = parent
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def puff(g, at, r, material, count=7, spread=1.0, squash=0.75, detail=3):
    """구름/솜 덩어리: 공 여러 개를 겹친다."""
    from kit import rng
    x0, y0, z0 = at
    ball(at, (r, r * 0.9, r * squash), material, g, 0.04, detail)
    for k in range(count):
        a = k / count * math.tau + rng.uniform(-0.2, 0.2)
        rr = r * rng.uniform(0.55, 0.75)
        ball((x0 + math.cos(a) * r * 0.75 * spread, y0 + math.sin(a) * r * 0.55 * spread, z0 + rng.uniform(-0.1, 0.35) * r), (rr, rr * 0.9, rr * squash * 1.05), material, g, 0.05, detail)
