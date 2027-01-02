"""책상, 컴퓨터, 벽과 바닥의 소품. 모두 사무실과 같은 각도에서 찍는다."""
import math

from common import (PITCH, ball, box, boxes, clay, fabric, glossy, glow, group, lathe, mat, metal, oak, plastic, render,
                    rod, seed, sheet, studio, tube, UNIT)
import bpy
from mathutils import Matrix, Vector

_P = math.radians(PITCH)

# 책상: 논리 너비, 그림 높이. 책상 윗면의 뒤쪽 끝이 그림의 위에서 DESK_TOP만큼 아래에 온다.
DESKS = {'wide': 68, 'narrow': 52}
DESK_H = 24
DESK_TOP = 2
DESK_DEPTH = 1.5
DESK_HEIGHT = 1.75


def foot_for(height, back_y, top_z, margin):
    """(0, back_y, top_z)가 그림의 위에서 margin만큼 아래에 오도록 하는 바닥의 높이(논리 픽셀)"""
    return height - margin - UNIT * (top_z * math.cos(_P) + back_y * math.sin(_P))


def desk(style, width):
    w = (width - 4) / UNIT
    d, h = DESK_DEPTH, DESK_HEIGHT
    g = group()
    if style == 'oak':
        top = oak('#dcb27e', '#b07d4b')
        leg = oak('#c79a66', '#946335')
        box((w, d, 0.2), (0, 0, h - 0.2), top, g, 0.05)
        for s in (-1, 1):
            box((0.22, d - 0.2, h - 0.2), (s * (w / 2 - 0.2), 0, 0), leg, g, 0.03)
        box((w - 0.5, 0.08, 0.55), (0, d / 2 - 0.3, h - 0.75), leg, g, 0.02)
        if width >= 60:
            # 왼쪽에 서랍 둘
            cab = oak('#e3bf90', '#b8875a')
            box((1.5, d - 0.25, h - 0.28), (-w / 2 + 1.05, 0, 0.04), cab, g, 0.04)
            knob = metal('#c9a35a', '#8a6a2a', 0.25)
            for z in (0.45, 1.05):
                box((1.36, 0.04, 0.52), (-w / 2 + 1.05, -d / 2 + 0.11, z), cab, g, 0.03)
                rod((-w / 2 + 0.85, -d / 2 + 0.05, z + 0.3), (-w / 2 + 1.25, -d / 2 + 0.05, z + 0.3), 0.04, knob, g)
    else:
        top = plastic('#f7f5f2', 0.35)
        frame = metal('#4a4f5c', '#2c3038', 0.35)
        box((w, d, 0.14), (0, 0, h - 0.14), top, g, 0.04)
        box((w - 0.1, d - 0.1, 0.05), (0, 0, h - 0.19), oak('#cfa979', '#a47a4c'), g, 0.01)
        for s in (-1, 1):
            rod((s * (w / 2 - 0.35), -d / 2 + 0.2, 0), (s * (w / 2 - 0.35), -d / 2 + 0.2, h - 0.2), 0.06, frame, g)
            rod((s * (w / 2 - 0.35), d / 2 - 0.2, 0), (s * (w / 2 - 0.35), d / 2 - 0.2, h - 0.2), 0.06, frame, g)
            rod((s * (w / 2 - 0.35), -d / 2 + 0.2, 0.05), (s * (w / 2 - 0.35), d / 2 - 0.2, 0.05), 0.05, frame, g)
        if width >= 60:
            cab = plastic('#e8edf2', 0.4)
            box((1.3, d - 0.35, h - 0.45), (-w / 2 + 1.1, 0, 0.08), cab, g, 0.05)
            for z in (0.4, 0.88):
                box((1.1, 0.03, 0.04), (-w / 2 + 1.1, -d / 2 + 0.17, z + 0.38), metal(), g, 0.01)
    # 책상 위의 작은 것들: 머그잔과 서류
    if width >= 60:
        mug = clay('#ffffff')
        lathe([(0.001, 0), (0.17, 0), (0.18, 0.32), (0.15, 0.32), (0.14, 0.05), (0.001, 0.05)], mug, (-w / 2 + 0.6, -0.15, h), g, 24)
        lathe([(0.001, 0.26), (0.15, 0.26)], mat('coffee', '#5a3624', 0.2, 'plain'), (-w / 2 + 0.6, -0.15, h), g, 24)
    paper = mat('paper', '#fbfaf6', 0.8, 'plain')
    box((0.75, 0.55, 0.04), (-w / 2 + (1.55 if width >= 60 else 0.9), 0.1, h), paper, g, 0.005, rot=(0, 0, 8))
    return g


def bake_desk(style, width, folder, density=6, samples=96):
    seed(f'desk{style}{width}')
    foot = foot_for(DESK_H, DESK_DEPTH / 2, DESK_HEIGHT, DESK_TOP)
    studio((width, DESK_H, foot))
    desk(style, width)
    render(f'{folder}/desk-{style}-{DESKS_NAME[width]}.png', width, DESK_H, density, samples)


DESKS_NAME = {v: k for k, v in DESKS.items()}

# ───────── 컴퓨터 ─────────

COMPUTER = (30, 26, 3)


def screen_mat(kind):
    """화면에 띄운 것: 코드, 그림, 표"""
    m = bpy.data.materials.new('screen')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Z'
    wave.inputs['Scale'].default_value = 7
    wave.inputs['Distortion'].default_value = 0
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 9
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    tint = {'code': (0.35, 0.8, 1.0), 'art': (1.0, 0.5, 0.7), 'sheet': (0.5, 1.0, 0.6)}[kind]
    ramp.color_ramp.elements[0].color = (0.012, 0.02, 0.055, 1)
    ramp.color_ramp.elements[1].color = (*tint, 1)
    ramp.color_ramp.elements[0].position = 0.5
    ramp.color_ramp.elements[1].position = 0.56
    mix = nt.nodes.new('ShaderNodeMath')
    mix.operation = 'MULTIPLY'
    nt.links.new(wave.outputs['Fac'], mix.inputs[0])
    nt.links.new(noise.outputs['Fac'], mix.inputs[1])
    nt.links.new(mix.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs['Base Color'])
    nt.links.new(ramp.outputs[0], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1.6
    bsdf.inputs['Roughness'].default_value = 0.15
    bsdf.inputs['Coat Weight'].default_value = 0.25
    return m


def monitor(g, at, w, h, yaw, shell, stand=True, thin=0.12, bezel=0.08):
    m = group(at, yaw, g)
    if stand:
        base = metal('#cfd3da', '#8d929c', 0.25) if shell != 'beige' else plastic('#e9e1cc')
        lathe([(0.001, 0), (0.55, 0), (0.55, 0.06), (0.001, 0.08)], base, (0, 0.1, 0), m, 32)
        box((0.14, 0.1, 0.55), (0, 0.12, 0.05), base, m, 0.03)
    body = plastic('#2a2e38', 0.35) if shell == 'dark' else plastic('#f1f2f4', 0.35) if shell == 'white' else plastic('#ece3cc', 0.5)
    z0 = 0.5 if stand else 0
    box((w, thin, h), (0, 0.05, z0), body, m, 0.04)
    box((w - bezel * 2, 0.02, h - bezel * 2), (0, 0.05 - thin / 2 - 0.005, z0 + bezel), screen_mat('code'), m, 0.005)
    return m


def computer(tier):
    g = group()
    if tier == 'notebook':
        # 펼친 노트북. 친구 쪽으로 돌아 있어 화면이 비스듬히 보인다.
        n = group((0, 0, 0), 52, g)
        shell = plastic('#c9ced8', 0.3)
        box((1.7, 1.15, 0.08), (0, 0, 0), shell, n, 0.03)
        box((1.5, 0.75, 0.01), (0, 0.05, 0.08), plastic('#50566a'), n, 0.005)
        lid = group((0, 0.55, 0.08), 0, n)
        lid.rotation_euler = (math.radians(-12), 0, 0)
        box((1.7, 0.06, 1.15), (0, 0, 0), shell, lid, 0.03)
        box((1.5, 0.01, 0.95), (0, -0.035, 0.1), screen_mat('code'), lid, 0.003)
        return g
    if tier == 0:
        # 두꺼운 옛 모니터
        m = group((0, 0, 0), 48, g)
        body = plastic('#ece3cc', 0.55)
        box((1.5, 1.2, 1.25), (0, 0.3, 0.12), body, m, 0.12)
        box((1.2, 0.9, 0.9), (0, 0.85, 0.3), body, m, 0.15)
        box((1.2, 0.02, 0.95), (0, -0.31, 0.27), screen_mat('code'), m, 0.02)
        box((0.9, 0.7, 0.12), (0, 0.3, 0), body, m, 0.04)
        kb = group((-0.55, -0.35, 0), 8, g)
        box((1.4, 0.45, 0.08), (0, 0, 0), plastic('#e3dac4', 0.6), kb, 0.03)
        return g
    if tier == 1:
        monitor(g, (0, 0.1, 0), 2.0, 1.25, 50, 'white')
        kb = group((-0.5, -0.45, 0), 6, g)
        box((1.5, 0.45, 0.06), (0, 0, 0), plastic('#f4f4f6', 0.4), kb, 0.02)
        return g
    if tier == 2:
        monitor(g, (0.1, 0.15, 0), 2.5, 1.5, 46, 'dark')
        box((0.32, 0.32, 0.75), (1.05, -0.4, 0), plastic('#2d313b'), g, 0.06)
        lathe([(0.001, 0), (0.1, 0), (0.1, 0.01)], metal('#888888', '#555555'), (1.05, -0.56, 0.42), g, 24).rotation_euler = (math.radians(90), 0, 0)
        kb = group((-0.6, -0.5, 0), 6, g)
        box((1.6, 0.48, 0.07), (0, 0, 0), plastic('#2d313b', 0.4), kb, 0.02)
        return g
    # tier 3: 두 대의 모니터와 빛나는 자판
    monitor(g, (0.45, 0.35, 0), 2.2, 1.35, 52, 'dark')
    monitor(g, (-0.6, 0.55, 0), 2.2, 1.35, 20, 'dark')
    kb = group((-0.35, -0.5, 0), 6, g)
    box((1.7, 0.5, 0.08), (0, 0, 0), plastic('#22252d', 0.4), kb, 0.02)
    box((1.6, 0.02, 0.03), (0, -0.26, 0.03), glow('#ff7ad9', 3), kb, 0.005)
    box((0.35, 0.5, 0.03), (1.2, -0.45, 0), glow('#7af0ff', 1.2), g, 0.01)
    return g


def bake_computer(tier, folder, density=8, samples=96):
    seed(f'pc{tier}')
    studio(COMPUTER)
    computer(tier)
    render(f'{folder}/pc-{tier}.png', COMPUTER[0], COMPUTER[1], density, samples)


# ───────── 소품 ─────────


def wall_catcher(y=0.0):
    """벽에 거는 것의 그림자만 받는 벽"""
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, y, 10), rotation=(math.radians(90), 0, 0))
    ob = bpy.context.object
    ob.is_shadow_catcher = True
    return ob


def plant():
    g = group()
    pot = clay('#e9e4dc', rough=0.7, subsurf=0)
    lathe([(0.001, 0), (0.55, 0), (0.7, 1.2), (0.74, 1.25), (0.001, 1.25)], pot, (0, 0, 0), g, 40)
    lathe([(0.001, 1.15), (0.66, 1.15)], mat('soil', '#5a4030', 0.95, 'noise', '#3a281e', 8, 0.6), (0, 0, 0.0), g, 40)
    stem = mat('stem', '#4f8f45', 0.6, 'plain')
    leaf = mat('leaf', '#5fae58', 0.45, 'noise', '#3f8a40', 4, 0.15, subsurf=0.15, coat=0.2)
    for i in range(9):
        a = i / 9 * math.tau + 0.3
        tilt = 0.5 + 0.3 * (i % 3)
        tip = Vector((math.cos(a) * (0.9 + 0.3 * tilt), math.sin(a) * 0.7, 1.9 + 1.4 * (1 - tilt) + 0.4 * (i % 2)))
        tube([(0, 0, 1.15), tip * 0.5 + Vector((0, 0, 0.9)), tip], 0.04, stem, g)
        leafob = ball(tip, (0.55, 0.32, 0.07), leaf, g, detail=3, rot=(math.degrees(0.4), -math.degrees(a) * 0.15, math.degrees(a)))
    return g


def coffee():
    g = group()
    cab = oak('#cfa26e', '#9d703f')
    box((2.0, 1.2, 1.9), (0, 0, 0), cab, g, 0.05)
    box((0.04, 0.02, 1.5), (0, -0.61, 0.2), metal(), g, 0.01)
    body = plastic('#3a3f4a', 0.3)
    box((1.05, 0.9, 1.35), (-0.15, 0.05, 1.9), body, g, 0.1)
    box((0.7, 0.35, 0.5), (-0.15, -0.35, 2.05), metal('#d9dde3', '#9aa0aa', 0.2), g, 0.05)
    box((0.35, 0.05, 0.12), (-0.15, -0.38, 2.95), glow('#ffb347', 2), g, 0.02)
    lathe([(0.001, 0), (0.17, 0), (0.19, 0.3), (0.001, 0.3)], clay('#ffffff'), (-0.15, -0.3, 2.06), g, 24)
    for k, c in enumerate(('#ffffff', '#ff9fb0', '#9dd6ff')):
        lathe([(0.001, 0), (0.15, 0), (0.17, 0.28), (0.001, 0.28)], clay(c), (0.55 + 0.0 * k, -0.2 + 0.32 * k - 0.3, 1.9), g, 24)
    return g


def window(kind):
    """벽에 난 창. 창밖은 하늘(낮은 곳)이나 빌딩 숲(높은 곳)"""
    g = group()
    wide = kind == 'city'
    w, h = (4.6, 3.0) if wide else (3.6, 2.8)
    frame = plastic('#ffffff', 0.4)
    t = 0.18
    z0 = 0.4
    for x in (-w / 2, w / 2):
        box((t, 0.35, h), (x, 0, z0), frame, g, 0.03)
    for z in (z0 - t / 2, z0 + h - t / 2):
        box((w + t, 0.35, t), (0, 0, z), frame, g, 0.03)
    box((0.1, 0.25, h), (0, 0, z0), frame, g, 0.02)
    if not wide:
        box((w, 0.25, 0.08), (0, 0, z0 + h * 0.55), frame, g, 0.02)
    box((w + 0.6, 0.6, 0.14), (0, -0.25, z0 - 0.2), frame, g, 0.04)
    # 창밖
    sky = bpy.data.materials.new('sky')
    sky.use_nodes = True
    nt = sky.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    coord = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(coord.outputs['Generated'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.32, 0.58, 0.95, 1)
    ramp.color_ramp.elements[1].color = (0.1, 0.3, 0.82, 1)
    nt.links.new(sep.outputs['Z' if False else 'Y'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs['Emission Color'])
    nt.links.new(ramp.outputs[0], bsdf.inputs['Base Color'])
    bsdf.inputs['Emission Strength'].default_value = 0.8
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.3, z0 + h / 2), rotation=(math.radians(90), 0, 0))
    back = bpy.context.object
    back.scale = (w, h, 1)
    back.data.materials.append(sky)
    back.visible_shadow = False
    cloud = glow('#ffffff', 0.9)
    if wide:
        tones = ['#8fa3c4', '#a9b9d4', '#7d92b6', '#b5c3da']
        x = -w / 2
        k = 0
        while x < w / 2:
            bw = 0.35 + (k * 37 % 5) * 0.08
            bh = 0.8 + (k * 53 % 7) * 0.22
            b = box((bw, 0.05, bh), (x + bw / 2, 0.25, z0), glow(tones[k % 4], 0.9), g, 0.0)
            b.visible_shadow = False
            x += bw + 0.03
            k += 1
        for cx, cz in ((-1.2, 0.75), (0.9, 0.85)):
            c = ball((cx, 0.27, z0 + h * cz), (0.5, 0.02, 0.15), cloud, g, detail=2)
            c.visible_shadow = False
    else:
        for cx, cz, r in ((-0.9, 0.7, 0.45), (-0.5, 0.74, 0.35), (0.9, 0.35, 0.4), (1.2, 0.38, 0.3)):
            c = ball((cx, 0.27, z0 + h * cz), (r, 0.02, r * 0.55), cloud, g, detail=2)
            c.visible_shadow = False
    # 유리에 비친 빛 한 줄기
    shine = mat('shine', '#ffffff', 0.3, 'plain', glow=0.6, through=0.78)
    for k in (0, 1):
        s = sheet([(-w * 0.3 + k * 0.5, 0.02, z0 + 0.2), (-w * 0.3 + k * 0.5 + 0.25, 0.02, z0 + 0.2),
                   (-w * 0.05 + k * 0.5 + 0.25, 0.02, z0 + h - 0.2), (-w * 0.05 + k * 0.5, 0.02, z0 + h - 0.2)], shine, g, 0.005)
        s.visible_shadow = False
    return g


def clock():
    g = group()
    rim = plastic('#ffffff', 0.35)
    rod((0, 0.05, 0.9), (0, -0.15, 0.9), 0.78, rim, g, sides=48)
    rod((0, -0.15, 0.9), (0, -0.17, 0.9), 0.66, mat('face', '#fffaf0', 0.5, 'plain'), g, sides=48)
    ink = mat('ink', '#3b2c35', 0.5, 'plain')
    rod((0, -0.19, 0.9), (0, -0.19, 1.32), 0.04, ink, g, sides=8)
    rod((0, -0.2, 0.9), (0.3, -0.2, 0.8), 0.045, ink, g, sides=8)
    for i in range(12):
        a = i / 12 * math.tau
        r0, r1 = (0.48, 0.6) if i % 3 == 0 else (0.53, 0.6)
        rod((math.sin(a) * r0, -0.18, 0.9 + math.cos(a) * r0), (math.sin(a) * r1, -0.18, 0.9 + math.cos(a) * r1), 0.03, ink, g, sides=6)
    rod((0, -0.2, 0.9), (0, -0.21, 0.9), 0.07, mat('pin', '#d9608a', 0.4, 'plain'), g, sides=16)
    return g


def board():
    g = group()
    frame = metal('#d6dae1', '#9aa0aa', 0.3)
    box((3.8, 0.12, 2.4), (0, 0, 0.4), frame, g, 0.04)
    box((3.6, 0.02, 2.2), (0, -0.07, 0.5), mat('whiteboard', '#fbfcfd', 0.15, 'plain', coat=0.6), g, 0.01)
    box((3.0, 0.2, 0.08), (0, -0.15, 0.35), frame, g, 0.02)
    notes = ['#ffe08a', '#ff9fb0', '#9dd6ff', '#9be3c9', '#ffe08a', '#c6b3ff']
    for i, c in enumerate(notes):
        x = -1.45 + (i % 3) * 0.55
        z = 1.75 - (i // 3) * 0.6
        box((0.45, 0.02, 0.45), (x, -0.09, z), mat('note', c, 0.8, 'plain'), g, 0.005, rot=(0, (i * 7 % 11) - 5, 0))
    ink = mat('marker', '#3f86c4', 0.4, 'plain')
    tube([(0.3, -0.085, 1.9), (0.8, -0.085, 1.5), (1.2, -0.085, 1.7), (1.6, -0.085, 1.2)], 0.03, ink, g)
    tube([(0.3, -0.085, 1.0), (1.5, -0.085, 1.0)], 0.025, mat('marker2', '#d9608a', 0.4, 'plain'), g)
    tube([(0.3, -0.085, 0.8), (1.2, -0.085, 0.8)], 0.025, mat('marker3', '#2f9a74', 0.4, 'plain'), g)
    for i, c in enumerate(('#d9608a', '#3f86c4', '#2f9a74')):
        rod((-0.3 + i * 0.3, -0.18, 0.44), (-0.05 + i * 0.3, -0.18, 0.44), 0.04, mat('pen', c, 0.4, 'plain'), g)
    return g


PROPS = {
    # 이름: (만드는 것, 논리 너비, 높이, 바닥, 벽에 거는지)
    'plant': (plant, 30, 42, 3, False),
    'coffee': (coffee, 28, 40, 3, False),
    'window': (lambda: window('sky'), 48, 38, 4, True),
    'window-city': (lambda: window('city'), 58, 40, 4, True),
    'clock': (clock, 20, 20, 1, True),
    'board': (board, 44, 32, 2, True),
}


def bake_prop(name, folder, density=6, samples=96):
    seed(name)
    make, w, h, foot, wall = PROPS[name]
    studio((w, h, foot), shadow=not wall)
    if wall:
        wall_catcher(0.45)
    make()
    render(f'{folder}/prop-{name}.png', w, h, density, samples)
