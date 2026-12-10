// 방명록 저장소 (구글 시트에 붙인 Apps Script 웹 앱)
// 배포: 확장 프로그램 > Apps Script 에 이 파일을 붙여넣고, 배포 > 새 배포 > 웹 앱
//       실행 계정: 나 / 액세스 권한: 모든 사용자 → 나온 주소를 src/config.ts 의 GUESTBOOK_URL 에 넣는다
//
// 시트 '방명록' 열: id | 시각 | 이름 | 남긴 말 | 색 | 작가에게만 | 숨김
//  - 작가에게만 글은 목록 응답에서 이름·내용을 뺀다(작가는 시트에서 직접 읽는다)
//  - 숨김 칸을 체크하면 그 글은 사이트에서 빠진다(1분 안에 반영. 나무 묶음도 그만큼 당겨진다)
//  - 작가 열쇠: 프로젝트 설정 > 스크립트 속성에 ARTIST_KEY 를 넣어 두면, 사이트에서 그 열쇠를 넣었을 때만
//    작가에게만 글의 이름·내용까지 돌려준다. 열쇠는 이 파일(공개 저장소)에 적지 않는다
//    틀린 열쇠가 10분 안에 10번 넘게 들어오면 10분 동안 모두 막는다

var SHEET = '방명록';
var HEAD = ['id', '시각', '이름', '남긴 말', '색', '작가에게만', '숨김'];
var LIMIT = { name: 12, text: 80, colors: 6 };

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
    // 체크박스는 글이 들어올 때 그 줄에만 넣는다(열 전체에 깔면 빈 줄로 쳐서 새 글이 1000번째 줄 뒤에 쌓인다)
  }
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// 화면에 보낼 모양: 작가에게만 글은 이름·내용 없이
function shape_(r) {
  var secret = r[5] === true;
  return {
    id: String(r[0]),
    at: new Date(r[1]).getTime(),
    name: secret ? '' : String(r[2]),
    text: secret ? '' : String(r[3]),
    color: Number(r[4]) || 0,
    secret: secret,
  };
}

// 시트 전체 줄. 매번 시트를 읽으면 느려서 1분 동안 캐시에 둔다(글이 들어오면 바로 지운다)
function rows_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('rows');
  if (hit) return JSON.parse(hit);
  var sh = sheet_();
  var n = sh.getLastRow() - 1;
  var rows = n < 1 ? [] : sh.getRange(2, 1, n, HEAD.length).getValues().filter(function (r) { return r[0] && r[6] !== true; })
    .map(function (r) { return [String(r[0]), new Date(r[1]).getTime(), String(r[2]), String(r[3]), Number(r[4]) || 0, r[5] === true]; });
  var text = JSON.stringify(rows);
  if (text.length < 90000) cache.put('rows', text, 60);
  return rows;
}

function doGet() {
  return json_(rows_().map(function (r) {
    return { id: r[0], at: r[1], name: r[5] ? '' : r[2], text: r[5] ? '' : r[3], color: r[4], secret: r[5] };
  }));
}

// 열쇠가 맞으면 작가에게만 글까지 모두
function open_(key) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= 10) return json_({ error: 'locked' });
  var real = PropertiesService.getScriptProperties().getProperty('ARTIST_KEY');
  if (!real || String(key || '') !== real) {
    cache.put('fails', String(fails + 1), 600);
    return json_({ error: 'wrong key' });
  }
  return json_({ letters: rows_().map(function (r) {
    return { id: r[0], at: r[1], name: r[2], text: r[3], color: r[4], secret: r[5] };
  }) });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad json' }); }
  if (d.action === 'open') return open_(d.key);
  var name = String(d.name || '').trim().slice(0, LIMIT.name);
  var text = String(d.text || '').trim().slice(0, LIMIT.text);
  var color = Math.max(0, Math.min(LIMIT.colors - 1, Math.round(Number(d.color) || 0)));
  var secret = d.secret === true;
  if (!name || !text) return json_({ error: 'empty' });
  // 수식으로 읽히지 않게 = + - @ 로 시작하면 앞에 ' 를 붙인다
  var safe = function (s) { return /^[=+\-@]/.test(s) ? "'" + s : s; };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_();
    var row = [Utilities.getUuid(), new Date(), safe(name), safe(text), color, secret, false];
    sh.appendRow(row);
    var last = sh.getLastRow();
    sh.getRange(last, 6, 1, 2).insertCheckboxes();
    if (secret) sh.getRange(last, 6).check();
    CacheService.getScriptCache().remove('rows');
    return json_({ letter: shape_(row) });
  } finally {
    lock.releaseLock();
  }
}
