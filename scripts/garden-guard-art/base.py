"""텃밭 지키기 그림 공방의 공통 도구. 재질과 모양, 굽는 법은 안개섬 등대마을의 공방(scripts/fog-harbor-art/kit.py)을 함께 쓴다.

텃밭은 위에서 비스듬히 내려다본다. 벌레는 아래(울타리 쪽, -y)를 보고 내려오고, 동료는 위(+y, 벌레 쪽)를 보며 서지만
얼굴이 보여야 하므로 앞(-y)을 본다. 모형은 너비 44(논리 픽셀) 칸에 맞춰 만들고, 구울 때 칸 크기에 맞게 줄인다.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../fog-harbor-art'))

from kit import *  # noqa: E402,F401,F403
import bpy  # noqa: E402

PITCH = 52  # 텃밭을 내려다보는 각도(도)
MODEL = 44  # 모형을 만들 때 기준으로 삼는 칸의 너비(논리 픽셀)


def studio(width, height, foot, pitch=PITCH, power=1.0, shadow=True):
    """부드러운 봄볕. 왼쪽 위에서 해가 들고, 뒤에서 푸른 빛이 가장자리를 띄운다."""
    reset()
    sky((0.62, 0.66, 0.78), 0.95)
    sun(-118, 56, (1, 0.9, 0.76), 3.2 * power, 10)
    sun(60, 30, (0.66, 0.74, 1), 1.3 * power, 14)
    camera(width, height, foot, pitch)
    scene = bpy.context.scene
    scene.view_settings.exposure = -0.15
    scene.view_settings.look = 'AgX - High Contrast'
    if shadow:
        ground_shadow()


def holder(width, tilt=0.0):
    """모형을 올릴 묶음. 너비 width(논리 픽셀) 칸에 맞게 줄인다. tilt만큼 앞으로 숙인다."""
    g = group((0, 0, 0), 0, None, width / MODEL)
    g.rotation_euler = (math.radians(tilt), 0, 0)
    return g


# ───────── 재질 ─────────


def shade(color, k=0.8):
    """같은 빛깔의 조금 어두운 색"""
    parts = [int(color[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(c * k):02x}' for c in parts)


def clay(name, color, dark=None, rough=0.45, coat=0.35, scale=2.0, bump=0.06, subsurf=0.2):
    """말랑한 찰흙 같은 살갗. 얼룩은 아주 옅게만 둔다."""
    return mat(name, color, rough, 'noise', shade(color, 0.86), scale, bump, coat=coat, subsurf=subsurf)


def gloss(name, color, dark=None, scale=2.5):
    """윤이 나는 딱지"""
    return mat(name, color, 0.2, 'noise', shade(color, 0.88), scale, 0.02, coat=1.0)


def plain(name, color, rough=0.5, **extra):
    return mat(name, color, rough, 'plain', **extra)


def glass(name='wing', color='#dff1ff'):
    """얇은 날개"""
    return mat(name, color, 0.08, 'plain', clear=0.0, through=0.45, coat=1.0, glow=0.15)


INK = '#3a2a33'


def cute_eyes(g, at, gap, r, look=(0, -1, 0), mood='smile', blush=True, ink=INK, mouth=True):
    """동그랗고 까만 두 눈, 반짝이, 볼. at은 두 눈의 가운데. look은 얼굴이 보는 쪽(앞 -y)."""
    x0, y0, z0 = at
    # 위에서 내려다보므로 눈을 머리의 앞 위쪽에 둔다.
    y0, z0 = y0 + r * 0.35, z0 + r * 1.1
    dark = plain('eye', ink, 0.05, coat=1)
    shine = plain('shine', '#ffffff', 0.3, glow=3)
    for s in (-1, 1):
        x = x0 + s * gap / 2
        e = ball((x, y0, z0), (r, r * 0.6, r * 1.12), dark, g, detail=3)
        e.rotation_euler = (math.radians(-40), 0, 0)
        ball((x - r * 0.32, y0 - r * 0.45, z0 + r * 0.55), (r * 0.34, r * 0.2, r * 0.34), shine, g, detail=2)
        if blush:
            ball((x + s * r * 1.5, y0 + r * 0.1, z0 - r * 1.05), (r * 0.8, r * 0.3, r * 0.5), plain('blush', '#ff9fb6', 0.7, subsurf=0.3), g, detail=2)
        if mood == 'grumpy':
            tube([(x - s * r * 1.1, y0 - r * 0.3, z0 + r * 1.75), (x + s * r * 1.0, y0 - r * 0.3, z0 + r * 1.25)], r * 0.22, dark, g)
    if not mouth or mood == 'none':
        return
    m = plain('mouth', ink, 0.5)
    zm = z0 - r * 1.35
    if mood == 'grumpy':
        tube([(x0 - r * 0.6, y0 + r * 0.05, zm - r * 0.15), (x0, y0 - r * 0.02, zm + r * 0.2), (x0 + r * 0.6, y0 + r * 0.05, zm - r * 0.15)], r * 0.16, m, g)
    else:
        tube([(x0 - r * 0.6, y0 + r * 0.05, zm + r * 0.15), (x0, y0 - r * 0.02, zm - r * 0.25), (x0 + r * 0.6, y0 + r * 0.05, zm + r * 0.15)], r * 0.16, m, g)


def leg(g, root, knee, foot, r, material):
    tube([root, knee, foot], r, material, g, [1, 0.9, 0.6])
    ball(foot, r * 0.9, material, g, detail=2)


def feeler(g, root, tip, r, material, knob=None):
    mid = tuple((a + b) / 2 for a, b in zip(root, tip))
    mid = (mid[0] * 1.1, mid[1], mid[2] + 0.2)
    tube([root, mid, tip], r, material, g, [1, 0.9, 0.7])
    ball(tip, knob or r * 2.2, material, g, detail=2)
