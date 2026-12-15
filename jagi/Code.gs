/**
 * 2학기 과학 자기평가 — Apps Script 서버
 * 중학교 과학 1학년 · 2022 개정 교육과정
 *
 * 설치
 *  1. 새 구글 스프레드시트 → 확장 프로그램 → Apps Script → 이 코드 전체를 붙여 넣고 저장
 *  2. 위쪽 함수 목록에서 setup 을 고르고 [실행] → 권한 허용 (시트 2개가 만들어집니다)
 *  3. 배포 → 새 배포 → 유형: 웹 앱 / 실행 사용자: 나 / 액세스 권한: 모든 사용자 → 배포
 *  4. 웹 앱 URL(…/exec)을 jagi/config.js 의 SCRIPT_URL 에 넣기
 *
 * 시트
 *  응답     : 학번당 한 줄. 다시 제출하면 같은 줄을 덮어쓰고 제출 횟수가 올라갑니다.
 *  제출기록 : 모든 제출을 시간순으로 남깁니다(덮어쓰기 전 내용 확인용).
 *
 * 설문 문항을 바꾸어도 이 코드는 고칠 필요가 없습니다. 새 항목은 응답 시트 오른쪽에 열로 추가됩니다.
 */

var SURVEY_ID  = 'jagi2026-2';
var SHEET_MAIN = '응답';
var SHEET_LOG  = '제출기록';
var FIXED      = ['학번', '이름', '최종 제출', '제출 횟수'];
var TZ         = 'Asia/Seoul';

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  sheet_(ss, SHEET_MAIN, FIXED);
  sheet_(ss, SHEET_LOG, ['제출 시각', '학번', '이름', '응답(JSON)']);
}

function doGet() {
  return out_({ ok: true, survey: SURVEY_ID });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); }
  catch (err) { return out_({ ok: false, message: '제출이 몰리고 있어요. 잠시 뒤 다시 눌러 주세요.' }); }

  try {
    var b = JSON.parse(e.postData.contents);
    if (b.action !== 'submit' || b.survey !== SURVEY_ID) {
      return out_({ ok: false, message: '요청 형식이 올바르지 않습니다.' });
    }
    var sid  = String(b.sid || '').trim();
    var name = String(b.name || '').replace(/\s+/g, '').slice(0, 20);
    if (!/^(1\d{4}|99999)$/.test(sid) || !name) {
      return out_({ ok: false, message: '학번과 이름을 확인하세요.' });
    }
    var fields = Array.isArray(b.fields) ? b.fields.slice(0, 100) : [];

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = sheet_(ss, SHEET_MAIN, FIXED);
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];

    // 새 항목은 열을 추가
    fields.forEach(function (f) {
      var lb = clean_(f.label, 80);
      if (lb && head.indexOf(lb) < 0) {
        head.push(lb);
        sh.getRange(1, head.length).setValue(lb).setFontWeight('bold');
      }
    });

    // 같은 학번 줄 찾기
    var last = sh.getLastRow(), row = -1, count = 0;
    if (last > 1) {
      var ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
      for (var i = 0; i < ids.length; i++) {
        if (ids[i][0] === sid) { row = i + 2; break; }
      }
    }
    if (row > 0) count = Number(sh.getRange(row, 4).getValue()) || 0;
    else row = last + 1;

    var now = new Date();
    var vals = [];
    for (var c = 0; c < head.length; c++) vals.push('');
    vals[0] = sid; vals[1] = name; vals[2] = now; vals[3] = count + 1;
    fields.forEach(function (f) {
      var idx = head.indexOf(clean_(f.label, 80));
      if (idx >= FIXED.length) vals[idx] = safe_(clean_(f.v, 3000));
    });

    sh.getRange(row, 1).setNumberFormat('@');
    sh.getRange(row, 3).setNumberFormat('yyyy. m. d. hh:mm');
    sh.getRange(row, 1, 1, vals.length).setValues([vals]);

    var log = sheet_(ss, SHEET_LOG, ['제출 시각', '학번', '이름', '응답(JSON)']);
    log.appendRow([now, "'" + sid, name, JSON.stringify(fields).slice(0, 45000)]);

    return out_({ ok: true, time: Utilities.formatDate(now, TZ, 'yyyy. M. d. HH:mm'), count: count + 1 });
  } catch (err) {
    return out_({ ok: false, message: '서버 오류: ' + err });
  } finally {
    lock.releaseLock();
  }
}

function sheet_(ss, name, header) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (name === SHEET_MAIN) { sh.setFrozenColumns(2); sh.getRange('A:A').setNumberFormat('@'); }
  }
  return sh;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

// 학생 입력이 수식으로 해석되지 않도록 막음
function safe_(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
