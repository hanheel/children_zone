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
  camera.position.set(24, 19, 46);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(1.5, 3.2, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 30;
  controls.maxDistance = 95;
  controls.minPolarAngle = 0.75;
  controls.maxPolarAngle = 1.45;
  // 세로로 긴 화면에서는 섬이 다 들어오도록 뒤로 물린다
  const offset = camera.position.clone().sub(controls.target);
  const fit = () => {
    const k = THREE.MathUtils.clamp(1.55 / (innerWidth / innerHeight), 1, 2.6);
    camera.position.copy(controls.target).addScaledVector(offset, k);
    controls.maxDistance = 95 * k;
  };
  fit();
  addEventListener('orientationchange', () => setTimeout(fit, 300));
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
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  const rim = new THREE.DirectionalLight(0xbfe0ff, 0.5);
  rim.position.set(18, 12, -20);
  scene.add(hemi, sun, rim);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  return { renderer, scene, camera, controls, lights: { hemi, sun, rim } };
}
