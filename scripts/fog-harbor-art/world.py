"""섬과 바다 한 장, 그리고 섬에 놓이는 작은 것들(빈터, 비계, 표류 상자)."""
import math

from kit import *
from props import *
from town import stage
from mathutils import noise

SIN = math.sin(math.radians(PITCH))
WIDE = 240
RX = 11.3
SEA = -0.95  # 물 높이
# FogHarborScene.ts의 buildWorld와 같은 자리. 섬 가운데가 (0, 0)이고 아래가 +다(논리 픽셀).
ROW_GAP, ROW_MIDDLE = 0.64, 14


def spots(ry):
    gap = ry * ROW_GAP
    light = (0, min(42, gap * 0.5))
    plots = [(0, -ry + 26), (-34, ry - 7), (35, ry + 1)]
    plots += [(side * 72, ROW_MIDDLE + (row - 1) * gap) for side in (-1, 1) for row in range(3)]
    return light, plots


def ground(x, y):
    """화면의 자리를 땅의 자리로"""
    return (x / UNIT, -y / UNIT / SIN)


def island(ry):
    seed(ry)
    stage((WIDE, 10, 5), False)
    far = ry / UNIT / SIN
    height = 620 if ry > 140 else 500
    bpy.data.objects.remove(bpy.context.scene.camera)
    camera(WIDE, height, height / 2)
    light, plots = spots(ry)

    def shore(x, y):
        """물가까지의 거리쯤. 안쪽이 +다."""
        a = math.atan2(y / far, x / RX)
        c, s = math.cos(a), math.sin(a)
        wobble = 0.985 + 0.05 * noise.noise(Vector((c * 1.7, s * 1.7, 4))) + 0.045 * noise.noise(Vector((c * 5, s * 5, 2))) + 0.02 * noise.noise(Vector((c * 14, s * 14, 7)))
        r = (abs(x / RX / wobble) ** 2.8 + abs(y / far / wobble) ** 2.8) ** (1 / 2.8)
        return (1 - r) * RX * 1.02

    curves = []
    for px, py in plots:
        line = []
        for i in range(25):
            t = i / 24
            x = 2 * (1 - t) * t * light[0] + t * t * px + (1 - t) ** 2 * light[0]
            y = (1 - t) ** 2 * (light[1] + 6) + 2 * (1 - t) * t * (py + 6) + t * t * (py + 6)
            line.append(Vector(ground(x, y)))
        curves.append(line)
    points = [p for line in curves for p in line]

    def path(x, y):
        """길의 한가운데까지의 거리"""
        p = Vector((x, y))
        best = 99.0
        for line in curves:
            for a, b in zip(line, line[1:]):
                ab = b - a
                t = max(0, min(1, (p - a).dot(ab) / max(1e-6, ab.length_squared)))
                best = min(best, (p - a - ab * t).length)
        return best

    def beach(x, y):
        return beach_at(x, y, far)

    def rise(d, x, y):
        bumpy = 0.10 * noise.noise(Vector((x * 0.35, y * 0.35, 1)))
        # 남쪽 나루는 모래톱이고 나머지는 바위 벼랑이다.
        cove = beach(x, y)
        wide = 0.35 + 2.0 * cove
        if d <= 0:
            return SEA - 0.06 + max(-2.2, d * (1.6 - 1.2 * cove))
        if d < wide:
            t = d / wide
            rough = 0.25 * (1 - cove) * noise.noise(Vector((x * 1.6, y * 1.6, 3)))
            return SEA - 0.06 + (0.06 - SEA) * t * t * (3 - 2 * t) + bumpy * t + rough * (1 - t)
        return bumpy

    step = 0.14
    nx, ny = int(25 / step), int((far * 2 + 5) / step)
    verts, sand, trail, cliff, faces = [], [], [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * 25, (j / ny - 0.5) * (far * 2 + 5)
            d = shore(x, y)
            near = path(x, y) if d > 0.2 else 9
            edge = 0.16 * noise.noise(Vector((x * 1.7, y * 1.7, 9)))
            k = max(0.0, min(1.0, (0.62 + edge - near) / 0.28))
            verts.append((x, y, rise(d, x, y) - 0.05 * k))
            sand.append(max(0.0, min(1.0, (0.1 + 2.3 * beach(x, y) + 0.5 * noise.noise(Vector((x * 0.9, y * 0.9, 5))) - d) / 0.5)))
            cliff.append(max(0.0, min(1.0, (0.55 + 0.25 * noise.noise(Vector((x * 2, y * 2, 6))) - d) / 0.15)) * (1 - beach(x, y)))
            trail.append(k)
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    land = mesh('land', verts, faces, soil(), smooth=True)
    for name, values in (('sand', sand), ('trail', trail), ('cliff', cliff)):
        attr = land.data.attributes.new(name, 'FLOAT', 'POINT')
        attr.data.foreach_set('value', values)

    # 바다
    wide, long = 27, height / UNIT / SIN + 8
    nx, ny = 180, int(180 * long / wide)
    verts, near, faces = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (i / nx - 0.5) * wide, (j / ny - 0.5) * long
            verts.append((x, y, SEA))
            near.append(max(0.0, min(1.0, 1 + shore(x, y) / (3.2 + 1.4 * noise.noise(Vector((x * 0.25, y * 0.25, 8)))))))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    sea = mesh('sea', verts, faces, water(), smooth=True)
    attr = sea.data.attributes.new('near', 'FLOAT', 'POINT')
    attr.data.foreach_set('value', near)

    # 풀과 돌, 꽃
    blades(6000, shore, path, far)
    gray = stone('#9a97a4', '#55536a')
    for k in range(260):
        a = rng.uniform(0, math.tau)
        x, y = math.cos(a) * RX * 1.15, math.sin(a) * far * 1.15
        want = rng.uniform(-0.55, 0.35)
        for _ in range(80):
            if shore(x, y) > want:
                break
            x, y = x * 0.99, y * 0.99
        if beach(x, y) > 0.3 and k % 4:
            continue
        rock((x, y, SEA - 0.1), rng.choice((0.2, 0.3, 0.45, 0.6, 0.8)) * rng.uniform(0.8, 1.2), gray, squash=1.0)
    for k in range(70):
        x, y = rng.uniform(-10, 10), rng.uniform(-far, far)
        d, p = shore(x, y), path(x, y)
        if d < 1.6 or p < 0.9:
            continue
        if k % 3 == 0:
            flowers((x, y, 0), None, rng.choice(('#e7859b', '#f0c552', '#f2ece0', '#a98ad6')), 4, 0.25)
        elif k % 3 == 1:
            rock((x, y, -0.03), rng.uniform(0.1, 0.24), gray)
        else:
            foliage((x, y, 0.15), rng.uniform(0.28, 0.5), mat('bush', '#6b9148', 0.85, 'noise', '#2c4d25', 6, 0.3, vary=0.35), None, 90)
    # 길의 자갈
    pebbles = []
    for _ in range(900):
        p = rng.choice(points) + Vector((rng.gauss(0, 0.3), rng.gauss(0, 0.3)))
        s = rng.uniform(0.08, 0.2)
        if shore(p.x, p.y) < 1:
            continue
        pebbles.append(((s * 1.4, s, 0.06), (p.x, p.y, -0.01), Matrix.Rotation(rng.uniform(0, 3), 3, 'Z')))
    boxes(pebbles, mat('pebble', '#c2ae8e', 0.9, 'stone', '#7f6d55', 6, 0.3, vary=0.3), None, 0.02)
    # 섬 가장자리의 나무. 건물과 이름표를 가리지 않게 북쪽과 줄 사이에만 선다.
    for x, y, size in ((-7.0, 3.2, 3.2), (-5.7, 1.9, 2.7), (-8.1, 5.0, 2.5), (-6.2, 3.9, 2.2), (6.9, 2.9, 3.0), (5.5, 1.9, 2.5), (8.0, 4.9, 2.8), (6.0, 4.0, 2.1)):
        tree((x, far - y, 0), size, None, 'pine', int(size * 10))
    row = ry * ROW_GAP / UNIT / SIN
    middle = -ROW_MIDDLE / UNIT / SIN
    for side in (-1, 1):
        for k in (0.5, -0.5, -1.45):
            for _ in range(3):
                x, y = side * rng.uniform(8.6, 10.2), middle + k * row + rng.uniform(-0.9, 0.9)
                if shore(x, y) > 0.7:
                    foliage((x, y, 0.35), rng.uniform(0.45, 0.75), mat('bush2', '#5f8a45', 0.85, 'noise', '#264a22', 6, 0.3, vary=0.35), None, 160)
    return height


def soil():
    m = bpy.data.materials.new('soil')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 0.95
    coord = nodes.new('ShaderNodeTexCoord')

    def patch(low, high, scale):
        tex = nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = scale
        tex.inputs['Detail'].default_value = 9
        tex.inputs['Roughness'].default_value = 0.65
        links.new(coord.outputs['Object'], tex.inputs['Vector'])
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.68
        ramp.color_ramp.elements[0].color = (*hexc(low), 1)
        ramp.color_ramp.elements[1].color = (*hexc(high), 1)
        links.new(tex.outputs[0], ramp.inputs[0])
        return ramp.outputs[0], tex.outputs[0]

    lawn, h1 = patch('#476a33', '#8dab52', 0.7)
    beach, h2 = patch('#b3975f', '#dcc88c', 2.2)
    dirt, _ = patch('#8d7350', '#c2a677', 1.6)
    crag, _ = patch('#5d5a6e', '#a09cab', 1.8)
    color = lawn
    for name, other in (('sand', beach), ('trail', dirt), ('cliff', crag)):
        attr = nodes.new('ShaderNodeAttribute')
        attr.attribute_name = name
        mix = nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        links.new(attr.outputs['Fac'], mix.inputs[0])
        links.new(color, mix.inputs[6])
        links.new(other, mix.inputs[7])
        color = mix.outputs[2]
    links.new(color, bsdf.inputs['Base Color'])
    fine = nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 7
    fine.inputs['Detail'].default_value = 8
    links.new(coord.outputs['Object'], fine.inputs['Vector'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.6
    bump.inputs['Distance'].default_value = 0.08
    links.new(fine.outputs[0], bump.inputs['Height'])
    links.new(bump.outputs[0], bsdf.inputs['Normal'])
    return m


def water(deep='#263f74', mid='#33708f', shallow='#62b3b4', foam=True):
    m = bpy.data.materials.new('water')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 0.16
    bsdf.inputs['IOR'].default_value = 1.33
    coord = nodes.new('ShaderNodeTexCoord')
    attr = nodes.new('ShaderNodeAttribute')
    attr.attribute_name = 'near'
    ripple = nodes.new('ShaderNodeTexNoise')
    ripple.inputs['Scale'].default_value = 0.8
    ripple.inputs['Detail'].default_value = 5
    links.new(coord.outputs['Object'], ripple.inputs['Vector'])
    shift = nodes.new('ShaderNodeMath')
    shift.operation = 'MULTIPLY_ADD'
    links.new(ripple.outputs[0], shift.inputs[0])
    shift.inputs[1].default_value = 0.16
    links.new(attr.outputs['Fac'], shift.inputs[2])
    ramp = nodes.new('ShaderNodeValToRGB')
    stops = [(0.1, deep), (0.62, mid), (0.97, shallow)] + ([(1.035, '#ffffff')] if foam else [])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, (*hexc(deep), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 1.0, (*hexc('#f4fbfa' if foam else shallow), 1)
    for at, c in ((0.5, mid), (0.88, shallow), (0.955, shallow)):
        e = ramp.color_ramp.elements.new(at)
        e.color = (*hexc(c), 1)
    squeeze = nodes.new('ShaderNodeMath')
    squeeze.operation = 'MULTIPLY'
    squeeze.inputs[1].default_value = 0.93
    links.new(shift.outputs[0], squeeze.inputs[0])
    links.new(squeeze.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], bsdf.inputs['Base Color'])
    wave = nodes.new('ShaderNodeTexNoise')
    wave.inputs['Scale'].default_value = 1.1
    wave.inputs['Detail'].default_value = 6
    wave.inputs['Distortion'].default_value = 0.6
    links.new(coord.outputs['Object'], wave.inputs['Vector'])
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.8
    bump.inputs['Distance'].default_value = 0.35
    links.new(wave.outputs[0], bump.inputs['Height'])
    links.new(bump.outputs[0], bsdf.inputs['Normal'])
    return m


def beach_at(x, y, far):
    return max(0.0, min(1.0, 1.6 - abs(x) / 5.0)) * max(0.0, min(1.0, (-y / far - 0.55) * 4))


def blades(count, shore, path, far):
    verts, faces, tones = [], [], []
    for _ in range(count):
        x, y = rng.uniform(-11, 11), rng.uniform(-far, far)
        if shore(x, y) < 0.5 + 2.0 * beach_at(x, y, far) or path(x, y) < 0.68:
            continue
        for _ in range(5):
            a = rng.uniform(0, 6.3)
            p = Vector((x + rng.gauss(0, 0.1), y + rng.gauss(0, 0.1), -0.04))
            side = Vector((math.cos(a), math.sin(a), 0)) * 0.022
            tip = p + Vector((rng.gauss(0, 0.07), rng.gauss(0, 0.07), rng.uniform(0.12, 0.28)))
            s = len(verts)
            verts += [p - side, p + side, tip]
            faces.append((s, s + 1, s + 2))
            tones.append(rng.random())
    mesh('blades', verts, faces, mat('blade2', '#8fb258', 0.9, 'noise', '#4c6e30', 1.5, 0, vary=0.35), tones=tones)


def plot():
    """아직 짓지 않은 터: 다진 흙에 말뚝과 줄"""
    stage((64, 44, 20))
    g = group((0, 0, 0), 30)
    dirt = mat('dirt', '#a98a62', 0.95, 'noise', '#6f5639', 3, 0.7)
    ob = ball((0, 0, -0.03), (2.35, 2.35, 0.1), dirt, g, 0.12, 4)
    ob.is_shadow_catcher = False
    rope = mat('rope', '#d8c08c', 0.95, 'cloth', '#8a7146', 5, 0.3)
    corner = [(-1.6, -1.6), (1.6, -1.6), (1.6, 1.6), (-1.6, 1.6)]
    for x, y in corner:
        rod((x, y, 0), (x, y, 0.7), 0.07, wood('#a9794c', '#5f3f26'), g, 0.06)
    for (ax, ay), (bx, by) in zip(corner, corner[1:] + corner[:1]):
        tube([(ax, ay, 0.55), ((ax + bx) / 2, (ay + by) / 2, 0.42), (bx, by, 0.55)], 0.025, rope, g)
    for _ in range(9):
        rock((rng.uniform(-1.2, 1.2), rng.uniform(-1.2, 1.2), 0.02), rng.uniform(0.07, 0.16), stone())
    boxes([((1.5, 0.22, 0.08), (0.2, 0.2 + i * 0.27, 0.12), None) for i in range(3)], wood('#b98c5c', '#6f4c2e'), g)


def scaffold():
    """공사 중에 앞에 세우는 비계"""
    stage((84, 64, 14), False)
    pole, board = wood('#a87a4e', '#5d3f27'), wood('#c29766', '#775233')
    for x in (-2.9, -1.0, 1.0, 2.9):
        for y in (-0.5, 0.5):
            rod((x, y, 0), (x + rng.uniform(-0.05, 0.05), y, 4.1), 0.07, pole)
    for z in (1.5, 3.0):
        boxes([((6.3, 0.3, 0.07), (0, -0.35 + i * 0.33, z), Matrix.Rotation(rng.uniform(-0.01, 0.01), 3, 'Z')) for i in range(3)], board)
    for z in (2.2, 3.8):
        rod((-3.1, -0.55, z), (3.1, -0.55, z), 0.05, pole)
    rod((-2.9, -0.58, 0.1), (-1.0, -0.58, 1.5), 0.045, pole)
    rod((2.9, -0.58, 1.6), (1.0, -0.58, 3.0), 0.045, pole)
    # 사다리
    for s in (-0.22, 0.22):
        rod((0.1 + s, -0.95, 0), (0.1 + s, -0.55, 3.2), 0.045, board)
    for k in range(9):
        t = (k + 0.7) / 9.6
        rod((-0.12, -0.95 + 0.4 * t, 3.2 * t), (0.32, -0.95 + 0.4 * t, 3.2 * t), 0.035, board)
    lathe([(0.16, 0), (0.22, 0.35)], mat('bucket', '#8c8f9c', 0.4, 'noise', '#4f5260', 5, 0.2, metal=0.7), (-1.9, -0.2, 1.54))
    crate((2.0, 0.0, 1.54), 0.5, yaw=15)


def drift():
    """바다에 떠내려오는 상자"""
    stage((34, 32, 12), False)
    c = crate((0, 0, -0.42), 1.45, yaw=28)
    c.rotation_euler = (math.radians(7), math.radians(-6), math.radians(28))
    ribbon = mat('ribbon', '#c8453c', 0.6, 'cloth', sheen=0.4)
    rope = mat('rope', '#d8c08c', 0.95, 'cloth', '#8a7146', 5, 0.3)
    box((0.3, 1.56, 1.55), (0, 0, -0.03), ribbon, c, 0.02)
    for s in (-1, 1):
        tube([(0, 0, 1.52), (s * 0.3, 0, 1.9), (s * 0.55, 0, 1.65), (0, 0, 1.52)], 0.07, ribbon, c)
    foam = mat('foam', '#e9f6f6', 0.5, 'plain', through=0.4)
    for r, z in ((1.35, 0.0), (1.55, -0.02)):
        ring = lathe([(r - 0.1, z), (r, z + 0.02), (r + 0.05, z), (r - 0.1, z)], foam)
        ring.scale = (1, 1.0, 1)
    sheet_water = mat('dip', '#4c86a6', 0.12, 'plain', through=0.25)
    lathe([(1.3, 0.0), (0.01, 0.005)], sheet_water)


def bake(name, tier, folder, density=4, samples=96):
    seed(name)
    if name == 'island':
        height = island(tier)
        render(f'{folder}/island-{tier}.png', WIDE, height, min(density, 3), samples)
        return
    sizes = dict(plot=(64, 44), scaffold=(84, 64), drift=(34, 32))
    dict(plot=plot, scaffold=scaffold, drift=drift)[name]()
    render(f'{folder}/{name}.png', *sizes[name], density, samples)
