import * as THREE from 'three';
import { clay, take } from './assets.js';
import { ropeBridge, edgeR } from './bridge.js';
import { GARDEN, GROVE } from './garden.js';
import { PAPER } from './letters.js';
import { blossomMat } from './paperFlower.js';
import { ctx2d } from './dom.js';
import type { Letter } from './letters.js';
import type { Assets } from './assets.js';
import type { Spot } from './types.js';

// 꽃밭이 가득 차면 그 묶음의 종이꽃이 모여 나무 한 그루가 된다. 나무들은 꽃밭 섬 왼쪽 뒤의 나무 섬에 선다
// 수관은 초록 잎이 아니라 장미 송이들로 빽빽하게 채운다. 장미 색은 그 묶음 편지들의 색종이 색이다. 나무 앞 팻말에는 첫 글과 마지막 글 날짜를 적는다

const HIT = new THREE.MeshBasicMaterial({ visible: false });

/** 꽃잎 하나: 끝이 살짝 패인 둥근 잎. 원점이 꽃 가운데 */
function petalShape(len: number, wid: number): THREE.Shape {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(wid, len * 0.25, wid * 0.9, len * 0.95, wid * 0.25, len);
  sh.lineTo(0, len * 0.88);   // 벚꽃잎 끝의 작은 홈
  sh.lineTo(-wid * 0.25, len);
  sh.bezierCurveTo(-wid * 0.9, len * 0.95, -wid, len * 0.25, 0, 0);
  return sh;
}
/** 바닥에 떨어진 꽃잎 하나 */
const PETAL = new THREE.ShapeGeometry(petalShape(0.16, 0.08), 3);
export const GROVE_R = 14 * GROVE.s * 0.86;
const FACE = 0.45;   // 카메라 쪽
// 나무 자리(섬 로컬 x,z). 앞에서부터 채운다
const SPOTS: [number, number][] = [[0.2, 0.4], [-2.6, -1.6], [2.5, -1.8], [-0.3, -3.2], [-3.0, 1.6]];

const dateOf = (at: number) => { const d = new Date(at); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
const ORDINAL = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export const treeName = (i: number) => `${ORDINAL[i] ?? i + 1} 번째 나무`;
export const treeRange = (batch: Letter[]) => `${dateOf(batch[0]?.at ?? 0)} ~ ${dateOf(batch[batch.length - 1]?.at ?? 0)}`;

/** 팻말 판에 붙일 글씨: 기간과 편지 수 */
function signTexture(batch: Letter[]): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 640; cv.height = 288;
  const g = ctx2d(cv);
  g.fillStyle = '#ecd3a0';
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#4a3222';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const range = treeRange(batch);
  let px = 66;
  do { g.font = `700 ${px}px Gaegu, Jua, sans-serif`; px -= 2; } while (g.measureText(range).width > cv.width - 60 && px > 30);   // 판에 꼭 맞게
  g.fillText(range, cv.width / 2, 112);
  g.font = `46px Jua, sans-serif`;
  g.fillStyle = '#7a5638';
  g.fillText(`편지 ${batch.length}통`, cv.width / 2, 200);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 수관 겉면 점들 중에서 서로 떨어진 n개를 고른다(겉면 정점과 법선 기준) */
function surfacePoints(geo: THREE.BufferGeometry, n: number, seed: number, minGap = 0.75): { p: THREE.Vector3; nrm: THREE.Vector3 }[] {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const idx = Array.from({ length: pos.count }, (_, i) => i).filter(i => nor.getY(i) > -0.35);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j] ?? 0, idx[i] ?? 0]; }
  const out: { p: THREE.Vector3; nrm: THREE.Vector3 }[] = [];
  // 먼저 넉넉한 간격으로 고르고, 모자라면 간격을 줄여 다시 고른다
  for (let gap = minGap; out.length < n && gap > 0.02; gap *= 0.8) {
    for (const i of idx) {
      if (out.length >= n) break;
      const p = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (out.every(o => o.p.distanceTo(p) > gap)) out.push({ p, nrm: new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize() });
    }
  }
  return out;
}

interface Tree { group: THREE.Group; blooms: THREE.InstancedMesh[]; mats: THREE.Matrix4[][]; age: number; hit: THREE.Mesh; spot: Spot; batch: Letter[] }

export type Grove = ReturnType<typeof buildGrove>;

export function buildGrove(world: THREE.Object3D, A: Assets) {
  const root = new THREE.Group();
  root.position.set(GROVE.x, GROVE.y, GROVE.z);
  world.add(root);
  const island = A.island.clone();
  island.children.slice().forEach(c => { if (/^(sand|float)/.test(c.name)) island.remove(c); });
  island.scale.setScalar(GROVE.s);
  root.add(island);

  // 섬 꾸미기: 다리에서 나무까지 디딤돌, 가장자리에 벤치·가로등·덤불·들꽃·바위. 나무 자리(가운데)는 비워 둔다
  const toGarden = Math.atan2(GARDEN.z - GROVE.z, GARDEN.x - GROVE.x);
  const deco = (obj: THREE.Object3D, x: number, z: number, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(s);
    obj.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(obj);
  };
  const stoneMat = clay(0xe6dccb, 'stepStone');
  [4.6, 3.7, 2.85].forEach((r, i) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.42 - i * 0.03, 0.48 - i * 0.03, 0.12, 9), stoneMat);
    st.position.set(Math.cos(toGarden + Math.sin(i * 2) * 0.12) * r, 0.04, Math.sin(toGarden + Math.sin(i * 2) * 0.12) * r);
    st.rotation.y = i * 1.3;
    st.scale.x = 1.15;
    st.receiveShadow = true;
    root.add(st);
  });
  const N = (n: string) => take(A.nature, n), G = (n: string) => take(A.gear, n);
  deco(G('logBench'), -3.5, 2.7, 0.9, 1.0);
  const lamp = new THREE.Group();
  lamp.add(G('lamppost'), G('lamppostGlow'));
  deco(lamp, -4.2, -1.3, 2.6, 1.0);
  const ring: [string, number, number, number][] = [
    ['bushA', 2.2, 4.3, 0.9], ['bushB', -2.0, 4.4, 0.8], ['bushA', -4.5, -2.8, 0.9], ['bushB', 1.2, -4.7, 0.85], ['bushA', 4.6, -2.0, 0.8],
    ['rockA', 4.9, 1.0, 0.7], ['rockC', -4.9, 0.7, 0.55], ['rockB', -1.0, -5.0, 0.6],
    ['flowerA', 3.4, 2.4, 1.3], ['flowerB', -1.2, 4.8, 1.3], ['flowerC', -4.8, -0.5, 1.3], ['flowerA', 2.9, -3.9, 1.3], ['flowerB', -3.0, -3.9, 1.3], ['flowerC', 4.7, -0.6, 1.3],
    ['tuftA', 0.8, 4.9, 1.2], ['tuftB', -4.0, 3.4, 1.2], ['tuftA', 4.2, 3.2, 1.2], ['tuftB', -2.4, -4.6, 1.2], ['tuftA', 3.9, -3.2, 1.2],
  ];
  ring.forEach(([n, x, z, s], i) => deco(N(n), x, z, i * 2.3, s));

  // 꽃밭 섬 → 나무 섬 다리
  const dir = new THREE.Vector2(GROVE.x - GARDEN.x, GROVE.z - GARDEN.z).normalize();
  const a = new THREE.Vector2(GARDEN.x, GARDEN.z).addScaledVector(dir, edgeR(dir.x, dir.y) * GARDEN.s - 0.3);
  const b = new THREE.Vector2(GROVE.x, GROVE.z).addScaledVector(dir, -(edgeR(-dir.x, -dir.y) * GROVE.s - 0.3));
  const bridge = ropeBridge(world, a, b, GARDEN.y, GROVE.y);

  const trunkSrc = A.grove.getObjectByName('bloomTrunk'), canopySrc = A.grove.getObjectByName('bloomCanopy');
  const canopyMesh = canopySrc instanceof THREE.Mesh ? canopySrc : canopySrc?.getObjectByProperty('isMesh', true);
  const canopyGeo = canopyMesh instanceof THREE.Mesh ? canopyMesh.geometry as THREE.BufferGeometry : null;
  const trees: Tree[] = [];
  let shown = 0, rise = 1, rising = false;   // 섬이 아래에서 떠오르는 연출(0~1)
  const spots: Spot[] = [];
  let onPick: (batch: Letter[], index: number) => void = () => {};

  function makeTree(batch: Letter[], index: number, animate: boolean): Tree {
    const group = new THREE.Group();
    const [x, z] = SPOTS[index % SPOTS.length] ?? [0, 0];
    group.position.set(x, 0, z);
    group.rotation.y = FACE + Math.sin(index * 2.1) * 0.4;
    group.scale.setScalar(1.18);
    root.add(group);
    if (trunkSrc) group.add(take(A.grove, 'bloomTrunk'), take(A.grove, 'bloomMound'));
    // 나무 색: 그 묶음 편지에서 가장 많이 고른 색종이 색 하나로 물든다(벚나무처럼 한 빛깔)
    const tally = new Map<number, number>();
    batch.forEach(l => tally.set(l.color, (tally.get(l.color) ?? 0) + 1));
    const main = [...tally.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0]?.[0] ?? 0;
    const hue = new THREE.Color(PAPER[main]?.hex ?? '#ff9eb5');
    // 꽃 뭉텅이: 작은 공들이 오돌토돌하게 뭉친 덩어리를 그 빛깔로 칠한다. 면이 또렷하게 보이도록 각지게 그늘진다
    if (canopyMesh instanceof THREE.Mesh) {
      const core = take(A.grove, 'bloomCanopy');
      const mat = clay(hue.getHex(), `bloomCanopy${main}`).clone();
      mat.flatShading = true;
      mat.sheen = 0.4;
      core.traverse(o => { if (o instanceof THREE.Mesh) o.material = mat; });
      // 바깥 뭉텅이는 같은 빛을 한 톤 밝게 해서 수관에 앞뒤 깊이가 생기게 한다
      const outer = take(A.grove, 'bloomCanopyB');
      const matB = mat.clone();
      matB.color = hue.clone().lerp(new THREE.Color('#ffffff'), 0.32);
      outer.traverse(o => { if (o instanceof THREE.Mesh) o.material = matB; });
      group.add(core, outer);
    }
    const m = new THREE.Matrix4();
    let seed = 11 + index * 97;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const blooms: THREE.InstancedMesh[] = [], mats: THREE.Matrix4[][] = [];
    const white = new THREE.Color('#ffffff');
    // 둥치 둘레 풀밭에 떨어진 꽃잎
    const fallen: THREE.Matrix4[] = [];
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, r = 0.8 + Math.sqrt(rnd()) * 3.6;
      fallen.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 0.03, Math.sin(a) * r),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rnd() * 6.28)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.9 + rnd() * 0.6)));
    }
    const petals = new THREE.InstancedMesh(PETAL, blossomMat, fallen.length);
    fallen.forEach((fm, k) => { petals.setColorAt(k, hue.clone().lerp(white, rnd() * 0.35)); petals.setMatrixAt(k, animate ? m.makeScale(0, 0, 0) : fm); });
    blooms.push(petals);
    mats.push(fallen);
    blooms.forEach(b => { b.receiveShadow = true; b.instanceMatrix.needsUpdate = true; group.add(b); });
    // 팻말: 나무 앞(카메라 쪽)
    const sign = take(A.grove, 'groveSign');
    sign.position.set(Math.sin(-0.5) * 2.3, 0, Math.cos(-0.5) * 2.3);
    sign.rotation.y = -0.25;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.77), new THREE.MeshStandardMaterial({ map: signTexture(batch), roughness: 0.9 }));
    face.position.set(0, 1.15, 0.065);
    sign.add(face);
    group.add(sign);
    group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });

    const hit = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 5.5, 12), HIT);
    hit.position.y = 2.75;
    group.add(hit);
    const spot: Spot = { hit, anchor: group, tipY: 6.2, label: `${treeName(index)} · ${treeRange(batch)}`, confirm: false, onClick: () => onPick(batch, index) };
    spots.push(spot);
    return { group, blooms, mats, age: animate ? 0 : 99, hit, spot, batch };
  }

  return {
    root,
    spots,
    get count() { return trees.length; },
    /** 나무를 눌렀을 때 할 일(그 나무의 편지 모아 보기) */
    onPick(fn: (batch: Letter[], index: number) => void) { onPick = fn; },
    /** 처음 불러온 가득 찬 묶음들 */
    setTrees(batches: Letter[][]) {
      trees.splice(0).forEach(tr => { root.remove(tr.group); spots.splice(spots.indexOf(tr.spot), 1); });
      batches.slice(0, SPOTS.length).forEach((bt, i) => trees.push(makeTree(bt, i, false)));
      shown = trees.length ? 1 : 0;
      rise = 1;
    },
    /** 꽃밭이 막 가득 찼을 때: 섬이 아직 없으면 아래에서 떠오르고 다리가 놓인 뒤, 꽃이 하나씩 피며 나무가 자란다 */
    addTree(batch: Letter[]) {
      if (trees.length >= SPOTS.length) return;
      if (!shown) { shown = 1; rise = 0; rising = true; }
      trees.push(makeTree(batch, trees.length, true));
    },
    walkable(x: number, z: number) {
      if (!shown || rise < 1) return false;
      if (Math.hypot(x - GROVE.x, z - GROVE.z) <= GROVE_R) return true;
      return bridge.walkable(x, z);
    },
    ground(x: number, z: number): number | null {
      if (!shown) return null;
      if (Math.hypot(x - GROVE.x, z - GROVE.z) <= GROVE_R) return GROVE.y;
      const g = bridge.ground(x, z);
      return g;
    },
    /** 화면 구도를 나무 섬까지 넓혀야 하는지(0~1) */
    get presence() { return shown * rise; },
    update(t: number, dt: number, walker?: THREE.Vector2) {
      root.visible = shown > 0;
      if (rising) {
        rise = Math.min(1, rise + dt / 2.4);
        if (rise >= 1) rising = false;
      }
      const e = 1 - (1 - rise) ** 3;
      root.position.y = GROVE.y - (1 - e) * 26;
      bridge.setReveal(shown ? THREE.MathUtils.clamp((rise - 0.75) / 0.25, 0, 1) : 0);
      if (shown) bridge.update(t, walker);
      const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      for (const tr of trees) {
        // 나무 몸통은 섬이 다 떠오른 뒤 솟고, 꽃은 아래에서 위로 하나씩 핀다
        if (tr.age < 99) {
          if (rise >= 1) tr.age += dt;
          const grow = THREE.MathUtils.clamp(tr.age / 1.1, 0, 1), g = 1 + 2.7 * (grow - 1) ** 3 + 1.7 * (grow - 1) ** 2;
          tr.group.children.forEach(c => { if (!(c instanceof THREE.InstancedMesh)) c.scale.setScalar(Math.max(0.001, g)); });
          let done = true;
          tr.blooms.forEach((mesh, kind) => {
            const finals = tr.mats[kind] ?? [];
            finals.forEach((fm, i) => {
              fm.decompose(p, q, s);
              const start = 0.9 + (p.y - 2) * 0.35 + (i % 9) * 0.05;
              const k = THREE.MathUtils.clamp((tr.age - start) / 0.35, 0, 1);
              if (k < 1) done = false;
              const pop = k * (1 + Math.sin(k * Math.PI) * 0.35);
              mesh.setMatrixAt(i, m.compose(p.multiplyScalar(Math.max(0.001, g)), q, s.multiplyScalar(Math.max(0.001, pop))));
            });
            mesh.instanceMatrix.needsUpdate = true;
          });
          if (done && grow >= 1) {
            tr.age = 99;
            tr.group.children.forEach(c => { if (!(c instanceof THREE.InstancedMesh)) c.scale.setScalar(1); });
            tr.blooms.forEach((mesh, kind) => { (tr.mats[kind] ?? []).forEach((fm, i) => mesh.setMatrixAt(i, fm)); mesh.instanceMatrix.needsUpdate = true; });
          }
        }
        tr.group.rotation.z = Math.sin(t * 0.7 + tr.group.position.x) * 0.012;
      }
    },
  };
}
