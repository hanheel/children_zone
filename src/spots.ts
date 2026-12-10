import { track } from './analytics.js';
import * as THREE from 'three';
import { LINKS } from './config.js';
import { glow, named } from './assets.js';
import type { Assets } from './assets.js';
import type { Spot } from './types.js';

/** 그루터기마다 만드는 반응 부분. 판정 기둥과 위치는 buildSpots 가 붙인다 */
type SpotBase = Omit<Spot, 'hit' | 'pos'> & { root: THREE.Object3D };

const lerp = THREE.MathUtils.lerp;
export const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });
const open = (key: keyof typeof LINKS) => () => {
  track('outbound_click', { target: LINKS[key].label, place: 'stump' });
  window.open(LINKS[key].url, '_blank', 'noopener');
};

function regroup(root: THREE.Object3D, names: string[]): THREE.Group {
  const g = new THREE.Group();
  names.forEach(n => g.add(named(root, n)));
  root.add(g);
  return g;
}

/** 영사기 그루터기: 올리면 릴이 빨리 돌고 렌즈에서 빛이 나간다 */
function filmSpot(root: THREE.Object3D): SpotBase {
  const g = regroup(root, ['projBody', 'reel1', 'reel2']);
  const reels = ['reel1', 'reel2'].map(n => named(root, n));
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 3.6, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.set(1.0 + 1.8, 1.89, 0);
  g.add(beam);
  let a = 0;
  return {
    root, label: LINKS.video.label, onClick: open('video'), anchor: g, tipY: 4.0,
    update(t, dt, on) {
      a = lerp(a, on ? 1 : 0, Math.min(1, dt * 5));
      g.position.y = a * (0.55 + Math.sin(t * 2.2) * 0.1);
      g.rotation.z = Math.sin(t * 2) * 0.04 * a;
      reels.forEach((r, i) => { r.rotation.z -= dt * (0.8 + a * 9) * (i ? 1.2 : 1); });
      beam.material.opacity = a * (0.11 + Math.sin(t * 30) * 0.02);
    },
  };
}

/** 카메라 그루터기: 올리면 떠올라 플래시가 터지고 사진이 나온다 */
function cameraSpot(root: THREE.Object3D): SpotBase {
  const g = regroup(root, ['camera', 'flash']);
  const photo = named(root, 'photo');
  const photoY = photo.position.y;
  const flashMat = glow.lamp ? glow.lamp.clone() : new THREE.MeshPhysicalMaterial();
  named(root, 'flash').traverse(o => { if (o instanceof THREE.Mesh) o.material = flashMat; });
  const light = new THREE.PointLight(0xfff4d6, 0, 14, 1.5);
  light.position.set(-0.45, 2.4, 0.9);
  g.add(light);
  let a = 0;
  return {
    root, label: LINKS.photo.label, onClick: open('photo'), anchor: g, tipY: 3.2,
    update(t, dt, on) {
      a = lerp(a, on ? 1 : 0, Math.min(1, dt * 5));
      g.position.y = a * (0.6 + Math.sin(t * 2.2) * 0.1);
      g.rotation.z = Math.sin(t * 2.4) * 0.05 * a;
      const pulse = Math.max(0, 1 - ((t % 1.4) / 0.22)) * a;
      flashMat.emissiveIntensity = pulse * 5;
      light.intensity = pulse * 90;
      photo.position.y = photoY + a * 0.1;
      photo.position.z = 0.42 + a * 0.75;
      photo.rotation.x = Math.PI / 2 * 0 - 0.25 - a * 0.9;
    },
  };
}

/** 달력 그루터기: 올리면 달력이 떠올라 까딱인다. 누르면 공연 일정 팝업 (링크 없음) */
function calendarSpot(root: THREE.Object3D): SpotBase {
  const g = regroup(root, ['calendar']);
  // 얇은 판이라 구운 AO가 모서리마다 검은 테두리처럼 남는다. 달력에서는 AO를 쓰지 않는다
  g.traverse(o => {
    const col = o instanceof THREE.Mesh ? o.geometry.getAttribute('color') : undefined;
    if (col) { for (let i = 0; i < col.count; i++) col.setXYZ(i, 1, 1, 1); col.needsUpdate = true; }
  });
  let a = 0;
  return {
    root, key: 'calendar', label: '공연 일정', confirm: false, onClick() {}, anchor: g, tipY: 3.0,
    update(t, dt, on) {
      a = lerp(a, on ? 1 : 0, Math.min(1, dt * 5));
      g.position.y = a * (0.55 + Math.sin(t * 2.2) * 0.1);
      g.rotation.z = Math.sin(t * 2.6) * 0.07 * a;
      g.rotation.y = Math.sin(t * 1.3) * 0.12 * a;
    },
  };
}

export function buildSpots(world: THREE.Object3D, A: Assets): Spot[] {
  // V자: 가운데가 가장 앞, 양옆은 뒤로
  const defs: [THREE.Object3D, (root: THREE.Object3D) => SpotBase, number, number, number][] = [[A.stump_film, filmSpot, -4.9, 6.6, 0.1], [A.stump_calendar, calendarSpot, -0.4, 10.4, -0.2], [A.stump_camera, cameraSpot, 4.9, 8.0, -0.4]];
  return defs.map(([scene, make, x, z, ry]) => {
    scene.position.set(x, 0, z);
    scene.rotation.y = ry;
    scene.scale.setScalar(1.0);
    world.add(scene);
    const base = make(scene);
    // 떠오르고 흔들리는 물체 대신, 움직이지 않는 투명 기둥으로 마우스를 판정한다(툴팁 깜빡임 방지)
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 4.4, 16), HIT_MAT);
    hit.position.y = 2.2;
    scene.add(hit);
    const spot: Spot = {
      ...base,
      hit,
      pos: new THREE.Vector2(x, z),
      confirm: base.confirm ?? true,   // 링크로 나가는 대상만 터치에서 두 번 탭
    };
    return spot;
  });
}

/** 마우스가 올라간 대상을 찾아 활성화하고 이름표를 띄운다 */
interface HoverOpts {
  renderer: THREE.WebGLRenderer;
  camera: THREE.Camera;
  spots: Spot[];
  tip: HTMLElement;
  walker?: { pos: THREE.Vector2 };
  onMiss?: () => void;
  /** 화면을 덮는 창이 열려 있으면 Enter 로 열지 않는다 */
  blocked?: () => boolean;
}

export function setupHover({ renderer, camera, spots, tip, walker, onMiss, blocked }: HoverOpts) {
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2(9, 9);
  const v = new THREE.Vector3();
  let active: Spot | null = null, near: Spot | null = null;
  // 캐릭터가 다가간 대상은 Enter로 연다
  addEventListener('keydown', e => {
    if (e.code !== 'Enter' || e.repeat || e.isComposing || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLButtonElement) return;
    if (!blocked?.()) near?.onClick();
  });
  const el = renderer.domElement;
  const setMouse = (e: PointerEvent) => mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  const pick = (): Spot | null => {
    ray.setFromCamera(mouse, camera);
    let best = Infinity, hit: Spot | null = null;
    for (const s of spots) {
      const d = ray.intersectObject(s.hit, false)[0]?.distance ?? Infinity;
      if (d < best) { best = d; hit = s; }
    }
    return hit;
  };
  // 터치에는 hover가 없으므로 손가락이 지나가는 것은 무시하고, 탭한 자리를 hover 위치로 삼는다
  el.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') setMouse(e); });
  el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') mouse.set(9, 9); });
  let downAt = [0, 0], armed: Spot | null = null, shown: Spot | null = null;
  el.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - (downAt[0] ?? 0), e.clientY - (downAt[1] ?? 0)) >= 6) return;   // 드래그는 클릭이 아니다
    if (e.pointerType !== 'touch') {
      if (active) active.onClick();
      else onMiss?.();
      return;
    }
    setMouse(e);
    const hit = pick();
    if (!hit) { mouse.set(9, 9); armed = null; onMiss?.(); return; }
    // 링크로 나가는 대상은 첫 탭에 반응과 이름표만 보여 주고, 한 번 더 탭하면 연다
    if (hit.confirm && armed !== hit) { armed = hit; return; }
    hit.onClick();
  });
  // 터치에서는 이름표를 눌러도 열린다
  tip.addEventListener('click', () => shown?.onClick());
  return (dt: number, t: number) => {
    active = pick();
    // 캐릭터가 다가가도 반응한다
    near = null;
    if (walker) {
      let best = 3.3;
      for (const s of spots) { const d = s.pos?.distanceTo(walker.pos) ?? Infinity; if (d < best) { best = d; near = s; } }
    }
    spots.forEach(s => s.update?.(t, dt, s === active || s === near));
    el.style.cursor = active ? 'pointer' : 'grab';
    shown = active ?? near;                    // 마우스가 우선, 없으면 캐릭터가 다가간 대상
    tip.classList.toggle('on', !!shown?.label);
    if (shown?.label) {
      shown.anchor.getWorldPosition(v);
      v.y += shown.tipY ?? 0;
      v.project(camera);
      tip.textContent = typeof shown.label === 'function' ? shown.label() : shown.label;
      tip.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
      tip.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
    }
  };
}
