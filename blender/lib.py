"""클레이 에셋 공통 도구. Blender 헤드리스(bpy)에서 import 해서 쓴다."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Euler, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = os.path.join(ROOT, 'public', 'models')
RENDERS = os.path.join(ROOT, 'renders')

PAL = {
    'bark': '8f5a36', 'barkDark': '6f4429', 'wood': 'e6c08a', 'woodRing': 'c9975c',
    'grass': '9cc46a', 'grassDark': '7aa955', 'sand': 'ecd3a0', 'sandDark': 'd9b97f',
    'rock': '9a94a3', 'rockDark': '7b7586', 'rockLight': 'b9b3bf', 'soil': 'a8744a',
    'pine': '3f8f6b', 'pineDark': '2f7359', 'pineLight': '58a67c', 'trunk': '80553a',
    'cream': 'f4ecdc', 'white': 'faf6ee', 'bone': 'e6dccb', 'grey': 'b8b4bd', 'steel': '8d8a96',
    'black': '2b2730', 'ink': '2a2630', 'glass': '3d4a5c', 'tire': '35313a',
    'red': 'd9473a', 'coral': 'ef7448', 'orange': 'f08a3c', 'pink': 'f2a0a8', 'pinkDeep': 'e9788a',
    'yellow': 'f7c62f', 'yellowDeep': 'e9a52a', 'butter': 'f8dd7a', 'green': '3fb36b', 'mint': 'a6e0c0',
    'blue': '7fa8e0', 'blueDeep': '4f7fc4', 'sky': 'bfe0f2', 'navy': '3d4a6b', 'teal': '3f7a6f',
    'skin': 'f8dfca', 'cheek': 'f29a8e', 'hair': '3a2f2c', 'hairBrown': '6b4a35',
    'flame': 'ff9a3c', 'flameCore': 'ffe07a', 'ember': 'e2553a',
    'cloud': 'fbf8f2', 'moon': 'f6e6a8', 'star': 'ffe58a', 'sun': 'f9c93a', 'sunRay': 'f2a531',
    'lamp': 'ffe2a0', 'window': '46566b', 'mush': 'e2553a', 'instaPink': 'f27fae', 'purple': '9a7fd1',
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


_mats = {}


def mat(name, emit=0.0, rough=0.82):
    key = (name, emit, rough)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name if not emit else name + '_glow')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    col = srgb(PAL.get(name, name)) + [1]
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = emit
    _mats[key] = m
    return m


def _new(me, name, color, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
    if color:
        me.materials.append(color if isinstance(color, bpy.types.Material) else mat(color))
    return ob


def _from_bm(bm, name, color, **kw):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return _new(me, name, color, **kw)


def box(name, size, color, bevel=0.1, seg=4, **kw):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    b = min(bevel, min(size) * 0.49)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=0.5, affect='EDGES')
    return _from_bm(bm, name, color, **kw)


def ball(name, r, color, seg=32, **kw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    return _from_bm(bm, name, color, **kw)


def ico(name, r, color, sub=3, **kw):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return _from_bm(bm, name, color, **kw)


def lathe(name, profile, color, seg=48, **kw):
    """profile: [(r, z), ...] 아래에서 위로. z축 둘레로 돌린다."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _from_bm(bm, name, color, **kw)


def rcyl(name, r, h, color, bevel=0.08, seg=48, r2=None, **kw):
    """모서리가 둥근 원기둥/원뿔대. 원점이 바닥 중심."""
    r2 = r if r2 is None else r2
    b = min(bevel, h * 0.45, min(r, r2) * 0.6)
    pts = [(0, 0)]
    for i in range(7):
        a = -math.pi / 2 + i / 6 * math.pi / 2
        pts.append((r - b + math.cos(a) * b, b + math.sin(a) * b))
    for i in range(7):
        a = i / 6 * math.pi / 2
        pts.append((r2 - b + math.cos(a) * b, h - b + math.sin(a) * b))
    pts.append((0, h))
    return lathe(name, pts, color, seg=seg, **kw)


def capsule(name, r, length, color, seg=24, **kw):
    """z축 방향 캡슐. 전체 길이 = length + 2r, 원점이 중심."""
    pts = []
    n = 8
    for i in range(n + 1):
        a = -math.pi / 2 + i / n * math.pi / 2
        pts.append((math.cos(a) * r, -length / 2 + math.sin(a) * r))
    for i in range(n + 1):
        a = i / n * math.pi / 2
        pts.append((math.cos(a) * r, length / 2 + math.sin(a) * r))
    pts[0] = (0, pts[0][1])
    pts[-1] = (0, pts[-1][1])
    return lathe(name, pts, color, seg=seg, **kw)


def torus(name, R, r, color, seg=48, rseg=12, **kw):
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ring = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(seg):
        for j in range(rseg):
            bm.faces.new((rings[i][j], rings[(i + 1) % seg][j], rings[(i + 1) % seg][(j + 1) % rseg], rings[i][(j + 1) % rseg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _from_bm(bm, name, color, **kw)


def tube(name, pts, r, color, seg=12, taper=None, closed=False, res=8, **kw):
    """점들을 지나는 부드러운 관. taper: 각 점의 반지름 배율."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = seg // 4
    cu.resolution_u = res
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if len(pts) > 2 else 'POLY')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
        if taper:
            sp.points[i].radius = taper[i]
    sp.use_endpoint_u = True
    sp.use_cyclic_u = closed
    sp.order_u = min(4, len(pts))
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(mat(color))
    ob.location = kw.get('loc', (0, 0, 0))
    ob.rotation_euler = kw.get('rot', (0, 0, 0))
    return to_mesh(ob)


def select(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def to_mesh(ob):
    select(ob)
    bpy.ops.object.convert(target='MESH')
    return bpy.context.view_layer.objects.active


def apply(ob):
    """모디파이어와 스케일·회전을 메시에 굽는다."""
    select(ob)
    if ob.modifiers:
        bpy.ops.object.convert(target='MESH')
    return ob


def freeze(ob):
    select(ob)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return ob


def subsurf(ob, lv=2):
    m = ob.modifiers.new('sub', 'SUBSURF')
    m.levels = m.render_levels = lv
    return ob


def wobble(ob, amt=0.03, size=0.9, seed=0):
    """손으로 빚은 듯한 완만한 울퉁불퉁함."""
    tex = bpy.data.textures.new('wob', 'CLOUDS')
    tex.noise_scale = size
    tex.noise_depth = 1
    m = ob.modifiers.new('wob', 'DISPLACE')
    m.texture = tex
    m.strength = amt
    m.mid_level = 0.5
    m.texture_coords = 'GLOBAL'
    e = bpy.data.objects.new('wobE', None)
    bpy.context.scene.collection.objects.link(e)
    e.location = (seed * 3.1, seed * 1.7, seed * 2.3)
    m.texture_coords = 'OBJECT'
    m.texture_coords_object = e
    _tmp.append(e)
    return ob


_tmp = []


def deform(ob, fn):
    """각 정점에 fn(co) -> co 적용."""
    for v in ob.data.vertices:
        v.co = fn(v.co.copy())
    return ob


def smooth(ob):
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def remesh(ob, voxel=0.05, smooth_it=4, decim=None):
    """겹친 덩어리를 한 덩이 클레이로 녹여 붙인다."""
    apply(ob)
    m = ob.modifiers.new('rm', 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    m.use_smooth_shade = True
    s = ob.modifiers.new('sm', 'CORRECTIVE_SMOOTH')
    s.iterations = smooth_it
    s.factor = 0.7
    s.use_only_smooth = True
    if decim:
        d = ob.modifiers.new('dc', 'DECIMATE')
        d.ratio = decim
    apply(ob)
    return smooth(ob)


def join(obs, name=None):
    obs = [o for o in obs if o]
    for o in obs:
        apply(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    if name:
        ob.name = name
        ob.data.name = name
    return ob


def clay(ob, sub=1, amt=0.02, size=0.8, seed=0):
    """기본 마감: 서브디비전 + 울퉁불퉁 + 스무스 셰이딩."""
    if sub:
        subsurf(ob, sub)
    if amt:
        wobble(ob, amt, size, seed)
    apply(ob)
    return smooth(ob)


def dense(ob, lv=2):
    """평평한 면에도 울퉁불퉁함이 먹도록 형태를 유지한 채 잘게 나눈다."""
    m = ob.modifiers.new('dn', 'SUBSURF')
    m.subdivision_type = 'SIMPLE'
    m.levels = m.render_levels = lv
    return ob


def cut_z(ob, z, color2=None, axis=(0, 0, 1)):
    """높이 z에 칼집을 넣고, color2가 있으면 그 아래를 다른 색으로 칠한다."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    n = Vector(axis)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * z, plane_no=n)
    bm.to_mesh(ob.data)
    bm.free()
    if color2:
        ob.data.materials.append(mat(color2))
        idx = len(ob.data.materials) - 1
        for p in ob.data.polygons:
            if p.center.dot(n) < z:
                p.material_index = idx
    return ob


def boolean(ob, cutter, op='DIFFERENCE'):
    m = ob.modifiers.new('bool', 'BOOLEAN')
    m.operation = op
    m.object = cutter
    apply(ob)
    bpy.data.objects.remove(cutter)
    return ob


def parent(child, par):
    child.parent = par
    child.matrix_parent_inverse = par.matrix_world.inverted()
    return child


def empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    return e


def origin_to(ob, pt):
    """오브젝트 원점을 월드 좌표 pt로 옮긴다(회전 축 지정용)."""
    bpy.context.view_layer.update()
    saved = bpy.context.scene.cursor.location.copy()
    bpy.context.scene.cursor.location = pt
    select(ob)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = saved
    return ob


def set_origins(table):
    """묶음 GLB용: 각 오브젝트 원점을 진열 위치의 바닥(x, 0, 0)으로 옮긴다."""
    for name, x in table.items():
        origin_to(bpy.data.objects[name], (x, 0, 0))


def cleanup():
    for e in _tmp:
        try:
            bpy.data.objects.remove(e)
        except Exception:
            pass
    _tmp.clear()


def uv_all():
    for ob in bpy.context.scene.objects:
        if ob.type != 'MESH':
            continue
        select(ob)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.cube_project(cube_size=1.0, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')


def bake_ao(samples=24):
    """Cycles AO를 정점 색으로 굽는다. three.js에서 vertexColors로 곱해 쓴다."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.device = 'CPU'
    if not sc.world:
        sc.world = bpy.data.worlds.new('aoWorld')
    sc.world.light_settings.distance = 0.45   # 맞닿은 틈만 어둡게
    obs = [o for o in sc.objects if o.type == 'MESH']
    for ob in obs:
        if not ob.data.color_attributes:
            ob.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        ob.data.color_attributes.active_color = ob.data.color_attributes[0]
        ob.data.color_attributes.render_color_index = 0
    for ob in obs:
        select(ob)
        try:
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        except Exception as ex:
            print('bake fail', ob.name, ex)


def export(name, ao=True, decimate=0.42):
    cleanup()
    for ob in list(bpy.context.scene.objects):
        if ob.type == 'MESH':
            apply(ob)
            if decimate and not ob.get('keep') and len(ob.data.polygons) > 1500:   # 웹에서 가볍게 돌도록 면 수를 줄인다
                d = ob.modifiers.new('web', 'DECIMATE')
                d.ratio = decimate
                apply(ob)
            smooth(ob)
    uv_all()
    if ao:
        bake_ao()
    path = os.path.join(MODELS, name + '.glb')
    kw = dict(filepath=path, export_format='GLB', export_apply=True, export_yup=True, use_selection=False,
              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
    try:
        bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    tris = sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
    print(f'EXPORTED {name}.glb polys={tris} size={os.path.getsize(path) // 1024}KB')


def render(name, cam=(6, -6, 4.5), look=(0, 0, 0.8), lens=60, res=900, bg='bfe0f2', samples=48):
    """에셋 단독 확인용 렌더."""
    if os.environ.get('NO_RENDER'):
        return
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = 'GPU'
    except Exception as ex:
        print('gpu off', ex)
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = srgb(bg) + [1]
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sc.world = w
    extra = []
    cd = bpy.data.cameras.new('cam')
    cd.lens = lens
    co = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(co)
    co.location = cam
    d = Vector(look) - Vector(cam)
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    extra.append(co)
    for nm, loc, en, sz, col in [('key', (5, -3, 8), 900, 6, (1, 0.96, 0.9)), ('fill', (-6, -4, 3), 250, 8, (0.85, 0.92, 1))]:
        ld = bpy.data.lights.new(nm, 'AREA')
        ld.energy, ld.size, ld.color = en, sz, col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        extra.append(lo)
    # 바닥
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=40)
    fl = _from_bm(bm, 'floor', None)
    fm = bpy.data.materials.new('floor')
    fm.use_nodes = True
    fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = srgb(bg) + [1]
    fl.data.materials.append(fm)
    low = min((min((o.matrix_world @ Vector(c)).z for c in o.bound_box) for o in sc.objects if o.type == 'MESH' and o != fl), default=0)
    fl.location.z = low - 0.001
    extra.append(fl)
    sc.render.filepath = os.path.join(RENDERS, name + '.png')
    bpy.ops.render.render(write_still=True)
    for e in extra:
        bpy.data.objects.remove(e)
    print('RENDERED', sc.render.filepath)
