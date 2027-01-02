"""텃밭의 바탕: 벌레가 내려오는 풀밭, 울타리 아래의 텃밭 흙과 동료가 서는 두둑 스물넷, 울타리.
풀밭과 흙은 바로 위에서 내려다본다. 그림의 가로는 게임 화면의 가로(240) 그대로다.
좌표: 모형의 x 1 = 화면 10픽셀(가운데가 0), y는 그림의 아래 끝이 0이고 위로 는다."""
import math

from base import *

W = 240
FIELD_H = 480  # 풀밭은 길게 구워 두고 화면 길이에 맞게 위쪽을 잘라 쓴다.
GARDEN_H = 112  # 울타리 2픽셀 위부터 화면 아래 끝 너머까지
FENCE_H = 26
CELL, LEFT, RIGHT, TOP, ROWS, COLS = 22, 10, 142, 8, 3, 4  # TOP: 그림의 위 끝에서 첫 줄 두둑까지(울타리 아래 6 + 위 여백 2)


def flat(width, height, pitch=90):
    reset()
    sky((0.66, 0.7, 0.8), 1.0)
    sun(-120, 50, (1, 0.92, 0.8), 2.6, 12)
    camera(width, height, 0, pitch)
    scene = bpy.context.scene
    scene.render.film_transparent = False
    scene.view_settings.exposure = -0.1
    scene.view_settings.look = 'AgX - Medium High Contrast'


def at(px, py, height):
    """그림의 (px, py)(왼쪽 위가 0) 자리의 모형 좌표"""
    return ((px - W / 2) / UNIT, (height - py) / UNIT)


def plane(height, material, z=0.0):
    w, h = W / UNIT + 4, height / UNIT + 4
    y0 = height / UNIT / 2
    return mesh('ground', [(-w / 2, y0 - h / 2, z), (w / 2, y0 - h / 2, z), (w / 2, y0 + h / 2, z), (-w / 2, y0 + h / 2, z)], [(0, 1, 2, 3)], material)


def tuft(x, y, size, material, count=5):
    for k in range(count):
        a = k / count * math.tau + rng.uniform(-0.4, 0.4)
        lean = rng.uniform(0.25, 0.5)
        h = size * rng.uniform(0.7, 1.1)
        rod((x + math.cos(a) * 0.04, y + math.sin(a) * 0.04, 0), (x + math.cos(a) * lean * h, y + math.sin(a) * lean * h, h), 0.045 * size / 0.5, material, None, 0.004, sides=5)


def flower(x, y, color):
    petal = mat('fl' + color, color, 0.5, 'plain', subsurf=0.3)
    for k in range(5):
        a = k / 5 * math.tau
        ball((x + math.cos(a) * 0.07, y + math.sin(a) * 0.07, 0.08), (0.06, 0.06, 0.025), petal, None, detail=1)
    ball((x, y, 0.1), 0.03, plain('flc', '#ffd84a', 0.5), None, detail=1)


def field(density, samples):
    flat(W, FIELD_H)
    grass = mat('grass', '#cdf2b6', 0.9, 'noise', '#bfeaa5', 0.18, 0.08)
    plane(FIELD_H, grass)
    blades = [mat('blade', '#c2efa6', 0.6, 'plain', subsurf=0.4, glow=0.15), mat('blade2', '#d0f4b6', 0.6, 'plain', subsurf=0.4, glow=0.15), mat('blade3', '#b4e899', 0.6, 'plain', subsurf=0.4, glow=0.15)]
    for k in range(80):
        x, y = rng.uniform(-11.5, 11.5), rng.uniform(0.2, FIELD_H / UNIT - 0.2)
        m = rng.choice(blades)
        for j in range(rng.randint(2, 4)):
            tuft(x + rng.uniform(-0.3, 0.3), y + rng.uniform(-0.2, 0.2), rng.uniform(0.5, 0.85), m, rng.randint(5, 8))
    # 토끼풀 무더기
    clover = mat('clover', '#b6e8a0', 0.55, 'plain', subsurf=0.3)
    for k in range(26):
        cx, cy = rng.uniform(-11, 11), rng.uniform(0.5, FIELD_H / UNIT - 0.5)
        for j in range(rng.randint(3, 6)):
            x, y = cx + rng.uniform(-0.45, 0.45), cy + rng.uniform(-0.35, 0.35)
            for a in range(3):
                t = a / 3 * math.tau + j
                ball((x + math.cos(t) * 0.09, y + math.sin(t) * 0.09, 0.06), (0.09, 0.09, 0.025), clover, None, detail=1)
    for k in range(40):
        x, y = rng.uniform(-11.5, 11.5), rng.uniform(0.2, FIELD_H / UNIT - 0.2)
        flower(x, y, rng.choice(['#ffffff', '#fff3b0', '#ffd0dc', '#e6dcff']))
    pebble = mat('pebble', '#e6dccb', 0.8, 'stone', '#c8bca8', 6, 0.3)
    for k in range(22):
        x, y = rng.uniform(-11.5, 11.5), rng.uniform(0.2, FIELD_H / UNIT - 0.2)
        rock((x, y, -0.03), rng.uniform(0.06, 0.12), pebble)
    render(f'{FOLDER}/field.png', W, FIELD_H, density, samples)


def garden(density, samples):
    flat(W, GARDEN_H)
    soil = mat('soil', '#ead0b4', 0.95, 'noise', '#d8b894', 0.8, 0.3)
    plane(GARDEN_H, soil)
    # 두둑: 북돋운 흙
    ridge = mat('ridge', '#e2bb95', 0.95, 'stone', '#cba27a', 3.5, 0.5)
    for row in range(ROWS):
        for col in range(COLS * 2):
            left = (LEFT + col * CELL) if col < COLS else (RIGHT + (col - COLS) * CELL)
            x, y = at(left + CELL / 2, TOP + row * CELL + CELL / 2, GARDEN_H)
            ball((x, y, -0.1), (0.98, 0.96, 0.34), ridge, None, 0.06, 4, freq=3)
            # 두둑 위의 고랑 두 줄
            for dy in (-0.3, 0.3):
                ball((x, y + dy, 0.2), (0.7, 0.07, 0.04), mat('furrow', '#cfa884', 0.95, 'plain'), None, detail=2)
    # 물총이 서는 가운데 길: 디딤돌 셋
    stone = mat('step', '#e2d6c6', 0.8, 'stone', '#c6b8a4', 4, 0.3)
    for k, py in enumerate((20, 46, 72)):
        x, y = at(W / 2 + (k - 1) * 1.5, py, GARDEN_H)
        ball((x, y, -0.05), (0.75, 0.58, 0.14), stone, None, 0.08, 3, freq=2)
    # 가장자리의 작은 새싹과 자갈
    leaf = mat('sprout', '#8fd6a0', 0.5, 'plain', subsurf=0.3)
    pebble = mat('pebble', '#e0d2bf', 0.8, 'stone', '#c2b29c', 6, 0.3)
    for k in range(18):
        px = rng.choice([rng.uniform(2, 8), rng.uniform(100, 112), rng.uniform(128, 140), rng.uniform(232, 238)])
        x, y = at(px, rng.uniform(8, 100), GARDEN_H)
        rock((x, y, -0.03), rng.uniform(0.07, 0.13), pebble)
    render(f'{FOLDER}/garden.png', W, GARDEN_H, density, samples)


def fence(density, samples):
    """말뚝 울타리. 울타리 선(fenceY)이 그림 위에서 16 아래에 온다."""
    reset()
    sky((0.62, 0.66, 0.78), 0.95)
    sun(-118, 56, (1, 0.9, 0.76), 3.0, 10)
    sun(60, 30, (0.66, 0.74, 1), 1.2, 14)
    camera(W + 8, FENCE_H, 5, 40)
    scene = bpy.context.scene
    scene.view_settings.exposure = -0.15
    scene.view_settings.look = 'AgX - High Contrast'
    ground_shadow(80)
    wood = mat('fwood', '#f3cfa6', 0.6, 'wood', '#dcae80', 2.5, 0.2, vary=0.12)
    rail = mat('frail', '#e6b98c', 0.6, 'wood', '#c99a6c', 2.5, 0.2)
    items = []
    x = -W / 2 / UNIT + 0.2
    pitch = 1.2
    turn = None
    while x < W / 2 / UNIT:
        h = 1.75 + rng.uniform(-0.06, 0.06)
        items.append(((0.8, 0.24, h), (x + 0.4, 0, h / 2), None))
        x += pitch
    boxes(items, wood, None, 0.06)
    # 뾰족한 머리
    for size, c, _ in items:
        px, _, pz = c
        top = size[2]
        verts = [(px - 0.4, -0.12, top), (px + 0.4, -0.12, top), (px, -0.12, top + 0.38), (px - 0.4, 0.12, top), (px + 0.4, 0.12, top), (px, 0.12, top + 0.38)]
        mesh('tip', verts, [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], wood, 0.04)
    box((W / UNIT + 1, 0.16, 0.28), (0, -0.2, 0.55), rail, None, 0.06)
    box((W / UNIT + 1, 0.16, 0.28), (0, -0.2, 1.3), rail, None, 0.06)
    render(f'{FOLDER}/fence.png', W + 8, FENCE_H, density, samples)


ART = {'field': field, 'garden': garden, 'fence': fence}
FOLDER = '/tmp/garden-art'


def bake(name, tier, folder, density=None, samples=96):
    global FOLDER
    FOLDER = folder
    seed(name)
    dense = {'field': 3, 'garden': 4, 'fence': 4}[name] if density is None or density >= 5 else density
    ART[name](dense, samples)
