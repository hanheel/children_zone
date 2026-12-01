import * as THREE from 'three';
import { groundGlow } from './groundGlow.js';

const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const SPEED = 4.6, ISLAND_R = 12.4, BODY_R = 0.55;

/** 키보드로 걸어다니는 아이. 카메라가 보는 방향 기준으로 움직인다 */
export function createGirl(world, model, { camera, obstacles }) {
  const root = model;
  root.scale.setScalar(1.15);
  world.add(root);
  const part = n => root.getObjectByName(n);
  const head = part('gHead'), body = part('gBody');
  const armR = part('gArmR'), armL = part('gArmL'), legR = part('gLegR'), legL = part('gLegL');
  [armR, armL, legR, legL, head].forEach(o => o.rotation.set(0, 0, 0));
  const bodyY = body.position.y, headY = head.position.y;
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.9, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.45;
  root.add(hit);

  const pos = new THREE.Vector2(1.6, 6.2);
  const down = new Set();
  addEventListener('keydown', e => { if (KEYS[e.code]) { down.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  // 밤에 발밑 바닥만 둥글게 은은히 밝힌다
  const aura = groundGlow(3.2, [255, 226, 170]);
  world.add(aura);

  const fwd = new THREE.Vector3(), move = new THREE.Vector2();
  let facing = 0.3, walk = 0, phase = 0;

  return {
    pos, hit, head,
    update(dt, t, night = 0) {
      aura.material.opacity = night * 0.3;
      aura.position.set(pos.x, 0.2, pos.y);
      let ix = 0, iz = 0;
      down.forEach(c => { ix += KEYS[c][0]; iz += KEYS[c][1]; });
      const moving = ix !== 0 || iz !== 0;
      if (moving) {
        camera.getWorldDirection(fwd);
        fwd.y = 0;
        fwd.normalize();
        move.set(fwd.x * iz - fwd.z * ix, fwd.z * iz + fwd.x * ix).normalize();
        pos.addScaledVector(move, SPEED * dt);
        if (pos.length() > ISLAND_R) pos.setLength(ISLAND_R);
        for (const o of obstacles) {
          const dx = pos.x - o.x, dz = pos.y - o.z, d = Math.hypot(dx, dz), min = o.r + BODY_R;
          if (d < min && d > 1e-4) pos.set(o.x + dx / d * min, o.z + dz / d * min);
        }
        const target = Math.atan2(move.x, move.y);
        let diff = target - facing;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        facing += diff * Math.min(1, dt * 12);
        phase += dt * 11;
      }
      walk = THREE.MathUtils.lerp(walk, moving ? 1 : 0, Math.min(1, dt * 10));
      const idle = 1 - walk, s = Math.sin(phase);
      root.position.set(pos.x, Math.abs(Math.cos(phase)) * 0.09 * walk, pos.y);
      root.rotation.y = facing;
      legR.rotation.x = s * 0.75 * walk;
      legL.rotation.x = -s * 0.75 * walk;
      armL.rotation.x = s * 0.7 * walk;
      armL.rotation.z = 0.12;
      // 서 있을 때는 오른팔을 들어 흔든다
      armR.rotation.x = -s * 0.7 * walk;
      armR.rotation.z = -0.12 * walk + idle * (-2.65 + Math.sin(t * 7) * 0.22);
      head.rotation.z = Math.sin(t * 2) * 0.05 * idle + s * 0.03 * walk;
      head.position.y = headY + Math.sin(t * 2.4) * 0.012 * idle;
      body.position.y = bodyY;
    },
  };
}
