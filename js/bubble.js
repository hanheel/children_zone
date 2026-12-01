import * as THREE from 'three';
import { MUSIC } from './config.js';

/** 캐릭터 머리 위에 뜨는 말풍선. 안의 동그란 아이콘을 누르면 해당 음악 서비스가 열린다 */
export function createBubble(camera) {
  const el = document.createElement('div');
  el.id = 'bubble';
  MUSIC.forEach((m, i) => {
    const a = document.createElement('a');
    a.href = encodeURI(m.url);
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = m.label;
    const img = document.createElement('img');
    img.src = m.icon;
    img.alt = m.label;
    if (m.color) { a.style.setProperty('--c', m.color); img.className = 'glyph'; }
    a.appendChild(img);
    a.style.setProperty('--i', i);
    el.appendChild(a);
  });
  document.body.appendChild(el);

  const v = new THREE.Vector3();
  let anchor = null, lift = 0;
  const close = () => { anchor = null; el.classList.remove('on'); };
  addEventListener('keydown', e => { if (e.code === 'Escape') close(); });

  return {
    close,
    /** 같은 캐릭터를 다시 누르면 닫힌다 */
    toggle(obj, y) {
      if (anchor === obj) return close();
      anchor = obj;
      lift = y;
      el.classList.remove('on');
      void el.offsetWidth;             // 다른 캐릭터로 옮길 때도 튀어나오는 움직임을 다시 재생
      el.classList.add('on');
    },
    update() {
      if (!anchor) return;
      anchor.getWorldPosition(v);
      v.y += lift;
      v.project(camera);
      const half = el.offsetWidth / 2 + 10;
      const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * innerWidth, half, innerWidth - half);
      el.style.left = `${x}px`;
      el.style.top = `${Math.max(el.offsetHeight + 16, (-v.y * 0.5 + 0.5) * innerHeight)}px`;
    },
  };
}
