import * as THREE from 'three';
import { take, glow, clay, named } from './assets.js';
import { groundGlow } from './groundGlow.js';
import type { Assets } from './assets.js';
import type { Obstacle, Seat } from './types.js';
import { nearBridge } from './garden.js';

const put = <T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, x: number, z: number, ry = 0, s = 1, y = 0): T => {
  obj.position.set(x, y, z);
  obj.rotation.y = ry;
  obj.scale.setScalar(s);
  parent.add(obj);
  return obj;
};

/** 섬 위에 캠핑장을 차린다. 좌표는 three 기준(x 오른쪽, z 앞) */
export type Camp = ReturnType<typeof buildWorld>;

export function buildWorld(world: THREE.Object3D, A: Assets) {
  world.add(A.island);

  const camper = put(world, A.camper, -3.0, -5.4, 0.3, 1.2);

  // 캠핑카 지붕 앞쪽 가장자리에 걸터앉은 해바라기 인형 (캠핑카 기준 좌표)
  const flower = A.flower;
  flower.position.set(1.6, 4.02, 0.8);
  flower.scale.setScalar(1.25);
  camper.add(flower);
  const flowerHead = named(flower, 'fHead');
  const flowerRot = flowerHead.rotation.clone();
  const flowerHit = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  flowerHit.position.y = 0.75;
  flower.add(flowerHit);
  // 지붕 위는 다른 불빛이 닿지 않아, 밤에 인형 앞쪽에서 약하게 비춘다
  const flowerLight = new THREE.PointLight(0xffe2b0, 0, 5.5, 1.6);
  flowerLight.position.set(1.9, 5.3, 2.4);
  camper.add(flowerLight);

  // 모닥불
  const fire = put(world, A.campfire, 0.6, 1.4, 0.4, 1.15);
  const flames = ['flame0', 'flame1', 'flame2', 'flame3'].map(n => named(fire, n));
  const fireLight = new THREE.PointLight(0xff8a30, 0, 9, 1.8);
  const fireGlow = groundGlow(5.2, [255, 170, 80]);   // 모닥불 둘레 바닥을 둥글게 밝힌다
  fireGlow.position.set(0.6, 0.21, 1.4);
  world.add(fireGlow);
  fireLight.position.set(0.6, 1.7, 1.4);
  world.add(fireLight);

  // 캠핑 소품
  const G = (n: string) => take(A.gear, n);
  // 기타 치는 아이: 모닥불 오른쪽 의자
  const boy = put(world, A.boy, 4.3, 1.0, -0.75, 1.2);
  const boyHead = named(boy, 'bHead'), strum = named(boy, 'bStrum');
  const headRot = boyHead.rotation.clone(), strumRot = strum.rotation.clone();
  const boyHit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.7, 12), new THREE.MeshBasicMaterial({ visible: false }));
  boyHit.position.y = 1.35;
  boy.add(boyHit);
  put(world, G('backpack'), 6.1, -0.4, -0.5, 1.3);
  put(world, G('chairB'), -2.9, 1.2, 0.15, 1.2);
  put(world, G('table'), 5.0, -3.0, -0.25, 1.15);
  put(world, G('cooler'), 7.6, -3.6, 0.5, 1.15);
  put(world, G('woodpile'), -9.0, 0.2, 1.9, 1.1);
  put(world, G('signpost'), 10.2, 4.6, -0.5, 1.15);
  const post = new THREE.Group();
  post.add(G('lamppost'), G('lamppostGlow'));
  put(world, post, -8.4, 5.6, -0.6, 1.15);

  const postLight = new THREE.PointLight(0xffd9a0, 0, 11, 1.7);
  postLight.position.set(-7.5, 4.3, 5.1);
  const doorLight = new THREE.PointLight(0xffd9a0, 0, 9, 1.7);
  doorLight.position.set(-1.0, 3.6, -2.0);
  const windowLight = new THREE.PointLight(0xffcf8a, 0, 10, 1.7);   // 창문과 전구 줄 아래
  windowLight.position.set(-4.6, 2.8, -1.6);
  world.add(postLight, doorLight, windowLight);

  // 걸이식 랜턴: 갈고리 스탠드에 매달려 흔들리고, 누르면 낮/밤이 바뀐다
  const stand = new THREE.Group();
  const hook = new THREE.CatmullRomCurve3(([[0, 0, 0], [0, 2.6, 0], [0.05, 3.3, 0], [0.45, 3.75, 0], [0.95, 3.6, 0], [1.05, 3.25, 0]] as const).map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const pole = new THREE.Mesh(new THREE.TubeGeometry(hook, 48, 0.075, 10), clay(0x4a4658, 'hook'));
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 24), clay(0x4a4658, 'hook'));
  foot.position.y = 0.07;
  pole.castShadow = foot.castShadow = true;
  const swing = new THREE.Group();
  swing.position.set(1.05, 3.27, 0);
  const hung = new THREE.Group();
  hung.add(G('lantern'), G('lanternGlow'));
  hung.scale.setScalar(1.5);
  hung.position.y = -1.25;
  swing.add(hung);
  // 흔들리는 랜턴 대신 고정된 투명 구로 마우스를 판정한다
  const lanternHit = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  lanternHit.position.set(1.05, 2.3, 0);
  stand.add(pole, foot, swing, lanternHit);
  put(world, stand, 8.0, 1.6, -2.6, 1.15);
  const hangLight = new THREE.PointLight(0xffc98a, 0, 12, 1.7);
  hangLight.position.set(7.0, 2.7, 2.2);
  world.add(hangLight);

  // 숲
  const N = (n: string) => take(A.nature, n);
  const trees: [string, number, number, number][] = [
    ['pineC', -9.6, -7.2, 1.0], ['pineA', -6.0, -10.6, 1.0], ['pineC', -0.4, -11.6, 1.05], ['pineB', 3.8, -10.4, 1.0],
    ['pineA', 7.4, -8.2, 1.05], ['pineC', 10.6, -4.2, 0.9], ['pineB', 11.4, 0.6, 0.95], ['pineD', 11.0, 4.0, 1.0],
    ['pineB', -11.6, -2.6, 1.0], ['pineA', -11.4, 2.4, 0.85], ['pineD', -10.6, 7.0, 1.1], ['pineD', -3.4, -11.9, 1.0],
    ['pineD', 8.6, -10.2, 0.9], ['pineB', -8.2, -11.0, 0.8],
  ];
  trees.forEach(([n, x, z, s], i) => put(world, N(n), x, z, i * 1.7, s));

  const small: [string, number, number, number][] = [
    ['bushA', -6.6, 8.6, 1], ['bushB', -9.6, 4.4, 1.1], ['bushA', 9.4, -0.8, 0.9], ['bushB', 7.4, 8.6, 1], ['bushB', -6.8, 1.2, 0.9],
    ['rockC', 10.6, 6.8, 0.8], ['rockA', 9.6, 7.8, 0.8], ['rockA', -8.8, 7.6, 0.9], ['rockB', -6.6, 9.4, 1], ['rockB', 6.4, 10.6, 1.2],
    ['rockA', -10.2, -4.6, 1], ['rockB', 1.8, -8.2, 1.2], ['rockC', -12.0, 5.0, 0.6],
    ['flowerA', -7.6, 6.6, 1.3], ['flowerB', -8.4, 7.4, 1.3], ['flowerC', 8.6, 7.6, 1.3], ['flowerA', 10.2, 2.2, 1.3], ['flowerB', 6.2, -6.2, 1.3],
    ['flowerC', -9.2, 0.8, 1.3], ['flowerA', -3.0, 11.6, 1.3], ['flowerB', 4.4, 12.2, 1.3], ['flowerC', -11.2, -0.4, 1.3], ['flowerA', 9.8, -6.6, 1.3],
    ['tuftA', -5.2, 9.8, 1.2], ['tuftB', 8.2, 5.4, 1.2], ['tuftA', -9.0, 2.6, 1.2], ['tuftB', 10.4, -2.4, 1.2], ['tuftA', 6.0, 10.8, 1.2],
    ['tuftB', -7.4, -3.0, 1.2], ['tuftA', 0.4, 12.6, 1.2], ['tuftB', -11.0, 8.2, 1.2], ['tuftA', 5.4, -8.4, 1.2], ['tuftB', -1.6, -9.2, 1.2],
  ];
  // 흔들다리 들머리는 비워 둔다
  small.forEach(([n, x, z, s], i) => { if (!nearBridge(x, z)) put(world, N(n), x, z, i * 2.3, s); });

  // 걸어다닐 때 부딪히는 자리
  // 밤에 앞줄 그루터기가 묻히지 않게 앞쪽 위에서 약하게 비춘다(그림자 없음)
  const frontLight = new THREE.PointLight(0xffdcb0, 0, 17, 1.5);
  frontLight.position.set(0.5, 5.5, 11.5);
  world.add(frontLight);

  const obstacles: Obstacle[] = [
    { x: 0.6, z: 1.4, r: 2.0 }, { x: 4.3, z: 1.0, r: 1.5 }, { x: 6.1, z: -0.4, r: 0.9 }, { x: -2.9, z: 1.2, r: 1.2 },
    { x: 5.0, z: -3.0, r: 1.5 }, { x: 7.6, z: -3.6, r: 0.9 }, { x: 8.0, z: 1.6, r: 0.6 }, { x: 10.2, z: 4.6, r: 0.6 },
    { x: -8.4, z: 5.6, r: 0.6 }, { x: -9.0, z: 0.2, r: 1.2 },
    ...[-3.4, -1.1, 1.1, 3.4].map(d => ({ x: -3.0 + Math.cos(0.3) * d, z: -5.4 - Math.sin(0.3) * d, r: 2.5 })),
    ...trees.map(([, x, z, s]) => ({ x, z, r: 1.0 * s })),
  ];

  // 앉을 수 있는 의자: 위치와 의자가 바라보는 방향(캐릭터 회전값)
  const seats: Seat[] = [{ x: -2.9, z: 1.2, facing: Math.PI / 2 + 0.15, y: -0.1 }];

  return {
    obstacles,
    flower: { hit: flowerHit, head: flowerHead },
    boy: { hit: boyHit, head: boyHead, pos: new THREE.Vector2(4.3, 1.0) },
    seats,
    hangingLantern: swing,
    lanternHit,
    update(t: number, night: number) {
      flowerHead.rotation.z = flowerRot.z + Math.sin(t * 1.6) * 0.1;
      flowerLight.intensity = night * 6;
      frontLight.intensity = night * 34;
      boyHead.rotation.z = headRot.z + Math.sin(t * 2.2) * 0.07;
      boyHead.rotation.x = headRot.x + Math.sin(t * 4.4) * 0.03;
      strum.rotation.x = strumRot.x + Math.sin(t * 8.8) * 0.16;
      swing.rotation.z = Math.sin(t * 1.3) * 0.07;
      swing.rotation.x = Math.sin(t * 0.9 + 1) * 0.04;
      hangLight.intensity = night * 30;
      flames.forEach((f, i) => {
        const k = 1 + Math.sin(t * (7 + i * 1.9) + i * 2) * 0.09;
        f.scale.set(1 / Math.sqrt(k), k + Math.sin(t * 11 + i) * 0.05, 1 / Math.sqrt(k));
        f.rotation.y = t * (0.7 + i * 0.3);
      });
      const flick = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23.7) * 0.07;
      fireLight.intensity = (3 + night * 20) * flick;
      fireGlow.material.opacity = night * 0.42 * flick;
      postLight.intensity = night * 40;
      windowLight.intensity = night * 34;
      glow.skin.forEach(m => { m.emissiveIntensity = night * 0.11; });
      doorLight.intensity = night * 14;
      if (glow.window) glow.window.emissiveIntensity = night * 1.5;
      if (glow.lamp) glow.lamp.emissiveIntensity = night * 2.4;
      glow.bulbs.forEach((m, i) => { m.emissiveIntensity = night * (1.6 + Math.sin(t * 2 + i * 1.3) * 0.5); });
    },
  };
}
