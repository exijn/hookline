---
name: hookline-resume
description: Continue Hookline from the recorded state. Use when the owner says to continue, such as 이어서 진행해줘.
---

Run `node scripts/harness/task.mjs next`, `git status --short` and `git log -5 --oneline`.
If a task is in progress, run `task.mjs show <ID>`, read its spec and notes, run `node scripts/harness/verify.mjs quick`, and continue it.
Otherwise start the first task that can start. If only the owner can move things on, say in Korean exactly what he has to do.
Follow the loop in AGENTS.md until a stage ends or nothing can start.
