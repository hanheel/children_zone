import * as THREE from 'three';
import { ctx2d } from './dom.js';

/** 바닥에 깔리는 둥글고 은은한 빛. opacity로 세기를 조절한다 */
export function groundGlow(radius: number, [r, g, b]: [number, number, number] = [255, 214, 150]): THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = ctx2d(cv);
  const grad = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.45)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.2;
  m.renderOrder = 2;
  return m;
}
