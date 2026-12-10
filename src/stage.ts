import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type Stage = ReturnType<typeof createStage>;
export type Lights = Stage['lights'];

export function createStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 1, 400);
  camera.position.set(21.2, 19.7, 58.5);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(-4, 2, 7);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 30;
  controls.maxDistance = 95;
  controls.minPolarAngle = 0.75;
  controls.maxPolarAngle = 1.45;
  // 세로로 긴 화면에서는 섬이 다 들어오도록 뒤로 물린다
  const offset = camera.position.clone().sub(controls.target);
  const fit = () => {
    const k = THREE.MathUtils.clamp(1.75 / (innerWidth / innerHeight), 1, 3.1);   // 두 섬이 다 들어오도록
    camera.position.copy(controls.target).addScaledVector(offset, k);
    controls.maxDistance = 95 * k;
  };
  fit();
  addEventListener('orientationchange', () => setTimeout(fit, 300));
  // 나무 섬이 생기면 구도를 왼쪽 뒤로 넓힌다. 사용자가 돌려 놓은 시점은 그대로 두고 차이만큼만 옮긴다
  const WIDE = new THREE.Vector3(-3.2, 0.6, -1.2);
  let wide = 0;
  const frame = (k: number) => {
    if (Math.abs(k - wide) < 1e-4) return;
    const d = WIDE.clone().multiplyScalar(k - wide), dist = camera.position.distanceTo(controls.target);
    controls.target.add(d);
    camera.position.add(d);
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, dist * (1 + 0.1 * k) / (1 + 0.1 * wide));
    wide = k;
  };
  controls.minAzimuthAngle = -0.5;
  controls.maxAzimuthAngle = 1.35;

  const hemi = new THREE.HemisphereLight(0xdff1ff, 0xb9a58a, 0.55);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-14, 30, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  // 캠핑장·꽃밭·나무 섬이 모두 그림자 범위에 들도록 가운데를 왼쪽 앞으로 옮기고 넓힌다
  sun.target.position.set(-6, 0, 6);
  sun.position.add(sun.target.position);
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 });
  const rim = new THREE.DirectionalLight(0xbfe0ff, 0.5);
  rim.position.set(18, 12, -20);
  scene.add(hemi, sun, rim);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  return { renderer, scene, camera, controls, lights: { hemi, sun, rim }, frame };
}
