"""꽃밭 섬의 방명록 소품: 우편함과 글쓰기 그루터기(색종이 더미와 연필).
우편함 깃발(mbFlag)은 경첩에 원점을 둬서 three.js에서 돌려 올린다."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

POST = 1.25      # 기둥 높이 = 몸통 바닥 높이
W, D = 0.78, 1.15   # 몸통 너비(x), 길이(y)
R = W / 2


def build_mailbox():
    reset()
    P = []
    # 나무 기둥과 받침
    P.append(rcyl('mbPost', 0.13, POST + 0.05, 'bark', bevel=0.04, seg=18))
    P.append(rcyl('mbFoot', 0.3, 0.12, 'barkDark', bevel=0.05, seg=20))
    P.append(box('mbShelf', (0.62, D * 0.8, 0.1), 'bark', bevel=0.04, loc=(0, 0, POST)))
    # 몸통: 아래는 상자, 위는 반원통(빵 덩어리 모양)
    z0 = POST + 0.05
    low = box('mbLow', (W, D, 0.42), 'red', bevel=0.08, loc=(0, 0, z0 + 0.21))
    top = rcyl('mbTop', R, D, 'red', bevel=0.09, seg=40)
    top.rotation_euler = (math.pi / 2, 0, 0)
    top.location = (0, D / 2, z0 + 0.42)
    body = join([low, top], 'mbBodyRed')
    clay(body, sub=1, amt=0.012, size=0.5, seed=3)
    P.append(body)
    # 앞문: 조금 튀어나온 판과 손잡이, 문틈에 삐죽 나온 편지
    door_y = -D / 2 - 0.035
    dl = box('mbDoorLow', (W * 0.92, 0.06, 0.4), 'coral', bevel=0.03, loc=(0, door_y, z0 + 0.22))
    dt = rcyl('mbDoorTop', R * 0.92, 0.06, 'coral', bevel=0.025, seg=36)
    dt.rotation_euler = (math.pi / 2, 0, 0)
    dt.location = (0, door_y + 0.03, z0 + 0.42)
    P.append(join([dl, dt], 'mbDoor'))
    P.append(capsule('mbKnob', 0.04, 0.1, 'butter', loc=(0, door_y - 0.06, z0 + 0.62), rot=(0, math.pi / 2, 0)))
    letter = box('mbLetter', (0.4, 0.02, 0.3), 'white', bevel=0.01, seg=2, loc=(0.04, -D / 2 + 0.16, z0 + 0.84), rot=(-0.25, 0.2, 0))
    P.append(letter)
    # 옆면 하트 스티커
    heart = []
    for sx in (-1, 1):
        heart.append(ball(f'mbH{sx}', 0.075, 'pink', seg=16, loc=(-R - 0.015, -0.05 + sx * 0.055, z0 + 0.42), scale=(0.35, 1, 1)))
    hb = box('mbHb', (0.03, 0.11, 0.11), 'pink', bevel=0.02, seg=2, loc=(-R - 0.015, -0.05, z0 + 0.36), rot=(math.pi / 4, 0, 0))
    P.append(join(heart + [hb], 'mbHeart'))
    join(P, 'mailbox')

    # 깃발: 오른쪽 옆면 뒤쪽 경첩. 누워 있는 상태로 만들고 three.js에서 세운다
    hx, hy, hz = R + 0.05, D / 2 - 0.2, z0 + 0.32
    pole = box('mbFlagPole', (0.05, 0.62, 0.06), 'steel', bevel=0.02, seg=2, loc=(hx, hy - 0.31, hz))
    cloth = box('mbFlagCloth', (0.04, 0.26, 0.2), 'yellow', bevel=0.02, seg=2, loc=(hx, hy - 0.5, hz + 0.12))
    pin = rcyl('mbPin', 0.06, 0.06, 'steel', bevel=0.02, seg=14, loc=(hx - 0.03, hy, hz))
    pin.rotation_euler = (0, math.pi / 2, 0)
    flag = join([pole, cloth, pin], 'mbFlag')
    origin_to(flag, (hx, hy, hz))

    export('mailbox')
    render('mailbox', cam=(4.2, -4.6, 3.0), look=(0, 0, 1.4))



def pencil(name, L, r):
    """연필 하나. z축 방향, 원점이 깎은 끝."""
    tip = r * 2.1
    P = [rcyl(name + 'Body', r, L, 'yellow', bevel=r * 0.2, seg=6, loc=(0, 0, tip))]   # 모서리가 둥근 육각기둥
    P.append(lathe(name + 'Wood', [(r * 0.2, 0.0), (r * 0.98, tip), (0, tip + 0.02)], 'wood', seg=24))
    P.append(lathe(name + 'Lead', [(0, -r * 0.25), (r * 0.28, r * 0.15), (0, r * 0.2)], 'ink', seg=16))
    zf = tip + L
    P.append(rcyl(name + 'Band', r * 1.04, r * 1.1, 'steel', bevel=r * 0.15, seg=24, loc=(0, 0, zf - r * 0.15)))
    for k in range(2):
        P.append(torus(f'{name}Ring{k}', r * 1.05, r * 0.085, 'grey', seg=28, rseg=8, loc=(0, 0, zf + r * (0.25 + 0.45 * k))))
    P.append(rcyl(name + 'Eraser', r * 0.98, r * 1.3, 'pink', bevel=r * 0.45, seg=28, loc=(0, 0, zf + r * 0.85)))
    o = join(P, name)
    origin_to(o, (0, 0, 0))
    return o


# 색종이 색 (src/letters.ts 의 PAPER 와 같은 색)
PAPERS = ['ff9eb5', 'ffd84d', '86c5ff', 'a8e07a', 'ff9f5e', 'c0a4ff']


def build_desk():
    """글쓰기 그루터기: 낮은 그루터기 위에 색종이 더미, 옆 땅에 꽂힌 연필.
    맨 위 종이(deskSheet)는 한쪽 모서리를 원점으로 둬서 들썩이게, 연필(deskPencil)은 꽂힌 자리를 원점으로 둬서 까딱이게 한다."""
    reset()
    R, H = 0.9, 1.0
    prof = [(0, 0), (R * 1.22, 0), (R * 1.12, 0.08)]
    for i in range(1, 10):
        z = H * i / 10
        prof.append((R * (1 + 0.12 * math.exp(-z / 0.18)), z))
    prof += [(R * 0.97, H), (0, H)]
    bark = lathe('deskBark', prof, 'bark', seg=72)

    def groove(c):
        a = math.atan2(c.y, c.x)
        k = 1 - 0.035 * max(0, math.sin(11 * a)) ** 3
        return Vector((c.x * k, c.y * k, c.z))
    deform(bark, groove)
    clay(bark, sub=0, amt=0.02, size=0.4, seed=7)
    top = rcyl('deskTopWood', R * 0.92, 0.06, 'wood', bevel=0.025, seg=64, loc=(0, 0, H - 0.02))
    rings = [torus(f'deskRing{i}', R * k, 0.012, 'woodRing', seg=56, rseg=6, loc=(0, 0, H + 0.035)) for i, k in enumerate((0.3, 0.55, 0.78))]
    join([bark, top] + rings, 'desk')

    # 색종이 더미: 한 장씩 조금씩 돌려 쌓는다
    z = H + 0.05
    sheets = []
    for i, c in enumerate(PAPERS[:5]):
        sh = box(f'deskP{i}', (0.95, 0.95, 0.018), c, bevel=0.006, seg=1, loc=(0.08 * math.sin(i * 2.3), 0.06 * math.cos(i * 1.7), z), rot=(0, 0, 0.25 * math.sin(i * 1.9)))
        sheets.append(sh)
        z += 0.022
    join(sheets, 'deskStack')
    # 맨 위 한 장: 오른쪽 아래 모서리를 축으로 들린다
    sheet = box('deskSheet', (0.95, 0.95, 0.018), PAPERS[0], bevel=0.006, seg=1, loc=(-0.04, -0.02, z), rot=(0, 0, -0.12))
    origin_to(sheet, (0.43, -0.5, z))

    # 연필: 그루터기 오른쪽 앞 땅에 비스듬히 꽂는다. 원점이 꽂힌 자리라 그 자리를 축으로 까딱인다
    r, lean = 0.12, (0.32, 0.38, 0)
    pc = pencil('deskPencil', 1.6, r)
    d = Euler(lean).to_matrix() @ Vector((0, 0, 1))
    pc.rotation_euler = lean
    base = Vector((R * 1.4, -R * 0.55, 0))
    pc.location = base - d * 0.12          # 깎은 끝만 살짝 흙에 묻힌다
    bpy.context.view_layer.update()
    origin_to(pc, base)
    mound = ico('deskMound', 0.3, 'soil', sub=3, loc=(base.x, base.y, -0.03), scale=(1.0, 0.9, 0.22))
    clay(mound, sub=0, amt=0.04, size=0.25, seed=5)
    crumbs = [ico(f'deskCrumb{i}', 0.045 + 0.02 * (i % 2), 'soil', sub=2, loc=(base.x + 0.42 * math.cos(i * 2.3 + 1), base.y + 0.38 * math.sin(i * 2.3 + 1), 0.01)) for i in range(3)]
    join([mound] + crumbs, 'deskMound')
    export('desk')
    render('desk', cam=(3.4, -3.8, 2.6), look=(0.4, 0, 0.9))


which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['mailbox', 'desk']
for w in which:
    {'mailbox': build_mailbox, 'desk': build_desk}[w]()
