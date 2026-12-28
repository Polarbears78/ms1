# 자유학기 데이터 수집 탐구 · 탐구 포스터 (`/jayu/`)

Pico 2 W 측정 키트로 저장한 CSV를 학생이 태블릿에서 그래프로 그리고, 한 장짜리 탐구 포스터를 써서 제출합니다.

- 학생용(습도 탐구): https://polarbears78.github.io/ms1/jayu/poster.html
- 학생용(밝기 탐구): https://polarbears78.github.io/ms1/jayu/poster.html?t=light
- 교사용 갤러리: https://polarbears78.github.io/ms1/jayu/gallery.html (교사 키 필요)

## 파일

| 파일 | 용도 |
|---|---|
| `poster.html` | 학생 화면. ① CSV 그래프 → ② 포스터 쓰기 → ③ 확인·제출. `?t=light`를 붙이면 밝기 탐구용(평균 비교 막대그래프, 예시 문구)으로 열림 |
| `gallery.html` | 교사 화면. 주제·반별 최신 포스터, 크게 보기(발표 타이머·리모컨 넘기기), 결론 비교 표 |
| `poster-config.js` | Apps Script 웹 앱 주소 (`POSTER_SUBMIT_URL`). 비워 두면 학생은 이미지 저장만 가능 |
| `Code.gs` | 제출 저장(시트 + 드라이브 이미지)과 갤러리 읽기 서버 코드. 다른 단원 스크립트와 별도 |

## 서버 연결 순서

1. 새 구글 스프레드시트 → 확장 프로그램 → Apps Script → `Code.gs` 전체 붙여 넣기 → 저장
2. 함수 목록에서 `교사키_보기` 실행 → 권한 허용 → 실행 로그의 교사 키를 적어 둠
3. 배포 → 새 배포 → 웹 앱 (실행: 나 / 액세스: 모든 사용자) → URL을 `poster-config.js`에 붙여 넣기
4. 코드를 고친 뒤에는 배포 관리 → 수정 → 새 버전으로 배포 (주소 유지)

교사 키는 스크립트 속성에만 저장되므로 `Code.gs`를 이 저장소에 두어도 드러나지 않습니다.
