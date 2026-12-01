import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

# 캐릭터는 -Y(보는 사람 쪽)를 바라본다. 캐릭터의 오른손이 -X.
PAL.update({'tee': '7fb0ee', 'teeY': 'f7e066', 'shorts': '45424b', 'skirt': '5fae52', 'skirtDark': '4c9a45',
            'skin': 'f6d3ba', 'hat': 'f7c62f', 'hatBand': 'e9a52a', 'pack': 'e0923c', 'guitar': 'e8a04c', 'guitarSide': 'b5652c', 'shoe': 'f4ecdc', 'mouthRed': 'e0392f'})


def limb(name, pts, r, color):
    return tube(name, pts, r, color, seg=12, res=6)


def carve(ob, pred):
    """pred(면 중심)이 참인 면을 지운다."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if pred(f.calc_center_median())], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def hair_shell(name, low, face_top=0.74, face_w=0.4):
    """머리를 감싸는 머리카락 껍질. 얼굴 자리(앞쪽, face_top 아래)는 비운다. low: 옆·뒤 머리 길이(z)"""
    h = ball(name, 0.535, 'hair', seg=48, loc=(0, 0.02, 0.5), scale=(1.13, 1.0, 0.99))
    select(h)
    bpy.ops.object.transform_apply(location=True, scale=True)
    carve(h, lambda c: c.z < low or (c.y < -0.02 - 0.5 * max(0, abs(c.x) - face_w) and c.z < face_top))
    so = h.modifiers.new('so', 'SOLIDIFY')
    so.thickness = 0.05
    so.offset = 1
    apply(h)
    return smooth(h)


def hat(name):
    """노란 벙거지. 머리 좌표(원점이 목) 기준"""
    crown = lathe(name + 'C', [(0, 1.1), (0.2, 1.09), (0.38, 1.03), (0.5, 0.92), (0.57, 0.78), (0.585, 0.68)], 'hat', seg=56)
    brim = lathe(name + 'B', [(0.56, 0.72), (0.7, 0.67), (0.86, 0.585), (0.92, 0.545), (0.9, 0.515), (0.84, 0.53), (0.68, 0.61), (0.56, 0.66)], 'hat', seg=56)
    band = torus(name + 'T', 0.59, 0.045, 'hatBand', seg=56, rseg=8, loc=(0, 0, 0.745), scale=(1, 1, 1.5))
    h = join([crown, brim, band], name)
    h.scale = (1.12, 1.02, 1)
    freeze(h)
    clay(h, sub=1, amt=0.02, size=0.5, seed=7)
    origin_to(h, (0, 0, 0.6))
    h.rotation_euler = (-0.2, 0, 0)
    return h


def head_base(name, hair_parts, face_parts):
    """넓적한 둥근 머리 + 귀 + 모자. 원점(0,0,0)이 목, 머리 중심은 z=0.5"""
    sk = ball(name + 'Skin', 0.5, 'skin', seg=40, loc=(0, 0, 0.5), scale=(1.12, 0.98, 0.97))
    ears = [ball(name + f'Ear{i}', 0.12, 'skin', seg=14, loc=(sx * 0.57, 0.02, 0.42), scale=(0.6, 0.8, 1)) for i, sx in enumerate((-1, 1))]
    cheeks = [ball(name + f'Chk{i}', 0.16, 'cheek', seg=16, loc=(sx * 0.33, -0.4, 0.33), scale=(1, 0.3, 0.85), rot=(0, 0, sx * 0.55)) for i, sx in enumerate((-1, 1))]
    o = join([sk] + ears + cheeks + hair_parts + [hat(name + 'Hat')] + face_parts, name)
    origin_to(o, (0, 0, 0))
    return o


def hb(name, r, loc, scale=(1, 1, 1), rot=(0, 0, 0)):
    return ball(name, r, 'hair', seg=24, loc=loc, scale=scale, rot=rot)


def scallop_tier(name, r_top, r_bot, z_top, z_bot, color, lobes=9, ph=0.0):
    n = 8
    prof = [(0, z_top)]
    for i in range(n + 1):
        u = i / n
        prof.append((r_top + (r_bot - r_top) * u ** 0.8, z_top + (z_bot - z_top) * u))
    prof.append((r_bot - 0.05, z_bot - 0.03))
    prof.append((0, z_bot + 0.02))
    t = lathe(name, prof, color, seg=72)

    def f(c):
        a = math.atan2(c.y, c.x)
        u = (z_top - c.z) / (z_top - z_bot)
        if u > 0.5 and math.hypot(c.x, c.y) > r_top * 0.5:
            w = abs(math.sin(lobes * a / 2 + ph))
            c.z += 0.11 * (1 - w) ** 1.5 * (u - 0.5) * 2
            k = 1 + 0.035 * w * (u - 0.5) * 2
            c.x *= k
            c.y *= k
        return c
    deform(t, f)
    return t


def tee(name, color, w=0.4, d=0.26, z0=0.0, h=0.62):
    """어깨가 둥근 티셔츠 몸통. 아래가 살짝 넓다."""
    b = box(name, (w * 2, d * 2, h), color, bevel=0.17, seg=6, loc=(0, 0, z0 + h / 2))
    select(b)
    bpy.ops.object.transform_apply(location=True)
    deform(b, lambda c: Vector((c.x * (1.0 + 0.1 * (1 - (c.z - z0) / h)), c.y * (1.0 + 0.08 * (1 - (c.z - z0) / h)), c.z)))
    dense(b, 2)
    wobble(b, 0.02, 0.5, 4)
    apply(b)
    return smooth(b)


# ------------------------------------------------------------------ 여자아이
def build_girl():
    reset()
    HIP, SH, NECK = 0.72, 1.62, 1.74
    # 몸통: 노란 티 + 3단 치마
    torso = tee('gTee', 'teeY', w=0.37, d=0.25, z0=1.08, h=0.62)
    neck = rcyl('gNeck', 0.09, 0.14, 'skin', bevel=0.03, seg=16, loc=(0, 0, NECK - 0.08))
    collar = torus('gCollar', 0.11, 0.035, 'teeY', seg=24, rseg=8, loc=(0, 0, NECK - 0.04))
    t1 = scallop_tier('gSk1', 0.33, 0.47, 1.16, 0.9, 'skirt', lobes=9)
    t2 = scallop_tier('gSk2', 0.36, 0.56, 1.0, 0.68, 'skirtDark', lobes=10, ph=0.6)
    t3 = scallop_tier('gSk3', 0.4, 0.66, 0.82, 0.46, 'skirt', lobes=11, ph=0.2)
    for i, t in enumerate((t1, t2, t3)):
        t.scale = (1, 0.82, 1)
        clay(t, sub=1, amt=0.02, size=0.4, seed=i)
    body = join([torso, neck, collar, t3, t2, t1], 'gBody')

    # 머리: 모자 아래로 단발과 짧은 앞머리
    hair = [hair_shell('gShell', low=0.2, face_top=0.72, face_w=0.36)]
    for i, x in enumerate([-0.3, -0.15, 0.0, 0.15, 0.3]):
        hair.append(hb(f'bang{i}', 0.11, (x, -0.455 + abs(x) * 0.2, 0.69 - abs(x) * 0.08), (0.8, 0.45, 1.1 - 0.25 * (i % 2)), (0.25, 0, 0)))
    face = [ball('gEyeL', 0.045, 'ink', seg=12, loc=(-0.15, -0.475, 0.5), scale=(1, 0.5, 1.15)),
            ball('gEyeR', 0.045, 'ink', seg=12, loc=(0.15, -0.475, 0.5), scale=(1, 0.5, 1.15))]
    mouth = ball('gMouth', 0.1, 'mouthRed', seg=16, loc=(0, -0.455, 0.3), scale=(0.9, 0.35, 1.0))
    freeze(mouth)
    cut_z(mouth, 0.035)
    deform(mouth, lambda c: Vector((c.x, c.y, min(c.z, 0.035))))
    mouth.location = (0, -0.455, 0.3)
    face.append(mouth)
    head = head_base('gHead', hair, face)
    head.location = (0, 0, NECK)

    # 팔: 원점이 어깨, 아래로 늘어뜨린 모양
    for sx, nm in ((-1, 'gArmR'), (1, 'gArmL')):
        sl = lathe(nm + 'S', [(0, 0.04), (0.1, 0.03), (0.13, -0.06), (0.15, -0.2), (0.13, -0.22), (0, -0.2)], 'teeY', seg=20)
        ar = capsule(nm + 'A', 0.055, 0.52, 'skin', seg=12, loc=(0, 0, -0.4))
        hd = ball(nm + 'H', 0.085, 'skin', seg=14, loc=(0, 0, -0.7))
        a = join([sl, ar, hd], nm)
        a.location = (sx * 0.41, 0, SH)
        a.rotation_euler = (0, sx * -0.12, 0)
    # 다리: 원점이 골반
    for sx, nm in ((-1, 'gLegR'), (1, 'gLegL')):
        lg = capsule(nm + 'A', 0.06, 0.5, 'skin', seg=12, loc=(0, 0, -0.32))
        sh = ball(nm + 'S', 0.11, 'shoe', seg=16, loc=(0, -0.05, -0.64), scale=(0.9, 1.45, 0.75))
        l = join([lg, sh], nm)
        l.location = (sx * 0.15, 0, HIP)
    export('girl')
    render('girl', cam=(2.6, -6.5, 2.2), look=(0, 0, 1.25), lens=70)
    render('girl_side', cam=(-5.5, -3.5, 2.2), look=(0, 0, 1.25), lens=70)


# ------------------------------------------------------------------ 캠핑 의자
def chair(c1, c2):
    """앞이 -Y인 접이식 의자. 좌석 높이 약 0.62"""
    P = []
    for sx in (-0.5, 0.5):
        P.append(tube('fa', [(sx, 0.5, 0.0), (sx, -0.45, 0.95)], 0.045, 'white'))
        P.append(tube('fb', [(sx, -0.55, 0.0), (sx, 0.35, 0.75), (sx, 0.62, 1.75)], 0.045, 'white', res=6))
        P.append(tube('arm', [(sx, 0.5, 0.98), (sx, -0.5, 0.98)], 0.06, 'wood'))
    P.append(tube('fx', [(-0.5, -0.5, 0.05), (0.5, -0.5, 0.05)], 0.04, 'white'))
    P.append(tube('fx2', [(-0.5, 0.5, 0.05), (0.5, 0.5, 0.05)], 0.04, 'white'))
    n = 6
    for i in range(n):
        x = -0.5 + (i + 0.5) / n
        col = c1 if i % 2 == 0 else c2
        P.append(box(f'seat{i}', (1.0 / n + 0.01, 0.86, 0.07), col, bevel=0.03, loc=(x, -0.05, 0.62), rot=(0.12, 0, 0)))
        P.append(box(f'back{i}', (1.0 / n + 0.01, 0.07, 0.95), col, bevel=0.03, loc=(x, 0.47, 1.22), rot=(-0.26, 0, 0)))
    return join(P, 'boyChair')


def guitar():
    """XZ 평면에 누운 통기타. 원점이 몸통 중심, 넥이 +X, 앞판이 -Y"""
    T = 0.17
    P = []
    for nm, r, x in (('gbA', 0.4, -0.16), ('gbB', 0.3, 0.3), ('gbC', 0.27, 0.07)):
        P.append(rcyl(nm, r, T, 'guitarSide', bevel=0.05, seg=48, loc=(x, T / 2, 0), rot=(math.pi / 2, 0, 0)))
        P.append(rcyl(nm + 't', r - 0.035, 0.03, 'guitar', bevel=0.012, seg=48, loc=(x, -T / 2 + 0.012, 0), rot=(math.pi / 2, 0, 0)))
    P.append(rcyl('hole', 0.11, 0.02, 'black', bevel=0.006, seg=32, loc=(0.14, -T / 2 - 0.012, 0), rot=(math.pi / 2, 0, 0)))
    P.append(torus('holeR', 0.125, 0.014, 'guitarSide', seg=32, rseg=6, loc=(0.14, -T / 2 - 0.022, 0), rot=(math.pi / 2, 0, 0)))
    P.append(box('bridge', (0.06, 0.035, 0.22), 'bark', bevel=0.012, loc=(-0.22, -T / 2 - 0.035, 0)))
    P.append(box('neck', (0.82, 0.07, 0.1), 'bark', bevel=0.03, loc=(0.92, -T / 2 + 0.01, 0)))
    P.append(box('headst', (0.26, 0.06, 0.15), 'guitarSide', bevel=0.03, loc=(1.42, -T / 2 + 0.03, 0)))
    for i in range(4):
        P.append(box(f'fret{i}', (0.012, 0.08, 0.1), 'cream', bevel=0.003, loc=(0.62 + i * 0.17, -T / 2 + 0.01, 0)))
    for i, dz in enumerate((-0.03, 0, 0.03)):
        P.append(tube(f'str{i}', [(-0.22, -T / 2 - 0.05, dz), (1.36, -T / 2 - 0.03, dz * 0.7)], 0.006, 'cream'))
    for i in range(4):
        P.append(ball(f'peg{i}', 0.03, 'cream', seg=8, loc=(1.36 + (i // 2) * 0.1, -T / 2 + 0.03, 0.09 * (1 if i % 2 else -1))))
    g = join(P, 'guitar')
    freeze(g)
    return origin_to(g, (0, 0, 0))


# ------------------------------------------------------------------ 남자아이 (의자에 앉아 기타)
def build_boy():
    reset()
    chair('mint', 'white')
    SEAT = 0.68
    lean = 0.14
    # 몸통 (살짝 뒤로 기댐)
    torso = tee('bTee', 'tee', w=0.39, d=0.26, z0=0.0, h=0.68)
    pelvis = box('bPelvis', (0.74, 0.5, 0.3), 'shorts', bevel=0.13, seg=5, loc=(0, 0, 0.02))
    neck = rcyl('bNeck', 0.09, 0.14, 'skin', bevel=0.03, seg=16, loc=(0, 0, 0.66))
    collar = torus('bCollar', 0.11, 0.035, 'tee', seg=24, rseg=8, loc=(0, 0, 0.69))
    body = join([torso, pelvis, neck, collar], 'bBody')
    body.location = (0, 0.12, SEAT)
    body.rotation_euler = (-lean, 0, 0)
    bpy.context.view_layer.update()
    M = body.matrix_world.copy()
    W = lambda x, y, z: tuple(M @ Vector((x, y, z)))

    # 다리: 반바지 허벅지 + 가는 종아리
    for sx in (-1, 1):
        hip = Vector((sx * 0.2, 0.05, SEAT + 0.06))
        knee = Vector((sx * 0.24, -0.5, SEAT + 0.09))
        foot = Vector((sx * 0.25, -0.62, 0.1))
        limb(f'bThigh{sx}', [tuple(hip), tuple(knee)], 0.15, 'shorts')
        limb(f'bShin{sx}', [tuple(knee + Vector((0, 0.02, -0.05))), tuple(foot)], 0.06, 'skin')
        ball(f'bShoe{sx}', 0.11, 'shoe', seg=16, loc=(foot.x, foot.y - 0.06, 0.08), scale=(0.9, 1.45, 0.75))

    # 통기타: 무릎 위에 비스듬히
    g = guitar()
    g.rotation_euler = (-0.22, -0.32, 0.0)
    g.location = (0.04, -0.4, SEAT + 0.3)
    bpy.context.view_layer.update()
    GM = g.matrix_world.copy()
    GW = lambda x, y, z: GM @ Vector((x, y, z))

    # 왼팔(+X): 넥을 잡는다
    shL = Vector(W(0.4, 0, 0.6))
    hL = GW(1.0, -0.12, 0.02)
    elL = (shL + hL) / 2 + Vector((0.16, 0.02, -0.22))
    slv = limb('bSlvL', [tuple(shL), tuple(shL + (elL - shL) * 0.55)], 0.12, 'tee')
    arm = limb('bArmLs', [tuple(shL + (elL - shL) * 0.5), tuple(elL), tuple(hL)], 0.055, 'skin')
    hand = ball('bHandL', 0.085, 'skin', seg=14, loc=tuple(hL))
    join([slv, arm, hand], 'bArmL')

    # 오른팔(-X): 줄을 튕긴다. 원점은 팔꿈치
    shR = Vector(W(-0.4, 0, 0.6))
    elR = shR + Vector((-0.14, -0.08, -0.36))
    hR = GW(0.12, -0.2, 0.06)
    up = join([limb('bSlvR', [tuple(shR), tuple(shR + (elR - shR) * 0.6)], 0.12, 'tee'),
               limb('bArmRu', [tuple(shR + (elR - shR) * 0.5), tuple(elR)], 0.055, 'skin')], 'bArmRUp')
    fore = join([limb('bArmRf', [tuple(elR), tuple(hR)], 0.055, 'skin'), ball('bHandR', 0.085, 'skin', seg=14, loc=tuple(hR))], 'bStrum')
    origin_to(fore, tuple(elR))

    # 머리: 모자 아래로 짧은 머리와 옆으로 넘긴 앞머리
    hair = [hair_shell('bShell', low=0.36, face_top=0.74, face_w=0.42),
            hb('lock0', 0.17, (0.26, -0.4, 0.66), (1.3, 0.5, 0.75), (0.2, 0.45, 0)),
            hb('lock1', 0.12, (0.02, -0.46, 0.7), (1.2, 0.45, 0.6), (0.2, 0.3, 0))]
    face = []
    for sx in (-1, 1):
        x = sx * 0.16 - 0.03
        face.append(tube(f'bLid{sx}', [(x - 0.075, -0.47, 0.5), (x, -0.485, 0.505), (x + 0.075, -0.47, 0.5)], 0.02, 'ink'))
        face.append(ball(f'bPup{sx}', 0.036, 'ink', seg=10, loc=(x + 0.01, -0.476, 0.465), scale=(1, 0.5, 0.9)))
        face.append(tube(f'bBrow{sx}', [(x - 0.07, -0.455, 0.6 + sx * 0.012), (x + 0.07, -0.46, 0.6 - sx * 0.012)], 0.017, 'ink'))
    face.append(tube('bMouth', [(-0.06, -0.475, 0.31), (-0.01, -0.48, 0.3), (0.04, -0.475, 0.31)], 0.016, 'ink'))
    head = head_base('bHead', hair, face)
    head.location = W(0, 0, 0.74)
    head.rotation_euler = (0.1, 0, 0.1)

    # 정적 부품을 한 덩어리로
    sc = bpy.context.scene
    static = [o for o in sc.objects if o.type == 'MESH' and (o.name.startswith(('bThigh', 'bShin', 'bShoe')) or o.name in ('bBody', 'bArmL', 'bArmRUp', 'guitar'))]
    b = join([sc.objects['bBody']] + [o for o in static if o.name != 'bBody'], 'bBody')
    origin_to(b, (0, 0, 0))
    origin_to(sc.objects['boyChair'], (0, 0, 0))
    export('boy')
    render('boy', cam=(3.0, -6.5, 2.6), look=(0, -0.1, 1.15), lens=70)
    render('boy_side', cam=(-5.5, -4.0, 2.4), look=(0, -0.1, 1.15), lens=70)


# ------------------------------------------------------------------ 해바라기 인형 (앉은 자세)
def build_flower():
    reset()
    PAL.update({'fFace': 'ffe36a', 'fPetal': 'f7b030', 'fCheek': 'f25a2c', 'fDress': '2f9a3c', 'fStitch': '9a6a1e'})
    # 몸: 아래가 넓은 초록 원피스. 원점이 엉덩이 바닥
    dress = lathe('fDressM', [(0, 0), (0.4, 0), (0.46, 0.05), (0.44, 0.14), (0.3, 0.55), (0.2, 0.74), (0.12, 0.8), (0, 0.8)], 'fDress', seg=40)
    clay(dress, sub=1, amt=0.03, size=0.4, seed=11)
    parts = [dress]
    # 팔: 옆으로 살짝 벌린 통통한 팔
    for sx in (-1, 1):
        parts.append(limb(f'fArm{sx}', [(sx * 0.2, 0, 0.66), (sx * 0.42, -0.04, 0.45), (sx * 0.5, -0.08, 0.2)], 0.085, 'fFace'))
        # 다리: 앞으로 뻗음
        parts.append(limb(f'fLeg{sx}', [(sx * 0.2, -0.2, 0.12), (sx * 0.27, -0.55, 0.12), (sx * 0.3, -0.78, 0.1)], 0.115, 'fFace'))
        # 잘린 단면이 보이지 않게 손발 끝을 둥글게 막는다
        parts.append(ball(f'fHand{sx}', 0.09, 'fFace', seg=14, loc=(sx * 0.5, -0.08, 0.2)))
        parts.append(ball(f'fFoot{sx}', 0.125, 'fFace', seg=16, loc=(sx * 0.3, -0.78, 0.1)))
    join(parts, 'fBody')

    # 머리: 노란 얼굴 + 주황 꽃잎 9장 + 바느질 자국
    hp = [ball('fFaceM', 0.4, 'fFace', seg=40, scale=(1.0, 0.82, 0.97))]
    hp.append(rcyl('fBack', 0.5, 0.2, 'fPetal', bevel=0.09, seg=40, loc=(0, 0.2, 0), rot=(math.pi / 2, 0, 0)))
    n = 9
    for i in range(n):
        a = i / n * 2 * math.pi + 0.2
        cx, cz = math.sin(a), math.cos(a)
        pet = ball(f'fPet{i}', 0.25, 'fPetal', seg=20, loc=(cx * 0.47, 0.06, cz * 0.47), scale=(1, 0.62, 1))
        hp.append(pet)
        hp.append(tube(f'fSt{i}', [(cx * 0.44, -0.105, cz * 0.44), (cx * 0.52, -0.1, cz * 0.52), (cx * 0.6, -0.07, cz * 0.6)], 0.016, 'fStitch'))
    for sx in (-1, 1):
        hp.append(ball(f'fEye{sx}', 0.034, 'ink', seg=10, loc=(sx * 0.11, -0.325, 0.05), scale=(1, 0.5, 1.1)))
        hp.append(ball(f'fChk{sx}', 0.085, 'fCheek', seg=14, loc=(sx * 0.23, -0.285, -0.06), scale=(1, 0.3, 0.85), rot=(0, 0, sx * 0.55)))
    head = join(hp, 'fHead')
    clay(head, sub=0, amt=0.012, size=0.4, seed=12)
    origin_to(head, (0, 0, -0.34))
    head.location = (0, 0, 0.8)
    head.rotation_euler = (0.08, 0.12, 0)
    export('flower')
    render('flower', cam=(2.4, -5.5, 2.0), look=(0, -0.1, 0.75), lens=70)


which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['girl', 'boy', 'flower']
for w in which:
    {'girl': build_girl, 'boy': build_boy, 'flower': build_flower}[w]()
