# Decisions log

Format: what was decided, why, how to change it later.

## 2026-12-28 — Handoff zip location
- What: Used `~/Downloads/hookline-handoff.zip` (found at Phase 0 search time, newest/only match) as the handoff source.
- Why: It was the only `hookline-handoff*.zip` found in Downloads, Desktop, or the repo.
- How to change: Replace `handoff/` contents and rerun Phase 0 if a newer handoff package appears later.

## 2026-12-28 — SSH alias name
- What: The instructions say `ssh inreok-old`, but `~/.ssh/config` has no such host. The matching host is `inryeok-old` (HostName 210.207.108.202). Used `inryeok-old` for all Phase 4 server work.
- Why: Likely a spelling slip between "inreok" and "inryeok" in the handoff text; `inryeok-old` is the only config entry matching "the server" described (old cloud box, key `inreok-bot-cloud.pem`).
- How to change: If a different host was actually meant, tell me and I will redo Phase 4 against the correct host.
