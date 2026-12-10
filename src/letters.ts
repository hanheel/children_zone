import { GUESTBOOK_URL, GARDEN_CAPACITY } from './config.js';

// 방명록 글 저장소. GUESTBOOK_URL(구글 시트에 붙인 Apps Script 웹 앱)이 있으면 시트에, 없으면 이 브라우저(localStorage)에 쌓는다
// 두 방식 모두 같은 약속을 지킨다:
//  - list() 는 '작가에게만' 글의 이름과 내용을 빼고 날짜·색만 돌려준다 (작가는 시트에서 직접 읽는다)
//  - send() 는 글을 보내고, 화면에 꽂을 모양(작가에게만이면 역시 이름·내용 없이)을 돌려준다
// 서버 코드: apps-script/Code.gs

export interface Letter {
  id: string;
  /** 쓴 시각(ms) */
  at: number;
  /** PAPER 색 번호 */
  color: number;
  /** 작가에게만 보낸 글. 이름과 내용은 비어 있다 */
  secret: boolean;
  name: string;
  text: string;
}

export interface Draft { name: string; text: string; color: number; secret: boolean }

// 색종이 색
export const PAPER = [
  { label: '분홍', hex: '#ff9eb5' },
  { label: '노랑', hex: '#ffd84d' },
  { label: '하늘', hex: '#86c5ff' },
  { label: '연두', hex: '#a8e07a' },
  { label: '주황', hex: '#ff9f5e' },
  { label: '보라', hex: '#c0a4ff' },
] as const;

export const LIMIT = { name: 12, text: 80 };

/** 코드에 고정해 둔 첫 편지. 시트와 상관없이 늘 꽃밭 가운데에 피어 있고, 우편함 맨 앞에 있다. 75통 묶음에도 세지 않는다 */
export const PINNED: Letter = {
  id: 'pinned:0',
  at: Date.UTC(2026, 11, 10, 2, 48),   // 2026.12.10 11:48 (한국 시각)
  color: 0,
  secret: false,
  name: '0번째 팬',
  text: '청춘을 바쳐 노래하는 어린이보호구역에게. 그 노래 덕분에 우리의 계절이 조금 더 반짝였어요. 오래오래 곁에서 함께 부를게요.',
};
export const isPinned = (l: Letter) => l.id.startsWith('pinned:');

const KEY = 'clay-camp:letters';          // 로컬 저장(시트가 없을 때)
const CACHE = 'clay-camp:letters-cache';   // 시트에서 마지막으로 읽은 목록(시트를 못 읽을 때 대신 쓴다)

function readKey(key: string): Letter[] {
  try {
    const raw = localStorage.getItem(key);
    const rows: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows.filter(isLetter) : [];
  } catch { return []; }   // 저장이 막힌 브라우저
}
function writeKey(key: string, rows: Letter[]): void {
  try { localStorage.setItem(key, JSON.stringify(rows)); } catch { /* 저장이 막혀도 이번 화면에는 보인다 */ }
}

function isLetter(v: unknown): v is Letter {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.id === 'string' && typeof o.at === 'number' && typeof o.color === 'number' && typeof o.secret === 'boolean' && typeof o.name === 'string' && typeof o.text === 'string';
}

const byTime = (a: Letter, b: Letter) => a.at - b.at || a.id.localeCompare(b.id);

/** 꽂혀 있는 글 전부, 오래된 것부터 */
export async function listLetters(): Promise<Letter[]> {
  if (!GUESTBOOK_URL) return readKey(KEY).sort(byTime);
  try {
    const res = await fetch(GUESTBOOK_URL, { cache: 'no-store' });
    const body: unknown = await res.json();
    const rows = Array.isArray(body) ? body.filter(isLetter).sort(byTime) : null;
    if (!rows) throw new Error('bad response');
    writeKey(CACHE, rows);
    return rows;
  } catch {
    return readKey(CACHE).sort(byTime);
  }
}

/** 글을 남긴다. 작가에게만 보내는 글은 돌려받는 모양에 이름·내용이 없다. 시트에 보내지 못하면 오류를 낸다 */
export async function sendLetter(d: Draft): Promise<Letter> {
  const draft = {
    name: d.name.trim().slice(0, LIMIT.name),
    text: d.text.trim().slice(0, LIMIT.text),
    color: Math.max(0, Math.min(PAPER.length - 1, Math.round(d.color))),
    secret: d.secret,
  };
  if (GUESTBOOK_URL) {
    // text/plain 으로 보내야 브라우저가 사전 확인(preflight) 없이 바로 보낸다
    const res = await fetch(GUESTBOOK_URL, { method: 'POST', body: JSON.stringify(draft) });
    const body: unknown = await res.json();
    const letter = body && typeof body === 'object' ? (body as { letter?: unknown }).letter : null;
    if (!isLetter(letter)) throw new Error('send failed');
    writeKey(CACHE, [...readKey(CACHE), letter]);
    return letter;
  }
  // 로컬: 작가에게만 보내는 글은 이 브라우저에도 내용을 남기지 않는다
  const letter: Letter = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    color: draft.color,
    secret: draft.secret,
    name: draft.secret ? '' : draft.name,
    text: draft.secret ? '' : draft.text,
  };
  writeKey(KEY, [...readKey(KEY), letter]);
  return letter;
}

/** 작가 열쇠로 작가에게만 글까지 모두 받아 온다. 열쇠가 틀리면 'wrong', 잠시 막혔으면 'locked', 시트가 없으면 'offline' */
export async function openSecrets(key: string): Promise<Letter[] | 'wrong' | 'locked' | 'offline'> {
  if (!GUESTBOOK_URL) return 'offline';
  try {
    const res = await fetch(GUESTBOOK_URL, { method: 'POST', body: JSON.stringify({ action: 'open', key }) });
    const body: unknown = await res.json();
    const o = body && typeof body === 'object' ? body as { letters?: unknown; error?: unknown } : {};
    if (o.error === 'locked') return 'locked';
    if (!Array.isArray(o.letters)) return 'wrong';
    return o.letters.filter(isLetter);
  } catch { return 'offline'; }
}

/** 꽃밭 단위로 나눈다: 앞에서부터 GARDEN_CAPACITY 개씩 가득 찬 묶음은 나무가 되고, 남은 글이 지금 꽃밭이다 */
export function splitBatches(all: Letter[]): { trees: Letter[][]; field: Letter[] } {
  const sorted = [...all].sort(byTime), trees: Letter[][] = [];
  let i = 0;
  for (; i + GARDEN_CAPACITY <= sorted.length; i += GARDEN_CAPACITY) trees.push(sorted.slice(i, i + GARDEN_CAPACITY));
  return { trees, field: sorted.slice(i) };
}
