/**
 * 탐구 포스터 제출 받기 + 교사용 갤러리 읽기 (Apps Script)
 *
 * 처음 설치
 * 1. 새 구글 시트를 만든다 (예: '자유학기 탐구 포스터 제출').
 * 2. 확장 프로그램 → Apps Script → 기본 코드를 모두 지우고 이 코드를 붙여 넣은 뒤 저장한다.
 * 3. 위쪽 함수 목록에서 '교사키_보기'를 골라 실행한다 → 권한 승인 → 실행 로그에 나온 교사 키를 적어 둔다.
 * 4. 배포 → 새 배포 → 유형 선택(톱니) → 웹 앱
 *    - 실행 계정: 나
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 *    → 배포 → 웹 앱 URL을 poster-config.js의 따옴표 안에 붙여 넣는다.
 *
 * 이미 배포한 코드를 이 코드로 바꿀 때 (주소가 바뀌지 않게)
 * - 코드를 바꿔 저장 → '교사키_보기' 실행 → 배포 → 배포 관리 → 연필(수정) → 버전: 새 버전 → 배포.
 *   '새 배포'를 누르면 주소가 바뀌므로 poster-config.js도 고쳐야 한다.
 *
 * 결과
 * - 학생 제출: 이 시트의 '제출' 탭에 한 줄씩 쌓이고(첫 제출 때 머리글 자동 생성),
 *   포스터 이미지는 내 드라이브 '탐구 포스터 제출' 폴더에 '1반_3모둠_1224_143015.jpg' 형식으로 저장된다.
 * - 교사 갤러리(gallery.html): 교사 키가 맞을 때만 제출 목록과 이 폴더 안의 포스터 이미지를 돌려준다.
 *   교사 키는 코드가 아니라 스크립트 속성에 저장되므로, 이 파일을 공개 저장소에 올려도 키는 드러나지 않는다.
 * - 다시 제출하면 새 줄이 하나 더 생긴다. 시험 제출은 반을 '99'로 하고 확인 뒤 줄을 지운다.
 */

const SHEET_NAME = '제출';
const FOLDER_NAME = '탐구 포스터 제출';
const FIELDS = [
  ['ban', '반'], ['group', '모둠'], ['kit', 'KIT'],
  ['m', '측정'], ['r', '기록'], ['a', '분석'],
  ['title', '포스터 제목'], ['q', '탐구 질문'], ['h', '예상'], ['why', '예상한 까닭'],
  ['iv', '바꾼 것'], ['dv', '잰 것'], ['cv', '같게 한 것'], ['method', '측정 방법'],
  ['variable', '그래프 값'], ['table', '결과 표'],
  ['concl', '결론'], ['evid', '근거'], ['err', '믿을 수 있을까']
];

/** 교사 키를 만들거나(처음 한 번) 이미 있는 키를 실행 로그에 보여 준다. */
function 교사키_보기() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('TEACHER_KEY');
  if (!key) {
    const u = Utilities.getUuid().replace(/-/g, '');
    key = [u.slice(0, 4), u.slice(4, 8), u.slice(8, 12), u.slice(12, 16)].join('-');
    props.setProperty('TEACHER_KEY', key);
  }
  folder_();
  Logger.log('교사 키: ' + key);
}

/** 키가 새어 나갔다고 생각되면 실행한다. 새 키를 만들고 로그에 보여 준다. */
function 교사키_새로만들기() {
  PropertiesService.getScriptProperties().deleteProperty('TEACHER_KEY');
  교사키_보기();
}

function doGet() {
  return ContentService.createTextOutput('탐구 포스터 제출 주소가 작동 중입니다.');
}

function doPost(e) {
  let d;
  try {
    d = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: '보낸 내용을 읽지 못했습니다' });
  }
  if (d.action === 'list' || d.action === 'img') {
    if (!keyOk_(d.key)) return json_({ ok: false, error: 'key' });
    try {
      return json_(d.action === 'list'
        ? { ok: true, items: list_() }
        : { ok: true, data: readImg_(String(d.id || '')) });
    } catch (err) {
      return json_({ ok: false, error: String(err) });
    }
  }
  return submit_(d);
}

function submit_(d) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const now = new Date();
    let link = '';
    const img = String(d.image || '');
    if (img.indexOf('data:image/jpeg;base64,') === 0) {
      const bytes = Utilities.base64Decode(img.slice(img.indexOf(',') + 1));
      const name = clean_(d.ban) + '반_' + clean_(d.group) + '모둠_' +
        Utilities.formatDate(now, 'Asia/Seoul', 'MMdd_HHmmss') + '.jpg';
      link = folder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', name)).getUrl();
    }
    const row = [now].concat(FIELDS.map(function (f) { return cell_(d[f[0]]); })).concat([link]);
    sheet_().appendRow(row);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- 교사 갤러리용 읽기 ---------- */

function keyOk_(k) {
  const s = PropertiesService.getScriptProperties().getProperty('TEACHER_KEY');
  return !!s && typeof k === 'string' && k.trim() === s;
}

function list_() {
  const sh = sheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  const width = FIELDS.length + 2;
  const rows = sh.getRange(2, 1, n - 1, width).getDisplayValues();
  const times = sh.getRange(2, 1, n - 1, 1).getValues();
  return rows.map(function (r, i) {
    const o = { row: i + 2 };
    const t = times[i][0];
    o.time = t instanceof Date ? t.toISOString() : String(t);
    FIELDS.forEach(function (f, j) { o[f[0]] = r[j + 1]; });
    const m = String(r[width - 1]).match(/\/d\/([-\w]{20,})/);
    o.fileId = m ? m[1] : '';
    return o;
  });
}

// 포스터 폴더 안에 있는 파일만 돌려준다(교사 드라이브의 다른 파일은 읽지 않음).
function readImg_(id) {
  if (!/^[-\w]{20,}$/.test(id)) throw new Error('잘못된 파일');
  const f = DriveApp.getFileById(id);
  const folderId = folder_().getId();
  const ps = f.getParents();
  let inside = false;
  while (ps.hasNext()) { if (ps.next().getId() === folderId) { inside = true; break; } }
  if (!inside) throw new Error('포스터 폴더 밖의 파일입니다');
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(f.getBlob().getBytes());
}

/* ---------- 공통 ---------- */

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    const head = ['제출 시각'].concat(FIELDS.map(function (f) { return f[1]; })).concat(['포스터 이미지']);
    sh.appendRow(head);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  }
  return sh;
}

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

// 학생이 쓴 글이 수식(=, +, -, @로 시작)으로 바뀌지 않게 막고 길이를 제한한다.
function cell_(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).slice(0, 3000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function clean_(v) {
  return String(v || '0').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10) || '0';
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
