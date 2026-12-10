import { track } from './analytics.js';
import * as THREE from 'three';
import { MUSIC } from './config.js';
import { $ } from './dom.js';

/** 캐릭터 머리 위에 뜨는 말풍선. 안의 동그란 아이콘을 누르면 해당 음악 서비스가 열린다 */
export type Bubble = ReturnType<typeof createBubble>;

export function createBubble(camera: THREE.Camera) {
  const el = document.createElement('div');
  el.id = 'bubble';
  MUSIC.forEach((m, i) => {
    const a = document.createElement('a');
    a.href = encodeURI(m.url);
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', () => track('outbound_click', { target: m.label, place: 'bubble' }));
    a.title = m.label;
    const img = document.createElement('img');
    img.src = m.icon;
    img.alt = m.label;
    if (m.app) img.className = 'app';
    a.appendChild(img);
    a.style.setProperty('--i', String(i));
    el.appendChild(a);
  });
  document.body.appendChild(el);

  const v = new THREE.Vector3();
  let anchor: THREE.Object3D | null = null, lift = 0;
  const tip = $(document, '#tip', HTMLElement);
  interface Floating { node: HTMLElement; obj: THREE.Object3D; y: number }
  const hints: (Floating & { done: boolean })[] = [], notes: (Floating & { on: boolean })[] = [];
  let letter: { node: HTMLElement; obj: THREE.Object3D | null; y: number } | null = null;                       // 눌러 보라는 작은 말풍선들
  // 크기는 프레임마다 재지 않고 기억해 둔다. 화면 크기가 바뀌거나 글꼴이 늦게 들어오면 다시 잰다
  const sizes = new Map<HTMLElement, { w: number; h: number }>();
  const forget = () => sizes.clear();
  addEventListener('resize', forget);
  document.fonts.addEventListener('loadingdone', forget);
  const place = (node: HTMLElement, obj: THREE.Object3D, y: number) => {
    obj.getWorldPosition(v);
    v.y += y;
    v.project(camera);
    let size = sizes.get(node);
    if (!size) {
      size = { w: node.offsetWidth, h: node.offsetHeight };
      sizes.set(node, size);
    }
    const half = size.w / 2 + 10, dpr = devicePixelRatio;
    const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * innerWidth, half, innerWidth - half);
    const top = Math.max(size.h + 16, (-v.y * 0.5 + 0.5) * innerHeight);
    // left·top 은 프레임마다 레이아웃을 다시 돌리므로 translate 로 옮긴다. 흐려지지 않게 기기 픽셀에 맞춘다
    node.style.translate = `${Math.round(x * dpr) / dpr}px ${Math.round(top * dpr) / dpr}px`;
  };
  const close = () => { anchor = null; el.classList.remove('on'); if (letter) letter.obj = null; };
  addEventListener('keydown', e => { if (e.code === 'Escape') close(); });

  return {
    close,
    /** 누르면 켜고 끄는 글 말풍선 */
    addNote(obj: THREE.Object3D, y: number, text: string) {
      const node = document.createElement('div');
      node.className = 'note';
      node.textContent = text;
      document.body.appendChild(node);
      const note = { node, obj, y, on: false };
      notes.push(note);
      return { toggle: () => { note.on = !note.on; }, close: () => { note.on = false; } };
    },
    /** 종이꽃 위에 뜨는 방명록 말풍선. 글은 textContent 로만 넣는다 */
    letter(obj: THREE.Object3D | null, y = 0, content?: { title: string; date: string; text: string; secret: boolean }) {
      if (!letter) {
        const node = document.createElement('div');
        node.className = 'note letter';
        node.innerHTML = '<b></b><small></small><p></p>';
        document.body.appendChild(node);
        letter = { node, obj: null, y: 0 };
      }
      const L = letter;
      if (!obj || !content || L.obj === obj) { L.obj = null; return; }
      const [t, d, p] = [...L.node.children];
      if (t) t.textContent = content.title;
      if (d) d.textContent = content.date;
      if (p) p.textContent = content.text;
      L.node.classList.toggle('secret', content.secret);
      L.obj = obj;
      L.y = y;
      sizes.delete(L.node);
      L.node.classList.remove('on');
      void L.node.offsetWidth;          // 다른 꽃으로 옮길 때도 튀어나오는 움직임을 다시 재생
    },
    /** 캐릭터 머리 위에 'Click me!' 를 띄운다. 그 캐릭터를 한 번 누르면 사라진다 */
    addHint(obj: THREE.Object3D, y: number) {
      const node = document.createElement('div');
      node.className = 'clickme';
      node.textContent = 'Click me!';
      document.body.appendChild(node);
      hints.push({ node, obj, y, done: false });
    },
    /** 같은 캐릭터를 다시 누르면 닫힌다 */
    toggle(obj: THREE.Object3D, y: number) {
      if (anchor === obj) return close();
      track('bubble_open');
      const hint = hints.find(h => h.obj === obj);
      if (hint) hint.done = true;
      anchor = obj;
      lift = y;
      el.classList.remove('on');
      void el.offsetWidth;             // 다른 캐릭터로 옮길 때도 튀어나오는 움직임을 다시 재생
      el.classList.add('on');
    },
    update() {
      for (const h of hints) {
        // 아이콘 말풍선이나 그루터기 이름표가 떠 있는 동안은 겹치지 않게 숨긴다
        const show = !h.done && !anchor && !tip.classList.contains('on');
        h.node.classList.toggle('on', show);
        if (show) place(h.node, h.obj, h.y);
      }
      for (const n of notes) {
        n.node.classList.toggle('on', n.on);
        if (n.on) place(n.node, n.obj, n.y);
      }
      if (anchor) place(el, anchor, lift);
      if (letter) {
        letter.node.classList.toggle('on', !!letter.obj);
        if (letter.obj) place(letter.node, letter.obj, letter.y);
      }
    },
  };
}
