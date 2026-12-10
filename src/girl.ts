import * as THREE from 'three';
import { groundGlow } from './groundGlow.js';
import type { Obstacle, Seat } from './types.js';

const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const SPEED = 4.6, ISLAND_R = 12.4, BODY_R = 0.55;

/** 키보드로 걸어다니는 아이. 카메라가 보는 방향 기준으로 움직인다 */
export type Girl = ReturnType<typeof createGirl>;

interface GirlOpts {
  camera: THREE.Camera;
  obstacles: Obstacle[];
  seats?: Seat[];
  /** 걸을 수 있는 곳인지. 없으면 섬 반지름 안 */
  walkable?: (x: number, z: number) => boolean;
  /** 서 있는 바닥 높이(흔들다리 위 등). 없으면 0 */
  ground?: (x: number, z: number) => number;
}

/** 글자를 입력하는 중이면 캐릭터 조작 키로 쓰지 않는다 */
const typing = (e: KeyboardEvent) => e.isComposing || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

export function createGirl(world: THREE.Object3D, model: THREE.Object3D, { camera, obstacles, seats = [], walkable, ground }: GirlOpts) {
  const root = model;
  root.scale.setScalar(1.15);
  world.add(root);
  const part = (n: string) => {
    const o = root.getObjectByName(n);
    if (!o) throw new Error(`part not found: ${n}`);
    return o;
  };
  const head = part('gHead'), body = part('gBody');
  const armR = part('gArmR'), armL = part('gArmL'), legR = part('gLegR'), legL = part('gLegL');
  [armR, armL, legR, legL, head].forEach(o => o.rotation.set(0, 0, 0));
  const bodyY = body.position.y, headY = head.position.y;
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.9, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.45;
  root.add(hit);

  const pos = new THREE.Vector2(1.6, 6.2);
  const down = new Set<string>();
  addEventListener('keydown', e => { if (e.code in KEYS && !typing(e)) { down.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  // 밤에 발밑 바닥만 둥글게 은은히 밝힌다
  const aura = groundGlow(3.2, [255, 226, 170]);
  world.add(aura);

  const stick = { x: 0, y: 0 };             // 터치 조이스틱 입력
  const fwd = new THREE.Vector3(), move = new THREE.Vector2(), prev = new THREE.Vector2();
  let facing = 0.3, walk = 0, phase = 0;
  let seat: Seat | null = null, lastSeat: Seat | null = null, sit = 0, still = 0;      // 앉을 의자, 앉은 정도(0~1), 멈춰 있던 시간

  return {
    pos, hit, head,
    setStick(x: number, y: number) { stick.x = x; stick.y = y; },
    /** 눌려 있던 키를 놓은 것으로 친다(입력창이 열릴 때) */
    release() { down.clear(); },
    update(dt: number, t: number, night = 0) {
      aura.material.opacity = night * 0.3;
      const floor = ground ? ground(pos.x, pos.y) : 0;
      aura.position.set(pos.x, 0.2 + floor, pos.y);
      let ix = 0, iz = 0;
      down.forEach(c => { const k = KEYS[c]; if (k) { ix += k[0]; iz += k[1]; } });
      if (Math.hypot(stick.x, stick.y) > 0.2) { ix += stick.x; iz += stick.y; }
      const moving = ix !== 0 || iz !== 0;
      if (moving) {
        camera.getWorldDirection(fwd);
        fwd.y = 0;
        fwd.normalize();
        move.set(fwd.x * iz - fwd.z * ix, fwd.z * iz + fwd.x * ix).normalize();
        prev.copy(pos);
        pos.addScaledVector(move, SPEED * dt);
        if (!walkable) { if (pos.length() > ISLAND_R) pos.setLength(ISLAND_R); }
        else if (!walkable(pos.x, pos.y)) {
          // 갈 수 없는 곳이면 한 축씩만 움직여 가장자리를 따라 미끄러진다
          if (walkable(pos.x, prev.y)) pos.y = prev.y;
          else if (walkable(prev.x, pos.y)) pos.x = prev.x;
          else pos.copy(prev);
        }
        for (const o of obstacles) {
          const dx = pos.x - o.x, dz = pos.y - o.z, d = Math.hypot(dx, dz), min = o.r + BODY_R;
          if (d < min && d > 1e-4) pos.set(o.x + dx / d * min, o.z + dz / d * min);
        }
        const target = Math.atan2(move.x, move.y);
        let diff = target - facing;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        facing += diff * Math.min(1, dt * 12);
        phase += dt * 11;
        still = 0;
        seat = null;                             // 움직이면 일어난다
      } else {
        still += dt;
        // 의자 가까이에 잠깐 서 있으면 앉는다
        if (!seat && still > 0.35) seat = seats.find(c => Math.hypot(c.x - pos.x, c.z - pos.y) < 2.3) ?? null;
      }
      sit = THREE.MathUtils.lerp(sit, seat ? 1 : 0, Math.min(1, dt * 7));
      if (seat) lastSeat = seat;
      walk = THREE.MathUtils.lerp(walk, moving ? 1 : 0, Math.min(1, dt * 10));
      const idle = (1 - walk) * (1 - sit), s = Math.sin(phase);
      const c = lastSeat ?? { x: pos.x, z: pos.y, facing, y: 0 };
      let turn = c.facing - facing;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      root.position.set(
        THREE.MathUtils.lerp(pos.x, c.x, sit),
        floor + Math.abs(Math.cos(phase)) * 0.09 * walk + c.y * sit,
        THREE.MathUtils.lerp(pos.y, c.z, sit),
      );
      root.rotation.y = facing + turn * sit;
      // 앉으면 다리를 앞으로 뻗고 살짝 까딱인다
      legR.rotation.x = s * 0.75 * walk - sit * (1.35 + Math.sin(t * 3) * 0.12);
      legL.rotation.x = -s * 0.75 * walk - sit * (1.35 + Math.sin(t * 3 + 2) * 0.12);
      armL.rotation.x = s * 0.7 * walk;
      armL.rotation.z = 0.12;
      // 서 있을 때는 오른팔을 들어 흔든다
      armR.rotation.x = -s * 0.7 * walk;
      armR.rotation.z = -0.12 * (1 - idle) + idle * (-2.65 + Math.sin(t * 7) * 0.22);
      head.rotation.z = Math.sin(t * 2) * 0.05 * (1 - walk) + s * 0.03 * walk;
      head.position.y = headY + Math.sin(t * 2.4) * 0.012 * idle;
      body.position.y = bodyY;
    },
  };
}
