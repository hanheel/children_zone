// 구글 스프레드시트(웹에 게시한 CSV)에서 공연 일정을 읽어 온다
// 시트 첫 줄은 제목 줄: 날짜 | 시간 | 제목 | 장소 | 예매링크 | 굿즈링크
// 예매링크·굿즈링크는 그 줄의 공연에만 붙는다. 비어 있으면 그 공연에서는 버튼이 나오지 않는다

import type { Show } from './types.js';

const CACHE = 'clay-camp:shows';
type Col = 'date' | 'time' | 'title' | 'place' | 'ticket' | 'goods';
const COLS: Record<Col, string[]> = {
  date: ['날짜', 'date'], time: ['시간', 'time'], title: ['제목', '공연', 'title'],
  place: ['장소', 'place'], ticket: ['예매링크', '예매', '링크', 'ticket', 'link'], goods: ['굿즈링크', '굿즈', 'goods'],
};
const pad = (n: number) => String(n).padStart(2, '0');

/** 따옴표와 칸 안의 쉼표·줄바꿈을 처리하는 CSV 파서 */
function parseCsv(text: string): string[][] {
  let row: string[] = [];
  const rows: string[][] = [row];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; row = []; rows.push(row);
    } else cell += c;
  }
  row.push(cell);
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(Boolean));
}

/** '2026-12-21', '2026. 12. 21', '2026/12/21', '12/21'(올해) 를 'YYYY-MM-DD' 로. 읽을 수 없으면 null */
function toDate(raw: string): string | null {
  const n = raw.match(/\d+/g)?.map(Number);
  if (!n) return null;
  let y: number, m: number, d: number;
  const [a, b, c] = n;
  if (n.length >= 3 && a !== undefined && b !== undefined && c !== undefined && a > 999) [y, m, d] = [a, b, c];
  else if (n.length === 2 && a !== undefined && b !== undefined) [y, m, d] = [new Date().getFullYear(), a, b];
  else return null;
  const ok = m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
  return ok ? `${y}-${pad(m)}-${pad(d)}` : null;
}

const toUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : '');

/** '19:00', '19:00:00', '7:00 PM', '오후 7:00' 을 '19:00' 으로. 읽을 수 없으면 적힌 그대로 */
function toTime(raw: string): string {
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m || m[2] === undefined) return raw;
  let h = Number(m[1]);
  if (/pm|오후/i.test(raw) && h < 12) h += 12;
  if (/am|오전/i.test(raw) && h === 12) h = 0;
  return `${pad(h)}:${m[2]}`;
}

export interface SheetData { shows: Show[] }

export function parseSheet(text: string): SheetData {
  const [head, ...rows] = parseCsv(text);
  if (!head) return { shows: [] };
  const find = (names: string[]) => head.findIndex(h => names.includes(h.replace(/\s/g, '').toLowerCase()));
  const idx: Record<Col, number> = { date: find(COLS.date), time: find(COLS.time), title: find(COLS.title), place: find(COLS.place), ticket: find(COLS.ticket), goods: find(COLS.goods) };
  const get = (r: string[], k: Col) => (idx[k] >= 0 ? r[idx[k]] ?? '' : '');
  const shows: Show[] = [];
  for (const r of rows) {
    const date = toDate(get(r, 'date'));
    if (!date) continue;                           // 날짜가 없거나 잘못된 줄은 건너뛴다
    const place = get(r, 'place');
    const title = get(r, 'title') || place || '공연';   // 제목이 비어 있으면 장소, 장소도 없으면 '공연'
    shows.push({ date, title, time: toTime(get(r, 'time')), place, ticket: toUrl(get(r, 'ticket')), goods: toUrl(get(r, 'goods')) });
  }
  return { shows };
}

/** 시트를 읽는다. 실패하면 마지막으로 읽어 둔 내용을, 그것도 없으면 null 을 돌려준다 */
export async function loadShows(url: string): Promise<SheetData | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`sheet ${res.status}`);
    const data = parseSheet(await res.text());
    try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch { /* 저장이 막힌 브라우저에서는 캐시 없이 쓴다 */ }
    return data;
  } catch (err) {
    console.warn('공연 일정 시트를 읽지 못했습니다', err);
    try {
      const saved = localStorage.getItem(CACHE);
      return saved ? parseCached(saved) : null;
    } catch { return null; }
  }
}

/** 캐시에 저장해 둔 값은 형태가 바뀌었을 수 있어 확인하고 쓴다 */
function parseCached(text: string): SheetData | null {
  const data: unknown = JSON.parse(text);
  if (typeof data !== 'object' || data === null || !('shows' in data) || !Array.isArray(data.shows)) return null;
  const str = (o: object, k: string) => (k in o && typeof (o as Record<string, unknown>)[k] === 'string' ? String((o as Record<string, unknown>)[k]) : '');
  const shows = data.shows.filter((o): o is object => typeof o === 'object' && o !== null)
    .map(o => ({ date: str(o, 'date'), title: str(o, 'title'), time: str(o, 'time'), place: str(o, 'place'), ticket: str(o, 'ticket'), goods: str(o, 'goods') }))
    .filter(s => s.date);
  return { shows };
}
