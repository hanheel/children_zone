import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAPER } from './letters.js';

// 색종이로 접은 튤립(공개 글)과 닫힌 봉오리(작가에게만 보낸 글)
// 접힌 면이 또렷이 보이도록 면마다 평평하게 그늘지는 얇은 종이 재질을 쓴다(클레이 재질이 아님)

type V = [number, number, number];
const STEM_H = 0.95;

function facets(tris: V[][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  g.computeVertexNormals();
  return g;
}

// 튤립 머리: 뒤쪽 큰 삼각형(가운데 골이 살짝 들어감) 위로 양쪽 귀를 접어 올린 모양. 원점이 꽃받침
const B: V = [0, 0, 0.05];
export const TULIP = facets([
  [[-0.44, 0.6, -0.06], [0, 0.86, -0.13], B], [[0, 0.86, -0.13], [0.44, 0.6, -0.06], B],    // 뒤판: 가운데 꽃잎 끝이 솟는다
  [B, [-0.52, 0.76, 0.03], [-0.04, 0.44, 0.16]], [B, [-0.04, 0.44, 0.16], [0.02, 0.18, 0.15]],  // 왼쪽 귀
  [B, [0.02, 0.18, 0.15], [0.04, 0.44, 0.18]], [B, [0.04, 0.44, 0.18], [0.52, 0.76, 0.05]],    // 오른쪽 귀
]);
export const BUD = facets([
  [[-0.27, 0.6, -0.05], [0, 0.72, -0.1], B], [[0, 0.72, -0.1], [0.27, 0.6, -0.05], B],
  [B, [-0.3, 0.52, 0.04], [-0.06, 0.72, 0.1]], [B, [-0.06, 0.72, 0.1], [0, 0.3, 0.15]],
  [B, [0, 0.3, 0.15], [0.06, 0.72, 0.12]], [B, [0.06, 0.72, 0.12], [0.3, 0.52, 0.06]],
]);
// 줄기 중간에 붙은 반으로 접은 잎
const LEAF = facets([
  [[0, 0, 0], [0.42, 0.34, 0], [0.12, 0.2, 0.1]],
  [[0, 0, 0], [0.2, 0.06, 0.1], [0.42, 0.34, 0]],
]);
const STEM = new THREE.CylinderGeometry(0.03, 0.035, STEM_H, 6).translate(0, STEM_H / 2, 0).toNonIndexed();
STEM.deleteAttribute('uv');
// 줄기와 잎을 한 덩어리로 묶어 꽃 한 송이를 그리는 횟수를 줄인다(잎이 왼쪽/오른쪽인 두 가지)
const STALKS = [0, Math.PI].map(ry => {
  const leaf = LEAF.clone().rotateY(ry).translate(0, 0.32, 0);
  const g = mergeGeometries([STEM, leaf]);
  if (!g) throw new Error('stalk merge failed');
  return g;
});
// 봉오리에 붙이는 하트 스티커
const HEART = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.07);
  s.bezierCurveTo(-0.11, 0.0, -0.07, 0.1, 0, 0.05);
  s.bezierCurveTo(0.07, 0.1, 0.11, 0.0, 0, -0.07);
  return new THREE.ShapeGeometry(s, 6);
})();

const paper = (hex: string | number) => new THREE.MeshStandardMaterial({
  color: hex, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, flatShading: true, emissive: hex, emissiveIntensity: 0,
});
const mats = PAPER.map(p => paper(p.hex));
const greenMat = paper('#7cc46b');
const sealMat = new THREE.MeshStandardMaterial({ color: 0xe8604c, roughness: 0.6, side: THREE.DoubleSide });

/** 나무에 여러 색으로 열리는 종이꽃(InstancedMesh)용 흰 종이. 색은 인스턴스마다 곱해진다 */
export const blossomMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, flatShading: true });

/** 밤에는 종이꽃이 랜턴처럼 은은하게 빛난다 */
export function setPaperGlow(night: number): void {
  mats.forEach(m => { m.emissiveIntensity = night * 0.32; });
  blossomMat.emissive.setScalar(night * 0.22);
  greenMat.emissiveIntensity = night * 0.12;
}

export function paperFlower(color: number, secret: boolean): { root: THREE.Group; head: THREE.Object3D } {
  const root = new THREE.Group();
  const mat = mats[color] ?? mats[0] ?? greenMat;
  const stalk = new THREE.Mesh(STALKS[color % 2] ?? STEM, greenMat);
  const head = new THREE.Mesh(secret ? BUD : TULIP, mat);
  head.position.y = STEM_H;
  if (secret) {
    const seal = new THREE.Mesh(HEART, sealMat);
    seal.position.set(0, 0.42, 0.16);
    seal.rotation.x = -0.25;
    head.add(seal);
  }
  head.castShadow = true;   // 가는 줄기는 그림자를 그리지 않는다
  root.add(stalk, head);
  return { root, head };
}
