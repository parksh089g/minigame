"""배경과 탑: 구역마다의 구름바다(sky), 싸움터의 구름 발판(ground), 갈림길 탑의 벽·턱·지붕·문·창·구름.

하늘의 빛깔과 별은 pack.py가 그리고, 여기서는 그 위에 얹을 구름과 섬만 투명한 바탕에 굽는다.
벽과 턱은 옆으로 이어 붙여도 이음매가 보이지 않게 한 주기만큼만 찍는다.
"""
import math

import bpy

from ct import *  # noqa: F401,F403
from ct import gloss, plain, puff, star_mesh
from kit import ball, box, boxes, camera, group, lathe, mat, render, reset, rng, rock, rod, seed, sky, sun, tube, lamp

# 구역마다의 빛: (하늘빛, 달빛, 달빛 세기, 가장자리 빛, 구름 색, 구름 그늘)
ACTS = [
    ((0.35, 0.42, 0.85), (0.85, 0.9, 1.0), 2.6, (1.0, 0.8, 0.6), '#e8eeff', '#8a9ad8'),
    ((0.55, 0.35, 0.7), (1.0, 0.85, 0.9), 2.6, (1.0, 0.7, 0.55), '#f6e6f6', '#a27ab8'),
    ((0.25, 0.55, 0.65), (0.85, 1.0, 0.98), 2.6, (1.0, 0.9, 0.65), '#e6fbff', '#6aa8b8'),
]


def light(act, tilt, width, height, foot):
    top, moon, power, rim, _, _ = ACTS[act]
    scene = reset()
    scene.view_settings.look = 'AgX - Punchy'
    scene.view_settings.exposure = 0.15
    sky(top, 0.9)
    sun(-120, 50, moon, power, 10)
    sun(60, 20, rim, 1.2, 16)
    camera(width, height, foot, pitch=tilt)


def cloud_mat(act):
    _, _, _, _, color, dark = ACTS[act]
    return mat('cloud%d' % act, color, 0.95, 'cloth', dark, 1.6, 0.25, sheen=0.5, subsurf=0.35)


def bank(g, x0, x1, z, r, material, y=0.0, count=None, lift=0.6):
    """옆으로 길게 늘어선 구름 둑"""
    n = count or max(3, int((x1 - x0) / (r * 0.9)))
    for k in range(n):
        x = x0 + (x1 - x0) * (k + rng.uniform(-0.3, 0.3)) / max(1, n - 1)
        rr = r * rng.uniform(0.7, 1.15)
        puff(g, (x, y + rng.uniform(-0.5, 0.5), z + rng.uniform(0, lift) * r), rr, material, 6, 1.1, 0.7, 3)


def island(g, at, size, act):
    """떠 있는 작은 섬: 아래로 뾰족한 흙덩이 위에 그 구역의 것이 선다."""
    i = group(at, rng.uniform(-20, 20), g, size)
    soil = mat('soil%d' % act, ('#8a6a5a', '#8a6a7a', '#6a7a8a')[act], 0.9, 'stone', ('#4a3430', '#4a3448', '#3a4458')[act], 4, 0.5)
    top = mat('turf%d' % act, ('#7ac86a', '#c8a0d8', '#8ae0d0')[act], 0.9, 'cloth', ('#3a8a3a', '#8a5aa8', '#3a9a9a')[act], 4, 0.4, sheen=0.3)
    lathe([(0.0, -2.2), (0.5, -1.6), (1.2, -0.8), (1.6, -0.2), (1.7, 0.0), (0.0, 0.05)], soil, (0, 0, 0), i, 10, smooth=False)
    lathe([(1.72, -0.05), (1.78, 0.1), (1.6, 0.22), (0.0, 0.25)], top, (0, 0, 0), i, 24)
    if act == 0:
        for k in range(3):
            x = rng.uniform(-1.0, 1.0)
            rod((x, rng.uniform(-0.5, 0.5), 0.2), (x, 0, 0.9), 0.08, mat('trunk', '#7a5234', 0.8, 'wood', '#4a3020', 5, 0.2), i)
            ball((x, 0, 1.25), (0.45, 0.45, 0.55), top, i, 0.1, 2)
    elif act == 1:
        for k in range(2):
            rock((rng.uniform(-0.8, 0.8), rng.uniform(-0.4, 0.4), 0.2), 0.45, mat('rk', '#a898b8', 0.85, 'stone', '#6a5a7a', 5, 0.5), i)
        rod((0.6, 0, 0.2), (0.6, 0, 1.6), 0.06, plain('pole', '#f0e0d0', 0.6), i)
        tube([(0.6, 0, 1.55), (1.0, -0.05, 1.5), (1.4, -0.05, 1.58)], 0.1, plain('flag1', '#ff8a9a', 0.7), i, [1, 0.8, 0.4]).scale = (1, 0.3, 1)
    else:
        for k in range(3):
            x = rng.uniform(-0.9, 0.9)
            lathe([(0.0, 0.0), (0.22, 0.3), (0.0, 1.2 + rng.uniform(0, 0.5))], plain('crys', '#bff6ff', 0.05, clear=0.3, glow=0.8, coat=1), (x, rng.uniform(-0.3, 0.3), 0.15), i, 6)
    return i


def bake_sky(act, folder, density, samples):
    """구역의 구름바다. 240 × 540 논리 픽셀, 아래에 붙여 쓴다."""
    W, H = 240, 540
    light(act, 6, W, H, 0)
    seed(f'sky{act}')
    c = cloud_mat(act)
    g = group((0, 0, 0), 0)
    # 아래: 두껍게 깔린 구름바다(앞줄과 뒷줄)
    bank(g, -14, 14, 0.5, 2.6, c, y=-6, count=9, lift=0.4)
    bank(g, -14, 14, 3.5, 2.0, c, y=4, count=10, lift=0.6)
    bank(g, -14, 14, 7.5, 1.4, c, y=14, count=12, lift=0.8)
    # 양옆의 구름 기둥과 높이 뜬 조각 구름
    for s in (-1, 1):
        for k in range(3):
            puff(g, (s * rng.uniform(12.5, 14), 10, 12 + k * 7 + rng.uniform(-1, 1)), rng.uniform(1.3, 2.0), c, 6, 1.0, 0.65)
    for x, z, r in ((-6, 38, 1.1), (7, 30, 0.9), (-9, 24, 0.8), (4, 45, 0.7)):
        puff(g, (x, 20, z), r, c, 5, 1.2, 0.55)
    # 멀리 떠 있는 섬
    for x, z, sz in ((-9.5, 31, 0.75), (9.8, 24, 0.6)):
        island(g, (x, 24, z), sz, act)
    if act == 0:
        ball((9.2, 30, 39.5), 1.4, plain('moon', '#fff2c0', 0.5, glow=2.2), g, detail=4)
    elif act == 1:
        ball((-9.2, 30, 39.5), 1.25, plain('moon', '#ffd8e8', 0.5, glow=2.0), g, detail=4)
    else:
        for k in range(6):
            star_mesh('bigstar', rng.uniform(0.35, 0.7), 0.45, 0.15, plain('bstar', '#fff4b0', 0.3, glow=3), g,
                      at=(rng.choice([-1, 1]) * rng.uniform(6, 10.5), 30, rng.uniform(24, 46)), rot=(90 - 6, 0, rng.uniform(0, 70)))
    render(f'{folder}/sky-{act}.png', W, H, density, samples)


def bake_ground(act, folder, density, samples):
    """싸움터의 구름 발판. 240 × 70, 적이 위 가장자리에서 24쯤 아래에 선다."""
    W, H = 240, 70
    light(act, 28, W, H, 38)
    seed(f'ground{act}')
    c = cloud_mat(act)
    g = group((0, 0, 0), 0)
    # 평평한 윗면이 보이는 납작한 구름 띠
    for k in range(13):
        x = -12 + k * 2
        puff(g, (x + rng.uniform(-0.4, 0.4), rng.uniform(-0.6, 0.8), -0.9), rng.uniform(1.4, 1.9), c, 6, 1.2, 0.45, 3)
    for k in range(10):
        puff(g, (-11 + k * 2.4 + rng.uniform(-0.5, 0.5), -2.2, -1.6), rng.uniform(0.9, 1.3), c, 5, 1.1, 0.6, 3)
    # 구역마다의 꾸밈: 풀과 꽃, 바위, 별 결정
    if act == 0:
        turf = mat('tuft', '#8ad86a', 0.8, 'cloth', '#4a9a3a', 4, 0.3)
        for x in (-10.5, -7, 6.5, 10.8):
            for k in range(5):
                a = rng.uniform(-0.5, 0.5)
                tube([(x + k * 0.12, -0.6, -0.2), (x + k * 0.12 + a * 0.4, -0.7, 0.35), (x + k * 0.12 + a, -0.75, 0.6)], 0.07, turf, g, [1, 0.7, 0.1])
            ball((x + 0.3, -0.9, 0.35), 0.13, plain('flower', rng.choice(['#ffb3c4', '#fff2a0', '#c8b3ff']), 0.5), g, detail=2)
    elif act == 1:
        for x in (-10.8, 9.8):
            rock((x, 0.2, -0.3), 0.8, mat('grk', '#b8a8c8', 0.85, 'stone', '#6a5a7a', 5, 0.5), g)
        for x in (-6, 5):
            tube([(x - 1, -1.4, 0.2), (x, -1.5, 0.45), (x + 1.2, -1.5, 0.3)], 0.05, plain('gust', '#ffffff', 0.5, clear=0.5, glow=0.5), g, [0.2, 1, 0.2])
    else:
        for x in (-10.5, -8.8, 9.2, 11):
            lathe([(0.0, 0.0), (0.25, 0.35), (0.0, 1.1 + rng.uniform(0, 0.6))], plain('gcrys', '#bff6ff', 0.05, clear=0.3, glow=0.9, coat=1), (x, rng.uniform(-0.5, 0.3), -0.3), g, 6)
    render(f'{folder}/ground-{act}.png', W, H, density, samples)


def bake_pad(folder, density, samples):
    """토끼가 선 작은 구름 방석. 60 × 24"""
    light(0, 28, 60, 24, 12)
    seed('pad')
    c = cloud_mat(0)
    g = group((0, 0, 0), 0)
    puff(g, (0, 0, -0.5), 1.5, c, 7, 1.3, 0.4, 3)
    render(f'{folder}/pad.png', 60, 24, density, samples)


# ───────── 갈림길의 탑 ─────────

STONE = ('#efe4d6', '#b8a898')
BRICK_W, BRICK_H = 2.4, 1.2  # 한 주기(벽 그림): 가로 두 장, 세로 두 줄 = 48 × 24 논리 픽셀


def wall_light(width, height, foot):
    scene = reset()
    scene.view_settings.look = 'AgX - Punchy'
    scene.view_settings.exposure = 0.2
    scene.render.film_transparent = False
    sky((0.45, 0.5, 0.85), 0.9)
    sun(-115, 35, (1, 0.9, 0.78), 2.8, 6)
    camera(width, height, foot, pitch=0.0001)


def bake_wall(folder, density, samples):
    """탑의 돌벽. 48 × 24 논리 픽셀 한 주기로, 옆과 위아래로 이어 붙인다."""
    W, H = 48, 24
    wall_light(W, H, H / 2)
    seed('wall')
    stone = mat('wstone', STONE[0], 0.85, 'stone', STONE[1], 3, 0.6, vary=0.12)
    mortar = plain('mortar', '#8a7a8a', 0.9)
    box((20, 0.2, 10), (0, 0.15, -5), mortar, None, 0)
    items = []
    for row in range(-3, 4):
        off = (row % 2) * BRICK_W / 2
        for col in range(-6, 7):
            x = col * BRICK_W + off
            z = row * BRICK_H
            items.append(((BRICK_W - 0.14, 0.4, BRICK_H - 0.14), (x, 0, z), None))
    # 한 주기가 정확히 되풀이되도록 돌마다의 밝기를 자리로 정한다.
    ob = boxes(items, stone, None, 0.07)
    tones = []
    for row in range(-3, 4):
        for col in range(-6, 7):
            t = ((col % 2) * 0.6 + (row % 2) * 0.3 + ((col + row * 3) % 4) * 0.1) % 1
            tones += [t] * 6
    ob.data.attributes['tone'].data.foreach_set('value', tones)
    ob.location = (0, 0, BRICK_H / 4)
    render(f'{folder}/wall.png', W, H, density, samples)


def bake_ledge(folder, density, samples):
    """층 사이의 돌 턱. 48 × 10, 옆으로 이어 붙인다."""
    W, H = 48, 10
    wall_light(W, H, H / 2)
    scene = bpy.context.scene
    scene.render.film_transparent = True
    bpy.context.scene.camera.rotation_euler = (math.radians(80), 0, 0)
    seed('ledge')
    stone = mat('lstone', '#d8c8b8', 0.8, 'stone', '#9a8878', 3, 0.5)
    for col in range(-6, 7):
        box((2.36, 1.0, 0.6), (col * 2.4, -0.3, -0.35), stone, None, 0.1)
        box((2.36, 1.2, 0.18), (col * 2.4, -0.4, 0.2), stone, None, 0.06)
    render(f'{folder}/ledge.png', W, H, density, samples)


def bake_roof(folder, density, samples):
    """탑 꼭대기의 뾰족 지붕과 깃발. 200 × 70, 아래 가장자리가 탑 꼭대기에 닿는다."""
    W, H = 200, 70
    light(0, 12, W, H, 4)
    seed('roof')
    g = group((0, 0, 0), 0)
    tile = mat('roof', '#5a7ae8', 0.55, 'stone', '#2a40a0', 6, 0.4, coat=0.3)
    trim = plain('rtrim', '#ffd257', 0.35, metal=0.6)
    lathe([(0.0, 0.0), (9.6, 0.0), (9.9, 0.15), (9.6, 0.4), (0.0, 0.4)], mat('rbase', STONE[0], 0.85, 'stone', STONE[1], 3, 0.5), (0, 3, 0), g, 64)
    lathe([(9.2, 0.4), (9.4, 0.5), (6.5, 1.8), (3.0, 3.6), (0.8, 5.2), (0.0, 5.6)], tile, (0, 3, 0), g, 64)
    lathe([(9.25, 0.35), (9.5, 0.45), (9.3, 0.6), (9.1, 0.5)], trim, (0, 3, 0), g, 64)
    rod((0, 3, 5.4), (0, 3, 6.6), 0.08, trim, g)
    ball((0, 3, 5.55), 0.22, trim, g, detail=2)
    tube([(0, 2.9, 6.5), (0.8, 2.85, 6.35), (1.5, 2.85, 6.45)], 0.24, plain('flag', '#ffd257', 0.6), g, [1, 0.8, 0.3]).scale = (1, 0.3, 1)
    render(f'{folder}/roof.png', W, H, density, samples)


def bake_door(folder, density, samples):
    """고를 층의 아치 문. 64 × 66, 문틀이 밝고 안은 어둡다. 화면에서 크기를 맞춰 늘인다."""
    W, H = 64, 66
    wall_light(W, H, 0)
    bpy.context.scene.render.film_transparent = True
    seed('door')
    frame = mat('dframe', '#f2e6d8', 0.8, 'stone', '#b0a090', 3, 0.5, vary=0.15)
    inside = mat('dinside', '#3a3a6a', 0.9, 'cloth', '#1c1c3c', 3, 0.2)
    # 안쪽(아치 모양 판)
    r = 2.6
    pts = [(-r, 0), (-r, 3.5)] + [(math.cos(math.pi - t * math.pi / 16) * r, 3.5 + math.sin(math.pi - t * math.pi / 16) * r) for t in range(1, 16)] + [(r, 3.5), (r, 0)]
    from kit import mesh
    ob = mesh('arch', [(x, 0.3, z) for x, z in pts], [tuple(range(len(pts)))], inside)
    # 문틀: 아치를 따라 돌을 쌓는다.
    items = []
    for t in range(13):
        a = math.pi - t * math.pi / 12
        x, z = math.cos(a) * (r + 0.35), 3.5 + math.sin(a) * (r + 0.35)
        from mathutils import Matrix
        items.append(((0.7, 0.6, 0.95), (x, 0, z), Matrix.Rotation(-a + math.pi / 2, 3, 'Y')))
    for side in (-1, 1):
        for k in range(4):
            items.append(((0.7 + (k % 2) * 0.15, 0.6, 0.86), (side * (r + 0.35), 0, 0.45 + k * 0.88), None))
    boxes(items, frame, None, 0.08)
    box((r * 2 + 1.6, 0.9, 0.35), (0, -0.2, -0.3), frame, None, 0.08)
    render(f'{folder}/door.png', W, H, density, samples)


def bake_window(folder, density, samples):
    """아직 못 간 층의 작은 아치 창. 14 × 16"""
    W, H = 14, 16
    wall_light(W, H, 0)
    bpy.context.scene.render.film_transparent = True
    frame = mat('wframe', '#f2e6d8', 0.8, 'stone', '#b0a090', 3, 0.4)
    g = group((0, 0, 0.8), 0)
    glass = plain('wglow', '#ffcf7a', 0.5, glow=1.4)
    box((1.0, 0.1, 0.75), (0, 0.05, -0.75), glass, g, 0)
    ball((0, 0.05, 0.0), (0.5, 0.05, 0.5), glass, g, detail=3)
    tube([(-0.5, -0.1, -0.75), (-0.5, -0.1, 0.0)] + [(math.cos(math.pi - t * math.pi / 8) * 0.5, -0.1, math.sin(math.pi - t * math.pi / 8) * 0.5) for t in range(1, 8)] + [(0.5, -0.1, 0.0), (0.5, -0.1, -0.75)], 0.12, frame, g)
    box((0.06, 0.1, 1.2), (0, -0.05, -0.75), frame, g, 0.02)
    box((1.0, 0.1, 0.06), (0, -0.05, -0.3), frame, g, 0.02)
    box((1.4, 0.35, 0.18), (0, -0.2, -0.95), frame, g, 0.04)
    render(f'{folder}/window.png', W, H, density, samples)


def bake_puff(folder, density, samples):
    """층에 낀 구름. 36 × 18"""
    light(0, 10, 36, 18, 4)
    seed('puff')
    g = group((0, 0, 0), 0)
    puff(g, (0, 0, 0.5), 0.75, cloud_mat(0), 6, 1.6, 0.6)
    render(f'{folder}/puff.png', 36, 18, density, samples)


JOBS = {
    'sky-0': lambda f, d, s: bake_sky(0, f, d, s),
    'sky-1': lambda f, d, s: bake_sky(1, f, d, s),
    'sky-2': lambda f, d, s: bake_sky(2, f, d, s),
    'ground-0': lambda f, d, s: bake_ground(0, f, d, s),
    'ground-1': lambda f, d, s: bake_ground(1, f, d, s),
    'ground-2': lambda f, d, s: bake_ground(2, f, d, s),
    'pad': bake_pad,
    'wall': bake_wall,
    'ledge': bake_ledge,
    'roof': bake_roof,
    'door': bake_door,
    'window': bake_window,
    'puff': bake_puff,
}
DENSITY = {'sky-0': 3, 'sky-1': 3, 'sky-2': 3}


def bake(name, tier, folder, density=8, samples=96):
    JOBS[name](folder, min(density, DENSITY.get(name, 6)), samples)
