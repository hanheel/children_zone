import * as THREE from 'three';
import { clay } from './assets.js';

// 두 섬을 잇는 흔들다리: 두툼한 판자, 판자 양끝을 받치는 밧줄, 위 난간 밧줄, 둘을 잇는 매듭 줄, 통나무 기둥
// 판자 높이와 밧줄 정점 높이만 매 프레임 옮겨 출렁이게 하고, 캐릭터가 올라서면 더 처진다

const SAG = 0.4, WIDTH = 2.8, POST_H = 1.75, SEG = 28;

export type RopeBridge = ReturnType<typeof ropeBridge>;

/** a(높이 yA)에서 b(높이 yB)까지 잇는 다리. 좌표는 world 기준 x,z */
export function ropeBridge(parent: THREE.Object3D, a: THREE.Vector2, b: THREE.Vector2, yA: number, yB: number) {
  const group = new THREE.Group();
  parent.add(group);
  const ab = b.clone().sub(a), LEN = ab.length(), along = ab.clone().normalize();
  const side = new THREE.Vector2(-along.y, along.x);
  /** 다리 축 기준 좌표: t(0~1)와 축에서 떨어진 거리 */
  const axis = (x: number, z: number) => ({
    t: ((x - a.x) * along.x + (z - a.y) * along.y) / LEN,
    off: (x - a.x) * side.x + (z - a.y) * side.y,
  });
  const deckAt = (t: number, sag: number) => 0.06 + yA + (yB - yA) * t - sag * 4 * t * (1 - t);

  const yaw = -Math.atan2(along.y, along.x);
  const n = Math.round(LEN / 0.44);
  const plankGeo = new THREE.BoxGeometry(LEN / n * 0.8, 0.16, WIDTH);
  const woods = [clay(0xd9a46d, 'plank'), clay(0xc68e5a, 'plankDark')];
  const planks = Array.from({ length: n }, (_, i) => {
    const m = new THREE.Mesh(plankGeo, woods[i % 3 === 1 ? 1 : 0]);
    m.castShadow = m.receiveShadow = true;
    m.rotation.order = 'YXZ';
    m.rotation.y = yaw + Math.sin(i * 7.7) * 0.05;   // 손으로 엮은 듯 조금씩 삐뚤게
    m.scale.z = 1 + Math.sin(i * 3.1) * 0.04;
    group.add(m);
    return { m, t: (i + 0.5) / n };
  });

  const ropeMat = clay(0x9a6a44, 'rope'), logMat = clay(0x8f5a36, 'log');
  const postGeo = new THREE.CylinderGeometry(0.17, 0.21, POST_H, 14);
  const capGeo = new THREE.SphereGeometry(0.2, 14, 10);
  for (const [p, y] of [[a, yA], [b, yB]] as const) {
    for (const s of [-1, 1]) {
      const x = p.x + side.x * s * WIDTH * 0.58, z = p.y + side.y * s * WIDTH * 0.58;
      const post = new THREE.Mesh(postGeo, logMat);
      post.position.set(x, y + POST_H / 2 - 0.05, z);
      const cap = new THREE.Mesh(capGeo, logMat);
      cap.position.set(x, y + POST_H - 0.05, z);
      cap.scale.y = 0.6;
      post.castShadow = cap.castShadow = true;
      group.add(post, cap);
    }
  }

  // 밧줄은 처음 모양을 만들어 두고, 흔들릴 때 정점 높이만 옮긴다
  const rope = (offset: number, r: number, lift: number, sagK: number) => {
    const pts = Array.from({ length: SEG + 1 }, (_, i) => {
      const t = i / SEG;
      return new THREE.Vector3(a.x + ab.x * t + side.x * offset, 0, a.y + ab.y * t + side.y * offset);
    });
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), SEG * 2, r, 7);
    const pos = geo.getAttribute('position');
    const ts = new Float32Array(pos.count), base = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      ts[i] = THREE.MathUtils.clamp(axis(pos.getX(i), pos.getZ(i)).t, 0, 1);
      base[i] = pos.getY(i);
    }
    const mesh = new THREE.Mesh(geo, ropeMat);
    mesh.castShadow = true;
    group.add(mesh);
    return { pos, ts, base, lift, sagK };
  };
  const ropes = [-1, 1].flatMap(s => [
    rope(s * WIDTH * 0.5, 0.075, 0.02, 1),               // 판자 끝을 받치는 줄
    rope(s * WIDTH * 0.58, 0.085, POST_H - 0.2, 0.55),     // 손잡이 난간
  ]);
  // 난간과 바닥 줄을 잇는 세로 매듭 줄
  const hangGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
  hangGeo.translate(0, 0.5, 0);
  const hangers = planks.filter((_, i) => i % 2 === 1).flatMap(({ t }) => [-1, 1].map(s => {
    const m = new THREE.Mesh(hangGeo, ropeMat);
    m.position.set(a.x + ab.x * t + side.x * s * WIDTH * 0.54, 0, a.y + ab.y * t + side.y * s * WIDTH * 0.54);
    group.add(m);
    return { m, t };
  }));

  /** reveal: 0~1. 새로 놓이는 다리는 판자가 한쪽 끝부터 차례로 깔린다 */
  let reveal = 1;
  const set = (sag: number, roll: number) => {
    planks.forEach(({ m, t }) => {
      m.position.set(a.x + ab.x * t, deckAt(t, sag) + 0.08, a.y + ab.y * t);
      m.rotation.x = roll * Math.sin(Math.PI * t);
      const k = THREE.MathUtils.clamp((reveal * 1.25 - t) * 6, 0, 1);
      m.scale.y = m.scale.x = Math.max(0.001, k);
      m.visible = k > 0.001;
    });
    ropes.forEach(({ pos, ts, base, lift, sagK }) => {
      for (let i = 0; i < pos.count; i++) {
        const t = ts[i] ?? 0;
        pos.setY(i, (base[i] ?? 0) + yA + (yB - yA) * t + lift - sag * sagK * 4 * t * (1 - t));
      }
      pos.needsUpdate = true;
    });
    hangers.forEach(({ m, t }) => {
      const lo = deckAt(t, sag) + 0.05, hi = yA + (yB - yA) * t + POST_H - 0.2 - sag * 0.55 * 4 * t * (1 - t);
      m.position.y = lo;
      m.scale.y = hi - lo;
    });
  };
  set(SAG, 0);

  let load = 0;   // 캐릭터가 다리 위에 있으면 더 처지고 크게 흔들린다
  return {
    group,
    axis,
    /** 다리 위(양 끝 들머리는 넓게 받아 줘서 비스듬히 와도 올라선다). from: 시작 섬 쪽으로 통로를 이어 줄 t(음수) */
    walkable(x: number, z: number, from = -0.15, to = 1.15) {
      if (reveal < 1) return false;
      const { t, off } = axis(x, z);
      return t > from && t < to && Math.abs(off) < (t < 0.04 || t > 0.96 ? 1.3 : WIDTH * 0.3);
    },
    /** 다리 위 바닥 높이. 다리 밖이면 null */
    ground(x: number, z: number): number | null {
      const { t } = axis(x, z);
      if (t <= 0 || t >= 1) return null;
      return deckAt(t, SAG + load * 0.25) + 0.16;
    },
    setReveal(k: number) { reveal = k; group.visible = k > 0; },
    update(t: number, walker?: THREE.Vector2) {
      const w = walker ? axis(walker.x, walker.y) : null;
      const on = w && w.t > 0 && w.t < 1 && Math.abs(w.off) < WIDTH ? 1 : 0;
      load += (on - load) * 0.08;
      set(SAG + load * 0.25 + Math.sin(t * 2.3) * 0.03, Math.sin(t * 1.7) * (0.04 + load * 0.08));
    },
  };
}

/** 섬 잔디 가장자리까지의 거리. blender/nature.py 의 edge() 와 같은 식 (three 방향 dx, dz, 섬 원본 반지름 14 기준) */
export function edgeR(dx: number, dz: number): number {
  const a = Math.atan2(-dz, dx);   // Blender 좌표로 바꾼 각도
  return 14 * (1 + 0.035 * Math.sin(3 * a + 1) + 0.025 * Math.sin(7 * a) + 0.012 * Math.sin(13 * a + 2));
}
