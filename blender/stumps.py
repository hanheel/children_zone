import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PAL.update({'igYellow': 'fcc144', 'igOrange': 'f77737', 'igPink': 'f0456a', 'igMagenta': 'd62d8c', 'igPurple': '9b36b7', 'igViolet': '5b51d8'})

H = 1.15   # 그루터기 윗면 높이
R = 1.2


def stump(seed=0):
    """뿌리가 퍼지고 껍질 골이 팬 그루터기. 원점이 바닥 중심."""
    prof = [(0, 0)]
    n = 22
    for i in range(n + 1):
        z = H * i / n
        r = R * (1 + 0.2 * math.exp(-z / 0.16) - 0.03 * math.sin(z / H * math.pi))
        if i == 0:
            r -= 0.1
        if i == n:
            r -= 0.05
        pts_z = z if i else 0.02
        prof.append((r, pts_z))
    prof.insert(1, (R * 1.05, 0))
    prof.append((R * 0.9, H + 0.03))
    prof.append((0, H + 0.03))
    body = lathe('stump', prof, 'bark', seg=120)
    ph = seed * 1.3

    def f(co):
        a = math.atan2(co.y, co.x)
        rr = math.hypot(co.x, co.y)
        if rr < 1e-4:
            return co
        low = max(0, 1 - co.z / (H * 0.75)) ** 2
        lobes = max(0, math.cos(2.5 * (a + ph))) ** 6 + 0.6 * max(0, math.cos(2.5 * (a + ph) + 0.7)) ** 10
        k = 1 + 0.32 * lobes * low
        if rr > R * 0.8:
            g = math.sin(26 * a + 2.5 * math.sin(co.z * 3 + seed)) * 0.5 + 0.5
            k *= 1 - 0.035 * g ** 2 * (0.4 + 0.6 * min(1, co.z / 0.3 + 0.3))
            k *= 1 + 0.03 * math.sin(3 * a + seed * 2)
        return Vector((co.x * k, co.y * k, co.z))
    deform(body, f)
    clay(body, sub=1, amt=0.035, size=0.6, seed=seed)

    top = rcyl('stumpTop', R * 0.86, 0.07, 'wood', bevel=0.03, seg=64, loc=(0, 0, H - 0.01))
    deform(top, lambda c: Vector((c.x * (1 + 0.03 * math.sin(3 * math.atan2(c.y, c.x) + seed)), c.y * (1 + 0.03 * math.cos(2 * math.atan2(c.y, c.x) + seed)), c.z)))
    parts = [body, top]
    for i, rr in enumerate([0.2, 0.42, 0.64]):
        t = torus(f'ring{i}', R * rr, 0.022, 'woodRing', seg=64, rseg=8, loc=(0.03 * i, -0.02 * i, H + 0.055), scale=(1 + 0.04 * i, 1 - 0.03 * i, 0.5))
        parts.append(t)
    # 곁가지 자른 자국
    kn = rcyl('knot', 0.2, 0.16, 'bark', bevel=0.05, seg=24, loc=(R * 0.93 * math.cos(ph + 0.9), R * 0.93 * math.sin(ph + 0.9), 0.55), rot=(0, math.pi / 2, ph + 0.9))
    kt = rcyl('knotTop', 0.13, 0.03, 'wood', bevel=0.012, seg=20, loc=(R * 1.06 * math.cos(ph + 0.9), R * 1.06 * math.sin(ph + 0.9), 0.55), rot=(0, math.pi / 2, ph + 0.9))
    parts += [kn, kt]
    return join(parts, 'stump')


def mushroom(name, loc, s=1.0, color='mush'):
    stem = lathe(name + 's', [(0, 0), (0.07, 0), (0.06, 0.08), (0.045, 0.2), (0, 0.2)], 'cream', seg=16)
    cap = lathe(name + 'c', [(0, 0.16), (0.15, 0.16), (0.17, 0.2), (0.13, 0.28), (0.06, 0.33), (0, 0.34)], color, seg=24)
    subsurf(cap, 1)
    dots = [ball(name + f'd{i}', 0.025, 'white', seg=10, loc=(0.09 * math.cos(i * 2.1), 0.09 * math.sin(i * 2.1), 0.29)) for i in range(3)]
    for d in dots:
        d.scale.z = 0.5
    m = join([stem, cap] + dots, name)
    m.location = loc
    m.scale = (s, s, s)
    return m


def leaf(name, loc, rot, s=1.0, color='grass'):
    l = ball(name, 0.16, color, seg=16)
    l.scale = (0.55, 1, 0.16)
    freeze(l)
    deform(l, lambda c: Vector((c.x, c.y, c.z + 0.5 * c.y * c.y)))
    l.location, l.rotation_euler, l.scale = loc, rot, (s, s, s)
    return l


def dressing(seed):
    """그루터기 밑동 장식: 버섯, 풀잎, 이끼."""
    out = []
    a = seed * 2.3 + 0.4
    out.append(mushroom('mushA', (1.55 * math.cos(a), 1.55 * math.sin(a), 0.0), 1.25))
    out.append(mushroom('mushB', (1.78 * math.cos(a + 0.22), 1.78 * math.sin(a + 0.22), 0.0), 0.8))
    b = a + 2.4
    for i in range(3):
        out.append(leaf(f'leaf{i}', (1.5 * math.cos(b + i * 0.16), 1.5 * math.sin(b + i * 0.16), 0.1), (0.9 - i * 0.2, 0, b + i * 0.5 + 1.2), 1.2, 'grass' if i % 2 else 'grassDark'))
    moss = ico('moss', 0.3, 'grassDark', sub=2, loc=(R * 0.75 * math.cos(b + 2), R * 0.75 * math.sin(b + 2), H + 0.02), scale=(1, 0.8, 0.3))
    clay(moss, sub=1, amt=0.05, size=0.3, seed=seed)
    out.append(moss)
    return join(out, 'dressing')


def build_lp():
    reset()
    st = stump(0)
    dr = dressing(0)
    disc = rcyl('disc', 0.98, 0.07, 'black', bevel=0.03, seg=72)
    parts = [disc]
    for i, rr in enumerate([0.5, 0.62, 0.74, 0.86]):
        parts.append(torus(f'g{i}', rr, 0.014, 'tire', seg=72, rseg=6, loc=(0, 0, 0.07), scale=(1, 1, 0.6)))
    parts.append(rcyl('label', 0.36, 0.035, 'green', bevel=0.015, seg=40, loc=(0, 0, 0.06)))
    parts.append(rcyl('labelIn', 0.2, 0.02, 'mint', bevel=0.008, seg=32, loc=(0, 0, 0.09)))
    parts.append(rcyl('pin', 0.045, 0.1, 'cream', bevel=0.02, seg=16, loc=(0, 0, 0.06)))
    # 반짝임 조각
    parts.append(box('shine', (0.05, 0.3, 0.012), 'steel', bevel=0.005, loc=(0.55, 0.42, 0.078), rot=(0, 0, -0.9)))
    lp = join(parts, 'lp')
    lp.location = (0, 0, H + 0.1)
    # 음표
    notes = []
    for i, (x, y, z, c) in enumerate([(-0.75, 0.2, 2.1, 'green'), (0.7, -0.1, 2.5, 'mint')]):
        head = ball(f'nh{i}', 0.13, c, seg=16, scale=(1.2, 0.8, 0.9))
        stemn = capsule(f'ns{i}', 0.03, 0.42, c, seg=10, loc=(0.13, 0, 0.26))
        flag = tube(f'nf{i}', [(0.13, 0, 0.5), (0.26, 0, 0.42), (0.3, 0, 0.28)], 0.035, c)
        nt = join([head, stemn, flag], f'note{i}')
        nt.location = (x, y, z)
        notes.append(nt)
    export('stump_lp')
    render('stump_lp', cam=(4.5, -5.5, 4.2), look=(0, 0, 0.9))


def build_film():
    reset()
    st = stump(1)
    dr = dressing(1)
    g = empty('projector', (0, 0, H + 0.08))
    body = box('body', (1.25, 0.62, 0.8), 'red', bevel=0.16, seg=6, loc=(0, 0, 0.62))
    clay(body, sub=0, amt=0.015, size=0.5, seed=3)
    parts = [body]
    parts.append(box('panel', (0.7, 0.05, 0.42), 'cream', bevel=0.06, loc=(-0.12, -0.31, 0.62)))
    # 재생 모양 대신 세모 스위치와 다이얼
    parts.append(rcyl('dial', 0.11, 0.06, 'black', bevel=0.02, seg=24, loc=(-0.3, -0.33, 0.66), rot=(math.pi / 2, 0, 0)))
    parts.append(rcyl('dial2', 0.07, 0.06, 'yellow', bevel=0.02, seg=24, loc=(0.02, -0.33, 0.7), rot=(math.pi / 2, 0, 0)))
    parts.append(box('slot', (0.3, 0.04, 0.05), 'black', bevel=0.02, loc=(-0.12, -0.335, 0.5)))
    # 렌즈
    parts.append(rcyl('lensA', 0.24, 0.3, 'black', bevel=0.05, seg=36, loc=(0.6, 0, 0.66), rot=(0, math.pi / 2, 0)))
    parts.append(rcyl('lensB', 0.19, 0.16, 'steel', bevel=0.03, seg=36, loc=(0.86, 0, 0.66), rot=(0, math.pi / 2, 0)))
    parts.append(ball('lensG', 0.14, 'sky', seg=20, loc=(1.0, 0, 0.66), scale=(0.35, 1, 1)))
    # 다리
    for sx, sy in [(-0.42, -0.2), (-0.42, 0.2), (0.42, -0.2), (0.42, 0.2)]:
        parts.append(capsule('leg', 0.055, 0.22, 'black', seg=12, loc=(sx * 1.05, sy * 1.1, 0.12), rot=(sy * 1.2, -sx * 0.8, 0)))
    # 릴 받침 팔
    parts.append(tube('armF', [(0.25, 0, 0.95), (0.42, 0, 1.25), (0.5, 0, 1.52)], 0.07, 'black'))
    parts.append(tube('armB', [(-0.3, 0, 0.95), (-0.5, 0, 1.2), (-0.6, 0, 1.4)], 0.07, 'black'))
    bodyj = join(parts, 'projBody')
    bodyj.location.z += H + 0.08

    def reel(name, loc, r):
        ps = [torus(name + 'rim', r, 0.07, 'cream', seg=48, rseg=10)]
        ps.append(rcyl(name + 'film', r * 0.72, 0.1, 'black', bevel=0.03, seg=40, loc=(0, 0, -0.05)))
        ps.append(rcyl(name + 'hub', r * 0.26, 0.2, 'yellow', bevel=0.04, seg=24, loc=(0, 0, -0.1)))
        for i in range(3):
            a = i * 2 * math.pi / 3
            ps.append(box(name + f'sp{i}', (r * 1.0, 0.1, 0.14), 'cream', bevel=0.04, loc=(r * 0.5 * math.cos(a), r * 0.5 * math.sin(a), 0), rot=(0, 0, a)))
        o = join(ps, name)
        o.rotation_euler = (math.pi / 2, 0, 0)
        freeze(o)
        o.location = loc
        return o
    reel('reel1', (0.5, 0, H + 0.08 + 1.55), 0.48)
    reel('reel2', (-0.62, 0, H + 0.08 + 1.42), 0.4)
    bpy.data.objects.remove(g)
    export('stump_film')
    render('stump_film', cam=(4.5, -5.5, 4.2), look=(0, 0, 1.3))


def build_camera():
    reset()
    st = stump(2)
    dr = dressing(2)
    z0 = H + 0.08
    body = box('camBody', (1.5, 0.7, 1.0), 'cream', bevel=0.2, seg=6, loc=(0, 0, 0.5))
    clay(body, sub=0, amt=0.015, size=0.5, seed=5)
    parts = [body]
    parts.append(box('band', (1.52, 0.72, 0.3), 'instaPink', bevel=0.1, seg=4, loc=(0, 0, 0.3)))
    parts.append(box('band2', (1.53, 0.73, 0.07), 'orange', bevel=0.03, loc=(0, 0, 0.5)))
    parts.append(box('band3', (1.53, 0.73, 0.07), 'purple', bevel=0.03, loc=(0, 0, 0.12)))
    parts.append(rcyl('lensRing', 0.4, 0.14, 'white', bevel=0.05, seg=48, loc=(0, -0.33, 0.48), rot=(math.pi / 2, 0, 0)))
    parts.append(rcyl('lensIn', 0.31, 0.2, 'black', bevel=0.05, seg=48, loc=(0, -0.38, 0.48), rot=(math.pi / 2, 0, 0)))
    parts.append(rcyl('lensIn2', 0.2, 0.06, 'navy', bevel=0.02, seg=36, loc=(0, -0.57, 0.48), rot=(math.pi / 2, 0, 0)))
    parts.append(ball('lensDot', 0.06, 'white', seg=12, loc=(0.08, -0.62, 0.56), scale=(1, 0.4, 1)))
    parts.append(box('finder', (0.3, 0.1, 0.2), 'black', bevel=0.05, loc=(0.48, -0.33, 0.82)))
    parts.append(rcyl('shutter', 0.13, 0.1, 'red', bevel=0.04, seg=24, loc=(-0.45, 0, 0.98)))
    parts.append(box('slotP', (0.9, 0.05, 0.06), 'black', bevel=0.02, loc=(0, -0.34, 0.07)))
    cam = join(parts, 'camera')
    cam.location.z += z0
    fl = box('flash', (0.34, 0.1, 0.22), mat('lamp', emit=0.0), bevel=0.05, loc=(-0.45, -0.33, z0 + 0.82))
    fl.name = 'flash'
    # 사진 한 장
    ph = box('photoPaper', (0.62, 0.03, 0.72), 'white', bevel=0.012, loc=(0, 0, 0))
    pi = box('photoImg', (0.48, 0.02, 0.46), 'sky', bevel=0.01, loc=(0, -0.012, 0.07))
    ps = ball('photoSun', 0.09, 'sun', seg=12, loc=(0.1, -0.02, 0.14), scale=(1, 0.2, 1))
    pm = ball('photoHill', 0.22, 'grass', seg=16, loc=(-0.05, -0.02, -0.14), scale=(1.2, 0.12, 0.5))
    photo = join([ph, pi, ps, pm], 'photo')
    photo.location = (0, -0.42, z0 + 0.1)
    photo.rotation_euler = (-0.25, 0, 0)
    export('stump_camera')
    render('stump_camera', cam=(4.5, -5.5, 4.2), look=(0, 0, 1.1))


def build_calendar():
    """그루터기 위 탁상 달력: 빨간 머리띠, 고리 두 개, 날짜 칸. 한 칸은 형광펜 노랑"""
    reset()
    st = stump(0)
    dr = dressing(0)
    z0 = H + 0.06
    W, HH, T, LEAN = 1.55, 1.3, 0.09, 0.3
    # 앞판: XZ 평면에 세워 만들고 뒤로 기울인다(아래 모서리가 원점)
    front = [box('calPage', (W, T, HH), 'white', bevel=0.04, seg=4, loc=(0, 0, HH / 2))]
    front.append(box('calHead', (W + 0.02, T + 0.02, 0.3), 'red', bevel=0.04, seg=4, loc=(0, 0, HH - 0.15)))
    # 머리띠 위의 해
    front.append(ball('calSun', 0.085, 'sun', seg=14, loc=(-0.5, -T / 2 - 0.01, HH - 0.15), scale=(1, 0.3, 1)))
    cw, ch = 0.17, 0.15
    for r in range(4):
        for c in range(7):
            col = 'butter' if (r, c) == (2, 4) else ('pink' if c == 0 else 'bone')
            front.append(box(f'cell{r}{c}', (cw * 0.8, 0.03, ch * 0.74), col, bevel=0.012, loc=((c - 3) * cw * 1.14, -T / 2 - 0.004, HH - 0.5 - r * ch * 1.16)))
    fp = join(front, 'calFront')
    origin_to(fp, (0, 0, 0))           # 아래 모서리를 축으로 기울인다
    fp.rotation_euler = (-LEAN, 0, 0)
    fp.location = (0, -0.36, z0)
    # 뒤판: 반대쪽으로 기울여 삼각대 모양
    bp = box('calBack', (W, T, HH), 'bone', bevel=0.04, seg=4, loc=(0, 0, HH / 2))
    select(bp)
    bpy.ops.object.transform_apply(location=True)
    origin_to(bp, (0, 0, 0))
    bp.rotation_euler = (LEAN, 0, 0)
    bp.location = (0, 0.36, z0)
    base = box('calBase', (W, 0.78, 0.06), 'bone', bevel=0.025, loc=(0, 0, z0 + 0.03))
    # 꼭대기를 잇는 고리
    top_z = z0 + HH * math.cos(LEAN)
    rings = [torus(f'calRing{i}', 0.1, 0.028, 'steel', seg=24, rseg=8, loc=(x, 0, top_z - 0.03), rot=(0, math.pi / 2, 0)) for i, x in enumerate((-0.42, 0.42))]
    # 두 판 사이를 메우는 쐐기: 옆에서 봤을 때 속이 검게 비지 않게 한다
    hx, th = W / 2 - 0.035, HH * math.cos(LEAN) - 0.06
    vs = [(sx * hx, y, z0 + z) for sx in (-1, 1) for (y, z) in ((-0.33, 0.03), (0.33, 0.03), (0, th))]
    me = bpy.data.meshes.new('calFill')
    me.from_pydata(vs, [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
    fill = bpy.data.objects.new('calFill', me)
    bpy.context.scene.collection.objects.link(fill)
    me.materials.append(mat('bone'))
    cal = join([fp, bp, base, fill] + rings, 'calendar')
    origin_to(cal, (0, 0, z0))
    export('stump_calendar')
    render('stump_calendar', cam=(4.5, -5.5, 4.2), look=(0, 0, 1.4))


which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['film', 'camera', 'calendar']
for w in which:
    {'lp': build_lp, 'film': build_film, 'camera': build_camera, 'calendar': build_calendar}[w]()
