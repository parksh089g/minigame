"""안개섬 등대마을 그림 공방의 공통 도구: 재질, 모양, 조명, 카메라.

Blender(bpy)로 모형을 만들고 Cycles로 구워서, 앱에는 구운 그림만 싣는다.
단위: 1 = 화면의 논리 픽셀 10. x는 오른쪽, y는 섬 안쪽(위), z는 높이.
"""
import math
import random

import bpy  # bmesh와 mathutils는 bpy를 읽은 뒤에야 찾을 수 있다.
import bmesh
from mathutils import Matrix, Vector

PITCH = 36  # 카메라가 내려다보는 각도(도)
UNIT = 10  # 모형 1이 화면에서 차지하는 논리 픽셀

rng = random.Random(7)


def seed(value):
    rng.seed(value)


# ───────── 장면 ─────────


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 6
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.sample_clamp_indirect = 4
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.use_persistent_data = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.25
    return scene


def sky(top=(0.42, 0.44, 0.75), strength=0.75):
    world = bpy.data.worlds.new('sky')
    bpy.context.scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes.get('Background') or world.node_tree.nodes.new('ShaderNodeBackground')
    node.inputs[0].default_value = (*top, 1)
    node.inputs[1].default_value = strength
    out = world.node_tree.nodes.get('World Output') or world.node_tree.nodes.new('ShaderNodeOutputWorld')
    world.node_tree.links.new(node.outputs[0], out.inputs[0])


def sun(azimuth=-128, height=42, color=(1, 0.86, 0.68), power=3.6, size=6):
    """azimuth: 빛이 오는 쪽(도). 0이 오른쪽, 90이 섬 안쪽이다."""
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = power
    light.color = color
    light.angle = math.radians(size)
    ob = bpy.data.objects.new('sun', light)
    bpy.context.collection.objects.link(ob)
    a, h = math.radians(azimuth), math.radians(height)
    toward = Vector((math.cos(a) * math.cos(h), math.sin(a) * math.cos(h), math.sin(h)))
    ob.rotation_euler = toward.to_track_quat('Z', 'Y').to_euler()
    return ob


def lamp(x, y, z, color=(1, 0.62, 0.25), power=30, size=0.15):
    light = bpy.data.lights.new('lamp', 'POINT')
    light.energy = power
    light.color = color
    light.shadow_soft_size = size
    ob = bpy.data.objects.new('lamp', light)
    ob.location = (x, y, z)
    bpy.context.collection.objects.link(ob)
    return ob


def camera(width, height, foot, pitch=PITCH):
    """width × height(논리 픽셀) 화면. 원점이 아래에서 foot만큼 위, 가로 가운데에 온다."""
    data = bpy.data.cameras.new('cam')
    data.type = 'ORTHO'
    data.ortho_scale = max(width, height) / UNIT
    data.clip_end = 400
    ob = bpy.data.objects.new('cam', data)
    bpy.context.collection.objects.link(ob)
    p = math.radians(pitch)
    up = Vector((0, math.sin(p), math.cos(p)))
    back = Vector((0, -math.cos(p), math.sin(p)))
    ob.location = up * ((height / 2 - foot) / UNIT) + back * 120
    ob.rotation_euler = (math.radians(90 - pitch), 0, 0)
    bpy.context.scene.camera = ob
    return ob


def ground_shadow(size=60):
    """그림자만 남는 바닥"""
    bpy.ops.mesh.primitive_plane_add(size=size)
    ob = bpy.context.object
    ob.is_shadow_catcher = True
    return ob


def render(path, width, height, density=5, samples=96):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.resolution_x = round(width * density)
    scene.render.resolution_y = round(height * density)
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ───────── 재질 ─────────

_mats = {}


def hexc(color):
    """'#rrggbb'를 선형 색으로"""
    if not isinstance(color, str):
        return color
    parts = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def mat(name, color, rough=0.75, kind='noise', dark=None, scale=3.0, bump=0.25, metal=0.0, glow=0.0, clear=0.0,
        stretch=(1, 1, 1), vary=0.0, through=0.0, coat=0.0, sheen=0.0, subsurf=0.0):
    """무늬가 있는 재질. kind: noise(얼룩), wood(결), stone(돌), cloth(천), plain(민짜)"""
    key = f'{name}|{color}|{rough}|{kind}|{dark}|{scale}|{bump}|{glow}|{metal}|{stretch}|{vary}|{clear}|{through}|{coat}|{subsurf}'
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    base = hexc(color)
    low = hexc(dark) if dark else tuple(c * 0.55 for c in base)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Transmission Weight'].default_value = clear
    bsdf.inputs['Coat Weight'].default_value = coat
    bsdf.inputs['Sheen Weight'].default_value = sheen
    if subsurf:
        bsdf.inputs['Subsurface Weight'].default_value = subsurf
        bsdf.inputs['Subsurface Radius'].default_value = (0.5, 0.22, 0.14)
        bsdf.inputs['Subsurface Scale'].default_value = 0.25
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*base, 1)
        bsdf.inputs['Emission Strength'].default_value = glow
    if through:
        bsdf.inputs['Alpha'].default_value = 1 - through
    if kind == 'plain':
        bsdf.inputs['Base Color'].default_value = (*base, 1)
        _mats[key] = m
        return m
    coord = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    links.new(coord.outputs['Object'], mapping.inputs[0])
    info = nodes.new('ShaderNodeObjectInfo')
    shift = nodes.new('ShaderNodeVectorMath')
    shift.operation = 'SCALE'
    shift.inputs[0].default_value = (17, 31, 23)
    links.new(info.outputs['Random'], shift.inputs['Scale'])
    links.new(shift.outputs[0], mapping.inputs['Location'])
    mapping.inputs['Scale'].default_value = stretch
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*low, 1)
    ramp.color_ramp.elements[1].color = (*base, 1)
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 8
    noise.inputs['Roughness'].default_value = 0.62
    links.new(mapping.outputs[0], noise.inputs['Vector'])
    height = noise.outputs[0]
    if kind == 'wood':
        # 길이 방향(x)으로 늘인 결
        mapping.inputs['Scale'].default_value = tuple(a * b for a, b in zip(stretch, (0.35, 4, 4)))
        ramp.color_ramp.elements[0].position = 0.3
        ramp.color_ramp.elements[1].position = 0.66
    elif kind == 'stone':
        ramp.color_ramp.elements[0].position = 0.28
        ramp.color_ramp.elements[1].position = 0.7
    elif kind == 'cloth':
        noise.inputs['Scale'].default_value = scale * 6
        ramp.color_ramp.elements[0].position = 0.1
        ramp.color_ramp.elements[1].position = 0.62
    else:
        ramp.color_ramp.elements[0].position = 0.2
        ramp.color_ramp.elements[1].position = 0.62
    links.new(height, ramp.inputs[0])
    final = ramp.outputs[0]
    if vary:
        # 조각마다 밝기가 조금씩 다르다.
        hsv = nodes.new('ShaderNodeHueSaturation')
        remap = nodes.new('ShaderNodeMapRange')
        attr = nodes.new('ShaderNodeAttribute')
        attr.attribute_name = 'tone'
        remap.inputs['To Min'].default_value = 1 - vary
        remap.inputs['To Max'].default_value = 1 + vary
        links.new(attr.outputs['Fac'], remap.inputs[0])
        links.new(remap.outputs[0], hsv.inputs['Value'])
        links.new(final, hsv.inputs['Color'])
        final = hsv.outputs[0]
    links.new(final, bsdf.inputs['Base Color'])
    if glow:
        links.new(final, bsdf.inputs['Emission Color'])
    if bump:
        fine = nodes.new('ShaderNodeBump')
        fine.inputs['Strength'].default_value = bump
        fine.inputs['Distance'].default_value = 0.08
        links.new(height, fine.inputs['Height'])
        links.new(fine.outputs[0], bsdf.inputs['Normal'])
    _mats[key] = m
    return m


# ───────── 모양 ─────────


def finish(ob, material, bevel=0.0, smooth=False, subdiv=0):
    if material is not None:
        ob.data.materials.clear()
        ob.data.materials.append(material)
    if bevel:
        mod = ob.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    if subdiv:
        mod = ob.modifiers.new('sub', 'SUBSURF')
        mod.levels = mod.render_levels = subdiv
    if smooth:
        for poly in ob.data.polygons:
            poly.use_smooth = True
    return ob


def mesh(name, verts, faces, material, bevel=0.0, smooth=False, tones=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.update()
    if tones is not None:
        attr = data.attributes.new('tone', 'FLOAT', 'FACE')
        attr.data.foreach_set('value', tones)
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return finish(ob, material, bevel, smooth)


def place(ob, at=(0, 0, 0), yaw=0.0, parent=None):
    ob.location = at
    ob.rotation_euler = (0, 0, math.radians(yaw))
    if parent:
        ob.parent = parent
    return ob


def group(at=(0, 0, 0), yaw=0.0, parent=None, scale=1.0):
    ob = bpy.data.objects.new('group', None)
    bpy.context.collection.objects.link(ob)
    ob.scale = (scale,) * 3
    return place(ob, at, yaw, parent)


def box(size, at, material, parent=None, bevel=0.03, rot=(0, 0, 0)):
    """at은 밑면의 가운데"""
    sx, sy, sz = (s / 2 for s in size)
    verts = [(x * sx, y * sy, (z + 1) * sz) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = mesh('box', verts, faces, material, bevel)
    ob.location = at
    ob.rotation_euler = tuple(math.radians(r) for r in rot)
    ob.parent = parent
    return ob


def boxes(items, material, parent=None, bevel=0.015):
    """상자 여러 개를 한 덩이로: (크기, 가운데, 회전행렬 또는 None). 조각마다 tone이 다르다."""
    verts, faces, tones = [], [], []
    for size, at, turn in items:
        start = len(verts)
        sx, sy, sz = (s / 2 for s in size)
        for x in (-1, 1):
            for y in (-1, 1):
                for z in (-1, 1):
                    v = Vector((x * sx, y * sy, z * sz))
                    if turn is not None:
                        v = turn @ v
                    verts.append(v + Vector(at))
        faces += [tuple(start + i for i in f) for f in
                  [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]]
        tones += [rng.random()] * 6
    ob = mesh('boxes', verts, faces, material, bevel, tones=tones)
    ob.parent = parent
    return ob


def rod(a, b, radius, material, parent=None, tip=None, sides=12):
    a, b = Vector(a), Vector(b)
    top = radius if tip is None else tip
    axis = b - a
    turn = axis.to_track_quat('Z', 'Y').to_matrix()
    verts, faces = [], []
    for end, r in ((a, radius), (b, top)):
        for i in range(sides):
            t = i / sides * math.tau
            verts.append(end + turn @ Vector((math.cos(t) * r, math.sin(t) * r, 0)))
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((i, j, sides + j, sides + i))
    faces += [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]
    ob = mesh('rod', verts, faces, material)
    for poly in ob.data.polygons[:sides]:
        poly.use_smooth = True
    ob.parent = parent
    return ob


def lathe(profile, material, at=(0, 0, 0), parent=None, sides=48, smooth=True, bevel=0.0):
    """(반지름, 높이) 줄을 돌려 만든 모양"""
    verts, faces = [], []
    for r, z in profile:
        for i in range(sides):
            t = i / sides * math.tau
            verts.append((math.cos(t) * r, math.sin(t) * r, z))
    for k in range(len(profile) - 1):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((k * sides + i, k * sides + j, (k + 1) * sides + j, (k + 1) * sides + i))
    if profile[0] != profile[-1]:  # 처음과 끝이 같으면 속이 빈 고리다.
        faces += [tuple(reversed(range(sides))), tuple(range((len(profile) - 1) * sides, len(profile) * sides))]
    ob = mesh('lathe', verts, faces, material, bevel, smooth)
    ob.location = at
    ob.parent = parent
    if smooth:
        mod = ob.modifiers.new('edge', 'EDGE_SPLIT')
        mod.split_angle = math.radians(38)
    return ob


def ball(at, size, material, parent=None, rough=0.0, detail=3, rot=(0, 0, 0), freq=1.2):
    """size: 반지름 또는 세 방향 반지름. rough를 주면 울퉁불퉁하다."""
    size = (size,) * 3 if isinstance(size, (int, float)) else size
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail + 1, radius=1)
    ob = bpy.context.object
    if rough:
        from mathutils import noise
        off = Vector((rng.uniform(-50, 50), rng.uniform(-50, 50), rng.uniform(-50, 50)))
        for v in ob.data.vertices:
            n = noise.noise(v.co * freq + off) + 0.5 * noise.noise(v.co * freq * 2.1 + off)
            v.co *= 1 + n * rough
    ob.scale = size
    ob.location = at
    ob.rotation_euler = tuple(math.radians(r) for r in rot)
    ob.parent = parent
    return finish(ob, material, smooth=True)


def rock(at, size, material, parent=None, squash=0.75):
    """각진 바위"""
    bm = bmesh.new()
    for _ in range(16):
        v = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        v *= rng.uniform(0.85, 1.05)
        bm.verts.new((v.x * size, v.y * size * 0.9, (v.z + 0.45) * size * squash))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    data = bpy.data.meshes.new('rock')
    bm.to_mesh(data)
    bm.free()
    ob = bpy.data.objects.new('rock', data)
    bpy.context.collection.objects.link(ob)
    ob.location = at
    ob.rotation_euler = (0, 0, rng.uniform(0, 6))
    ob.parent = parent
    return finish(ob, material, bevel=size * 0.07)


def tube(points, radius, material, parent=None, taper=None, closed=False):
    """점을 잇는 부드러운 관. taper: 점마다 굵기의 비율"""
    data = bpy.data.curves.new('tube', 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 5
    data.resolution_u = 12
    data.use_fill_caps = True
    spline = data.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (*p, 1)
        spline.points[i].radius = taper[i] if taper else 1
    spline.use_endpoint_u = True
    spline.use_cyclic_u = closed
    spline.order_u = min(4, len(points))
    ob = bpy.data.objects.new('tube', data)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    ob.parent = parent
    return ob


def sheet(points, material, parent=None, thick=0.03, subdiv=0):
    """점 네 개 이상으로 된 얇은 판(돛, 깃발, 천)"""
    ob = mesh('sheet', points, [tuple(range(len(points)))], material)
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = thick
    mod.offset = 0
    ob.parent = parent
    return ob
