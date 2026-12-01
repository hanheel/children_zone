import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *


def log(name, r, ln, loc=(0, 0, 0), rot=(0, 0, 0), seed=0):
    b = rcyl(name + 'b', r, ln, 'bark', bevel=0.04, seg=28)
    deform(b, lambda c: Vector((c.x * (1 + 0.04 * math.sin(9 * math.atan2(c.y, c.x))), c.y * (1 + 0.04 * math.sin(9 * math.atan2(c.y, c.x))), c.z)))
    e1 = rcyl(name + 'e1', r * 0.86, 0.04, 'wood', bevel=0.015, seg=24, loc=(0, 0, ln - 0.015))
    e2 = rcyl(name + 'e2', r * 0.86, 0.04, 'wood', bevel=0.015, seg=24, loc=(0, 0, -0.025))
    r1 = torus(name + 'r1', r * 0.45, 0.012, 'woodRing', seg=24, rseg=6, loc=(0, 0, ln + 0.025))
    o = join([b, e1, e2, r1], name)
    o.location, o.rotation_euler = loc, rot
    return o


def flame_shape(name, r, h, color, emit=1.0):
    prof = [(0, 0), (r * 0.7, 0.02 * h), (r, 0.22 * h), (r * 0.92, 0.4 * h), (r * 0.6, 0.62 * h), (r * 0.28, 0.82 * h), (r * 0.08, 0.95 * h), (0, h)]
    f = lathe(name, prof, mat(color, emit=emit, rough=0.6), seg=24)
    deform(f, lambda c: Vector((c.x + 0.18 * r * (c.z / h) ** 2 * math.sin(c.z / h * 4), c.y, c.z)))
    subsurf(f, 1)
    apply(f)
    smooth(f)
    return f


def build_campfire():
    reset()
    P = []
    rnd = random.Random(4)
    for i in range(9):
        a = i / 9 * 2 * math.pi
        s = rnd.uniform(0.26, 0.36)
        st = ico(f'st{i}', s, 'rock' if i % 3 else 'rockLight', sub=2, loc=(1.05 * math.cos(a), 1.05 * math.sin(a), s * 0.5), scale=(1, rnd.uniform(0.8, 1.15), 0.72), rot=(0, 0, a + rnd.uniform(-0.4, 0.4)))
        clay(st, sub=1, amt=0.06, size=0.3, seed=i)
        P.append(st)
    ash = rcyl('ash', 0.95, 0.08, 'tire', bevel=0.03, seg=32)
    P.append(ash)
    # 장작: 밑동은 바깥, 끝은 가운데로 모이는 원뿔 모양
    for i in range(5):
        a = i / 5 * 2 * math.pi + 0.3
        P.append(log(f'log{i}', 0.14, 1.2, loc=(0.82 * math.cos(a), 0.82 * math.sin(a), 0.1), rot=(0, -0.85, a), seed=i))
    # 가운데를 채우는 숯 더미와 그 사이의 불씨
    for i in range(9):
        a = i * 2.4
        d = 0.12 + 0.07 * (i % 5)
        r = rnd.uniform(0.14, 0.2)
        c = ico(f'coal{i}', r, 'black' if i % 3 else 'tire', sub=2, loc=(d * math.cos(a), d * math.sin(a), 0.14 + 0.05 * (i % 3)), scale=(1, rnd.uniform(0.8, 1.1), 0.75), rot=(0, 0, a))
        clay(c, sub=0, amt=0.05, size=0.2, seed=20 + i)
        P.append(c)
    for i in range(7):
        a = i * 2.4 + 1.2
        d = 0.1 + 0.08 * (i % 4)
        P.append(ball(f'ember{i}', 0.085, mat('ember' if i % 2 else 'flame', emit=1.0), seg=10, loc=(d * math.cos(a), d * math.sin(a), 0.27 + 0.04 * (i % 3)), scale=(1, 1, 0.7)))
    em = [p for p in P if p.name.startswith('ember')]
    rest = [p for p in P if not p.name.startswith('ember')]
    join(rest, 'campfire')
    join(em, 'embers')
    # 불꽃은 장작 끝보다 높이 솟는다
    f0 = flame_shape('flame0', 0.52, 2.1, 'flame')
    f0.location = (0, 0, 0.5)
    f1 = flame_shape('flame1', 0.36, 1.45, 'ember')
    f1.location = (-0.27, 0.14, 0.5)
    f2 = flame_shape('flame2', 0.32, 1.25, 'flame')
    f2.location = (0.29, -0.12, 0.5)
    f3 = flame_shape('flame3', 0.27, 1.3, 'flameCore')
    f3.location = (0.0, -0.05, 0.62)
    export('campfire')
    render('campfire', cam=(4, -5, 3.6), look=(0, 0, 0.6))


def chair(name, c1, c2, x):
    P = []
    # 프레임
    for sy in (-0.5, 0.5):
        P.append(tube('fa', [(-0.5, sy, 0.0), (0.45, sy, 0.95)], 0.045, 'white'))
        P.append(tube('fb', [(0.55, sy, 0.0), (-0.35, sy, 0.75), (-0.62, sy, 1.75)], 0.045, 'white', res=6))
        P.append(tube('arm', [(-0.5, sy, 0.98), (0.5, sy, 0.98)], 0.06, 'wood'))
    P.append(tube('fx', [(0.5, -0.5, 0.05), (0.5, 0.5, 0.05)], 0.04, 'white'))
    P.append(tube('fx2', [(-0.5, -0.5, 0.05), (-0.5, 0.5, 0.05)], 0.04, 'white'))
    # 줄무늬 천: 좌석 + 등받이
    n = 6
    for i in range(n):
        y = -0.5 + (i + 0.5) / n
        col = c1 if i % 2 == 0 else c2
        P.append(box(f'seat{i}', (0.86, 1.0 / n + 0.01, 0.07), col, bevel=0.03, loc=(0.05, y, 0.62), rot=(0, 0.12, 0)))
        P.append(box(f'back{i}', (0.07, 1.0 / n + 0.01, 0.95), col, bevel=0.03, loc=(-0.47, y, 1.22), rot=(0, -0.26, 0)))
    o = join(P, name)
    o.location.x = x
    return o


def build_gear():
    reset()
    chair('chairA', 'blue', 'white', 0)
    chair('chairB', 'yellow', 'white', 3)

    # 접이식 탁자 + 주전자 + 컵
    P = []
    P.append(box('top', (1.7, 1.1, 0.1), 'coral', bevel=0.045, seg=4, loc=(0, 0, 0.95)))
    P.append(box('topT', (1.74, 1.14, 0.05), 'wood', bevel=0.02, loc=(0, 0, 0.9)))
    for sx in (-0.7, 0.7):
        P.append(tube('l1', [(sx, -0.45, 0.9), (sx, 0.45, 0.0)], 0.045, 'wood'))
        P.append(tube('l2', [(sx, 0.45, 0.9), (sx, -0.45, 0.0)], 0.045, 'wood'))
    # 주전자
    kb = lathe('kb', [(0, 0), (0.2, 0), (0.25, 0.05), (0.24, 0.2), (0.17, 0.3), (0.1, 0.33), (0, 0.33)], 'red', seg=28, loc=(-0.4, 0.1, 1.0))
    P.append(kb)
    P.append(ball('kk', 0.045, 'black', seg=10, loc=(-0.4, 0.1, 1.36)))
    P.append(tube('ks', [(-0.2, 0.1, 1.1), (-0.08, 0.1, 1.18), (-0.02, 0.1, 1.3)], 0.04, 'red', taper=[1.2, 1, 0.7]))
    P.append(tube('kh', [(-0.55, 0.1, 1.28), (-0.4, 0.1, 1.5), (-0.25, 0.1, 1.28)], 0.022, 'black'))
    for i, (x, y, c) in enumerate([(0.25, -0.2, 'cream'), (0.55, 0.2, 'mint')]):
        P.append(lathe(f'mug{i}', [(0, 0), (0.1, 0), (0.115, 0.03), (0.12, 0.2), (0.1, 0.2), (0.095, 0.05), (0, 0.05)], c, seg=20, loc=(x, y, 1.0)))
        P.append(torus(f'mugH{i}', 0.055, 0.018, c, seg=16, rseg=6, loc=(x + 0.14, y, 1.1), rot=(math.pi / 2, 0, 0)))
        P.append(rcyl(f'mugC{i}', 0.094, 0.02, 'bark', bevel=0.005, seg=16, loc=(x, y, 1.16)))
    tb = join(P, 'table')
    tb.location.x = 6.5

    # 배낭
    P = []
    bp = box('bp', (0.8, 0.55, 1.0), 'orange', bevel=0.24, seg=6, loc=(0, 0, 0.52))
    dense(bp, 2)
    wobble(bp, 0.04, 0.5, 2)
    P.append(bp)
    P.append(box('bpP', (0.6, 0.2, 0.42), 'yellowDeep', bevel=0.12, seg=5, loc=(0, -0.3, 0.33)))
    P.append(box('bpF', (0.84, 0.5, 0.36), 'yellowDeep', bevel=0.16, seg=5, loc=(0, -0.06, 0.92)))
    P.append(box('bpB', (0.1, 0.06, 0.2), 'cream', bevel=0.02, loc=(0, -0.33, 0.8)))
    P.append(rcyl('bpR', 0.2, 0.95, 'blue', bevel=0.1, seg=20, loc=(-0.47, 0, 1.2), rot=(0, math.pi / 2, 0)))
    for dx in (-0.25, 0.25):
        P.append(torus('bpS', 0.205, 0.025, 'cream', seg=20, rseg=6, loc=(dx, 0, 1.2), rot=(0, math.pi / 2, 0)))
    for sx in (-0.25, 0.25):
        P.append(tube('strap', [(sx, 0.2, 0.95), (sx * 1.2, 0.36, 0.6), (sx, 0.26, 0.15)], 0.05, 'cream'))
    o = join(P, 'backpack')
    o.location.x = 10

    # 랜턴
    P = []
    P.append(rcyl('lb', 0.2, 0.1, 'red', bevel=0.03, seg=24))
    P.append(rcyl('lt', 0.2, 0.08, 'red', bevel=0.03, seg=24, loc=(0, 0, 0.44)))
    P.append(lathe('lc', [(0, 0.5), (0.13, 0.5), (0.1, 0.58), (0, 0.6)], 'red', seg=20))
    for i in range(4):
        a = i * math.pi / 2 + 0.78
        P.append(tube('lw', [(0.17 * math.cos(a), 0.17 * math.sin(a), 0.08), (0.17 * math.cos(a), 0.17 * math.sin(a), 0.46)], 0.015, 'steel'))
    P.append(tube('lh', [(-0.19, 0, 0.5), (-0.16, 0, 0.74), (0, 0, 0.82), (0.16, 0, 0.74), (0.19, 0, 0.5)], 0.016, 'steel'))
    lf = join(P, 'lantern')
    lf.location.x = 13
    gl = rcyl('lanternGlow', 0.15, 0.36, mat('lamp', emit=0.0), bevel=0.05, seg=20, loc=(13, 0, 0.09))
    gl.name = 'lanternGlow'

    # 아이스박스
    P = []
    P.append(box('cb', (0.95, 0.6, 0.5), 'blueDeep', bevel=0.09, seg=4, loc=(0, 0, 0.27)))
    P.append(box('cl', (1.0, 0.65, 0.16), 'white', bevel=0.06, seg=4, loc=(0, 0, 0.6)))
    P.append(tube('ch', [(-0.42, 0, 0.66), (-0.42, 0, 0.9), (0.42, 0, 0.9), (0.42, 0, 0.66)], 0.03, 'steel', res=3))
    o = join(P, 'cooler')
    o.location.x = 15.5

    # 통나무 의자
    lg = log('logBench', 0.42, 2.4, seed=3)
    lg.rotation_euler = (0, math.pi / 2, 0)
    lg.location = (17.5, 0, 0.4)

    # 장작더미
    P = []
    k = 0
    for row, cnt in enumerate([4, 3, 2]):
        for i in range(cnt):
            P.append(log(f'w{k}', 0.16, 1.2, loc=(0, (i - (cnt - 1) / 2) * 0.33, 0.16 + row * 0.28), rot=(0, math.pi / 2, 0), seed=k))
            k += 1
    o = join(P, 'woodpile')
    o.location.x = 22.5

    # 이정표
    P = []
    P.append(rcyl('sp', 0.08, 1.9, 'bark', bevel=0.03, seg=14))
    for i, (c, rz, zz) in enumerate([('mint', 0.15, 1.6), ('butter', -0.2, 1.22), ('pink', 0.1, 0.84)]):
        b = box(f'sb{i}', (0.95, 0.08, 0.26), c, bevel=0.035, loc=(0.2 if i != 1 else -0.2, -0.09, zz), rot=(0, 0, rz * 0.3))
        b.rotation_euler = (0, rz, 0)
        P.append(b)
    o = join(P, 'signpost')
    o.location.x = 25.5

    # 가로등 (밤에 켜짐)
    P = []
    P.append(rcyl('pb', 0.22, 0.18, 'navy', bevel=0.05, seg=20))
    P.append(tube('pp', [(0, 0, 0.1), (0, 0, 3.0), (0.0, 0, 3.5), (0.3, 0, 3.85), (0.7, 0, 3.85)], 0.065, 'navy', res=6))
    P.append(lathe('ph', [(0, 3.95), (0.12, 3.95), (0.32, 3.72), (0.34, 3.66), (0.0, 3.66)], 'navy', seg=24, loc=(0.78, 0, 0)))
    o = join(P, 'lamppost')
    o.location.x = 28
    g = ball('lamppostGlow', 0.2, mat('lamp', emit=0.0), seg=16, loc=(28.78, 0, 3.6))
    g.name = 'lamppostGlow'

    set_origins({'chairA': 0, 'chairB': 3, 'table': 6.5, 'backpack': 10, 'lantern': 13, 'lanternGlow': 13, 'cooler': 15.5,
                 'logBench': 17.5, 'woodpile': 22.5, 'signpost': 25.5, 'lamppost': 28, 'lamppostGlow': 28})
    export('gear')
    render('gear_a', cam=(6, -12, 6), look=(5, 0, 0.7), lens=45)
    render('gear_b', cam=(21, -13, 6), look=(20.5, 0, 1.0), lens=45)


def build_mobile():
    reset()
    # 해
    sun = ball('sunBody', 1.0, 'sun', seg=40, scale=(1, 0.8, 1))
    clay(sun, sub=0, amt=0.03, size=0.6, seed=1)
    P = [sun]
    for i in range(10):
        a = i / 10 * 2 * math.pi
        big = i % 2 == 0
        ray = lathe(f'ray{i}', [(0, 0), (0.2, 0), (0.24, 0.06), (0.13, 0.3 if big else 0.2), (0.04, 0.5 if big else 0.34), (0, 0.54 if big else 0.37)], 'sunRay', seg=16)
        ray.scale = (1, 0.75, 1)
        ray.rotation_euler = (0, a, 0)
        ray.location = (1.14 * math.sin(a), 0, 1.14 * math.cos(a))
        P.append(ray)
    # 얼굴: 감은 눈, 볼, 웃는 입
    for sx in (-0.34, 0.34):
        P.append(tube('eye', [(sx - 0.13, -0.76, 0.1), (sx, -0.79, 0.19), (sx + 0.13, -0.76, 0.1)], 0.033, 'ink'))
        P.append(ball('chk', 0.15, 'cheek', seg=14, loc=(sx * 1.55, -0.68, -0.12), scale=(1, 0.25, 0.75)))
    P.append(tube('mouth', [(-0.15, -0.79, -0.12), (0, -0.81, -0.24), (0.15, -0.79, -0.12)], 0.033, 'ink'))
    join(P, 'sun')

    # 달: 초승달 + 졸린 얼굴
    m = ball('moonB', 1.0, 'moon', seg=48, scale=(1, 0.55, 1))
    freeze(m)
    cut = ball('cut', 0.92, 'moon', seg=48, loc=(0.62, 0, 0.25), scale=(1, 2, 1))
    boolean(m, cut)
    sm = m.modifiers.new('bv', 'BEVEL')
    sm.width = 0.09
    sm.segments = 4
    sm.limit_method = 'ANGLE'
    apply(m)
    smooth(m)
    P = [m]
    P.append(tube('mEye', [(-0.62, -0.47, 0.12), (-0.52, -0.5, 0.05), (-0.4, -0.48, 0.1)], 0.028, 'ink'))
    P.append(ball('mChk', 0.11, 'cheek', seg=12, loc=(-0.6, -0.44, -0.16), scale=(1, 0.25, 0.75)))
    P.append(tube('mMouth', [(-0.4, -0.5, -0.25), (-0.33, -0.51, -0.31), (-0.25, -0.49, -0.27)], 0.024, 'ink'))
    mo = join(P, 'moon')
    mo.location.x = 4

    # 구름
    def cloud(name, x, seed):
        rnd = random.Random(seed)
        bl = []
        for i, (cx, cz, r) in enumerate([(-0.9, 0, 0.55), (-0.3, 0.3, 0.75), (0.45, 0.15, 0.65), (1.0, -0.05, 0.45), (0.1, -0.15, 0.6)]):
            bl.append(ball(f'{name}{i}', r * rnd.uniform(0.9, 1.1), 'cloud', seg=24, loc=(cx, rnd.uniform(-0.1, 0.1), cz), scale=(1, 0.75, 0.9)))
        c = join(bl, name)
        remesh(c, voxel=0.06, smooth_it=8, decim=0.25)

        def flat(co):
            if co.z < -0.3:
                co.z = -0.3 + (co.z + 0.3) * 0.3
            return co
        deform(c, flat)
        c.location.x = x
        return c
    cloud('cloudA', 8, 1)
    cloud('cloudB', 12, 2)

    # 별
    def star(name, x, r=0.5):
        bm = bmesh.new()
        vs = []
        for i in range(10):
            a = i / 10 * 2 * math.pi + math.pi / 2
            rr = r if i % 2 == 0 else r * 0.5
            vs.append(bm.verts.new((rr * math.cos(a), 0, rr * math.sin(a))))
        f = bm.faces.new(vs)
        ret = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in [e for e in ret['geom'] if isinstance(e, bmesh.types.BMVert)]:
            v.co.y += r * 0.42
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(mat('star', emit=0.0))
        bv = ob.modifiers.new('bv', 'BEVEL')
        bv.width = r * 0.16
        bv.segments = 4
        apply(ob)
        smooth(ob)
        select(ob)
        bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
        ob.location = (x, 0, 0)
        return ob
    star('starA', 15.5, 0.5)
    star('starB', 17.5, 0.34)
    export('mobile')
    render('mobile', cam=(8.5, -22, 2), look=(8.5, 0, 0), lens=60)


which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['campfire', 'gear', 'mobile']
for w in which:
    {'campfire': build_campfire, 'gear': build_gear, 'mobile': build_mobile}[w]()
