# UI.7 로그인 화면 운영 인수인계

`feature/login`에는 계정 서버와 로그인, 회원가입, 온라인 대기 화면이 함께 들어 있습니다. 배포할 때도 이 변경을 한 번에 반영합니다. CPU 대결, 둘이서 대결, 혼자 연습은 계정 없이 시작됩니다.

## 첫 배포 전

1. 운영 유닛의 `ExecStart`가 쓰는 Node에서 `/usr/bin/node -v`와 `/usr/bin/node -e "import('node:sqlite')"`를 실행합니다. 새 저장소는 SQLite 모듈을 불러올 수 있으면 SQLite를 쓰고, 모듈이 없는 Node에서는 JSON을 씁니다. 이미 데이터가 있으면 그 저장 형식과 이를 읽을 수 있는 Node를 유지합니다.
2. 현재 `hookline.service` 파일을 백업하고 저장소의 `deploy/hookline.service`를 반영합니다. `StateDirectory=hookline`, `StateDirectoryMode=0700`, `UMask=0077`을 확인한 뒤 `sudo systemctl daemon-reload`를 실행합니다. 서비스 시작 후 `/var/lib/hookline`의 소유자가 서비스 사용자이고 모드가 0700인지 확인합니다.
3. HTTPS에서 `/api/*`와 `/ws`가 Hookline으로 전달되는지 확인합니다. 브라우저는 같은 주소의 API와 WebSocket을 쓰며, 로그인 쿠키에는 운영에서 `Secure`가 붙습니다. 프록시의 `X-Real-IP` 전달도 확인합니다.
4. 배포할 `main` 커밋에서 전체 검증을 통과시키고 `healthz`가 진행 중인 방 0개를 보고하면 `scripts/deploy.sh`로 Hookline을 배포합니다. 앞뒤로 공개 페이지와 상태 응답을 확인합니다. 로그아웃 상태의 `GET /api/me`는 401을 반환합니다. 가입, 로그인, 초대, 경기 테스트는 로컬 서버에서 실행합니다.

릴리스 디렉터리 밖의 `/var/lib/hookline`에 계정과 세션, 일별 백업을 보관합니다. 릴리스 정리와 롤백에서도 이 디렉터리를 보존합니다. 문제가 생기면 기존 Hookline 릴리스로 되돌립니다. 가입 데이터는 이후 다시 배포할 때 사용할 수 있습니다.

계정 초기화와 삭제는 [계정 서버 인수인계](handover-accounts.md)의 절차를 따릅니다. `reset`이 대화형 터미널에 출력하는 임시 비밀번호는 터미널 밖에 기록하지 않습니다.

## 화면 비교

같은 크기로 배치한 이미지 왼쪽이 승인 화면, 오른쪽이 구현 화면입니다. 대기 화면에는 예시 링크를 표시했습니다. 가입 창의 초록색 문구는 아이디 형식을 확인하며, 중복 여부는 가입 요청에서 확인합니다.

- [로그인](shots/ui7/16-login.jpg)
- [회원가입](shots/ui7/17-signup.jpg)
- [온라인 대기](shots/ui7/05-waiting.jpg)
