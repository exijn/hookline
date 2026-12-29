# Accounts for online play (UI.6, UI.7)

CPU, two players and practice never ask for an account.

**Rules**
- ID: 4 to 12 characters, a to z and 0 to 9, starts with a letter, stored lower case, unique. Password: 8 to 64 characters, any. Two fields only, no e-mail, no name, no confirm field; a 보기 button shows the password.
- The account ID is the name the opponent sees.
- There is no password recovery, and the sign-up screen says so. The owner can reset or delete an account on the server: `node scripts/account.mjs reset ID` (prints a temporary password once) and `delete ID`.

**Server**
- Hash with `crypto.scrypt` (async), N 32768, r 8, p 1, `maxmem` raised to fit, 16-byte random salt per user, parameters stored beside the hash, `timingSafeEqual`. At most 4 hashes at a time so a flood cannot stall running matches. Never log or return passwords, hashes or tokens.
- Session: 32 random bytes in a cookie, `HttpOnly; Secure; SameSite=Lax; Path=/`, 30 days; only its SHA-256 is stored. New session at each login, removed at logout, all removed after a reset. `Secure` may be off only on localhost.
- `POST /api/signup`, `/api/login`, `/api/logout`, `GET /api/me`. JSON only, body up to 1 KB, `Origin` must be our own host, `Cache-Control: no-store`.
- Limits: 10 failed logins per 10 minutes for one address and ID, 5 sign-ups per hour for one address. nginx already sends `X-Real-IP`: use that when the request comes from localhost. The first `X-Forwarded-For` entry can be written by the visitor, so stop using it, also for the existing room limits.
- One message for a wrong ID and a wrong password: 아이디 또는 비밀번호가 맞지 않습니다. Do the same amount of work in both cases.
- WebSocket: check `Origin` and the session when connecting. Creating or joining a room needs a login. The same account cannot sit on both sides of a room. Resuming a match keeps working as now, bound to the account.

**Storage**
- Outside the releases and the repository: `StateDirectory=hookline` in our own service file, so `/var/lib/hookline`, readable only by the service user. A deploy or rollback must never touch it.
- Check `node -v` on the server first. If `node:sqlite` runs there without a flag, use it. If not, one JSON file written to a temporary name, synced, then renamed. No new server program, no Node upgrade, no other service touched.
- A daily copy inside the same folder, newest 7 kept. Accounts are needed only for online play: if the storage cannot be opened, the rest of the game still runs and online shows 지금은 온라인 대결을 할 수 없습니다.
- Changing the service file needs `daemon-reload` and a restart of `hookline` only. If permission is refused, use `task.mjs block` with the exact command for the owner.

**Screens** 16 login, 17 sign-up, 05 waiting
- 온라인 대결 without a login opens 16, with a login goes straight on. Sign-up logs in at once.
- An invite link opened without a login: login or sign-up first, then straight into that room. The room code must survive this.
- Errors appear under the field and keep what was typed. Real `<form>`, labels, `autocomplete="username"`, `current-password`, `new-password`, Enter submits.
- 05 shows both IDs and a small 로그아웃. 복사 copies the link and says so.

Accept, in a new `tests/accounts.mjs` added to `verify full`: sign-up, login, logout, taken ID, bad ID, short password, wrong password, limits, foreign Origin, too large body, expired and forged session, same account twice in a room, data still there after a restart, no password or token in any log or answer. `tests/online.mjs` signs up two test accounts in a temporary folder. Never create test accounts on the live site.

<a id="online-record"></a>
## Online record and account deletion (UI.11)

- Each account holder can read their own wins, losses and best score. The server records a finished match once, including after a reconnect. A forfeit or lost connection records a win and a loss and does not update best score. If both leave, save nothing. No ranking or list of other players.
- 회원 탈퇴 in settings asks once for confirmation (screen 23), with 취소 focused. Require a valid session and our own Origin. If a match for that account is running, display the reason and refuse deletion. Otherwise remove the account, sessions and record from live storage. Copies expire as the seven daily backups rotate.
