"""행운 슬롯 그림 공방의 공통 도구. 재질과 모양, 조명은 안개섬의 공방(scripts/fog-harbor-art/kit.py)을 함께 쓰고,
여기에는 슬롯에만 쓰는 것(앞에서 보는 아이콘의 조명, 납작한 판을 도톰하게 빼내는 모양)을 둔다.

단위: 1 = 화면의 논리 픽셀 10. x는 오른쪽, z는 위, 그림의 앞면은 -y(카메라 쪽)를 본다.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../fog-harbor-art'))

import bpy  # noqa: E402
from kit import ball, box, camera, finish, group, hexc, lathe, mat, mesh, reset, rod, seed, sheet, sky, sun, tube  # noqa: E402,F401


def studio(width, height, pitch=14):
    """아이콘 사진관: 왼쪽 위 앞에서 오는 따뜻한 빛, 오른쪽 뒤에서 가장자리를 비추는 찬 빛, 밝은 하늘"""
    reset()
    sky((0.86, 0.84, 0.92), 1.05)
    sun(-140, 40, (1, 0.93, 0.82), 3.2, 12)
    sun(35, 25, (0.72, 0.8, 1), 1.6, 14)
    sun(-90, 70, (1, 1, 1), 0.8, 30)
    camera(width, height, height / 2, pitch=pitch)
    tone()


def flat_studio(width, height):
    """바로 위에서 내려다보는 사진관(기계의 몸통, 릴). 빛은 화면의 왼쪽 위에서 온다."""
    reset()
    sky((0.86, 0.84, 0.92), 0.9)
    sun(140, 50, (1, 0.93, 0.82), 3.0, 14)
    sun(-45, 35, (0.72, 0.8, 1), 0.8, 20)
    cam = camera(width, height, height / 2, pitch=90)
    cam.location = (0, 0, 100)
    cam.rotation_euler = (0, 0, 0)
    tone()


def tone():
    """AgX는 짙은 색을 바래게 해서, 카지노 그림답게 또렷한 색이 나오도록 Standard로 굽는다."""
    view = bpy.context.scene.view_settings
    view.view_transform = 'Standard'
    view.look = 'Medium High Contrast'
    view.exposure = -0.35


def slab(points, depth, material, at=(0, 0, 0), bevel=0.12, offset=0.0, tilt=(0, 0, 0), parent=None, res=4, flat=False):
    """(x, z) 점으로 된 납작한 모양을 앞뒤로 depth만큼 도톰하게 빼내고 가장자리를 둥글린다.
    offset을 주면 그만큼 둘레가 부풀거나(+) 줄어든다(-). flat이면 바닥에 눕힌다(x, y 평면)."""
    data = bpy.data.curves.new('slab', 'CURVE')
    data.dimensions = '2D'
    data.fill_mode = 'BOTH'
    data.extrude = max(0.001, depth / 2 - bevel)
    data.bevel_depth = bevel
    data.bevel_resolution = res
    data.offset = offset - bevel * 0.0
    spline = data.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for i, (x, z) in enumerate(points):
        spline.points[i].co = (x, z, 0, 1)
    spline.use_cyclic_u = True
    ob = bpy.data.objects.new('slab', data)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    ob.location = at
    rx, ry, rz = (math.radians(t) for t in tilt)
    ob.rotation_euler = (rx if flat else math.radians(90) + rx, ry, rz)
    ob.parent = parent
    return ob


def smooth_loop(points, steps=6):
    """꼭짓점을 잇는 둥근 닫힌 곡선(Catmull-Rom)"""
    out = []
    n = len(points)
    for i in range(n):
        p0, p1, p2, p3 = (points[(i + k) % n] for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    return out


def rounded_rect(w, h, r, steps=8):
    pts = []
    for cx, cy, start in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for s in range(steps + 1):
            a = math.radians(start + 90 * s / steps)
            pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


def star_points(r, inner=0.5, count=5):
    return [(math.cos(math.pi / 2 + i * math.pi / count) * (r if i % 2 == 0 else r * inner),
             math.sin(math.pi / 2 + i * math.pi / count) * (r if i % 2 == 0 else r * inner)) for i in range(count * 2)]


def render(path, width, height, density, samples=96):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.resolution_x = round(width * density)
    scene.render.resolution_y = round(height * density)
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ───────── 자주 쓰는 재질 ─────────

def gold(shade='#f2b83a', rough=0.28):
    return mat('gold', shade, rough, 'plain', metal=0.9, coat=0.3)


def glossy(name, color, dark=None, rough=0.22, subsurf=0.0):
    return mat(name, color, rough, 'plain', coat=1.0, subsurf=subsurf)
