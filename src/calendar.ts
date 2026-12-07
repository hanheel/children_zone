import { SHOWS } from './config.js';
import { track } from './analytics.js';
import { $ as find } from './dom.js';
import type { Show } from './types.js';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

// 격자선은 크레용 필터 대신 좌표를 직접 흔들어 긋는다
// 필터를 걸면 크게보기로 격자 높이가 바뀌는 동안 프레임마다 필터를 다시 계산해 버벅인다
const jitter = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
/** a에서 b까지 손으로 그은 듯 조금씩 흔들리는 선. seed가 같으면 같은 모양이다 */
function wobbly(a: [number, number], b: [number, number], seed: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / 50));
  const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;   // 선에 수직인 방향
  const pts = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const k = i / n, off = jitter(seed * 31 + i) * 2.5;
    return [a[0] + (b[0] - a[0]) * k + nx * off, a[1] + (b[1] - a[1]) * k + ny * off];
  });
  // 점들을 꺾지 않고 부드럽게 잇는다: 각 점을 조절점으로, 점 사이 가운데를 지나는 곡선
  const f = (v: number) => v.toFixed(1);
  let d = '';
  pts.forEach(([x, y], i) => {
    const next = pts[i + 1];
    if (i === 0) d += `M${f(x)} ${f(y)}`;
    else if (next) d += `Q${f(x)} ${f(y)} ${f((x + next[0]) / 2)} ${f((y + next[1]) / 2)}`;
    else d += `L${f(x)} ${f(y)}`;
  });
  return `<path d="${d}"/>`;
}

// 크레용 질감: 선을 삐뚤빼뚤하게 밀고(displace), 군데군데 덜 칠해진 것처럼 구멍을 낸다(grain)
const DEFS = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="crayon" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="wob"/>
    <feDisplacementMap in="SourceGraphic" in2="wob" scale="5" result="moved"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="9" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 2.0" result="holes"/>
    <feComposite in="moved" in2="holes" operator="in"/>
  </filter>
</svg>`;

const SUN = `
<svg class="cal-sun" viewBox="0 0 120 120" aria-hidden="true">
  <g filter="url(#crayon)" fill="none" stroke-linecap="round">
    <g stroke="#f59a1b" stroke-width="7">
      <path d="M60 6v16M60 98v16M6 60h16M98 60h16M22 22l11 11M87 87l11 11M98 22 87 33M33 87 22 98"/>
    </g>
    <circle cx="60" cy="60" r="27" fill="#ffd43b" stroke="#f5a81b" stroke-width="5"/>
    <g stroke="#3a2f2c" stroke-width="4">
      <path d="M49 55v5M71 55v5M50 68q10 9 20 0"/>
    </g>
    <g fill="#ff8f7a" stroke="none"><circle cx="43" cy="66" r="5"/><circle cx="77" cy="66" r="5"/></g>
  </g>
</svg>`;

const MOON = `
<svg class="cal-moon" viewBox="0 0 120 120" aria-hidden="true">
  <g filter="url(#crayon)" stroke-linecap="round" stroke-linejoin="round">
    <path d="M78 18a44 44 0 1 0 24 68 36 36 0 0 1-24-68z" fill="#ffe27a" stroke="#f0b93a" stroke-width="5"/>
    <g fill="none" stroke="#3a2f2c" stroke-width="4"><path d="M50 58q5 5 10 0M54 74q6 4 11-1"/></g>
    <g fill="#ffd43b" stroke="#f0b93a" stroke-width="3">
      <path d="m100 30 3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>
      <path d="m22 92 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"/>
    </g>
  </g>
</svg>`;

// 공연 정보 줄 아이콘: 시계와 위치 핀
const CLOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></g></svg>`;
const PIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></g></svg>`;

// 버튼 아이콘: 손으로 그린 듯한 굵은 선의 입장권과 쇼핑백
const TICKET = `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5q0-2 2-2h20q2 0 2 2v3.2a2.6 2.6 0 0 0 0 5.1V22q0 2-2 2H6q-2 0-2-2v-3.2a2.6 2.6 0 0 0 0-5.1z"/><path d="M12.5 9.5v2M12.5 15v2M12.5 20.5v2"/><path d="m19.5 13 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="currentColor" stroke-width="1"/></g></svg>`;
const BAG = `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 11.5h19l1.6 14q.2 2-1.8 2H6.7q-2 0-1.8-2z"/><path d="M11.5 14.5V10a4.5 4.5 0 0 1 9 0v4.5"/><path d="M13 20.5q3 2.6 6 0"/></g></svg>`;

/** 스케치북에 크레용으로 그린 듯한 공연 일정 달력. 화면을 가득 채운다 */
export function createCalendar() {
  document.body.insertAdjacentHTML('beforeend', DEFS);
  const root = document.createElement('div');
  root.id = 'cal';
  root.innerHTML = `
    <div class="cal-book" role="dialog" aria-modal="true" aria-label="공연 일정">
      <div class="cal-rings" aria-hidden="true"></div>
      <button class="cal-close" type="button" aria-label="닫기">×</button>
      <div class="cal-page">
        ${SUN}${MOON}
        <div class="cal-head">
          <button class="cal-nav" data-step="-1" type="button" aria-label="이전 달">‹</button>
          <h2></h2>
          <button class="cal-nav" data-step="1" type="button" aria-label="다음 달">›</button>
        </div>
        <div class="cal-week">${DAYS.map(d => `<span>${d}</span>`).join('')}</div>
        <div class="cal-grid"></div>
        <section class="cal-next">
          <span class="cal-pn"></span>
          <button class="cal-pg prev" data-step="-1" type="button" aria-label="같은 날 이전 공연">‹</button>
          <button class="cal-pg next" data-step="1" type="button" aria-label="같은 날 다음 공연">›</button>
          <button class="cal-more" type="button" aria-expanded="false"><span>▲</span><em>크게보기</em></button>
          <div class="cal-stamp" aria-hidden="true"><span class="cal-sm"></span><b class="cal-sd"></b><span class="cal-sw"></span></div>
          <div class="cal-info">
            <p class="cal-label"><span class="cal-tag"></span><span class="cal-dday"></span></p>
            <p class="cal-what"></p>
            <p class="cal-meta"><span class="cal-time">${CLOCK}<span></span></span><span class="cal-where">${PIN}<span></span></span></p>
          </div>
          <div class="cal-links">
            <a class="cal-btn ticket" target="_blank" rel="noopener">${TICKET}예매하기</a>
            <a class="cal-btn goods" target="_blank" rel="noopener">${BAG}굿즈 구매</a>
          </div>
        </section>
      </div>
    </div>`;
  document.body.appendChild(root);

  const $ = (q: string) => find(root, q, HTMLElement);
  const $a = (q: string) => find(root, q, HTMLAnchorElement);
  const buttons = (q: string) => [...root.querySelectorAll(q)].filter((b): b is HTMLButtonElement => b instanceof HTMLButtonElement);
  const title = $('h2'), grid = $('.cal-grid');
  const now = new Date();
  const today = keyOf(now.getFullYear(), now.getMonth(), now.getDate());
  let shows: Show[] = SHOWS, year = now.getFullYear(), month = now.getMonth(), picked: string | null = null, idx = 0;   // picked: 고른 날짜, idx: 카드에서 보고 있는 순서

  const sorted = () => [...shows].sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
  /** 카드에서 넘겨 볼 공연들: 고른 날짜(없으면 오늘 이후 가장 가까운 공연 날짜)에 있는 공연을 시간 순으로 */
  const deck = () => {
    const day = picked ?? sorted().find(s => s.date >= today)?.date;
    return sorted().filter(s => s.date === day);
  };
  const current = () => deck()[idx] ?? null;

  function renderNext() {
    const list = deck();
    idx = Math.min(Math.max(idx, 0), Math.max(list.length - 1, 0));
    const s = list[idx] ?? null;
    grid.querySelectorAll<HTMLElement>('.cal-cell.show').forEach(c => c.classList.toggle('picked', c.dataset.date === picked));
    // 같은 날 공연이 여럿이면 카드 좌우 화살표로 넘기고, 제목 줄에 몇 번째인지 적는다
    $('.cal-next').classList.toggle('multi', list.length > 1);
    $('.cal-pn').textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : '';
    buttons('.cal-pg').forEach(b => { b.disabled = idx + Number(b.dataset.step) < 0 || idx + Number(b.dataset.step) >= list.length; });
    const next = $('.cal-next');
    next.classList.toggle('empty', !s);
    $('.cal-tag').textContent = picked ? '선택한 날 공연' : '가장 가까운 공연';
    if (!s) {
      $('.cal-what').textContent = '예정된 공연이 아직 없어요';
      $('.cal-dday').textContent = '';
    } else {
      const d = new Date(`${s.date}T00:00:00`);
      const left = Math.round((d.getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000);
      $('.cal-sm').textContent = `${d.getMonth() + 1}월`;
      $('.cal-sd').textContent = String(d.getDate());
      $('.cal-sw').textContent = `${DAYS[d.getDay()]}요일`;
      $('.cal-dday').textContent = left === 0 ? 'D-DAY' : left > 0 ? `D-${left}` : '지난 공연';
      $('.cal-what').textContent = s.title;
      $('.cal-time span').textContent = s.time ?? '';
      $('.cal-where span').textContent = s.place ?? '';
      $('.cal-time').hidden = !s.time;
      $('.cal-where').hidden = !s.place;
      $('.cal-meta').hidden = !s.time && !s.place;
    }
    const link = (el: HTMLAnchorElement, url: string | undefined) => { el.hidden = !url; if (url) el.href = url; else el.removeAttribute('href'); };
    link($a('.ticket'), s?.ticket);
    link($a('.goods'), s?.goods);
    $('.cal-links').hidden = !s?.ticket && !s?.goods;
  }

  function render() {
    title.textContent = `${year}년 ${month + 1}월`;
    const first = new Date(year, month, 1).getDay(), days = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil((first + days) / 7);
    const byDate = new Map<string, Show[]>();
    shows.forEach(s => byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]));

    // 칸 사이 줄은 SVG 한 장으로 긋는다. 달마다 흔들림이 조금씩 다르다
    const base = (year * 12 + month) * 20;
    let lines = '';
    for (let c = 1; c < 7; c++) lines += wobbly([c * 100, 6], [c * 100, rows * 100 - 6], base + c);
    for (let r = 0; r <= rows; r++) lines += wobbly([6, r * 100], [694, r * 100], base + 7 + r);
    grid.style.setProperty('--rows', String(rows));
    grid.innerHTML = `<svg class="cal-lines" viewBox="0 0 700 ${rows * 100}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>`;
    // 등장 애니메이션은 칸이 아니라 주 단위로 건다. 칸마다 걸면 합성 레이어가 칸 수만큼 생긴다
    let row: HTMLElement | undefined;
    for (let i = 0; i < rows * 7; i++) {
      if (i % 7 === 0) {
        row = document.createElement('div');
        row.className = 'cal-row';
        row.style.setProperty('--i', String(i / 7));
        grid.appendChild(row);
      }
      const d = i - first + 1;
      const isShow = d >= 1 && d <= days && byDate.has(keyOf(year, month, d));
      const cell = isShow ? document.createElement('button') : document.createElement('div');
      if (cell instanceof HTMLButtonElement) cell.type = 'button';
      cell.className = 'cal-cell';
      if (d >= 1 && d <= days) {
        const k = keyOf(year, month, d), list = byDate.get(k);
        if (k === today) cell.classList.add('today');
        if (i % 7 === 0) cell.classList.add('sun');
        const num = document.createElement('b');
        num.textContent = String(d);
        cell.appendChild(num);
        if (k === today) {
          const tag = document.createElement('em');
          tag.textContent = 'Today !';
          cell.appendChild(tag);
        }
        if (list) {
          cell.classList.add('show');
          const name = document.createElement('small');
          const byTime = [...list].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
          name.textContent = byTime[0]?.title ?? '';
          cell.appendChild(name);
          if (list.length > 1) {
            const more = document.createElement('i');
            more.className = 'cal-plus';
            more.textContent = `+${list.length - 1}`;
            cell.appendChild(more);
          }
          cell.dataset.date = k;
          // 누른 날짜의 공연을 아래에 보여 준다. 같은 날짜를 다시 누르면 가장 가까운 공연으로 돌아간다
          cell.addEventListener('click', () => {
            picked = picked === k ? null : k;
            idx = 0;
            renderNext();
          });
        }
      }
      row?.appendChild(cell);
    }
    renderNext();
  }

  // 닫을 때는 떨어지는 움직임이 끝난 뒤에 숨긴다
  // 좁은 화면에서는 달력을 줄이고 아래 공연 정보를 늘릴 수 있다
  const narrow = matchMedia('(max-width: 640px)');
  const page = $('.cal-page'), more = $('.cal-more');
  function setExpanded(on: boolean) {
    page.classList.toggle('expanded', on);
    more.setAttribute('aria-expanded', String(on));
    find(more, 'em', HTMLElement).textContent = on ? '작게보기' : '크게보기';
  }
  more.addEventListener('click', () => setExpanded(!page.classList.contains('expanded')));
  narrow.addEventListener('change', e => { if (!e.matches) setExpanded(false); });

  // 예매·굿즈 버튼 클릭은 홍보 효과의 핵심 지표라 공연 정보와 함께 남긴다
  buttons('.cal-pg').forEach(b => b.addEventListener('click', () => { idx += Number(b.dataset.step); renderNext(); }));

  $('.ticket').addEventListener('click', () => {
    const s = current();
    track('ticket_click', { show_date: s?.date, show_title: s?.title, picked: !!picked });
  });
  $('.goods').addEventListener('click', () => {
    const s = current();
    track('goods_click', { show_date: s?.date, show_title: s?.title });
  });

  const close = () => {
    if (!root.classList.contains('on') || root.classList.contains('out')) return;
    root.classList.add('out');
  };
  root.addEventListener('animationend', e => {
    if (e.target === root.firstElementChild && root.classList.contains('out')) root.classList.remove('on', 'out');
  });
  // 터치로 그루터기를 누르면 손을 뗀 직후 같은 자리에 클릭이 한 번 더 온다
  // 막 열린 달력이 그 클릭을 받아 크게보기·날짜 선택·닫기가 되지 않도록, 열린 직후의 클릭은 버린다
  let openedAt = 0;
  root.addEventListener('click', e => {
    if (performance.now() - openedAt < 450) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  root.addEventListener('click', e => { if (e.target === root) close(); });
  $('.cal-close').addEventListener('click', close);
  buttons('.cal-nav').forEach(b => b.addEventListener('click', () => {
    month += Number(b.dataset.step);
    if (month < 0) { month = 11; year--; }
    if (month > 11) { month = 0; year++; }
    render();
  }));
  addEventListener('keydown', e => { if (e.code === 'Escape') close(); });
  render();

  return {
    open() { track('calendar_open'); picked = null; idx = 0; setExpanded(false); renderNext(); root.classList.remove('out'); root.classList.add('on'); openedAt = performance.now(); },
    close,
    get isOpen() { return root.classList.contains('on'); },
    /** 일정을 바꿔 다시 그린다. goto: 'YYYY-MM' 이면 그 달로 이동 */
    setShows(next: Show[], goto?: string) {
      shows = next;
      picked = null;
      if (goto) {
        const [y, m] = goto.split('-').map(Number);
        if (y && m) { year = y; month = m - 1; }
      }
      render();
    },
  };
}
