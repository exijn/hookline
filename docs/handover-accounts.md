Ready to merge with UI.7

# UI.6 인수인계

## UI.7에서 호출할 API

같은 주소에서 상대 경로로 호출하세요. POST는 `Content-Type: application/json`을 사용합니다. 브라우저가 보내는 `Origin`은 사이트 주소와 일치해야 합니다. 로그인한 상태의 확인과 WebSocket 연결은 브라우저가 보내는 쿠키로 처리합니다.

| 요청 | 본문 | 성공 응답 |
| --- | --- | --- |
| `POST /api/signup` | `{id, password}` | 201, `{ok:true,id}`. 로그인 쿠키 설정 |
| `POST /api/login` | `{id, password}` | 200, `{ok:true,id}`. 새 로그인 쿠키 설정 |
| `POST /api/logout` | `{}` | 200, `{ok:true}`. 현재 세션을 지우고 브라우저 쿠키 만료 |
| `GET /api/me` | 없음 | 200, `{ok:true,id}`. 로그인하지 않았으면 401 |

아이디는 영문자로 시작하는 영문자·숫자 4~12자입니다. 성공 응답의 아이디는 소문자입니다. 비밀번호는 8~64자입니다. 회원가입 성공과 로그인 성공 뒤에는 보관해 둔 초대 코드로 바로 입장할 수 있습니다.

| 상태 | `error` 값 | 화면 처리 |
| --- | --- | --- |
| 400 | `bad_id`, `bad_password` | 해당 입력란 아래에 형식 안내 |
| 400 | `bad_json` | 요청을 다시 보낼 수 있게 안내 |
| 401 | `login_required` | 로그인 화면 표시 |
| 401 | `invalid_credentials` | 아이디 또는 비밀번호가 맞지 않습니다. |
| 403 | `bad_origin` | 사이트 주소에서 다시 접속하도록 안내 |
| 409 | `id_taken` | 이미 쓰는 아이디 표시 |
| 413 | `body_too_large` | 요청 크기 오류 |
| 415 | `json_required` | 요청 형식 오류 |
| 429 | `signup_limit`, `login_limit`, `hash_busy` | 잠시 후 다시 시도하도록 안내 |
| 503 | `unavailable` | 지금은 온라인 대결을 할 수 없습니다. |
| 404, 405 | `not_found`, `method_not_allowed` | 지원하지 않는 요청 |

오류 JSON은 `{ok:false,error}` 형식이며 일부 오류에는 한국어 `message`가 함께 옵니다. 응답은 모두 `Cache-Control: no-store`입니다.

비밀번호는 가입, 로그인, 재설정에서 NFC로 정규화합니다. 로그인 실패 제한은 10분 동안 주소와 아이디 조합당 10회, 주소 전체에서 30회입니다. 성공한 로그인도 주소 전체의 실패 횟수는 지우지 않습니다. 서버는 비밀번호 해시 두 개를 동시에 계산하고, 대기열이 가득 차면 429로 응답합니다. SQLite 잠금은 경기의 입력 처리를 기다리게 하지 않고 최대 약 2초간 다시 시도합니다.

`/ws`는 같은 Origin과 유효한 세션을 요구합니다. 브라우저의 WebSocket 오류에서는 HTTP 상태를 읽을 수 없으므로, 연결 전에 `/api/me`로 상태를 확인하세요. 방 메시지의 `names`는 두 좌석의 아이디 배열이고 빈 좌석은 `null`입니다. 호스트는 상대가 들어오면 기존 `opponentJoined.name`을 받습니다. 같은 아이디로 양쪽 좌석을 쓰면 `same_account` 오류가 납니다. 기존 새로고침 복귀 정보는 로그인한 아이디와도 일치해야 합니다.

## 운영 반영 순서

1. UI.7의 로그인·가입·초대 복귀 경로와 함께 반영합니다. 기존 화면에는 계정 생성과 로그인 경로가 없어 이 서버만 활성화하면 운영 온라인 대전에 입장할 수 없습니다.
2. 운영 서비스가 실제로 쓰는 Node로 `/usr/bin/node -v`와 `/usr/bin/node -e "import('node:sqlite')"`를 실행합니다. 첫 실행 시 SQLite 모듈이 있으면 SQLite를 사용하고 없으면 JSON을 사용합니다. 기존 파일이 있으면 같은 저장 방식을 유지합니다.
3. 기존 Hookline 유닛을 백업하고 준비된 `deploy/hookline.service`의 상태 디렉터리 설정을 적용합니다. `sudo systemctl daemon-reload` 뒤 기존 절차로 Hookline만 배포하고 재시작합니다. `/var/lib/hookline`의 소유자와 모드 0700을 확인합니다. 릴리스 교체나 롤백에서 이 폴더는 건드리지 않습니다.
4. 운영에서는 테스트 계정을 만들지 않고 페이지와 상태 응답을 확인합니다. 실제 가입·로그인·초대 흐름은 배포 전에 로컬 두 브라우저에서 점검합니다.

계정 관리 시 진행 중인 경기가 없는지 확인하고 Hookline만 잠시 중지합니다. JSON 저장 시 실행 중인 서버와 관리 명령이 같은 파일을 동시에 쓰지 않도록 하기 위해서입니다. 현재 릴리스에서 서비스 사용자로 `HOOKLINE_DATA_DIR=/var/lib/hookline node scripts/account.mjs reset ID` 또는 `delete ID`를 실행하고 서비스를 다시 시작합니다. 재설정은 대화형 터미널에서 임시 비밀번호를 한 번 출력하고 기존 세션을 모두 지웁니다. 삭제도 기존 세션을 함께 지웁니다. 백업은 UTC 날짜별로 최신 7개를 유지합니다.

경기 상태는 메모리에 남습니다. 연결만 끊긴 경우 같은 계정으로 기존 시간 제한 안에 복귀할 수 있습니다. 서버 프로세스를 재시작하면 계정과 로그인 세션은 남고 진행 중이던 방은 사라집니다.

## 검증 결과

커밋 `2103957`에서 `MATCHES=10`으로 전체 검증을 통과했습니다. 두 저장 방식의 계정 검사, 브라우저 온라인 경기 열 번과 재접속, 골든 투구 100개를 확인했습니다. 테스트 서버는 포트와 계정 저장 폴더를 따로 사용합니다.

Node API 참고 문서입니다. [SQLite](https://nodejs.org/api/sqlite.html), [scrypt](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)
