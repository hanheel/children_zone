import * as THREE from 'three';
import { take, glow } from './assets.js';
import { SKY } from './config.js';
import type { Lights } from './stage.js';

const LIFT = 46;   // 모빌이 감겨 올라가는 높이
const STRING = 60;

/** 실에 매달린 해·구름(낮)과 달·별(밤) 모빌, 하늘색과 조명 전환 */
interface HangOpts { x: number; y: number; z: number; s?: number; ry?: number; night?: boolean; top?: number }

export function setupDayNight({ scene, renderer, lights, mobile }: { scene: THREE.Scene; renderer: THREE.WebGLRenderer; lights: Lights; mobile: THREE.Object3D }) {
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  const items: { holder: THREE.Group; obj: THREE.Object3D; night: boolean; baseY: number; phase: number; delay: number }[] = [];
  function hang(name: string, { x, y, z, s = 1, ry = 0.45, night = false, top = 0.8 }: HangOpts) {
    const holder = new THREE.Group();          // 실 꼭대기가 축이라 진자처럼 흔들린다
    holder.position.set(x, y + STRING, z);
    const obj = take(mobile, name);
    obj.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
    obj.scale.setScalar(s);
    obj.rotation.y = ry;
    obj.position.y = -STRING;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, STRING, 6), stringMat);
    str.position.y = -STRING / 2 + top * s;
    holder.add(obj, str);
    scene.add(holder);
    items.push({ holder, obj, night, baseY: y + STRING, phase: items.length * 1.7, delay: (items.length % 5) * 0.06 });
  }
  hang('sun', { x: 11, y: 13, z: -3, s: 1.9, top: 1.5 });
  hang('cloudA', { x: -11, y: 10.5, z: -5, s: 1.8 });
  hang('cloudB', { x: 2, y: 14, z: -9, s: 1.6 });
  hang('cloudA', { x: 14.5, y: 5.5, z: 4, s: 1.2, ry: 0.9 });
  hang('cloudB', { x: -14.5, y: 4.5, z: 3, s: 1.3 });
  hang('cloudB', { x: -5, y: 15, z: -2, s: 1.1 });
  hang('moon', { x: 11, y: 13, z: -3, s: 2.1, night: true, top: 0.9 });
  [[-11, 11, -5, 1.1], [-4, 15, -7, 0.8], [3, 13.5, -9, 0.9], [15, 6.5, 3, 0.8], [-14.5, 5.5, 3, 0.9], [6, 15.5, -3, 0.7], [-8, 7.5, -9, 0.7], [15.5, 12.5, -5, 0.8]]
    .forEach(([x = 0, y = 0, z = 0, s = 1], i) => hang(i % 2 ? 'starB' : 'starA', { x, y, z, s: s * 1.5, night: true, top: 0.4, ry: 0.5 }));

  const moonLight = new THREE.PointLight(0xfff0b8, 0, 60, 1.4);
  moonLight.position.set(10, 13, -1);
  scene.add(moonLight);

  const media = matchMedia('(prefers-color-scheme: dark)');
  let target = media.matches ? 1 : 0;
  let n = target;
  media.addEventListener('change', e => { target = e.matches ? 1 : 0; });

  const day = new THREE.Color(SKY.day), dark = new THREE.Color(SKY.night);
  const sunDay = new THREE.Color(0xfff1dc), sunNight = new THREE.Color(0x7f95e6);
  const hemiDay = new THREE.Color(0xdff1ff), hemiNight = new THREE.Color(0x3a4470);
  const sky = new THREE.Color();
  scene.background = sky;
  const ease = (x: number) => x * x * (3 - 2 * x);

  return {
    get night() { return n; },
    toggle() { target = target ? 0 : 1; },
    update(dt: number, t: number) {
      n += Math.sign(target - n) * Math.min(Math.abs(target - n), dt * 0.9);
      const e = ease(n);
      sky.copy(day).lerp(dark, e);
      document.body.classList.toggle('night', target === 1);
      document.body.style.background = `#${sky.getHexString()}`;
      lights.hemi.intensity = 0.55 - 0.5 * e;
      lights.hemi.color.copy(hemiDay).lerp(hemiNight, e);
      lights.sun.intensity = 2.2 - 2.12 * e;
      lights.sun.color.copy(sunDay).lerp(sunNight, e);
      lights.rim.intensity = 0.5 - 0.44 * e;
      scene.environmentIntensity = 0.35 - 0.31 * e;
      renderer.toneMappingExposure = 0.95;
      moonLight.intensity = e * 22;
      if (glow.moon) glow.moon.emissiveIntensity = e * 0.9;
      if (glow.star) glow.star.emissiveIntensity = e * (1.3 + Math.sin(t * 3) * 0.3);
      for (const it of items) {
        const k = it.night ? 1 - n : n;                      // 1이면 위로 감겨 올라간 상태
        const kk = ease(THREE.MathUtils.clamp(k * (1 + it.delay * 4) - it.delay * 2, 0, 1));
        it.holder.position.y = it.baseY + kk * LIFT;
        it.holder.rotation.z = Math.sin(t * 0.8 + it.phase) * 0.012;
        it.holder.rotation.x = Math.sin(t * 0.6 + it.phase * 2) * 0.008;
        it.obj.rotation.y += Math.sin(t * 0.5 + it.phase) * 0.0008;
        it.holder.visible = kk < 0.995;
      }
    },
  };
}
