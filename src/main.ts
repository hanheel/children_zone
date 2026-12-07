import * as THREE from 'three';
import { createStage } from './stage.js';
import { loadAssets } from './assets.js';
import { buildWorld } from './world.js';
import { buildSpots, setupHover } from './spots.js';
import { setupDayNight } from './dayNight.js';
import { NOTICE } from './config.js';
import { createGirl } from './girl.js';
import { createFlag } from './flag.js';
import { createBubble } from './bubble.js';
import { createJoystick } from './joystick.js';
import { createCalendar } from './calendar.js';
import { loadShows } from './shows.js';
import { SHEET_CSV_URL } from './config.js';
import { $ } from './dom.js';
import { track } from './analytics.js';

const { renderer, scene, camera, controls, lights } = createStage();
const A = await loadAssets();

// 섬 전체를 한 그룹에 담아 둥둥 띄운다
const world = new THREE.Group();
scene.add(world);
const camp = buildWorld(world, A);
const spots = buildSpots(world, A);
const flag = await createFlag(world, { x: -4.7, z: 2.2, ry: 0.3, lean: -0.2 });   // 빈 의자 옆
camp.obstacles.push({ x: -4.7, z: 2.2, r: 0.5 });
const girl = createGirl(world, A.girl, { camera, seats: camp.seats, obstacles: [...camp.obstacles, ...spots.flatMap(s => (s.pos ? [{ x: s.pos.x, z: s.pos.y, r: 1.85 }] : []))] });
const dayNight = setupDayNight({ scene, renderer, lights, mobile: A.mobile });

spots.push({
  root: camp.hangingLantern, hit: camp.lanternHit, anchor: camp.hangingLantern, tipY: 0.6, pos: new THREE.Vector2(7.1, 2.4),
  label: () => (dayNight.night > 0.5 ? '랜턴 끄기' : '랜턴 켜기'),
  onClick: () => dayNight.toggle(),
});
// 두 아이를 누르면 머리 위에 음악 서비스 말풍선이 뜬다
const bubble = createBubble(camera);
const calendar = createCalendar();
const calendarSpot = spots.find(s => s.key === 'calendar');
if (calendarSpot) calendarSpot.onClick = () => calendar.open();
// 시트가 연결돼 있으면 화면을 먼저 띄운 뒤 일정을 받아 달력에 채운다
if (SHEET_CSV_URL) loadShows(SHEET_CSV_URL).then(data => { if (data) calendar.setShows(data.shows); });
// 지붕 위 인형을 누르면 발매 소식 말풍선이 뜬다
const notice = bubble.addNote(camp.flower.head, 1.7, NOTICE);
spots.push({ hit: camp.flower.hit, anchor: camp.flower.head, onClick: notice.toggle });
spots.push(
  { hit: camp.boy.hit, anchor: camp.boy.head, pos: camp.boy.pos, onClick: () => bubble.toggle(camp.boy.head, 1.75) },
  { hit: girl.hit, anchor: girl.head, onClick: () => bubble.toggle(girl.head, 1.65) },
);
if (matchMedia('(pointer: coarse)').matches) {
  document.body.classList.add('touch');
  createJoystick((x, y) => girl.setStick(x, y));
}
bubble.addHint(girl.head, 1.65);
$(document, '#toggle', HTMLButtonElement).addEventListener('click', () => dayNight.toggle());
$(document, '#github', HTMLAnchorElement).addEventListener('click', () => track('outbound_click', { target: 'GitHub', place: 'corner' }));
const updateHover = setupHover({ renderer, camera, spots, tip: $(document, '#tip', HTMLElement), walker: girl, onMiss: () => { bubble.close(); notice.close(); } });
$(document, '#loading', HTMLElement).classList.add('done');

const clock = new THREE.Clock();
// 달력이 화면을 덮는 동안에는 장면을 그리지 않아 달력 애니메이션에 GPU를 내준다
// 화면 크기가 바뀌면 캔버스가 지워지므로 그때만 한 장 다시 그린다
let t = 0, stale = false;
addEventListener('resize', () => { stale = true; });
addEventListener('orientationchange', () => setTimeout(() => { stale = true; }, 400));
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (calendar.isOpen && !stale) return;
  stale = false;
  t += dt;   // 쉬는 동안 시간이 흐르지 않아야 다시 그릴 때 섬이 튀지 않는다
  world.position.y = Math.sin(t * 0.7) * 0.3;
  world.rotation.z = Math.sin(t * 0.5) * 0.006;
  // 말풍선·이름표가 이번 프레임의 카메라 기준으로 놓이도록 카메라를 먼저 움직인다
  controls.update();
  camera.updateMatrixWorld();
  dayNight.update(dt, t);
  camp.update(t, dayNight.night);
  girl.update(dt, t, dayNight.night);
  flag.update(t);
  updateHover(dt, t);
  bubble.update();
  renderer.render(scene, camera);
});
// 화면 확인 스크립트(shot.mjs 등)가 장면을 조작할 때 쓰는 손잡이
Object.assign(window, { __camp: { dayNight, camera, controls, spots, girl, bubble, camp, renderer, scene, calendar } });
