import * as THREE from 'three';
import { clay, named, take } from './assets.js';
import { paperFlower, setPaperGlow } from './paperFlower.js';
import { GARDEN_CAPACITY } from './config.js';
import { ropeBridge, edgeR } from './bridge.js';
import type { Letter } from './letters.js';
import type { Assets } from './assets.js';
import type { Obstacle, Spot } from './types.js';

const HIT = new THREE.MeshBasicMaterial({ visible: false });

// 캠핑장 섬 왼쪽 앞에 비스듬히 떠 있는 작은 꽃밭 섬. 영사기·달력 그루터기 사이에서 흔들다리로 이어진다
const ANGLE = 1.9;   // 캠핑장 섬 중심에서 본 방향(라디안, x축 기준)
const DIST = 25.5;
export const GARDEN = { x: Math.cos(ANGLE) * DIST, y: 0.3, z: Math.sin(ANGLE) * DIST, s: 0.38 };
export const GARDEN_R = 14 * GARDEN.s * 0.86;    // 걸어 다닐 수 있는 반지름 (섬 원본 반지름 14)
export const MAIN_R = 12.4;
// 꽃밭이 가득 차면 열리는 나무 섬: 꽃밭 섬 왼쪽 뒤
export const GROVE = { x: -20.5, y: 1.1, z: 12.3, s: 0.44 };

/** 다리 양 끝: 두 섬 잔디 가장자리. 다리가 잔디 속으로 파묻히지 않게 가장자리에서 시작한다 */
const dir = new THREE.Vector2(GARDEN.x, GARDEN.z).normalize();
const END_A = dir.clone().multiplyScalar(edgeR(dir.x, dir.y) - 0.45);
const END_B = new THREE.Vector2(GARDEN.x, GARDEN.z).addScaledVector(dir, -(edgeR(-dir.x, -dir.y) * GARDEN.s - 0.3));
const LEN = END_B.distanceTo(END_A);
const IN_A = (MAIN_R - 0.8 - END_A.length()) / LEN;   // 캠핑장 섬 걷는 범위 안쪽까지 이어지는 통로 시작(t, 음수)
const along = END_B.clone().sub(END_A).normalize(), side = new THREE.Vector2(-along.y, along.x);

/** 다리 들머리 근처라 소품을 두지 않을 자리 */
export function nearBridge(x: number, z: number): boolean {
  const t = ((x - END_A.x) * along.x + (z - END_A.y) * along.y) / LEN, off = (x - END_A.x) * side.x + (z - END_A.y) * side.y;
  return t > -0.55 && t < 0.2 && Math.abs(off) < 2.8;
}

// ---- 꽃밭 배치(섬 로컬 x,z) ----
const FACE = 0.45;                                       // 우편함·꽃이 바라보는 쪽(카메라 쪽)
const DESK = new THREE.Vector2(-1.6, 3.5);               // 글쓰기 그루터기. 카메라 쪽 가장자리라 꽃에 가리지 않는다
const FIELD_R = 4.05, FENCE_R = 4.35, SOIL_Y = 0.04;
const RINGS = [1.3, 1.85, 2.4, 2.95, 3.5];
export const TO_MAIN = Math.atan2(-dir.y, -dir.x);       // 꽃밭 섬에서 캠핑장 다리 쪽
export const TO_GROVE = Math.atan2(GROVE.z - GARDEN.z, GROVE.x - GARDEN.x);   // 꽃밭 섬에서 나무 섬 다리 쪽
const DESK_ANGLE = Math.atan2(DESK.y, DESK.x);
const near = (a: number, c: number, w: number) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) < w;
/** 울타리가 서는 각도인지: 두 다리 쪽 문과 글쓰기 그루터기 앞은 비운다 */
const inFence = (a: number) => !near(a, TO_MAIN, 0.3) && !near(a, TO_GROVE, 0.3) && !near(a, DESK_ANGLE, 0.42);
/** 꽃 자리: 우편함을 겹겹이 둘러싸는 원. 안쪽부터 채운다. 두 다리로 들어오는 길과 그루터기 자리는 비운다 */
const SLOTS: THREE.Vector2[] = [];
RINGS.forEach((r, ring) => {
  const count = Math.floor(Math.PI * 2 * r / 0.6);
  for (let i = 0; i < count; i++) {
    const a = TO_MAIN + Math.PI + (i + (ring % 2) * 0.5) / count * Math.PI * 2;
    const p = new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    if (near(a, TO_MAIN, 0.38) || near(a, TO_GROVE, 0.38) || p.distanceTo(DESK) < 2.15) continue;
    SLOTS.push(p);
  }
});
if (SLOTS.length !== GARDEN_CAPACITY) console.error(`꽃밭 자리 ${SLOTS.length}개 ≠ GARDEN_CAPACITY ${GARDEN_CAPACITY}. config.ts 와 Apps Script 의 값을 맞추세요`);

export type Garden = ReturnType<typeof buildGarden>;

export function buildGarden(world: THREE.Object3D, A: Assets) {
  const root = new THREE.Group();
  root.position.set(GARDEN.x, GARDEN.y, GARDEN.z);
  world.add(root);

  // 섬 원본을 줄여 쓴다. 모래 공터와 떠 있는 돌 조각은 빼서 꽃 심을 잔디를 넓게 남긴다
  const island = A.island.clone();
  island.children.slice().forEach(c => { if (/^(sand|float)/.test(c.name)) island.remove(c); });
  island.scale.setScalar(GARDEN.s);
  root.add(island);

  const bridge = ropeBridge(world, END_A, END_B, 0, GARDEN.y);

  // 가운데 우편함. 앞면이 카메라 쪽(오른쪽 앞)을 본다
  const mailbox = A.mailbox;
  mailbox.rotation.y = FACE;
  mailbox.scale.setScalar(1.3);
  root.add(mailbox);
  const flagPart = named(mailbox, 'mbFlag'), flagRot = flagPart.rotation.x;
  const mailHit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.6, 12), HIT);
  mailHit.position.y = 1.3;
  mailbox.add(mailHit);

  // 글쓰기 그루터기: 색종이 더미 옆 땅에 연필이 꽂혀 있다. 누르면 글쓰기
  const desk = new THREE.Group();
  desk.add(A.desk);
  desk.position.set(DESK.x, 0, DESK.y);
  desk.rotation.y = -0.2;
  desk.scale.setScalar(1.1);
  root.add(desk);
  const deskSheet = named(A.desk, 'deskSheet'), deskPencil = named(A.desk, 'deskPencil');
  const sheetRot = deskSheet.rotation.clone(), pencilRot = deskPencil.rotation.clone(), pencilY = deskPencil.position.y;
  const deskHit = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.4, 12), HIT);
  deskHit.position.y = 1.1;
  desk.add(deskHit);
  let deskOn = 0;

  // 꽃밭 바닥: 캠핑장 공터와 같은 모래 땅, 가운데 우편함 자리만 진한 잔디. 둘 다 캠핑장 섬의 바닥 조각을 가져다 늘린다
  const patch = (name: string, rx: number, rz: number, sx: number, sz: number, y: number) => {
    const o = take(A.island, name);
    o.scale.set(sx / rx, 0.6, sz / rz);
    o.position.y = y;
    o.traverse(m => { m.receiveShadow = true; m.castShadow = false; });
    root.add(o);
  };
  patch('sand', 8.2, 6.6, FIELD_R, FIELD_R * 0.97, -0.02);
  patch('grassD1', 2.6, 2.0, 1.05, 1.0, 0.03);
  // 나무 울타리: 다리 쪽 문들과 글쓰기 그루터기 앞은 비워 둔다
  const postGeo2 = new THREE.CylinderGeometry(0.07, 0.08, 0.78, 8);
  const capGeo2 = new THREE.SphereGeometry(0.085, 8, 6);
  const fencePost = clay(0xa8744a, 'fencePost'), fenceRail = clay(0xe6c08a, 'fenceRail');
  const STEP = 0.62 / FENCE_R, posts: number[] = [];
  for (let a = -Math.PI; a < Math.PI; a += STEP) if (inFence(a)) posts.push(a);
  posts.forEach((a, i) => {
    const x = Math.cos(a) * FENCE_R, z = Math.sin(a) * FENCE_R;
    const post = new THREE.Mesh(postGeo2, fencePost);
    post.position.set(x, 0.36, z);
    const cap = new THREE.Mesh(capGeo2, fencePost);
    cap.position.set(x, 0.76, z);
    post.castShadow = true;
    root.add(post, cap);
    const next = posts[i + 1] ?? (posts[0] ?? 0) + Math.PI * 2;
    if (Math.abs(next - a - STEP) > 1e-3) return;     // 문 자리에서는 가로대를 잇지 않는다
    const nx = Math.cos(next) * FENCE_R, nz = Math.sin(next) * FENCE_R, len = Math.hypot(nx - x, nz - z);
    for (const y of [0.3, 0.58]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.07, 0.05), fenceRail);
      rail.position.set((x + nx) / 2, y, (z + nz) / 2);
      rail.rotation.y = -Math.atan2(nz - z, nx - x);
      rail.castShadow = true;
      root.add(rail);
    }
  });
  const slots = SLOTS;

  // 꽃은 보기만 하는 장식이라 마우스 판정·이름표·클릭이 없다(글은 우편함에서 본다)
  interface Flower { letter: Letter; slot: number; root: THREE.Group; head: THREE.Object3D; grow: number; growing: boolean; size: number }
  const flowers: Flower[] = [];
  const freeSlot = () => slots.findIndex((_, i) => !flowers.some(f => f.slot === i));

  function remove(f: Flower) {
    root.remove(f.root);
    flowers.splice(flowers.indexOf(f), 1);
  }

  /** 꽃 한 송이를 안쪽 빈자리부터 꽂는다. hidden이면 bloom() 전까지 보이지 않는다 */
  function plant(letter: Letter, hidden = false): Flower | null {
    const slot = freeSlot();
    const p = slots[slot];
    if (!p) return null;
    const { root: fr, head } = paperFlower(letter.color, letter.secret);
    const size = 0.46 + Math.sin(slot * 5.3) * 0.05;   // 작고 아기자기하게
    fr.position.set(p.x, SOIL_Y, p.y);
    fr.rotation.y = FACE + Math.sin(slot * 2.7) * 0.35;
    fr.scale.setScalar(hidden ? 0.001 : size);
    root.add(fr);
    const f: Flower = {
      letter, slot, root: fr, head, grow: hidden ? 0 : 1, growing: false, size,
    };
    flowers.push(f);
    return f;
  }

  // 밤에 꽃밭이 묻히지 않게 앞쪽 위에서 약하게 비춘다(그림자 없음)
  const lamp = new THREE.PointLight(0xffdcb0, 0, 13, 1.5);
  lamp.position.set(2.5, 5, 4.5);
  root.add(lamp);

  let flagUp = 0, flagTarget = 0, flagUntil = 0;

  let clearing = -1;   // 꽃밭을 비우는 연출 진행(초). 음수면 쉬는 중

  return {
    root,
    obstacles: [{ x: GARDEN.x, z: GARDEN.z, r: 0.75 }, { x: GARDEN.x + DESK.x, z: GARDEN.z + DESK.y, r: 1.2 }] as Obstacle[],
    /** 우편함과 글쓰기 그루터기에 붙일 반응. onClick 은 main 에서 채운다 */
    mailboxSpot: { hit: mailHit, anchor: mailbox, tipY: 2.9, pos: new THREE.Vector2(GARDEN.x, GARDEN.z), label: '편지함', onClick() {}, confirm: false,
      update(t: number, _dt: number, on: boolean) { if (on) flagTarget = Math.max(flagTarget, 0.35); } } as Spot,
    deskSpot: { hit: deskHit, anchor: desk, tipY: 2.6, pos: new THREE.Vector2(GARDEN.x + DESK.x, GARDEN.z + DESK.y), label: '작성하기', onClick() {}, confirm: false,
      update(t: number, dt: number, on: boolean) {
        // 올리면 맨 위 색종이가 바람에 들린 듯 펄럭이고, 연필이 위로 둥실 뜬다
        deskOn += ((on ? 1 : 0) - deskOn) * Math.min(1, dt * 8);
        deskSheet.rotation.x = sheetRot.x + deskOn * (0.28 + Math.sin(t * 7) * 0.08);
        deskSheet.rotation.z = sheetRot.z + deskOn * Math.sin(t * 5) * 0.05;
        // 연필은 땅에서 쏙 빠져 둥실 떠올라 살랑인다
        deskPencil.position.y = pencilY + deskOn * (0.55 + Math.sin(t * 2.6) * 0.1);
        deskPencil.rotation.z = pencilRot.z * (1 - deskOn * 0.5) + deskOn * Math.sin(t * 2.1) * 0.08;
        deskPencil.rotation.x = pencilRot.x * (1 - deskOn * 0.5) + deskOn * Math.sin(t * 1.7 + 1) * 0.05;
      } } as Spot,
    /** 지금 꽃밭에 꽂을 글(가득 차서 나무가 되지 않은 묶음) */
    setLetters(list: Letter[]) {
      flowers.slice().forEach(remove);
      list.slice(0, slots.length).forEach(l => plant(l));
    },
    /** 고정 편지: 우편함 바로 앞 잔디에 따로 핀다. 꽃밭을 비울 때도 남는다 */
    pin(letter: Letter) {
      const { root: fr } = paperFlower(letter.color, letter.secret);
      fr.position.set(0.35, SOIL_Y + 0.03, 0.78);
      fr.rotation.y = FACE;
      fr.scale.setScalar(0.56);
      root.add(fr);
    },
    /** 꽃밭이 가득 차 나무로 옮겨 갈 때: 바깥 줄부터 꽃이 쏙쏙 들어가며 비워진다 */
    clear() { clearing = 0; },
    plant,
    /** 숨겨 둔 꽃을 피워 올리고 깃발을 세운다 */
    bloom(f: { growing: boolean }) { f.growing = true; flagUntil = performance.now() + 2600; },
    /** 꽃 머리의 월드 좌표(다 자랐을 때 기준) */
    headAt(f: { root: THREE.Group; size: number }, out: THREE.Vector3) {
      f.root.getWorldPosition(out);
      out.y += 1.25 * f.size;
      return out;
    },
    count: () => flowers.length,
    /** 걸을 수 있는 곳인지: 캠핑장 섬, 꽃밭 섬, 다리 위 */
    walkable(x: number, z: number) {
      if (Math.hypot(x, z) <= MAIN_R) return true;
      const gx = x - GARDEN.x, gz = z - GARDEN.z, gr = Math.hypot(gx, gz);
      if (gr <= GARDEN_R) return Math.abs(gr - FENCE_R) > 0.22 || !inFence(Math.atan2(gz, gx));   // 울타리는 문으로만 지나간다
      return bridge.walkable(x, z, IN_A);
    },
    /** 서 있는 바닥 높이 */
    ground(x: number, z: number) {
      if (Math.hypot(x, z) <= MAIN_R) return 0;
      if (Math.hypot(x - GARDEN.x, z - GARDEN.z) <= GARDEN_R) return GARDEN.y;
      return bridge.ground(x, z) ?? (bridge.axis(x, z).t <= 0 ? 0 : GARDEN.y);
    },
    update(t: number, dt: number, walker: THREE.Vector2 | undefined, night: number) {
      bridge.update(t, walker);
      if (clearing >= 0) {
        clearing += dt;
        // 바깥 꽃부터 하나씩 작아지며 사라진다
        for (const f of flowers) {
          const r = slots[f.slot]?.length() ?? 0, start = (4 - r) * 0.35 + (f.slot % 7) * 0.04;
          const k = THREE.MathUtils.clamp((clearing - start) / 0.35, 0, 1);
          f.root.scale.setScalar(Math.max(0.001, f.size * (1 - k) * (1 + Math.sin(k * Math.PI) * 0.4)));
          f.root.position.y = SOIL_Y + Math.sin(k * Math.PI) * 0.3;
        }
        if (clearing > 2.2) { flowers.slice().forEach(remove); clearing = -1; }
        return;
      }
      // 깃발: 글이 꽂히면 번쩍 섰다가 내려오고, 마우스를 올리면 살짝 든다
      if (performance.now() < flagUntil) flagTarget = 1;
      flagUp += (flagTarget - flagUp) * Math.min(1, dt * 6);
      flagPart.rotation.x = flagRot - flagUp * Math.PI / 2 + (flagUp > 0.9 ? Math.sin(t * 9) * 0.06 : 0);
      flagTarget = 0;
      for (const f of flowers) {
        if (f.growing) {
          f.grow = Math.min(1, f.grow + dt / 0.8);
          if (f.grow >= 1) f.growing = false;
        }
        const x = f.grow - 1, k = 1 + 2.7 * x ** 3 + 1.7 * x ** 2;   // 쑥 올라와 살짝 넘쳤다가 자리 잡는다
        f.root.scale.setScalar(Math.max(0.001, f.size * k));
        f.head.rotation.z = Math.sin(t * 1.3 + f.slot) * 0.05;
      }
      setPaperGlow(night);
      lamp.intensity = night * 26;
    },
  };
}
