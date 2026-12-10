import { PAPER, openSecrets, isPinned } from './letters.js';
import type { Letter } from './letters.js';
import { $ as find } from './dom.js';
import { track } from './analytics.js';

// 우편함을 누르면 뜨는 편지 모아 보기. 최근 글부터 한 쪽에 PER 장씩, 아래에 쪽 넘기기
const PER = 6;

// 작가에게만 보낸 편지: 글 자리에 흐릿하게 번진 손글씨 줄만 보이고, 하트 스티커로 봉해 둔다
const SEALED = `<span class="lb-blur" aria-hidden="true"><i></i><i></i><i></i></span><span class="lb-sticker" aria-hidden="true">♥</span>`;

const dateOf = (at: number) => { const d = new Date(at); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };

export function createLetterbox({ onOpen }: { onOpen?: () => void } = {}) {
  const root = document.createElement('div');
  root.id = 'lb';
  root.innerHTML = `
    <section class="lb-box" role="dialog" aria-modal="true" aria-labelledby="lb-h">
      <button class="lb-close" type="button" aria-label="닫기">×</button>
      <h2 id="lb-h"><span class="lb-t">우편함</span> <span class="lb-n"></span></h2>

      <ol class="lb-list"></ol>
      <p class="lb-empty" hidden>아직 꽂힌 꽃이 없어요.<br>색종이 그루터기를 눌러 첫 편지를 남겨 주세요.</p>
      <nav class="lb-pages" aria-label="쪽 넘기기"></nav>
    </section>
    <div class="lb-read" hidden>
      <article class="lb-paper" role="dialog" aria-modal="true" aria-label="편지 전문">
        <button class="lb-read-close" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        <p class="lb-paper-who"><b></b><small></small></p>
        <p class="lb-paper-text"></p>
      </article>
    </div>
    <div class="lb-keypop" hidden>
      <form class="lb-key" autocomplete="off" role="dialog" aria-label="가수 열쇠로 비밀 편지 열기">
        <p class="lb-key-t">비밀 편지 열기</p>
        <input type="password" id="lb-key" placeholder="가수 열쇠" aria-label="가수 열쇠" autocomplete="off">
        <span class="lb-key-msg" aria-live="polite"></span>
        <div class="lb-key-row"><button type="button" class="lb-key-cancel">닫기</button><button type="submit">열기</button></div>
      </form>
    </div>`;
  document.body.appendChild(root);
  const list = find(root, '.lb-list', HTMLOListElement), pages = find(root, '.lb-pages', HTMLElement);
  const n = find(root, '.lb-n', HTMLElement), empty = find(root, '.lb-empty', HTMLElement), title = find(root, '.lb-t', HTMLElement);
  let letters: Letter[] = [], page = 0, open = false;
  // 작가 열쇠로 연 비밀 편지(id → 이름·내용이 있는 글). 한 번 맞는 열쇠를 넣으면 이 기기에서는 다음부터 저절로 열린다
  const opened = new Map<string, Letter>();
  const KEY = 'clay-camp:artist-key';

  /** 작가 열쇠로 연 비밀 편지: 이름·내용을 보여 주고, 뜯긴 하트 스티커를 귀퉁이에 둔다 */
  const openedCard = (l: Letter, i: number) => {
    const li = document.createElement('li');
    li.className = 'lb-card opened';
    li.dataset.id = l.id;
    li.style.setProperty('--pc', PAPER[l.color]?.hex ?? '#fff');
    li.style.setProperty('--tilt', `${((page * PER + i) * 37 % 7 - 3) * 0.5}deg`);
    const head = document.createElement('p');
    head.className = 'lb-who';
    const b = document.createElement('b');
    b.textContent = l.name;
    const date = document.createElement('small');
    date.textContent = dateOf(l.at);
    head.append(b, date);
    const body = document.createElement('p');
    body.className = 'lb-text';
    body.textContent = l.text;
    const tag = document.createElement('span');
    tag.className = 'lb-sticker open';
    tag.setAttribute('aria-label', '가수에게만 보낸 편지');
    tag.textContent = '♥';
    li.append(head, body, tag);
    return li;
  };

  const render = () => {
    const total = Math.max(1, Math.ceil(letters.length / PER));
    page = Math.min(page, total - 1);
    n.textContent = `${letters.length}통`;
    empty.hidden = letters.length > 0;
    list.replaceChildren(...letters.slice(page * PER, page * PER + PER).map((l, i) => {
      const li = document.createElement('li');
      const full = l.secret ? opened.get(l.id) : undefined;
      if (full) return openedCard(full, i);
      li.className = `lb-card${l.secret ? ' secret' : ''}`;
      li.dataset.id = l.id;
      li.style.setProperty('--pc', PAPER[l.color]?.hex ?? '#fff');
      li.style.setProperty('--tilt', `${((page * PER + i) * 37 % 7 - 3) * 0.5}deg`);
      const head = document.createElement('p');
      head.className = 'lb-who';
      const b = document.createElement('b');
      b.textContent = l.secret ? '비밀 편지' : l.name;
      const date = document.createElement('small');
      date.textContent = dateOf(l.at);
      head.append(b, date);
      if (l.secret) li.setAttribute('aria-label', '가수에게만 보낸 편지');
      const body = document.createElement(l.secret ? 'div' : 'p');
      body.className = 'lb-text';
      if (l.secret) body.innerHTML = SEALED;
      else body.textContent = l.text;
      li.append(head, body);
      return li;
    }));
    // 쪽 넘기기: 이전 · 지금 쪽 / 전체 · 다음
    pages.hidden = total < 2;
    pages.innerHTML = `<button type="button" data-p="${page - 1}" aria-label="이전 쪽" ${page === 0 ? 'disabled' : ''}>‹</button>`
      + `<span aria-live="polite">${page + 1} / ${total}</span>`
      + `<button type="button" data-p="${page + 1}" aria-label="다음 쪽" ${page >= total - 1 ? 'disabled' : ''}>›</button>`;
  };
  pages.addEventListener('click', e => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (!b || b.disabled) return;
    page = Number(b.dataset.p) || 0;
    render();
  });

  // 작가 열쇠: 잠긴 비밀 편지를 누르면 열쇠 칸이 나온다
  // 작가 열쇠 창은 잠긴 비밀 편지를 눌렀을 때만 작은 팝업으로 뜬다
  const keyPop = find(root, '.lb-keypop', HTMLElement), keyForm = find(root, '.lb-key', HTMLFormElement);
  const keyIn = find(root, '#lb-key', HTMLInputElement), keyMsg = find(root, '.lb-key-msg', HTMLElement);
  const hideKey = () => { keyPop.hidden = true; keyIn.value = ''; keyMsg.textContent = ''; };
  // 편지를 누르면 크게 펼쳐 전문을 보여 준다
  const read = find(root, '.lb-read', HTMLElement), paper = find(root, '.lb-paper', HTMLElement);
  const hideRead = () => { read.hidden = true; };
  const showRead = (l: Letter) => {
    paper.style.setProperty('--pc', PAPER[l.color]?.hex ?? '#fff');
    const [who, text] = [find(paper, '.lb-paper-who', HTMLElement), find(paper, '.lb-paper-text', HTMLElement)];
    const [b, small] = [who.querySelector('b'), who.querySelector('small')];
    if (b) b.textContent = l.name;
    if (small) small.textContent = dateOf(l.at);
    text.textContent = l.text;
    read.hidden = false;
  };
  find(root, '.lb-read-close', HTMLButtonElement).addEventListener('click', hideRead);
  read.addEventListener('pointerdown', e => { if (e.target === read) hideRead(); });
  list.addEventListener('click', e => {
    const any = e.target instanceof Element ? e.target.closest<HTMLElement>('.lb-card') : null;
    if (any && !any.classList.contains('secret')) {
      const id = any.dataset.id ?? '';
      const l = opened.get(id) ?? letters.find(x => x.id === id);
      if (l) showRead(l);
      return;
    }
    const card = any;
    if (!card) return;
    keyPop.hidden = false;
    keyMsg.textContent = '';
    setTimeout(() => keyIn.focus({ preventScroll: true }), 50);
  });
  find(root, '.lb-key-cancel', HTMLButtonElement).addEventListener('click', hideKey);
  keyPop.addEventListener('pointerdown', e => { if (e.target === keyPop) hideKey(); });
  const openBtn = find(root, '.lb-key button[type="submit"]', HTMLButtonElement);
  const unlock = async (key: string, quiet = false) => {
    keyMsg.textContent = '';
    if (!quiet) { openBtn.disabled = true; openBtn.textContent = '여는 중…'; keyIn.disabled = true; }
    const res = await openSecrets(key);
    openBtn.disabled = false; openBtn.textContent = '열기'; keyIn.disabled = false;
    if (Array.isArray(res)) {
      res.filter(l => l.secret).forEach(l => opened.set(l.id, l));
      try { localStorage.setItem(KEY, key); } catch { /* 저장이 막혀도 이번에는 열린다 */ }
      hideKey();
      keyMsg.textContent = '';
      render();
      return;
    }
    if (quiet) { try { localStorage.removeItem(KEY); } catch { /* 무시 */ } }
    if (!quiet) keyIn.select();
    if (!quiet) keyMsg.textContent = res === 'locked' ? '잠시 뒤에 다시 해 주세요' : res === 'offline' ? '시트에 연결되어 있지 않아요' : '열쇠가 맞지 않아요';
  };
  keyForm.addEventListener('submit', e => { e.preventDefault(); if (keyIn.value && !openBtn.disabled) void unlock(keyIn.value); });

  const close = () => { open = false; root.classList.remove('on'); hideKey(); read.hidden = true; };
  find(root, '.lb-close', HTMLButtonElement).addEventListener('click', close);
  root.addEventListener('pointerdown', e => { if (e.target === root) close(); });
  addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') { if (!read.hidden) hideRead(); else if (!keyPop.hidden) hideKey(); else close(); }
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowLeft' && page > 0) { page--; render(); }
    if (e.key === 'ArrowRight' && (page + 1) * PER < letters.length) { page++; render(); }
  });

  return {
    /** 최근 글이 앞에 오도록 뒤집어 보여 준다 */
    open(all: Letter[], heading = '우편함') {
      title.textContent = heading;
      letters = [...all].sort((a, b) => Number(isPinned(b)) - Number(isPinned(a)) || b.at - a.at);   // 고정 편지가 맨 앞
      page = 0;
      render();
      open = true;
      onOpen?.();
      track('letterbox_open', { count: letters.length });
      root.classList.add('on');
      // 이 탭에서 이미 열쇠를 넣었으면 새로 들어온 비밀 편지도 바로 연다
      let saved = '';
      try { saved = localStorage.getItem(KEY) ?? ''; } catch { /* 무시 */ }
      if (saved && letters.some(l => l.secret && !opened.has(l.id))) void unlock(saved, true);
    },
    get isOpen() { return open; },
  };
}
