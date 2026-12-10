import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { ctx2d } from './dom.js';

const FILES = ['island', 'camper', 'nature', 'campfire', 'gear', 'mobile', 'stump_film', 'stump_calendar', 'stump_camera', 'boy', 'girl', 'flower', 'mailbox', 'desk', 'grove'] as const;
export type AssetName = typeof FILES[number];
export type Assets = Record<AssetName, THREE.Group>;

// 손으로 주무른 듯한 미세 요철
const clayBump = (() => {
  const s = 256, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = ctx2d(cv);
  const lo = document.createElement('canvas');
  lo.width = lo.height = 32;
  const lg = ctx2d(lo);
  const id = lg.createImageData(32, 32);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 120 + Math.random() * 110;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
  }
  lg.putImageData(id, 0, 0);
  g.drawImage(lo, 0, 0, s, s);
  const fine = g.getImageData(0, 0, s, s);
  for (let i = 0; i < fine.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    for (let c = 0; c < 3; c++) fine.data[i + c] = (fine.data[i + c] ?? 0) + n;
  }
  g.putImageData(fine, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.6, 1.6);
  return t;
})();

/** 밤에 밝기를 조절하는 재질 모음 */
type Mat = THREE.MeshPhysicalMaterial;
export const glow: { window: Mat | null; lamp: Mat | null; star: Mat | null; moon: Mat | null; skin: Mat[]; bulbs: Mat[]; flames: Mat[] } = {
  window: null, lamp: null, star: null, moon: null, skin: [], bulbs: [], flames: [],
};

const cache = new Map<string, Mat>();
function clayMaterial(src: { name: string; color: THREE.Color }, hasAO: boolean): Mat {
  const name = src.name.replace(/\.\d+$/, '');
  const key = name + (hasAO ? '|ao' : '');
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshPhysicalMaterial({
    name, color: src.color.clone(), roughness: 0.86, metalness: 0,
    sheen: 0.25, sheenRoughness: 0.5, sheenColor: src.color.clone().lerp(new THREE.Color(0xffffff), 0.35),
    bumpMap: clayBump, bumpScale: 0.6, vertexColors: hasAO,
  });
  if (name.endsWith('_glow')) {
    m.emissive = src.color.clone();
    m.emissiveIntensity = 1.1;
    glow.flames.push(m);
  }
  if (name === 'window') { m.roughness = 0.35; m.emissive = new THREE.Color(0xffd27a); m.emissiveIntensity = 0; glow.window = m; }
  if (name === 'lamp') { m.emissive = new THREE.Color(0xffd27a); m.emissiveIntensity = 0; glow.lamp = m; }
  if (name === 'star') { m.emissive = new THREE.Color(0xffe58a); m.emissiveIntensity = 0; glow.star = m; }
  if (name === 'moon') { m.emissive = new THREE.Color(0xf6e6a8); m.emissiveIntensity = 0; glow.moon = m; }
  if (name === 'skin' || name === 'cheek') { m.emissive = src.color.clone(); m.emissiveIntensity = 0; glow.skin.push(m); }   // 밤에 얼굴이 잿빛이 되지 않게
  cache.set(key, m);
  return m;
}

/** GLB 안 재질에서 색을 꺼낸다. 색이 있는 재질만 클레이 재질로 바꾼다 */
const colorOf = (m: THREE.Material): THREE.Color | null => ('color' in m && m.color instanceof THREE.Color ? m.color : null);

function prepare(root: THREE.Object3D, aoFloor = 0.5): void {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    const col = o.geometry.attributes.color;
    if (col) {                                   // 구운 AO를 부드럽게 눌러 틈새만 살짝 어둡게
      for (let i = 0; i < col.count; i++) {
        const v = aoFloor + (1 - aoFloor) * Math.min(1, col.getX(i) * 1.15);
        col.setXYZ(i, v, v, v);
      }
    }
    const src: THREE.Material | undefined = Array.isArray(o.material) ? o.material[0] : o.material;
    const color = src && colorOf(src);
    if (!src || !color) return;
    o.material = clayMaterial({ name: src.name, color }, !!o.geometry.attributes.color);
    const owner = o.parent instanceof THREE.Group && o.parent.name ? o.parent : o;
    if (/^bulb\d/.test(owner.name)) {
      const bulb = clayMaterial({ name: src.name, color }, !!o.geometry.attributes.color).clone();
      bulb.emissive = bulb.color.clone();
      bulb.emissiveIntensity = 0;
      o.material = bulb;
      glow.bulbs.push(bulb);
    }
  });
}

export async function loadAssets(): Promise<Assets> {
  const loader = new GLTFLoader();
  loader.setDRACOLoader(new DRACOLoader().setDecoderPath('./draco/'));
  const loaded = await Promise.all(FILES.map(async f => {
    const g = await loader.loadAsync(`models/${f}.glb`);
    prepare(g.scene, f === 'boy' || f === 'girl' || f === 'flower' ? 0.85 : 0.5);   // 얼굴이 모자 그늘로 칙칙해지지 않게
    return [f, g.scene] as const;
  }));
  return Object.fromEntries(loaded) as Assets;   // FILES 전부를 키로 채웠으므로 안전하다
}

/** 모델 안에서 이름으로 부품을 찾는다. 없으면 모델이 바뀐 것이라 바로 알 수 있게 오류를 낸다 */
export function named(root: THREE.Object3D, n: string): THREE.Object3D {
  const o = root.getObjectByName(n);
  if (!o) throw new Error(`part not found: ${n}`);
  return o;
}

/** 묶음 GLB에서 이름으로 꺼내 원점에 놓인 복제본을 돌려준다 */
export function take(scene: THREE.Object3D, name: string): THREE.Object3D {
  const src = scene.getObjectByName(name);
  if (!src) throw new Error(`asset not found: ${name}`);
  const o = src.clone();
  o.position.set(0, 0, 0);
  return o;
}

/** 코드로 만드는 보조 부품용 클레이 재질 */
export function clay(color: number, name = 'extra'): Mat {
  return clayMaterial({ name: `${name}_${color.toString(16)}`, color: new THREE.Color(color) }, false);
}
