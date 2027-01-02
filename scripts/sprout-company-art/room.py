"""사무실 다섯 단계의 벽과 바닥, 그리고 꾸미기 벽지와 바닥에 쓰는 흰 방.

그림 한 장은 ROOM(논리 너비 × 높이)이고, 벽이 바닥과 만나는 줄이 위에서 ROOM_LINE만큼 아래에 온다.
앱은 이 줄을 첫 줄 책상 뒤에 맞춰 놓고 방의 크기만큼 잘라 쓴다.
흰 방(shell)은 꾸미기 벽지나 바닥의 색과 무늬 위에 곱하기로 얹어 빛과 그림자만 입힌다.
"""
import math

import bpy
from common import PITCH, box, boxes, fabric, kit, mat, oak, plastic, render, rng, seed, studio

ROOM = (224, 660)
ROOM_LINE = 240
_P = math.radians(PITCH)
HALF = ROOM[0] / 20 + 1.5
DEEP = (ROOM[1] - ROOM_LINE) / 10 / math.sin(_P) + 2
TALL = ROOM_LINE / 10 / math.cos(_P) + 2


def paint(color, rough=0.85, spots=0.0):
    if spots:
        return mat('plaster', color, rough, 'stone', tuple(c * (1 - spots) for c in kit.hexc(color)), 1.4, 0.15)
    return mat('paint', color, rough, 'noise', tuple(c * 0.97 for c in kit.hexc(color)), 2, 0.05)


def wall(material, base):
    box((HALF * 2, 0.5, TALL), (0, 0.25, 0), material)
    box((HALF * 2, 0.12, 0.55), (0, -0.06, 0), base, bevel=0.03)


def planks(color, dark, row=0.95, length=(3.2, 6.5), gap=0.03, vary=0.14):
    m = mat('plank', color, 0.5, 'wood', dark, scale=3.5, bump=0.35, vary=vary, coat=0.2)
    items = []
    y = 0.0
    while y > -DEEP:
        x = -HALF - rng.uniform(0, length[1])
        while x < HALF:
            n = rng.uniform(*length)
            items.append(((n - gap, row - gap / math.sin(_P) * 0.6, 0.12), (x + n / 2, y - row / 2, -0.06), None))
            x += n
        y -= row
    boxes(items, m, bevel=0.02)
    box((HALF * 2, DEEP, 0.05), (0, -DEEP / 2, -0.2), mat('gapfill', dark, 0.9, 'plain'), bevel=0)


def tiles(colors, size, gap=0.05, grout='#c9c3bb', rough=0.3, coat=0.4, kind='stone', checker=False, scale=1.2):
    mats = [mat('tile', c, rough, kind, tuple(v * 0.9 for v in kit.hexc(c)), scale, 0.08, vary=0.05, coat=coat) for c in colors]
    groups = [[] for _ in colors]
    y, r = 0.0, 0
    while y > -DEEP:
        x, c = -HALF - size / 2, 0
        while x < HALF:
            k = (r + c) % len(colors) if checker else 0
            groups[k].append(((size - gap, size - gap / math.sin(_P) * 0.7, 0.1), (x + size / 2, y - size / 2, -0.05), None))
            x += size
            c += 1
        y -= size
        r += 1
    for items, m in zip(groups, mats):
        if items:
            boxes(items, m, bevel=0.015)
    box((HALF * 2, DEEP, 0.05), (0, -DEEP / 2, -0.1), mat('grout', grout, 0.9, 'plain'), bevel=0)


def carpet(color, dark, size=3.0):
    """카펫 타일: 결이 칸마다 엇갈린다."""
    a = mat('carpet', color, 0.95, 'cloth', dark, 2.2, 0.5, sheen=0.5, stretch=(1, 3, 1))
    b = mat('carpet2', color, 0.95, 'cloth', dark, 2.2, 0.5, sheen=0.5, stretch=(3, 1, 1))
    sets = ([], [])
    y, r = 0.0, 0
    while y > -DEEP:
        x, c = -HALF - 1, 0
        while x < HALF:
            sets[(r + c) % 2].append(((size - 0.04, size - 0.1, 0.08), (x + size / 2, y - size / 2, -0.04), None))
            x += size
            c += 1
        y -= size
        r += 1
    boxes(sets[0], a, bevel=0.01)
    boxes(sets[1], b, bevel=0.01)
    box((HALF * 2, DEEP, 0.05), (0, -DEEP / 2, -0.1), mat('under', dark, 0.9, 'plain'), bevel=0)


def wainscot(color, height=3.2):
    """벽 아래쪽의 판벽"""
    panel = mat('panel', color, 0.5, 'plain', coat=0.15)
    box((HALF * 2, 0.16, height), (0, -0.03, 0), panel, bevel=0.02)
    box((HALF * 2, 0.26, 0.16), (0, -0.08, height - 0.05), panel, bevel=0.04)
    x = -HALF + 1
    while x < HALF:
        box((2.4, 0.06, height - 1.2), (x + 1.2, -0.13, 0.7), panel, bevel=0.05)
        x += 3.0


def slats(color, height=4.2):
    wood = oak(color, tuple(c * 0.7 for c in kit.hexc(color)))
    x = -HALF
    while x < HALF:
        box((0.32, 0.18, height), (x + 0.2, -0.05, 0.5), wood, bevel=0.02)
        x += 0.5
    box((HALF * 2, 0.1, height), (0, 0.06, 0.5), mat('slatback', '#3b2f2a', 0.8, 'plain'), bevel=0)


def shell():
    white = mat('white', '#ffffff', 0.9, 'plain')
    wall(white, white)
    box((HALF * 2, DEEP, 0.1), (0, -DEEP / 2, -0.1), white, bevel=0)


def tier(n):
    if n == 0:
        # 옥탑방: 거친 회벽과 낡은 마루
        wall(paint('#efe3cf', 0.9, 0.08), oak('#a97a4e', '#7a5232'))
        planks('#c4946a', '#8d6139', row=1.0, vary=0.22)
    elif n == 1:
        # 작은 사무실: 하늘빛 벽과 카펫 타일
        wall(paint('#e6eef7'), plastic('#ffffff', 0.5))
        carpet('#a3b1c6', '#7f8ea6', 4.0)
    elif n == 2:
        # 한 층 사무실: 연보랏빛 벽, 흰 판벽, 밝은 참나무 마루
        wall(paint('#ebe4f6'), plastic('#ffffff', 0.5))
        wainscot('#fbf9fd')
        planks('#e0bd8f', '#b98f5e', row=0.8, length=(4, 7), vary=0.1)
    elif n == 3:
        # 두 층 사무실: 민트빛 벽과 큰 돌 타일
        wall(paint('#ddefe6'), plastic('#f4f4f2', 0.5))
        box((HALF * 2, 0.12, 0.14), (0, -0.05, 4.6), oak('#c9a070', '#9a7248'), bevel=0.03)
        tiles(['#e3e0da'], 4.0, 0.06, '#bdb7ae', rough=0.35, coat=0.5, scale=0.8)
    else:
        # 사옥: 따뜻한 흰 벽, 나무 살 벽, 대리석 바둑판
        wall(paint('#f8f1ee'), oak('#8a6446', '#5d4030'))
        slats('#b98d62')
        tiles(['#f4eeec', '#e1d3d7'], 3.0, 0.03, '#d8cdd0', rough=0.18, coat=0.8, kind='noise', checker=True, scale=2.2)


def bake(name, folder, density=3, samples=40):
    seed(f'room{name}')
    foot = ROOM[1] - ROOM_LINE
    studio((ROOM[0], ROOM[1], foot), shadow=False)
    scene = bpy.context.scene
    scene.render.film_transparent = False
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.35
    scene.view_settings.exposure = -0.1
    # 왼쪽 창에서 드는 볕: 왼쪽 위가 밝고 오른쪽 아래로 갈수록 조금 어둡다.
    window_light = bpy.data.lights.new('window', 'AREA')
    window_light.energy = 9000
    window_light.size = 14
    window_light.color = (1, 0.92, 0.8)
    ob = bpy.data.objects.new('window', window_light)
    bpy.context.collection.objects.link(ob)
    ob.location = (-26, -18, 20)
    from mathutils import Vector
    ob.rotation_euler = (Vector((4, -6, 0)) - ob.location).to_track_quat('-Z', 'Y').to_euler()
    if name == 'shell':
        shell()
    else:
        tier(int(name))
    render(f'{folder}/room-{name}.png', ROOM[0], ROOM[1], density, samples)
