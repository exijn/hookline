# 1월 2일 밤 작업 보고

## 새 공과 톡신

기존 12개의 순서와 물리값을 유지하고 새 공 다섯 개를 뒤에 붙였습니다. 제임스가 메인 스트리트 오일에서 각 공의 저장된 라인으로 던졌을 때의 훅 거리입니다. 이 수치는 공 자체의 절대 성능이 아니라 같은 시험 조건의 비교값입니다.

| 공 | 훅(보드) | 브레이크 지점(ft) | 선택 화면 | 레인 |
| --- | ---: | ---: | --- | --- |
| 라이트닝 스톰 | 2.9 | 0.0 | [사진](../../.harness/ball1-shots/ball-12.png) | [사진](../../.harness/ball1-shots/lane-12.png) |
| 블랙 위도우 핑크 | 47.5 | 26.7 | [사진](../../.harness/ball1-shots/ball-13.png) | [사진](../../.harness/ball1-shots/lane-13.png) |
| 데인저 존 퍼플 아이스 | 38.8 | 34.9 | [사진](../../.harness/ball1-shots/ball-14.png) | [사진](../../.harness/ball1-shots/lane-14.png) |
| 하이로드 펄 | 56.9 | 17.4 | [사진](../../.harness/ball1-shots/ball-15.png) | [사진](../../.harness/ball1-shots/lane-15.png) |
| 이퀴녹스 | 59.3 | 19.7 | [사진](../../.harness/ball1-shots/ball-16.png) | [사진](../../.harness/ball1-shots/lane-16.png) |

비교 기준인 아이스는 2.9보드, 퍼플 펄 우레탄은 41.3보드였습니다. 새 공 5개의 물리값은 `ROSTER.md`에 추정치로 표시했습니다. 기존 120개 골든 투구를 보존하고 50개를 더했으며, 새 CPU 라인을 계산하고 프로토콜을 올렸습니다. 공식 사진을 구할 수 없었던 라이트닝 스톰과 하이로드 펄은 단색으로 출시했습니다. 라이트닝 스톰 [제조사 주소](https://www.stormbowling.com/storm-lightning-storm-clear-bowling-ball)는 열리지 않았고, 하이로드 펄의 제조사 자료에는 내려받을 정면 사진이 없었습니다.

한국 판매형 블랙 위도우 톡신 하이브리드에는 주인께서 저장한 빨강·남보라·검정 사진을 사용했습니다. [선택 화면](../../.harness/ball2-shots/toxin-selected.png), [작은 공](../../.harness/ball2-shots/toxin-small.png), [레인](../../.harness/ball2-shots/toxin-roll.png)에서 확인했습니다. 파일 이름을 바꿔 이전 초록색 사진의 캐시를 피했고, 공 이름·순서·물리값과 골든 투구는 유지했습니다. 사진 원본과 가공본은 Git에 넣지 않았으며, 이 문서의 사진 링크는 작업 PC에서만 열립니다. 같은 사진은 `Downloads/hookline-balls/night-0102-captures`에도 복사했습니다.

## 선택 화면과 남은 일

UI.40: [1440 선수](../../.harness/ui40-shots/char-1440.png), [1920 선수](../../.harness/ui40-shots/char-1920.png), [1440 공](../../.harness/ui40-shots/ball-1440.png), [1920 공](../../.harness/ui40-shots/ball-1920.png)을 확인했습니다. 로컬에서 반복 사진 10명과 15명 모두 마우스, 방향키, Space, Enter가 통과했습니다. MO.2가 끝나면 작업 관리기에 시작·완료를 기록하고 전체 검증, 배포를 진행합니다.

UI.33은 UI.40 배포 뒤 다시 시도합니다. 이전 두 번의 UI2 실패 원인은 비동기 선수 선택이었고, 이번에는 로딩 중에도 메뉴 입력이 기다리지 않도록 유지합니다. 다시 두 번 실패하면 이 작업은 메인에 넣지 않고 결과를 기록합니다.
