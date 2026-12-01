import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

# 좌표: X 길이(앞 +X), Y 폭(-Y가 문 쪽), Z 위. 바닥 z=0.
L, W, HB = 7.4, 3.1, 3.1      # 차체 길이·폭·높이
Z0 = 0.95                      # 차체 바닥 높이
ZC = Z0 + HB / 2
YD = -W / 2                    # 문 쪽 면

reset()
P = []

# ---------- 차체 ----------
body = box('body', (L, W, HB), 'cream', bevel=0.85, seg=10, loc=(0, 0, ZC))
freeze(body)
select(body)
bpy.ops.object.transform_apply(location=True)
cut_z(body, Z0 + 1.28, 'coral')
cut_z(body, Z0 + 1.28 + 0.001)
dense(body, 2)
wobble(body, 0.03, 1.4, seed=1)
apply(body)
smooth(body)

# 허리 띠 (두 색 경계를 덮는 몰딩)
def belt(z, r, color, name):
    sx, sy, rr = L / 2 + 0.005, W / 2 + 0.005, 0.86
    pts = []
    for cx, cy, a0 in [(sx - rr, sy - rr, 0), (-sx + rr, sy - rr, 90), (-sx + rr, -sy + rr, 180), (sx - rr, -sy + rr, 270)]:
        for i in range(7):
            a = math.radians(a0 + i * 15)
            pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), z))
    return tube(name, pts, r, color, closed=True, res=6)
P.append(belt(Z0 + 1.28, 0.075, 'white', 'belt'))
P.append(belt(Z0 + 1.02, 0.05, 'butter', 'belt2'))
P.append(belt(Z0 + 0.2, 0.07, 'steel', 'belt3'))

# 하부 프레임
P.append(box('chassis', (L - 1.2, W - 0.7, 0.4), 'tire', bevel=0.12, loc=(0, 0, Z0 - 0.05)))


# ---------- 창문 ----------
def window(name, w, h, loc, face='-y', shade=True):
    """face: 창이 바라보는 방향. 틀 + 유리 + 반사 줄 + 차양."""
    g = []
    g.append(box(name + 'F', (w + 0.22, 0.16, h + 0.22), 'white', bevel=0.11, seg=5))
    g.append(box(name + 'G', (w, 0.2, h), mat('window'), bevel=0.08, seg=4, loc=(0, -0.01, 0)))
    g.append(box(name + 'S1', (0.07, 0.03, h * 0.55), 'sky', bevel=0.012, loc=(-w * 0.22, -0.105, 0.02), rot=(0, 0.5, 0)))
    g.append(box(name + 'S2', (0.04, 0.03, h * 0.35), 'sky', bevel=0.012, loc=(-w * 0.08, -0.105, 0.08), rot=(0, 0.5, 0)))
    g.append(box(name + 'M', (0.05, 0.22, h), 'white', bevel=0.02, loc=(w * 0.12, -0.01, 0)))
    o = join(g, name)
    rz = {'-y': 0, '+y': math.pi, '+x': math.pi / 2, '-x': -math.pi / 2}[face]
    o.rotation_euler = (0, 0, rz)
    o.location = loc
    return o

P.append(window('winSide', 1.7, 0.95, (-1.75, YD - 0.01, Z0 + 2.12)))
P.append(window('winSide2', 0.8, 0.95, (2.7, YD - 0.01, Z0 + 2.12)))
P.append(window('winBack', 1.6, 0.85, (-L / 2 - 0.01, 0, Z0 + 2.15), '-x'))
P.append(window('winFront', 1.9, 0.95, (L / 2 + 0.01, 0, Z0 + 2.15), '+x'))
P.append(window('winFar', 1.7, 0.95, (-1.2, -YD + 0.01, Z0 + 2.12), '+y'))
P.append(window('winFar2', 1.2, 0.95, (1.6, -YD + 0.01, Z0 + 2.12), '+y'))

# 화분 선반
P.append(box('sill', (1.9, 0.26, 0.09), 'wood', bevel=0.04, loc=(-1.75, YD - 0.17, Z0 + 1.52)))
for i, (dx, c) in enumerate([(-0.55, 'pinkDeep'), (0, 'yellow'), (0.55, 'coral')]):
    P.append(rcyl(f'pot{i}', 0.11, 0.16, 'coral' if i != 2 else 'blue', bevel=0.03, seg=20, r2=0.14, loc=(-1.75 + dx, YD - 0.2, Z0 + 1.56)))
    P.append(ico(f'potL{i}', 0.15, 'grassDark', sub=2, loc=(-1.75 + dx, YD - 0.2, Z0 + 1.82), scale=(1, 1, 0.85)))
    P.append(ball(f'potF{i}', 0.07, c, seg=10, loc=(-1.75 + dx + 0.04, YD - 0.27, Z0 + 1.93)))

# ---------- 문 ----------
DX = 0.95
dg = []
dg.append(box('doorF', (1.12, 0.14, 2.3), 'white', bevel=0.16, seg=5, loc=(DX, YD - 0.01, Z0 + 1.2)))
door = box('doorP', (0.94, 0.18, 2.12), 'mint', bevel=0.13, seg=5, loc=(DX, YD - 0.02, Z0 + 1.2))
dg.append(door)
dg.append(rcyl('doorWf', 0.3, 0.2, 'white', bevel=0.04, seg=32, loc=(DX, YD - 0.03, Z0 + 1.72), rot=(math.pi / 2, 0, 0)))
dg.append(rcyl('doorWg', 0.23, 0.22, mat('window'), bevel=0.03, seg=32, loc=(DX, YD - 0.03, Z0 + 1.72), rot=(math.pi / 2, 0, 0)))
dg.append(box('doorPn', (0.6, 0.2, 0.7), 'teal', bevel=0.08, loc=(DX, YD - 0.02, Z0 + 0.66)))
dg.append(box('doorPn2', (0.44, 0.22, 0.54), 'mint', bevel=0.06, loc=(DX, YD - 0.02, Z0 + 0.66)))
dg.append(ball('knob', 0.075, 'yellow', seg=14, loc=(DX + 0.33, YD - 0.14, Z0 + 1.18)))
P += dg
# 계단
P.append(box('step1', (1.3, 0.62, 0.17), 'wood', bevel=0.06, loc=(DX, YD - 0.42, 0.62)))
P.append(box('step2', (1.3, 0.62, 0.17), 'wood', bevel=0.06, loc=(DX, YD - 0.88, 0.3)))
for sx in (-0.52, 0.52):
    P.append(box('stepS', (0.12, 1.15, 0.6), 'woodRing', bevel=0.05, loc=(DX + sx, YD - 0.62, 0.3), rot=(0.0, 0, 0)))
# 문 옆 등
P.append(rcyl('lampBase', 0.09, 0.08, 'steel', bevel=0.02, seg=16, loc=(DX + 0.82, YD - 0.02, Z0 + 2.35), rot=(math.pi / 2, 0, 0)))
P.append(ball('doorLamp', 0.13, mat('lamp'), seg=16, loc=(DX + 0.82, YD - 0.2, Z0 + 2.3)))

# ---------- 어닝 ----------
AX0, AX1 = -3.2, 0.3
AZ, ADROP, AOUT = Z0 + 2.98, 0.5, 2.0
n = 7
sw = (AX1 - AX0) / n
ang = math.atan2(ADROP, AOUT)
ln = math.hypot(ADROP, AOUT)
for i in range(n):
    col = 'pinkDeep' if i % 2 == 0 else 'white'
    x = AX0 + sw * (i + 0.5)
    s = box(f'awn{i}', (sw + 0.012, ln, 0.1), col, bevel=0.045, seg=3, loc=(x, YD - AOUT / 2, AZ - ADROP / 2), rot=(ang, 0, 0))
    P.append(s)
    P.append(rcyl(f'awnS{i}', sw / 2 + 0.004, 0.1, col, bevel=0.04, seg=24, loc=(x, YD - AOUT + 0.03, AZ - ADROP - 0.02), rot=(math.pi / 2 + 0.15, 0, 0)))
P.append(capsule('awnBar', 0.07, AX1 - AX0, 'white', seg=12, loc=((AX0 + AX1) / 2, YD - 0.06, AZ + 0.04), rot=(0, math.pi / 2, 0)))
P.append(capsule('awnBar2', 0.05, AX1 - AX0, 'white', seg=12, loc=((AX0 + AX1) / 2, YD - AOUT + 0.05, AZ - ADROP + 0.05), rot=(0, math.pi / 2, 0)))
for x in (AX0 + 0.12, AX1 - 0.12):
    P.append(tube('awnPole', [(x, YD - AOUT + 0.05, AZ - ADROP), (x, YD - AOUT - 0.25, 0.03)], 0.045, 'white'))
    P.append(tube('awnArm', [(x, YD - AOUT + 0.1, AZ - ADROP), (x, YD - 0.05, Z0 + 1.6)], 0.035, 'steel'))

# 어닝 아래 전구 줄
bulbs = ['coral', 'yellow', 'mint', 'pinkDeep', 'blue']
pts = []
for i in range(len(bulbs) * 2 + 1):
    t = i / (len(bulbs) * 2)
    pts.append((AX0 + 0.2 + (AX1 - AX0 - 0.4) * t, YD - AOUT + 0.02, AZ - ADROP - 0.2 - 0.14 * math.sin(t * math.pi * len(bulbs)) ** 2))
P.append(tube('bulbWire', pts, 0.018, 'tire', res=4))
for i, c in enumerate(bulbs):
    t = (i + 0.5) / len(bulbs)
    b = ball(f'bulb{i}', 0.085, mat(c, emit=0.0), seg=12, loc=(AX0 + 0.2 + (AX1 - AX0 - 0.4) * t, YD - AOUT + 0.02, AZ - ADROP - 0.43), scale=(1, 1, 1.25))
    b.name = f'bulb{i}'

# ---------- 지붕 ----------
ZR = Z0 + HB
# 짐받이
rack = []
for y in (-1.0, 1.0):
    rack.append(tube('rail', [(-3.0, y, ZR + 0.02), (-3.0, y, ZR + 0.3), (-2.6, y, ZR + 0.34), (0.2, y, ZR + 0.34), (0.6, y, ZR + 0.3), (0.6, y, ZR + 0.02)], 0.05, 'steel'))
for x in (-2.8, -1.2, 0.4):
    rack.append(tube('railX', [(x, -1.0, ZR + 0.34), (x, 1.0, ZR + 0.34)], 0.04, 'steel'))
P += rack
# 짐: 여행가방, 침낭, 상자
P.append(box('case', (1.15, 0.8, 0.5), 'blueDeep', bevel=0.13, seg=5, loc=(-2.1, 0.35, ZR + 0.42), rot=(0, 0, 0.12)))
P.append(box('caseB1', (0.1, 0.84, 0.54), 'wood', bevel=0.03, loc=(-2.45, 0.31, ZR + 0.42), rot=(0, 0, 0.12)))
P.append(box('caseB2', (0.1, 0.84, 0.54), 'wood', bevel=0.03, loc=(-1.75, 0.39, ZR + 0.42), rot=(0, 0, 0.12)))
roll = rcyl('roll', 0.3, 1.3, 'yellowDeep', bevel=0.12, seg=28, loc=(-2.75, -0.55, ZR + 0.47), rot=(0, math.pi / 2, 0.05))
P.append(roll)
for dx in (0.35, 0.95):
    P.append(torus('rollS', 0.305, 0.035, 'red', seg=28, rseg=8, loc=(-2.75 + dx, -0.55 + dx * 0.05, ZR + 0.47), rot=(0, math.pi / 2, 0.05)))
P.append(box('crate', (0.85, 0.7, 0.55), 'wood', bevel=0.07, loc=(-0.55, -0.4, ZR + 0.45), rot=(0, 0, -0.1)))
P.append(box('crateL', (0.9, 0.75, 0.12), 'woodRing', bevel=0.04, loc=(-0.55, -0.4, ZR + 0.72), rot=(0, 0, -0.1)))
# 태양광 패널
P.append(box('solarF', (1.25, 1.05, 0.1), 'white', bevel=0.04, loc=(-0.6, 0.55, ZR + 0.62), rot=(0.0, -0.45, 0.0)))
P.append(box('solarP', (1.1, 0.9, 0.11), 'navy', bevel=0.03, loc=(-0.6, 0.55, ZR + 0.63), rot=(0.0, -0.45, 0.0)))
for i in range(1, 4):
    P.append(box('solarL', (0.02, 0.9, 0.125), 'sky', bevel=0.004, loc=(-0.6 + (i - 2) * 0.27 * math.cos(0.45), 0.55, ZR + 0.63 + (i - 2) * 0.27 * math.sin(0.45)), rot=(0.0, -0.45, 0.0)))
P.append(box('solarL2', (1.1, 0.02, 0.125), 'sky', bevel=0.004, loc=(-0.6, 0.55, ZR + 0.63), rot=(0.0, -0.45, 0.0)))
P.append(tube('solarLeg', [(-0.2, 0.55, ZR + 0.02), (-0.2, 0.55, ZR + 0.72)], 0.04, 'steel'))
# 환기구
P.append(box('vent', (1.0, 0.9, 0.28), 'white', bevel=0.12, seg=5, loc=(1.7, 0, ZR + 0.08)))
P.append(box('ventT', (0.7, 0.6, 0.1), 'grey', bevel=0.04, loc=(1.7, 0, ZR + 0.24)))
# 위성 접시
dish = lathe('dish', [(0, 0.0), (0.25, 0.02), (0.5, 0.1), (0.68, 0.24), (0.72, 0.3), (0.66, 0.27), (0.46, 0.15), (0.22, 0.08), (0, 0.06)], 'white', seg=40)
dish.rotation_euler = (0, 1.0, 0.5)
dish.location = (2.75, 0.6, ZR + 0.72)
P.append(dish)
P.append(tube('dishArm', [(2.75, 0.6, ZR + 0.72), (3.0, 0.75, ZR + 1.02)], 0.025, 'steel'))
P.append(ball('dishTip', 0.07, 'red', seg=10, loc=(3.0, 0.75, ZR + 1.02)))
P.append(tube('dishPole', [(2.7, 0.57, ZR + 0.0), (2.7, 0.57, ZR + 0.7)], 0.05, 'steel'))
# 굴뚝
P.append(rcyl('chim', 0.14, 0.55, 'steel', bevel=0.03, seg=20, loc=(2.6, -0.8, ZR - 0.05)))
P.append(lathe('chimCap', [(0, 0.0), (0.24, 0.0), (0.26, 0.04), (0.05, 0.2), (0, 0.21)], 'tire', seg=20, loc=(2.6, -0.8, ZR + 0.56)))

# ---------- 뒤: 사다리, 예비 타이어, 번호판, 등 ----------
XB = -L / 2
for y in (0.72, 1.18):
    P.append(tube('ladS', [(XB - 0.17, y, Z0 + 0.3), (XB - 0.2, y, Z0 + 2.4), (XB - 0.12, y, ZR + 0.12), (XB + 0.5, y, ZR + 0.3)], 0.045, 'steel'))
for i in range(6):
    P.append(tube('ladR', [(XB - 0.19, 0.72, Z0 + 0.55 + i * 0.4), (XB - 0.19, 1.18, Z0 + 0.55 + i * 0.4)], 0.038, 'steel'))
P.append(rcyl('spare', 0.56, 0.3, 'tire', bevel=0.13, seg=40, loc=(XB - 0.05, -0.55, Z0 + 0.95), rot=(0, -math.pi / 2, 0)))
P.append(rcyl('spareC', 0.36, 0.33, 'cream', bevel=0.1, seg=32, loc=(XB - 0.05, -0.55, Z0 + 0.95), rot=(0, -math.pi / 2, 0)))
P.append(rcyl('spareH', 0.12, 0.36, 'coral', bevel=0.05, seg=20, loc=(XB - 0.05, -0.55, Z0 + 0.95), rot=(0, -math.pi / 2, 0)))
P.append(box('bumperB', (0.26, W - 0.5, 0.26), 'steel', bevel=0.11, seg=5, loc=(XB - 0.1, 0, Z0 + 0.05)))
P.append(box('plate', (0.06, 0.72, 0.3), 'butter', bevel=0.025, loc=(XB - 0.24, 0.55, Z0 + 0.05)))
for y in (-1.15, 1.25):
    P.append(box('tailF', (0.12, 0.3, 0.52), 'white', bevel=0.06, loc=(XB + 0.02, y, Z0 + 0.72)))
    P.append(box('tail', (0.16, 0.2, 0.2), 'red', bevel=0.06, loc=(XB + 0.0, y, Z0 + 0.84)))
    P.append(box('tail2', (0.16, 0.2, 0.2), 'yellowDeep', bevel=0.06, loc=(XB + 0.0, y, Z0 + 0.6)))

# ---------- 앞: 범퍼, 전조등, 견인 고리 ----------
XF = L / 2
P.append(box('bumperF', (0.26, W - 0.5, 0.26), 'steel', bevel=0.11, seg=5, loc=(XF + 0.1, 0, Z0 + 0.05)))
for y in (-0.95, 0.95):
    P.append(rcyl('headF', 0.24, 0.16, 'white', bevel=0.05, seg=28, loc=(XF - 0.1, y, Z0 + 0.72), rot=(0, math.pi / 2, 0)))
    h = rcyl('head', 0.17, 0.2, mat('lamp'), bevel=0.05, seg=28, loc=(XF - 0.1, y, Z0 + 0.72), rot=(0, math.pi / 2, 0))
    P.append(h)
P.append(tube('hitch', [(XF, -0.5, Z0 - 0.1), (XF + 1.0, 0, Z0 - 0.15), (XF, 0.5, Z0 - 0.1)], 0.07, 'steel', res=2))
P.append(tube('hitchP', [(XF + 0.95, 0, Z0 - 0.1), (XF + 0.95, 0, 0.2)], 0.06, 'steel'))
P.append(rcyl('hitchW', 0.2, 0.14, 'tire', bevel=0.06, seg=20, loc=(XF + 0.95, -0.07, 0.2), rot=(-math.pi / 2, 0, 0)))
P.append(box('gas', (0.5, 0.55, 0.7), 'mint', bevel=0.2, seg=5, loc=(XF + 0.32, 0, Z0 + 0.25)))
P.append(rcyl('gasT', 0.1, 0.12, 'steel', bevel=0.03, seg=16, loc=(XF + 0.32, 0, Z0 + 0.58)))

# ---------- 바퀴 ----------
def wheel(x, y):
    sgn = -1 if y < 0 else 1
    rot = (math.pi / 2, 0, 0)
    P.append(rcyl('tire', 0.62, 0.46, 'tire', bevel=0.18, seg=40, loc=(x, y + 0.23, 0.62), rot=rot))
    P.append(rcyl('hub', 0.36, 0.5, 'cream', bevel=0.1, seg=32, loc=(x, y + 0.25, 0.62), rot=rot))
    P.append(rcyl('hubC', 0.13, 0.56, 'coral', bevel=0.05, seg=20, loc=(x, y + 0.28, 0.62), rot=rot))
    # 펜더
    pts = [(x + 0.86 * math.cos(a), y + sgn * 0.04, 0.62 + 0.86 * math.sin(a)) for a in [math.radians(d) for d in range(-8, 189, 14)]]
    P.append(tube('fender', pts, 0.12, 'white', res=4))
for x in (-1.75, 1.95):
    wheel(x, YD + 0.12)
    wheel(x, -YD - 0.35)

for o in P:
    apply(o)
solid = [o for o in P if o.name.split('.')[0] not in ('doorLamp',)]
join([body] + solid, 'camper')
export('camper')
render('camper', cam=(9, -15, 8), look=(0, -0.6, 2.3), lens=55)
render('camper_back', cam=(-13, -10, 7), look=(0, 0, 2.3), lens=55)
