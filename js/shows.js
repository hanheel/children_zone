// 구글 스프레드시트(웹에 게시한 CSV)에서 공연 일정을 읽어 온다
// 시트 첫 줄은 제목 줄: 날짜 | 시간 | 제목 | 장소 | 예매링크 | 굿즈링크
// 굿즈링크 열에서는 처음 나오는 주소 하나만 쓴다. 비어 있으면 굿즈 버튼이 나오지 않는다

const CACHE = 'clay-camp:shows';
const COLS = {
  date: ['날짜', 'date'], time: ['시간', 'time'], title: ['제목', '공연', 'title'],
  place: ['장소', 'place'], ticket: ['예매링크', '예매', '링크', 'ticket', 'link'], goods: ['굿즈링크', '굿즈', 'goods'],
};
const pad = n => String(n).padStart(2, '0');

/** 따옴표와 칸 안의 쉼표·줄바꿈을 처리하는 CSV 파서 */
function parseCsv(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.at(-1).push(cell); cell = ''; rows.push([]);
    } else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(Boolean));
}

/** '2026-12-21', '2026. 12. 21', '2026/12/21', '12/21'(올해) 를 'YYYY-MM-DD' 로. 읽을 수 없으면 null */
function toDate(raw) {
  const n = raw.match(/\d+/g)?.map(Number);
  if (!n) return null;
  let y, m, d;
  if (n.length >= 3 && n[0] > 999) [y, m, d] = n;
  else if (n.length === 2) [y, m, d] = [new Date().getFullYear(), ...n];
  else return null;
  const ok = m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
  return ok ? `${y}-${pad(m)}-${pad(d)}` : null;
}

const toUrl = v => (/^https?:\/\//i.test(v) ? v : '');

/** '19:00', '19:00:00', '7:00 PM', '오후 7:00' 을 '19:00' 으로. 읽을 수 없으면 적힌 그대로 */
function toTime(raw) {
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m) return raw;
  let h = Number(m[1]);
  if (/pm|오후/i.test(raw) && h < 12) h += 12;
  if (/am|오전/i.test(raw) && h === 12) h = 0;
  return `${pad(h)}:${m[2]}`;
}

export function parseSheet(text) {
  const [head, ...rows] = parseCsv(text);
  if (!head) return { shows: [], goods: '' };
  const idx = Object.fromEntries(Object.entries(COLS).map(([k, names]) => [k, head.findIndex(h => names.includes(h.replace(/\s/g, '').toLowerCase()))]));
  const get = (r, k) => (idx[k] >= 0 ? r[idx[k]] ?? '' : '');
  const shows = [];
  let goods = '';
  for (const r of rows) {
    goods ||= toUrl(get(r, 'goods'));
    const date = toDate(get(r, 'date')), title = get(r, 'title');
    if (!date || !title) continue;                 // 날짜나 제목이 없는 줄은 건너뛴다
    shows.push({ date, title, time: toTime(get(r, 'time')), place: get(r, 'place'), ticket: toUrl(get(r, 'ticket')) });
  }
  return { shows, goods };
}

/** 시트를 읽는다. 실패하면 마지막으로 읽어 둔 내용을, 그것도 없으면 null 을 돌려준다 */
export async function loadShows(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`sheet ${res.status}`);
    const data = parseSheet(await res.text());
    try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch { /* 저장이 막힌 브라우저에서는 캐시 없이 쓴다 */ }
    return data;
  } catch (err) {
    console.warn('공연 일정 시트를 읽지 못했습니다', err);
    try { return JSON.parse(localStorage.getItem(CACHE)); } catch { return null; }
  }
}
