import { PAPER, LIMIT, sendLetter } from './letters.js';
import type { Letter } from './letters.js';
import { $ as find } from './dom.js';
import { track } from './analytics.js';

// 글쓰기 그루터기(색종이 더미와 연필)를 누르면 뜨는 글쓰기 창. 색종이에 쓰고 보내면 종이가 튤립(작가에게만이면 봉오리)으로 접혀 꽃밭으로 날아간다
// 접는 장면은 한 장의 종이를 조각(clip-path)으로 나눠, 실제 접는 선을 축으로 3D 회전시킨다
// 조각마다 각도에 맞춰 그늘을 칠하고, 들린 조각이 아래 종이에 드리우는 그림자와 바닥 그림자를 따로 그린다

type P2 = [number, number];
type P3 = [number, number, number];
type M3 = [number, number, number, number, number, number, number, number, number];

const WHITE = '#fbf8f1';
const LIGHT: P3 = (() => { const v: P3 = [-0.3, -0.45, 0.84]; const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; })();
const SHADOW_DIR: P2 = [0.22, 0.38];   // 높이 1당 그림자가 밀리는 정도(오른쪽 아래)

/** 축 u(단위 벡터)를 중심으로 a 만큼 도는 회전 행렬. 좌표는 CSS 기준(x 오른쪽, y 아래, z 화면 앞) */
function rot(u: P3, a: number): M3 {
  const [x, y, z] = u, c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return [c + x * x * k, x * y * k - z * s, x * z * k + y * s,
    y * x * k + z * s, c + y * y * k, y * z * k - x * s,
    z * x * k - y * s, z * y * k + x * s, c + z * z * k];
}
const mul = (m: M3, [x, y, z]: P3): P3 => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const css3d = (m: M3) => `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,0,0,0,1)`;
const clip = (poly: P2[]) => `polygon(${poly.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
const pts = (poly: P2[]) => poly.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** 점 p를 o를 지나는 방향 d의 직선에 대해 뒤집은 점 */
function mirror(p: P2, o: P2, d: P2): P2 {
  const l = Math.hypot(d[0], d[1]), ux = d[0] / l, uy = d[1] / l;
  const vx = p[0] - o[0], vy = p[1] - o[1], k = vx * ux + vy * uy;
  return [o[0] + 2 * k * ux - vx, o[1] + 2 * k * uy - vy];
}

/** 접히는 종이 조각 하나 */
interface Piece {
  el: HTMLElement;
  shade: HTMLElement;
  poly: P2[];
  /** 접는 축이 지나는 점과 방향. 없으면 움직이지 않는 조각 */
  o?: P2;
  u?: P3;
  /** 앞으로(화면 쪽으로) 들리도록 정한 회전 방향 */
  sign?: number;
  front: string;
  back: string;
  angle: number;
  /** 지금 화면에 놓인 꼭짓점(바닥 그림자 계산용) */
  cur: P2[];
}

// 이름을 비워 두면 쓰는 별명: '작은소리의 파랑새' 처럼 소리·풍경 하나와 작은 동물 하나
const NICK_A = ['작은소리', '콧노래', '휘파람', '별빛', '달빛', '노을', '새벽녘', '바람결', '봄비', '첫눈', '꽃잎', '솜사탕', '모닥불', '여름밤', '기타줄', '무지개'];
const NICK_B = ['파랑새', '다람쥐', '고슴도치', '아기곰', '토끼', '펭귄', '수달', '너구리', '참새', '고래', '여우', '오리', '강아지', '고양이', '햄스터', '부엉이'];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)] ?? a[0];
const nickname = () => `${pick(NICK_A)}의 ${pick(NICK_B)}`;
// 남길 말 칸에 흐리게 보이는 예시. 창을 열 때마다 하나 고른다
const HINTS = ['어린이보호구역에게 전하고 싶은 말', '오늘 들은 노래 이야기를 들려주세요', '가장 좋아하는 노래와 그 이유', '다음 공연에 바라는 것', '노래가 곁에 있었던 순간'];

const SEND = { open: '접어서 꽂기', secret: '접어서 작가에게 보내기' };

export interface GuestbookOpts {
  /** 접힌 꽃이 날아갈 화면 좌표와 크기(px). 날아가는 동안 매 프레임 묻는다 */
  target: (letter: Letter) => { x: number; y: number; size: number } | null;
  /** 접기가 끝나 날아가기 직전(장면을 다시 그리기 시작할 때) */
  onFly: (letter: Letter) => void;
  /** 꽃밭에 닿았을 때 */
  onLand: (letter: Letter) => void;
  onOpen?: () => void;
}

export function createGuestbook({ target, onFly, onLand, onOpen }: GuestbookOpts) {
  const root = document.createElement('div');
  root.id = 'gb';
  root.innerHTML = `
    <form class="gb-box" role="dialog" aria-modal="true" aria-label="방명록 쓰기" autocomplete="off" novalidate>
      <button class="gb-close" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="gb-top">
          <div class="gb-colors" role="radiogroup" aria-label="색종이 고르기">
            ${PAPER.map((p, i) => `<button type="button" role="radio" aria-label="${p.label}" aria-checked="${i === 0}" data-i="${i}" style="--c:${p.hex}"></button>`).join('')}
          </div>
      </div>
      <div class="gb-stage">
        <div class="gb-sheet">
          <label class="gb-l" for="gb-name">이름</label>
          <input id="gb-name" maxlength="${LIMIT.name}" enterkeyhint="next">
          <label class="gb-l" for="gb-text">남길 말</label>
          <textarea id="gb-text" maxlength="${LIMIT.text}" ></textarea>
          <span class="gb-count">0 / ${LIMIT.text}</span>
          <span class="gb-seal" aria-hidden="true">♥</span>
        </div>
        <div class="gb-rig" hidden></div>
      </div>
      <div class="gb-controls">
        <label class="gb-secret"><input type="checkbox" id="gb-secret">작가에게만 보내기</label>
        <button class="gb-send" type="submit">${SEND.open}</button>
        <p class="gb-err" aria-live="polite"></p>
      </div>
    </form>`;
  document.body.appendChild(root);

  const $ = <T extends Element>(q: string, c: { new (): T; prototype: T }) => find(root, q, c);
  const form = $('.gb-box', HTMLFormElement), stage = $('.gb-stage', HTMLElement), sheet = $('.gb-sheet', HTMLElement), rig = $('.gb-rig', HTMLElement);
  const nameIn = $('#gb-name', HTMLInputElement), textIn = $('#gb-text', HTMLTextAreaElement), secretIn = $('#gb-secret', HTMLInputElement);
  const count = $('.gb-count', HTMLElement), err = $('.gb-err', HTMLElement), send = $('.gb-send', HTMLButtonElement), colors = $('.gb-colors', HTMLElement);
  let color = 0, open = false, busy = false, flying = false;

  const paint = () => {
    sheet.style.setProperty('--pc', PAPER[color]?.hex ?? WHITE);
    sheet.classList.toggle('sealed', secretIn.checked);
    send.textContent = secretIn.checked ? SEND.secret : SEND.open;
  };
  colors.addEventListener('click', e => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (!b) return;
    color = Number(b.dataset.i) || 0;
    colors.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    paint();
  });
  secretIn.addEventListener('change', paint);
  textIn.addEventListener('input', () => { count.textContent = `${textIn.value.length} / ${LIMIT.text}`; });
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); textIn.focus(); } });

  const close = () => {
    if (busy) return;
    open = false;
    root.classList.remove('on');
  };
  $('.gb-close', HTMLButtonElement).addEventListener('click', close);
  root.addEventListener('pointerdown', e => { if (e.target === root) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) close(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    // 이름은 골라 적는 것: 비워 두면 칸에 보이던 별명으로 보낸다
    const name = nameIn.value.trim() || nameIn.placeholder, text = textIn.value.trim();
    if (!text) { err.textContent = '남길 말을 적어 주세요'; textIn.focus(); return; }
    err.textContent = '';
    busy = true;
    (document.activeElement as HTMLElement | null)?.blur();
    const secret = secretIn.checked;
    send.disabled = true;
    send.textContent = '보내는 중…';
    let letter: Letter;
    try {
      letter = await sendLetter({ name, text, color, secret });
    } catch {
      err.textContent = '보내지 못했어요. 잠시 뒤에 다시 보내 주세요';
      busy = false;
      send.disabled = false;
      paint();
      return;
    }
    send.disabled = false;
    paint();
    track('guestbook_send', { secret, color: PAPER[color]?.label });
    await fold({ name, text, color, secret }, letter);
    // 꽃이 피는 동안 창이 먼저 사라지고, 다 사라진 뒤에 종이와 입력칸을 되돌린다(되돌린 종이가 번쩍 보이지 않게)
    open = false;
    root.classList.remove('on');
    setTimeout(() => {
      root.classList.remove('folding', 'flying');
      sheet.style.visibility = '';
      nameIn.value = textIn.value = '';
      nameIn.placeholder = nickname();
      secretIn.checked = false;
      count.textContent = `0 / ${LIMIT.text}`;
      paint();
      busy = false;
      flying = false;
    }, 320);
  });

  // ---- 접기 ----
  async function fold(d: { name: string; text: string; color: number; secret: boolean }, letter: Letter) {
    const hex = PAPER[d.color]?.hex ?? WHITE;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onFly(letter);
      onLand(letter);
      return;
    }
    root.classList.add('folding');
    const S = stage.clientWidth;
    rig.hidden = false;
    rig.innerHTML = `
      <svg class="gb-ground" viewBox="0 0 100 100" aria-hidden="true"><defs><filter id="gb-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g filter="url(#gb-blur)"></g></svg>
      <div class="gb-card"><div class="gb-face front"><b></b><p></p><i class="gb-shade"></i></div><div class="gb-face back"><i class="gb-shade"></i></div></div>
      <svg class="gb-cast" viewBox="0 0 100 100" aria-hidden="true"><defs><filter id="gb-blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter></defs><polygon filter="url(#gb-blur2)"/></svg>
      <svg class="gb-lines" viewBox="0 0 100 100" aria-hidden="true"><g class="crease"></g><g class="guide"><path class="gl"/><path class="ga"/></g></svg>
      <span class="gb-heart" aria-hidden="true">♥</span>`;
    rig.style.setProperty('--pc', hex);
    const card = find(rig, '.gb-card', HTMLElement);
    const front = card.querySelector('.front');
    const fb = front?.querySelector('b'), fp = front?.querySelector('p');
    if (fb) fb.textContent = d.name;
    if (fp) fp.textContent = d.text;
    const ground = find(rig, '.gb-ground g', SVGGElement);
    const castSvg = find(rig, '.gb-cast', SVGSVGElement), cast = find(castSvg, 'polygon', SVGPolygonElement);
    const crease = find(rig, '.crease', SVGGElement), guide = find(rig, '.guide', SVGGElement);
    const guideLine = find(guide, '.gl', SVGPathElement), guideArrow = find(guide, '.ga', SVGPathElement);
    const heart = find(rig, '.gb-heart', HTMLElement);
    sheet.style.visibility = 'hidden';

    const piece = (poly: P2[], frontCol: string, backCol: string, axis?: { o: P2; to: P2; tip: P2 }): Piece => {
      const el = document.createElement('div');
      el.className = 'gb-pc';
      el.style.clipPath = clip(poly);
      const shade = document.createElement('i');
      shade.className = 'gb-shade';
      el.appendChild(shade);
      el.style.backgroundColor = frontCol;
      const p: Piece = { el, shade, poly, front: frontCol, back: backCol, angle: 0, cur: poly };
      if (axis) {
        const dx = axis.to[0] - axis.o[0], dy = axis.to[1] - axis.o[1], l = Math.hypot(dx, dy);
        p.o = axis.o;
        p.u = [dx / l, dy / l, 0];
        // 회전 방향: 조각 끝이 화면 앞쪽(z+)으로 들리는 쪽
        const vx = axis.tip[0] - axis.o[0], vy = axis.tip[1] - axis.o[1];
        p.sign = (p.u[0] * vy - p.u[1] * vx) >= 0 ? 1 : -1;
        el.style.transformOrigin = `${axis.o[0]}% ${axis.o[1]}%`;
      }
      return p;
    };
    /** 조각을 a(0~π)만큼 접고 그늘·색을 맞춘다. 돌아간 꼭짓점(높이 포함)을 돌려준다 */
    const pose = (p: Piece, a: number): P3[] => {
      p.angle = a;
      if (!p.o || !p.u || !p.sign) { p.cur = p.poly; return p.poly.map(([x, y]) => [x, y, 0]); }
      const m = rot(p.u, a * p.sign), o = p.o;
      p.el.style.transform = css3d(m) + ` translateZ(${(Math.sin(a) * 0.4 + (a > 3 ? 0.3 : 0)).toFixed(2)}px)`;
      const n = mul(m, [0, 0, 1]), f = n[2] >= 0 ? 1 : -1;
      const b = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * f, b0 = LIGHT[2];
      p.shade.style.background = b < b0 ? `rgba(70,30,30,${((b0 - b) * 0.5).toFixed(3)})` : `rgba(255,255,255,${((b - b0) * 0.9).toFixed(3)})`;
      p.el.style.backgroundColor = f > 0 ? p.front : p.back;
      const v = p.poly.map(([x, y]): P3 => { const r = mul(m, [x - o[0], y - o[1], 0]); return [o[0] + r[0], o[1] + r[1], r[2]]; });
      p.cur = v.map(([x, y]): P2 => [x, y]);
      return v;
    };
    const shadowOf = (v: P3[], k = 1): P2[] => v.map(([x, y, z]) => [x + SHADOW_DIR[0] * z * k, y + SHADOW_DIR[1] * z * k]);
    /** 바닥 그림자: 조각마다 한 장씩 겹쳐 그려 오목한 틈(튤립 귀 사이)은 비워 둔다 */
    const setGround = (polys: P2[][], lift: number) => {
      const dx = 2.5 + lift * 4, dy = 4 + lift * 6;
      ground.innerHTML = polys.map(v => `<polygon points="${pts(v.map(([x, y]) => [x + dx, y + dy]))}"/>`).join('');
      ground.style.opacity = String(0.34 - lift * 0.12);
    };
    const addCrease = (a: P2, b: P2) => {
      crease.insertAdjacentHTML('beforeend', `<line class="cd" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><line class="cl" x1="${a[0] + 0.35}" y1="${a[1] + 0.35}" x2="${b[0] + 0.35}" y2="${b[1] + 0.35}"/>`);
    };
    /** 다음에 접을 선(점선)과 접는 방향 화살표를 보여 준다 */
    const showGuide = (a: P2, b: P2, tip: P2, to: P2) => {
      const ext = (p: P2, q: P2, k: number): P2 => [p[0] + (p[0] - q[0]) * k, p[1] + (p[1] - q[1]) * k];
      const [s, e] = [ext(a, b, 0.08), ext(b, a, 0.08)];
      guideLine.setAttribute('d', `M${s[0]} ${s[1]}L${e[0]} ${e[1]}`);
      const mx = (tip[0] + to[0]) / 2, my = (tip[1] + to[1]) / 2, cx = 50 + (mx - 50) * 0.2, cy = 50 + (my - 50) * 0.2;
      const from: P2 = [tip[0] + (to[0] - tip[0]) * 0.18, tip[1] + (to[1] - tip[1]) * 0.18], end: P2 = [tip[0] + (to[0] - tip[0]) * 0.82, tip[1] + (to[1] - tip[1]) * 0.82];
      const c: P2 = [mx + (mx - cx) * 0.55, my + (my - cy) * 0.55];
      guideArrow.setAttribute('d', `M${from[0]} ${from[1]}Q${c[0]} ${c[1]} ${end[0]} ${end[1]}`);
      guide.style.opacity = '1';
    };
    const hideGuide = () => { guide.style.opacity = '0'; };

    // 1) 쓴 면이 안으로 가도록 종이를 뒤집으며 45도 돌려 마름모로 놓는다
    const SQ: P2[] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    await run(950, e => {
      const k = ease(e), phi = Math.PI * k, th = Math.PI / 4 * k, sc = 1 - (1 - Math.SQRT1_2) * k, lift = Math.sin(Math.PI * e) * 16;
      card.style.transform = `translateZ(${(lift * S / 100).toFixed(1)}px) rotate(${th}rad) rotateY(${phi}rad) scale(${sc})`;
      // 그늘: 뒤집히는 동안 옆으로 누운 면이 어두워진다
      const n: P3 = [Math.sin(phi) * Math.cos(th), Math.sin(phi) * Math.sin(th), Math.cos(phi)], f = n[2] >= 0 ? 1 : -1;
      const b = (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * f, sh = b < LIGHT[2] ? `rgba(70,30,30,${((LIGHT[2] - b) * 0.5).toFixed(3)})` : `rgba(255,255,255,${((b - LIGHT[2]) * 0.9).toFixed(3)})`;
      card.querySelectorAll<HTMLElement>('.gb-shade').forEach(s => { s.style.background = sh; });
      const v = SQ.map(([x, y]): P3 => {
        const cx = (x - 50) * sc, cy = (y - 50) * sc, rx = cx * Math.cos(phi), rz = -cx * Math.sin(phi) + lift;
        return [50 + rx * Math.cos(th) - cy * Math.sin(th), 50 + rx * Math.sin(th) + cy * Math.cos(th), rz];
      });
      setGround([shadowOf(v, 0.6)], lift / 16);
    });
    card.remove();

    // 2) 위쪽 꼭짓점을 아래 꼭짓점에 맞춰 반으로 접는다 (흰 면 → 색 면)
    const base = piece([[0, 50], [100, 50], [50, 100]], WHITE, WHITE);
    const top = piece([[0, 50], [50, 0], [100, 50]], WHITE, hex, { o: [50, 50], to: [100, 50], tip: [50, 0] });
    rig.insertBefore(base.el, castSvg);
    rig.insertBefore(top.el, find(rig, '.gb-lines', SVGSVGElement));
    pose(base, 0);
    pose(top, 0);
    setGround([[[0, 50], [50, 0], [100, 50], [50, 100]]], 0);
    showGuide([0, 50], [100, 50], [50, 4], [50, 92]);
    await run(380, () => {});
    hideGuide();
    await foldStep(top, [base], 850);

    // 3) 양쪽 모서리를 접는 선을 따라 위로 접어 올린다. 튤립은 끝이 바깥으로 벌어지고, 봉오리는 안으로 모인다
    const L = d.secret ? 25 : 38, R = 100 - L, B: P2 = [50, 100];
    const body = piece([[L, 50], [R, 50], B], hex, hex);
    const left = piece([[0, 50], [L, 50], B], hex, shadeOf(hex), { o: B, to: [L, 50], tip: [0, 50] });
    const right = piece([[100, 50], [R, 50], B], hex, shadeOf(hex), { o: B, to: [R, 50], tip: [100, 50] });
    base.el.remove();
    top.el.remove();
    [body, left, right].forEach(p => { rig.insertBefore(p.el, castSvg); pose(p, 0); });
    rig.insertBefore(castSvg, left.el);
    showGuide(B, [L, 50], [3, 51], mirror([3, 51], B, [L - 50, -50]));
    await run(320, () => {});
    hideGuide();
    await foldStep(left, [body], 700);
    addCrease(B, [L, 50]);
    rig.insertBefore(castSvg, right.el);
    showGuide(B, [R, 50], [97, 51], mirror([97, 51], B, [R - 50, -50]));
    await run(320, () => {});
    hideGuide();
    await foldStep(right, [body, left], 700);
    addCrease(B, [R, 50]);
    if (d.secret) { heart.classList.add('on'); await run(380, () => {}); }
    await run(260, () => {});

    // 4) 꽃밭으로 날아간다: 장면을 다시 그리기 시작하고, 화면에 보이는 꽃 자리로 작아지며 포물선을 그린다
    flying = true;
    root.classList.add('flying');
    onFly(letter);
    const box = rig.getBoundingClientRect(), cx0 = box.left + box.width / 2, cy0 = box.top + box.height / 2;
    await run(950, e => {
      const k = ease(e), tg = target(letter);
      if (!tg) return;
      const dx = (tg.x - cx0) * k, dy = (tg.y - cy0) * k - Math.sin(Math.PI * k) * 120, s = 1 + (tg.size / box.width - 1) * k;
      rig.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(4)}) rotate(${(-12 * Math.sin(Math.PI * k)).toFixed(1)}deg)`;
      rig.style.opacity = String(e > 0.9 ? (1 - e) * 10 : 1);
      ground.style.opacity = String(0.3 * (1 - k));
    });
    onLand(letter);
    rig.hidden = true;
    rig.innerHTML = '';
    rig.style.transform = rig.style.opacity = '';

    /** 접는 조각 하나를 0에서 π까지 접는다. 들린 조각의 그림자는 아래 조각 위에 떨어진다 */
    async function foldStep(p: Piece, under: Piece[], ms: number) {
      const flat = under.map(u => u.cur);
      await run(ms, e => {
        const a = Math.PI * ease(e), v = pose(p, a);
        const h = Math.sin(a);
        cast.setAttribute('points', pts(shadowOf(v)));
        cast.style.opacity = String((0.1 + h * 0.22) * (e < 0.98 ? 1 : 0.6));
        setGround([...flat, v.map(([x, y]): P2 => [x, y])], h * 0.15);
      });
      // 다 접히면 꾹 눌러 자국을 낸다
      await run(170, e => { rig.style.transform = `scale(${1 - Math.sin(Math.PI * e) * 0.015})`; });
      rig.style.transform = '';
      cast.setAttribute('points', pts(shadowOf(pose(p, Math.PI)).map(([x, y]): P2 => [x + 0.6, y + 0.9])));
      cast.style.opacity = '0.16';
    }
  }

  return {
    /** 글쓰기 그루터기를 눌렀을 때 */
    open() {
      if (!nameIn.value) nameIn.placeholder = nickname();
      if (!textIn.value) textIn.placeholder = pick(HINTS) ?? '';
      if (open) return;
      open = true;
      onOpen?.();
      track('guestbook_open');
      root.classList.add('on');
      paint();
      setTimeout(() => nameIn.focus({ preventScroll: true }), 350);
    },
    /** 화면을 덮고 있어 장면을 그릴 필요가 없는지(날아가는 동안은 그린다) */
    get covering() { return open && !flying; },
    get isOpen() { return open; },
  };
}

/** 접힌 안쪽 면: 같은 색을 조금 어둡게 */
function shadeOf(hex: string): string {
  const v = parseInt(hex.slice(1), 16), f = (x: number) => Math.round(x * 0.9);
  return `rgb(${f(v >> 16)},${f((v >> 8) & 255)},${f(v & 255)})`;
}

/** ms 동안 매 프레임 0~1 진행값으로 step 을 부른다 */
function run(ms: number, step: (e: number) => void): Promise<void> {
  return new Promise(res => {
    const t0 = performance.now();
    const f = (now: number) => {
      const e = clamp01((now - t0) / ms);
      step(e);
      if (e < 1) requestAnimationFrame(f); else res();
    };
    requestAnimationFrame(f);
  });
}
