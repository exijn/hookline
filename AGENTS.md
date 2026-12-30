# Hookline

Instructions for every coding agent (Claude Code, Codex). `CLAUDE.md` only imports this file, so change rules here.

1:1 web bowling game. Players win by working out the ball's path, not by reflexes.
Repo (public): https://github.com/exijn/hookline. Site: https://hookline.exijn.com

## Start of every session
Assume you know nothing from earlier chats. Everything needed is in this repository.
1. `node scripts/harness/task.mjs next` shows what is in progress and what can start.
2. `node scripts/harness/task.mjs show <ID>` shows the spec to read, what "done" means, and which locked files it may edit.
3. Read `docs/plan/GAME.md` once per session, then only the spec of the current task.

If something is in progress, continue it: read its notes, `git log -5`, `git status`.
After a context compaction, do steps 1 and 2 again.
Work may switch between Claude Code and Codex at any time. Both read and write the same tasks, notes and checks, and only one of them works at once. Run `git pull --ff-only` before starting a task.

## Loop for each task
1. `task.mjs start <ID>`. One task at a time.
2. Write or extend the test that proves the "done when" lines, then build.
3. `task.mjs note <ID> "..."` at each milestone: what works, what is left, next step.
4. `node scripts/harness/verify.mjs quick` once before finishing. See "Speed" for the few cases that need `full`.
5. `task.mjs done <ID> "evidence"`: how each line was checked, with numbers. It refuses without a passing verify of the same code.
6. Commit (`S2.3: ...`), push to `main`, watch the deploy workflow turn green, then go to the next task.

Details and recovery: `docs/HARNESS.md`. Do not edit `docs/STATE.md`, `docs/plan/tasks.json` or `docs/plan/locks.json` by hand.

## Speed (owner's rule, 2026-12-29)
Working and deploying fast comes before proving everything. Do not skip checks entirely; do only the ones that can catch a real break.
- Default: `verify quick` (about a minute, includes a real click through the menus and one scored throw), then deploy.
- `verify full` only when `shared/`, `server/`, `client/src/net.js`, the accounts or the online flow changed, or right before an owner gate. Once per task, not after every merge of someone else's work.
- While building, run only the one test that covers what you change. Do not add a new test file for a visual change.
- Screen tasks: one capture per screen beside the approved picture, look at it, fix what is clearly off, stop. No pixel lists, no five window sizes; 1440x810 and one wide window are enough.
- No repeated runs to be extra sure, no ten-match online runs, no extra browsers unless a bug points there.
- Found a bug on the live site: fix, `verify quick`, deploy, then continue.
- Reports: at most ten lines. What changed, what the owner should try, what is left.

## Where things are
| Need | File |
| --- | --- |
| Direction and rules that must not change | `docs/plan/GAME.md` |
| Stages, order, owner gates | `docs/plan/STAGES.md` |
| Oil, shared lane, core, balance | `docs/plan/PHYSICS.md` |
| Players, balls, weights, outfits | `docs/plan/ROSTER.md` |
| HUD, scoreboard cut, menus | `docs/plan/UI.md` |
| Hands, steps, sound | `docs/plan/REALISM.md` |
| Moments, challenges, records | `docs/plan/MODES.md` |
| Why something was decided | `docs/DECISIONS.md` |
| Waiting on the owner | `docs/STATE.md`, `docs/BLOCKED.md` |

`handoff/` and `docs/PROGRESS.md` are history. Where they differ from `docs/plan/`, `docs/plan/` wins.

## Language
- Code, comments, commits, docs in `docs/plan/`: English.
- The owner's own prompts to the agent may be in English (standing rule, 2026-12-29). Everything written back to the owner (chat, reports, questions) stays Korean, polite (존댓말), plain words, short sentences, regardless of what language the owner's prompt used.
- One report per stage: `docs/reports/NN-name.md` in Korean, then `code <file>`. If `code` is missing, skip that.
- In-game text is Korean.

## Deploy (standing rule, 2026-12-30)
After a finished game task, run the required verify level, rebase the finished branch onto the latest `main`, and push it to `main`. The `deploy` GitHub workflow checks the push, publishes a build and waits until the server's one-minute timer installs it. Use `gh run watch` and finish the task only when the run is green. A docs-only push starts no deploy.

Keep `main` playable; unfinished work stays on a branch. If a deploy run is red, fix or revert the commit at once and push again. To turn a version back, use `git revert` and push. `scripts/rollback.sh` is for emergencies; the server tries each run only once. Do not run `scripts/deploy.sh` during normal operation; it is reserved for a GitHub outage.

For private audio or ball files, upload them only to `/opt/hookline/private`, then run `gh workflow run deploy` and watch it. The deploy does not count as owner approval; stop at every owner gate. Do not change nginx, the firewall, SSH, other services or server settings.

## Asking the owner
- Within a stage, do not stop to ask. Pick the sensible option, record it in `docs/DECISIONS.md` (Korean: what, why, how to change it), go on.
- At an owner gate, stop. Say in Korean what to try. Record approval with `task.mjs approve <STAGE> "the owner's own words"` only after the owner says so in the chat. Never approve for the owner.
- Never repeat an action that was denied. `task.mjs block <ID> "reason and exact step"`, then take another task.

## Locked files
Graphics, motion, physics and data were approved by the owner. `docs/plan/tasks.json` lists them, and only a task that names a file may change it. Pinned: three 0.187.0, @dimforge/rapier3d-compat 0.21.0. Move code, do not restyle or rewrite it on the side.

## Server safety
Other services run on the same server. SSH alias: `HOOKLINE_SSH_HOST`, default in `scripts/deploy.sh`.
- Add only: own directory, own service, own port on 127.0.0.1, own site config.
- Never stop, restart, edit or delete anything that existed before. Reload the web server only after its config test passes.
- Never touch SSH config, firewall, databases, OS upgrades, reboots. Back up a file before adding to it.
- Check the other sites before and after each deploy. If one breaks, undo at once.

## Public repository
Never commit or print secrets, keys, `.env` contents or the server's address. Ball design images and the server notes stay in git-ignored folders.

## Git
Small commits, push after each task. No force push, no history rewrite. Unfinished work that must be saved goes to `wip/<ID>`.
