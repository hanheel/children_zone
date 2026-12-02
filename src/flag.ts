import * as THREE from 'three';
import { clay } from './assets.js';
import { ctx2d } from './dom.js';

const W = 2.3, H = 2.5, POLE = 4.6;

/** 흰 천에 표지를 올리고, 모서리를 둥글리고 테두리를 두른 텍스처 */
async function signTexture(url: string): Promise<THREE.CanvasTexture> {
  const img = await new THREE.ImageLoader().loadAsync(url);
  const pad = 80, w = img.width + pad * 2, h = img.height + pad * 2, r = 90;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = ctx2d(cv);
  g.beginPath();
  g.roundRect(8, 8, w - 16, h - 16, r);
  g.fillStyle = '#ffffff';
  g.fill();
  g.lineWidth = 22;
  g.strokeStyle = '#f7c62f';
  g.stroke();
  g.drawImage(img, pad, pad);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 어린이 보호 표지가 그려진 깃발. lean 만큼 비스듬히 꽂는다 */
export async function createFlag(world: THREE.Object3D, { x, z, ry = 0, lean = 0.22 }: { x: number; z: number; ry?: number; lean?: number }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.set(0.06, ry, -lean, 'YXZ');
  const poleMat = clay(0xc9975c, 'flagpole');
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, POLE, 16), poleMat);
  pole.position.y = POLE / 2;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), clay(0xef7448, 'flagknob'));
  knob.position.y = POLE + 0.12;
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12), clay(0xd9b97f, 'flagbase'));   // 꽂힌 자리의 모래 둔덕
  base.scale.y = 0.35;

  const map = await signTexture('img/kids-sign.png');
  const geo = new THREE.PlaneGeometry(W, H, 26, 12);
  geo.translate(W / 2 + 0.06, POLE - H / 2 - 0.15, 0);
  const front = clay(0xffffff, 'flagcloth').clone();
  front.map = map;
  front.bumpScale = 0.3;
  front.alphaTest = 0.5;
  const backMap = map.clone();
  backMap.wrapS = THREE.RepeatWrapping;
  backMap.repeat.x = -1;
  const back = front.clone();
  back.map = backMap;
  back.side = THREE.BackSide;
  const cloth = new THREE.Mesh(geo, front), clothBack = new THREE.Mesh(geo, back);
  [pole, knob, base, cloth, clothBack].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
  g.add(pole, knob, base, cloth, clothBack);
  world.add(g);

  const p = geo.getAttribute('position'), x0 = Float32Array.from({ length: p.count }, (_, i) => p.getX(i));
  return {
    update(t: number) {
      for (let i = 0; i < p.count; i++) {
        const u = ((x0[i] ?? 0) - 0.06) / W;            // 깃대 쪽은 고정, 끝으로 갈수록 크게 펄럭
        p.setZ(i, (Math.sin(u * 5 - t * 3) * 0.16 + Math.sin(u * 9 - t * 5 + p.getY(i)) * 0.04) * u);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}
