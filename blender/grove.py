"""나무 섬 소품: 꽃이 가득 핀 나무(벚나무 느낌)와 그 앞 팻말.
꽃구름 덩어리(bloomCanopy)는 따로 둬서 three.js 에서 그 겉면에 작은 꽃을 빽빽하게 붙인다.
팻말 판(groveBoard)의 앞면(-y, three 에서는 +z)에 three.js 가 날짜 글씨를 붙인다."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *


def build_grove():
    reset()
    rnd = random.Random(3)
    # 줄기: 어두운 둥치가 비틀리며 올라가 네다섯 갈래로 퍼진다(벚나무처럼). 가지 끝마다 꽃구름이 얹힌다
    tips = [(-1.95, 0.45, 3.3), (1.9, -0.3, 3.45), (0.35, 1.25, 3.75), (-0.45, -1.2, 3.6), (0.15, 0.05, 4.45)]
    trunk = tube('bloomTrunk0', [(0, 0, -0.1), (0.12, 0.05, 0.8), (-0.08, 0.1, 1.5), (0.05, 0, 2.05)], 0.38, 'hair', taper=[1.25, 0.95, 0.8, 0.7])
    limbs = [trunk]
    for i, (x, y, z) in enumerate(tips):
        mid = (x * 0.45 + 0.1 * math.sin(i * 2), y * 0.45, 2.05 + (z - 2.05) * 0.45)
        limbs.append(tube(f'bloomLimb{i}', [(0.05, 0, 1.85), mid, (x * 0.85, y * 0.85, z - 0.25)], 0.2, 'hair', taper=[1, 0.7, 0.45]))
    t = join(limbs, 'bloomTrunk')
    clay(t, sub=1, amt=0.025, size=0.35, seed=2)
    # 꽃 뭉텅이: 가지 끝마다 작은 공 수십 개를 뭉쳐 오돌토돌한 덩어리를 따로따로 얹는다(덩어리 사이로 가지가 보인다)
    blobs = []
    clumps = tips + [(-1.0, 0.95, 3.95), (1.05, 0.75, 4.05), (0.95, -1.0, 3.9), (-1.2, -0.6, 4.0)]
    for i, (cx, cy, cz) in enumerate(clumps):
        R = 0.95 if i < 5 else 0.75
        for j in range(70 if i < 5 else 45):
            # 덩어리 겉에 고르게 흩고, 위쪽은 봉긋, 아래는 납작하게
            u, v = rnd.uniform(-1, 1), rnd.uniform(0, math.tau)
            w = math.sqrt(1 - u * u)
            d = R * rnd.uniform(0.6, 1.0)
            x, y, z = cx + w * math.cos(v) * d, cy + w * math.sin(v) * d, cz + u * d * (0.85 if u > 0 else 0.55)
            blobs.append(ico(f'bloomBlob{i}_{j}', rnd.uniform(0.17, 0.3) * (R / 0.95), 'pink', sub=1, loc=(x, y, z), rot=(rnd.uniform(0, 3), rnd.uniform(0, 3), 0)))
    # 바깥 작은 뭉텅이(뒤쪽 네 개)는 따로 묶어 three.js 에서 한 톤 밝게 칠한다
    main_n = sum(70 for _ in tips)
    canopy = join(blobs[:main_n], 'bloomCanopy')
    origin_to(canopy, (0, 0, 0))
    canopy_b = join(blobs[main_n:], 'bloomCanopyB')
    origin_to(canopy_b, (0, 0, 0))
    # 둥치 둘레 바위 몇 개
    rocks = []
    for i, (x, y, s2) in enumerate([(0.95, -0.55, 0.42), (-0.85, -0.7, 0.36), (0.35, 1.0, 0.3), (-1.05, 0.55, 0.26), (1.45, 0.35, 0.22)]):
        rk = ico(f'bloomRock{i}', s2, 'bone', sub=1, loc=(x, y, s2 * 0.35), scale=(1.25, 1.0, 0.75), rot=(0, 0, i * 1.3))
        rocks.append(rk)
    rm = join(rocks, 'bloomMound')
    origin_to(rm, (0, 0, 0))
    origin_to(t, (0, 0, 0))

    # 팻말: 통나무 기둥 하나에 판자. 오른쪽(x+ 13)에 따로 진열해 원점을 잡는다
    P = []
    P.append(rcyl('gsPost', 0.09, 1.25, 'bark', bevel=0.03, seg=14, loc=(13, 0.16, 0)))   # 판자 뒤에 선다
    P.append(box('gsBoard', (1.9, 0.12, 0.85), 'wood', bevel=0.06, seg=3, loc=(13, 0, 1.15)))
    P.append(box('gsTrim', (2.0, 0.1, 0.95), 'barkDark', bevel=0.06, seg=3, loc=(13, 0.03, 1.15)))
    sign = join(P, 'groveSign')
    set_origins({'groveSign': 13})
    export('grove', ao=True, decimate=None)
    render('grove', cam=(6, -9, 3.5), look=(0, 0, 2.4), lens=40)



which = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['grove']
for w in which:
    {'grove': build_grove}[w]()
