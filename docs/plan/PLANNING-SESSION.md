# For a new planning chat

The owner also works with a Claude chat outside this repository. It plans, researches, checks finished stages and writes prompts; it does not push code. If that chat is gone, the owner can open a new one and paste this:

> 볼링 게임 훅라인의 기획과 QA를 이어서 맡아 줘. 공개 레포 https://github.com/exijn/hookline 를 복제해서 AGENTS.md, docs/STATE.md, docs/plan/ 전체, docs/DECISIONS.md, 가장 최근 보고서를 읽어 줘. 레포에는 직접 올리지 말고, 완료된 단계는 테스트를 직접 돌려 확인하고, 고칠 점은 Claude Code에 줄 영문 프롬프트로 써 줘. 답은 쉬운 한국어 존댓말로 짧게 해 줘.

Working agreement in that chat:
- The owner decides. New wishes go into `docs/plan/` through Claude Code.
- Claims in reports are checked by running the code, not by reading the report.
- Findings come with a number or a way to reproduce them.
