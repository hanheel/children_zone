import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const FILES = ['island', 'camper', 'nature', 'campfire', 'gear', 'mobile', 'stump_lp', 'stump_film', 'stump_camera', 'boy', 'girl', 'flower'];

// 손으로 주무른 듯한 미세 요철
const clayBump = (() => {
  const s = 256, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  const lo = document.createElement('canvas');
  lo.width = lo.height = 32;
  const lg = lo.getContext('2d');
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
    fine.data[i] += n; fine.data[i + 1] += n; fine.data[i + 2] += n;
  }
  g.putImageData(fine, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.6, 1.6);
  return t;
})();

/** 밤에 밝기를 조절하는 재질 모음 */
export const glow = { window: null, lamp: null, star: null, moon: null, skin: [], bulbs: [], flames: [] };

const cache = new Map();
function clayMaterial(src, hasAO) {
  const name = src.name.replace(/\.\d+$/, '');
  const key = name + (hasAO ? '|ao' : '');
  if (cache.has(key)) return cache.get(key);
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

function prepare(root, aoFloor = 0.5) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const col = o.geometry.attributes.color;
    if (col) {                                   // 구운 AO를 부드럽게 눌러 틈새만 살짝 어둡게
      for (let i = 0; i < col.count; i++) {
        const v = aoFloor + (1 - aoFloor) * Math.min(1, col.getX(i) * 1.15);
        col.setXYZ(i, v, v, v);
      }
    }
    o.material = clayMaterial(o.material, !!o.geometry.attributes.color);
    const owner = o.parent?.isGroup && o.parent.name ? o.parent : o;
    if (/^bulb\d/.test(owner.name)) {
      o.material = o.material.clone();
      o.material.emissive = o.material.color.clone();
      o.material.emissiveIntensity = 0;
      glow.bulbs.push(o.material);
    }
  });
}

export async function loadAssets() {
  const loader = new GLTFLoader();
  loader.setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/libs/draco/gltf/'));
  const out = {};
  await Promise.all(FILES.map(async f => {
    const g = await loader.loadAsync(`models/${f}.glb`);
    prepare(g.scene, f === 'boy' || f === 'girl' || f === 'flower' ? 0.85 : 0.5);   // 얼굴이 모자 그늘로 칙칙해지지 않게
    out[f] = g.scene;
  }));
  return out;
}

/** 묶음 GLB에서 이름으로 꺼내 원점에 놓인 복제본을 돌려준다 */
export function take(scene, name) {
  const src = scene.getObjectByName(name);
  if (!src) throw new Error(`asset not found: ${name}`);
  const o = src.clone();
  o.position.set(0, 0, 0);
  return o;
}

/** 코드로 만드는 보조 부품용 클레이 재질 */
export function clay(color, name = 'extra') {
  return clayMaterial({ name: `${name}_${color.toString(16)}`, color: new THREE.Color(color) }, false);
}
