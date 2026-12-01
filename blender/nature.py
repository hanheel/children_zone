import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *


def pine(name, h=8.0, r=2.4, tiers=5, seed=0, x=0):
    """가장자리가 처지고 물결치는 층층 소나무. 원점이 바닥 중심."""
    rnd = random.Random(seed)
    parts = []
    th = h * 0.2
    trunk = rcyl(name + 'T', r * 0.17, th + 0.6, 'trunk', bevel=0.08, seg=20, r2=r * 0.12)
    deform(trunk, lambda c: Vector((c.x * (1 + 0.5 * math.exp(-c.z / 0.25)), c.y * (1 + 0.5 * math.exp(-c.z / 0.25)), c.z)))
    clay(trunk, sub=1, amt=0.03, size=0.4, seed=seed)
    parts.append(trunk)
    z = th
    span = h - th
    for i in range(tiers):
        t = i / (tiers - 1)
        tr = r * (1 - 0.68 * t)
        hh = span / tiers * (1.75 if i < tiers - 1 else 1.5)
        lobes = rnd.choice([5, 6, 7]) if i < tiers - 1 else 5
        ph = rnd.uniform(0, 6.28)
        prof = [(0, 0.12 * tr), (tr * 0.45, 0.06 * tr), (tr * 0.8, 0.0), (tr * 0.97, 0.02 * tr), (tr, 0.1 * tr), (tr * 0.93, 0.2 * tr)]
        for k in range(1, 8):
            u = k / 8
            prof.append((tr * 0.93 * (1 - u) ** 1.15 + tr * 0.2 * u * (1 - u), 0.2 * tr + (hh - 0.2 * tr) * u))
        prof.append((0, hh))
        tier = lathe(f'{name}L{i}', prof, 'pine' if i % 2 == 0 else 'pineDark', seg=56)

        def f(c, tr=tr, lobes=lobes, ph=ph, hh=hh):
            a = math.atan2(c.y, c.x)
            rr = math.hypot(c.x, c.y)
            edge = min(1, rr / tr) ** 2 * max(0, 1 - c.z / (hh * 0.7))
            w = math.cos(lobes * a + ph)
            k = 1 + 0.13 * w * edge
            return Vector((c.x * k, c.y * k, c.z - 0.16 * tr * (0.5 - 0.5 * w) * edge - 0.1 * tr * edge))
        deform(tier, f)
        tier.location = (rnd.uniform(-0.06, 0.06) * tr, rnd.uniform(-0.06, 0.06) * tr, z)
        tier.rotation_euler = (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), 0)
        clay(tier, sub=1, amt=0.06, size=0.7, seed=seed + i)
        parts.append(tier)
        z += span / tiers * (0.86 if i < tiers - 2 else 0.8)
    o = join(parts, name)
    o.location.x = x
    return o


def bush(name, s=1.0, seed=0, x=0):
    rnd = random.Random(seed)
    bl = []
    for i in range(5):
        a = i * 1.3 + rnd.uniform(0, 1)
        d = rnd.uniform(0.25, 0.6) * s if i else 0
        rr = rnd.uniform(0.45, 0.7) * s if i else 0.8 * s
        b = ico(f'{name}{i}', rr, 'pineLight' if i % 2 else 'grassDark', sub=3, loc=(d * math.cos(a), d * math.sin(a), rr * 0.72))
        clay(b, sub=0, amt=0.07, size=0.35, seed=seed + i)
        bl.append(b)
    berries = [ball(f'{name}b{i}', 0.07 * s, 'red', seg=10, loc=(0.6 * s * math.cos(i * 2.2), 0.6 * s * math.sin(i * 2.2), 0.55 * s + 0.2 * (i % 2))) for i in range(4)]
    o = join(bl + berries, name)
    o.location.x = x
    return o


def rock(name, s=1.0, seed=0, x=0):
    rnd = random.Random(seed)
    b = ico(name, s, 'rock', sub=2)
    dirs = [Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.2, 1))).normalized() for _ in range(9)]
    offs = [rnd.uniform(0.55, 0.85) * s for _ in dirs]

    def f(c):
        for d, o in zip(dirs, offs):
            dd = c.dot(d)
            if dd > o:
                c = c - d * (dd - o)
        return Vector((c.x, c.y, max(c.z, -0.25 * s) * 0.8))
    deform(b, f)
    m = b.modifiers.new('bv', 'BEVEL')
    m.width = 0.07 * s
    m.segments = 3
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(25)
    apply(b)
    smooth(b)
    b.location = (x, 0, 0.2 * s)
    return b


def flower(name, color, x=0):
    stem = tube(name + 's', [(0, 0, 0), (0.03, 0, 0.2), (0.0, 0.02, 0.42)], 0.025, 'grassDark')
    pet = [ball(f'{name}p{i}', 0.085, color, seg=10, loc=(0.1 * math.cos(i * 1.2566), 0.1 * math.sin(i * 1.2566), 0.44), scale=(1, 1, 0.5)) for i in range(5)]
    c = ball(name + 'c', 0.07, 'yellow', seg=10, loc=(0, 0, 0.47))
    lf = ball(name + 'l', 0.1, 'grass', seg=10, loc=(0.1, 0, 0.14), scale=(1, 0.5, 0.25), rot=(0, -0.5, 0))
    o = join([stem, c, lf] + pet, name)
    o.location.x = x
    return o


def tuft(name, x=0, seed=0):
    rnd = random.Random(seed)
    bl = []
    for i in range(5):
        a = i * 1.26 + rnd.uniform(0, 0.5)
        lean = rnd.uniform(0.12, 0.3)
        hh = rnd.uniform(0.3, 0.55)
        bl.append(tube(f'{name}{i}', [(0.05 * math.cos(a), 0.05 * math.sin(a), 0), (lean * 0.5 * math.cos(a), lean * 0.5 * math.sin(a), hh * 0.6), (lean * math.cos(a), lean * math.sin(a), hh)], 0.045, 'grassDark' if i % 2 else 'grass', taper=[1.2, 0.9, 0.25]))
    o = join(bl, name)
    o.location.x = x
    return o


def build_nature():
    reset()
    pine('pineA', 9.5, 2.7, 5, seed=1, x=0)
    pine('pineB', 7.2, 2.3, 4, seed=2, x=7)
    pine('pineC', 11.5, 3.0, 6, seed=3, x=15)
    pine('pineD', 5.0, 1.8, 4, seed=4, x=22)
    bush('bushA', 1.0, 1, x=28)
    bush('bushB', 0.7, 2, x=32)
    rock('rockA', 0.8, 1, x=36)
    rock('rockB', 0.5, 2, x=39)
    rock('rockC', 1.2, 3, x=43)
    flower('flowerA', 'white', x=46)
    flower('flowerB', 'pink', x=47.5)
    flower('flowerC', 'butter', x=49)
    tuft('tuftA', x=51, seed=1)
    tuft('tuftB', x=53, seed=2)
    set_origins({'pineA': 0, 'pineB': 7, 'pineC': 15, 'pineD': 22, 'bushA': 28, 'bushB': 32, 'rockA': 36, 'rockB': 39, 'rockC': 43,
                 'flowerA': 46, 'flowerB': 47.5, 'flowerC': 49, 'tuftA': 51, 'tuftB': 53})
    export('nature')
    render('nature_trees', cam=(11, -34, 14), look=(11, 0, 5), lens=50)
    render('nature_small', cam=(40, -16, 7), look=(40, 0, 0.5), lens=50)


def build_island():
    reset()
    R = 14.0
    # 잔디 윗판
    prof = [(0, -1.0), (R - 0.6, -1.0), (R - 0.15, -0.8), (R, -0.45), (R - 0.05, -0.15), (R - 0.4, -0.01)]
    for k in range(1, 12):
        prof.append((R - 0.4 - (R - 0.4) * k / 12, 0))
    grass = lathe('grass', prof, 'grass', seg=160)

    def edge(c, amp=1.0):
        a = math.atan2(c.y, c.x)
        k = 1 + amp * (0.035 * math.sin(3 * a + 1) + 0.025 * math.sin(7 * a) + 0.012 * math.sin(13 * a + 2))
        return Vector((c.x * k, c.y * k, c.z))
    deform(grass, edge)
    deform(grass, lambda c: Vector((c.x, c.y, c.z + (0.08 * noise.noise(Vector((c.x * 0.25, c.y * 0.25, 0))) if c.z > -0.05 else 0))))
    smooth(grass)

    # 흙층: 아래로 흘러내린 가장자리
    prof = [(0, -2.6), (R * 0.82, -2.6), (R * 0.9, -2.3), (R * 0.95, -1.6), (R * 0.965, -0.9), (R * 0.9, -0.7), (0, -0.7)]
    soil = lathe('soil', prof, 'soil', seg=160)
    deform(soil, edge)

    def drip(c):
        a = math.atan2(c.y, c.x)
        if c.z < -1.5 and math.hypot(c.x, c.y) > R * 0.5:
            c.z -= 0.55 * max(0, math.sin(9 * a + 0.5)) ** 2 + 0.35 * max(0, math.sin(17 * a)) ** 4
        return c
    deform(soil, drip)
    clay(soil, sub=0, amt=0.1, size=1.2, seed=2)

    # 바위 밑동: 층진 덩어리
    rockb = ico('rock', 1.0, 'rock', sub=5)

    def shape(c):
        d = c.normalized()
        if d.z > 0:
            return Vector((d.x * R * 0.9, d.y * R * 0.9, -2.4 + d.z * 0.3))
        t = -d.z
        rad = R * 0.9 * (1 - t) ** 0.55 * (1 + 0.18 * noise.noise(Vector((d.x * 2.2, d.y * 2.2, d.z * 2.2 + 5))))
        hor = math.hypot(d.x, d.y) + 1e-6
        z = -2.4 - 9.5 * t ** 0.85
        # 층 계단
        step = 1.35
        zq = math.floor(z / step) * step
        fz = (z - zq) / step
        z2 = zq + step * (fz ** 3 * 0.25 + (0.75 * fz if fz > 0.82 else 0.75 * 0.82 * fz / 0.82))
        ledge = 1 + 0.07 * (1 - fz)
        ang = math.atan2(d.y, d.x)
        fac = 1 + 0.07 * math.cos(5 * ang + z * 0.3) + 0.05 * math.cos(11 * ang + 1.7)
        return Vector((d.x / hor * rad * ledge * fac, d.y / hor * rad * ledge * fac, z2))
    deform(rockb, shape)
    dec = rockb.modifiers.new('d', 'DECIMATE')
    dec.ratio = 0.22
    apply(rockb)
    bv = rockb.modifiers.new('bv', 'BEVEL')
    bv.width = 0.12
    bv.segments = 2
    bv.limit_method = 'ANGLE'
    bv.angle_limit = math.radians(28)
    apply(rockb)
    # 밝은 층 줄무늬
    rockb.data.materials.append(mat('rockDark'))
    rockb.data.materials.append(mat('rockLight'))
    for p in rockb.data.polygons:
        zz = p.center.z
        band = math.floor((zz + 0.4 * math.sin(p.center.x * 0.4)) / 1.35) % 3
        p.material_index = [0, 1, 0][band] if p.normal.z < 0.5 else 2
        p.use_smooth = False
    # 모래 공터: 잔디 위에 얹은 얇은 판
    def patch(name, cx, cy, rx, ry, color, z=0.05, seed=0, th=0.16):
        p = lathe(name, [(0, -th), (0.9, -th), (0.985, -th * 0.4), (1.0, 0), (0.96, th * 0.35), (0.85, th * 0.5), (0.6, th * 0.55), (0.3, th * 0.55), (0, th * 0.55)], color, seg=96)

        def f(c):
            a = math.atan2(c.y, c.x)
            k = 1 + 0.09 * math.sin(3 * a + seed) + 0.06 * math.sin(5 * a + seed * 2) + 0.03 * math.sin(9 * a)
            return Vector((c.x * k * rx, c.y * k * ry, c.z))
        deform(p, f)
        p.location = (cx, cy, z)
        smooth(p)
        return p
    patch('sand', 0.5, -1.5, 8.2, 6.6, 'sand', seed=1)
    patch('sandPath', 1.0, -8.8, 6.3, 3.3, 'sand', seed=4)
    patch('sandD1', -2.5, 0.5, 2.6, 1.9, 'sandDark', z=0.1, seed=2, th=0.08)
    patch('sandD2', 3.4, -3.6, 2.0, 1.5, 'sandDark', z=0.1, seed=3, th=0.08)
    patch('grassD1', -9.2, -5.5, 2.6, 2.0, 'grassDark', z=0.02, seed=5, th=0.1)
    patch('grassD2', 9.5, 3.5, 2.8, 2.1, 'grassDark', z=0.02, seed=6, th=0.1)
    patch('grassD3', -4.0, 9.8, 3.2, 2.0, 'grassDark', z=0.02, seed=7, th=0.1)
    # 섬 주위 떠 있는 돌 조각
    for i, (x, y, z, s) in enumerate([(-15.5, -4, -6, 1.3), (16, 3, -8, 1.0), (-11, 9, -9.5, 0.8), (12.5, -9, -10.5, 1.5)]):
        rk = rock(f'float{i}', s, 10 + i)
        rk.location = (x, y, z)
    export('island', ao=False, decimate=None)
    render('island', cam=(30, -34, 14), look=(0, 0, -4.5), lens=50, bg='bfe0f2')


which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['nature', 'island']
for w in which:
    {'nature': build_nature, 'island': build_island}[w]()
