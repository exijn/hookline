# Harness

The goal: any new session, on any day, can continue without the chat that came before it.

## Parts
| Part | What it does |
| --- | --- |
| `docs/plan/tasks.json` | The only source of truth: tasks, order, "done when", status, notes, evidence |
| `docs/STATE.md` | Generated summary of the above, for people |
| `docs/plan/locks.json` | Fingerprints of approved files. Generated |
| `scripts/harness/task.mjs` | Shows and changes progress. Refuses to skip steps |
| `scripts/harness/verify.mjs` | One command for every check |
| `AGENTS.md` | The rules for every agent. `CLAUDE.md` imports it |
| `scripts/harness/hook.mjs` | Called by both `.claude/settings.json` and `.codex/hooks.json`. Prints the state when a session starts, stops slips on locked files, force push and the shared server, reminds to leave a note before stopping |
| `.harness/` | Local results. Git-ignored |

The hooks catch mistakes; they are not a security boundary. `verify` checks locked files again, whatever changed them.

## Claude Code and Codex
| | Claude Code | Codex |
| --- | --- | --- |
| Rules | `CLAUDE.md`, which imports `AGENTS.md` | `AGENTS.md` |
| Hooks | `.claude/settings.json` | `.codex/hooks.json` |
| Continue | `/hookline-resume` | `$hookline-resume` |
| Stage report | `/hookline-stage-report` | `$hookline-stage-report` |
| First time on a computer | Trust the folder | Trust the folder, then review and trust the hooks with `/hooks`; again whenever `.codex/hooks.json` changes |

- The steps of both commands live once, in `.agents/skills/`.
- Open Codex in the repository root. Its sandbox may ask before network access, commits, the local test server, Chrome or SSH. Ask the owner; do not work around it.
- If the hooks did not run, no "Hookline project state" text appears at the start. Then run `node scripts/harness/hook.mjs session` yourself. `task.mjs` and `verify.mjs` enforce the same rules without hooks.
- Switching tools: leave a note, commit, push, close one, open the other. `.harness/` is shared on the same computer, so a passing verify still counts if the code did not change.

## Commands
```
node scripts/harness/task.mjs next | list | show ID
node scripts/harness/task.mjs start ID
node scripts/harness/task.mjs note ID "what works, what is left, next step"
node scripts/harness/task.mjs block ID "reason and the exact step that unblocks it"   (unblock ID)
node scripts/harness/task.mjs done ID "evidence"
node scripts/harness/task.mjs approve STAGE "the owner's own words"
node scripts/harness/verify.mjs quick | full
```

## What verify runs
| Check | quick | full |
| --- | --- | --- |
| Plan is consistent, locked files untouched, no secrets or server address | yes | yes |
| Build, unit tests, golden throws | yes | yes |
| Own server on a free port: bad input, browser, online 1:1, still alive | | yes |

- Set `CHROME` to the Chrome path if it is not found. `MATCHES=10` runs the long online test; use it before a deploy.
- A new test goes into this list by adding one `run(...)` line to `verify.mjs`, in the same commit as the test.
- Never weaken, skip or delete a check to get a pass. If a check is wrong, fix it, and explain in `docs/DECISIONS.md`.

## Golden throws
100 fixed throws prove that physics did not change by accident. In S2 the physics changes on purpose:
- Each S2 task that changes results rewrites `tests/golden.json` with the script, once, at its end, and says in the evidence how many of the 100 changed and why.
- Outside S2 a golden difference is a bug. Find the cause.
- `handoff/tools/golden.json` is the prototype. Never touch it.

## Things tests cannot see
Look at the result yourself for anything visible: `npm run capture`, then open the pictures. Compare before and after. Speed, sound and feel on a real laptop belong to the owner; list them in the stage report.

## Deploy after every task (standing rule, 2026-12-29)
Owner's standing approval: after any finished task that changes client/shared/server code (not a docs-only task), deploy without being asked again - `scripts/deploy.sh` to the `hookline` service on `inryeok-old` only, restarting only that service. Gate it on the verify level that `AGENTS.md#speed` asks for (usually `quick`) passing on the pushed commit and on nobody being mid-match (`healthz` `"rooms":0`; otherwise re-check every 2 minutes, up to 20, then deploy after the next task instead). Check the other sites on the server before and after; `scripts/rollback.sh` at once if anything breaks, and note the cause. Keep the newest 5 releases under `/opt/hookline/releases/` plus the active one; remove only older `hookline` releases. Never touch nginx, the firewall or any other service. If a deploy step is refused by permissions, do not retry or work around it - note it and move on. A deploy is not the same as owner approval; still stop at owner gates. Full detail: `AGENTS.md#deploy`.

## Recovery
| Situation | Do |
| --- | --- |
| Session ended mid-task | `task.mjs next`, read the notes, `git status`, run `verify quick`, go on |
| Uncommitted files and no note | Read `git diff`. Keep it if it fits the task in progress; if unsure, commit it to `wip/<ID>` and start clean. Never delete it |
| `verify` fails on a fresh checkout | Fix that before any task. Note the cause in `docs/DECISIONS.md` |
| `tasks.json` is damaged | Restore it with `git show HEAD:docs/plan/tasks.json` |
| New computer | `npm ci`, install Chrome, `verify full`. Deploying also needs the owner's SSH alias |
| Two sessions at once | Only one works on `main`. `git pull --ff-only` before starting a task |
| A deploy broke the site | `scripts/rollback.sh`, then find out why |

## Changing the plan
Only on the owner's word in the chat. Write the change to the spec, update the task, add a line to `docs/DECISIONS.md` with the date and the owner's words.
