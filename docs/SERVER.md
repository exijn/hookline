# Server inventory (read-only, 2026-12-29)

Collected via `ssh inryeok-old` (alias name in `~/.ssh/config`; the handoff text says `inreok-old` — see `docs/DECISIONS.md`). No IP address, key, or secret is recorded here or anywhere in this repo.

## OS / host
- Ubuntu 26.04.1 LTS, uptime ~113 days at inventory time.
- Disk: `/` 45G total, 30G used, 15G free (67%). Plenty of headroom for a small static app.
- Memory: 3.8Gi total, ~0.9Gi used, ~2.9Gi available.

## Listening ports (before any change)
| Port | Bind | Owner |
| --- | --- | --- |
| 22 | 0.0.0.0 / ::  | sshd |
| 80, 443 | 0.0.0.0 / :: | nginx (reverse proxy + TLS termination for existing sites) |
| 53 | 127.0.0.53, 127.0.0.54 | systemd-resolved (local stub resolver) |
| 2567 | 0.0.0.0 | `damapan-server.service` (Node, billiards WebSocket) |
| 3100 | 127.0.0.1 only | docker `shuttle` container, reverse-proxied by nginx |
| 46411 | 127.0.0.1 | containerd (internal) |

**8420 was free** at inventory time — chosen for hookline's own Node service, bound to `127.0.0.1` only (not public), with nginx reverse-proxying `hookline.exijn.com` to it once DNS is ready.

## Running services (systemd, `systemctl list-units --type=service --state=running`)
chrony, containerd, cron, **damapan-server** (another app, do not touch), dbus, docker, egg-reporter (Egg Hosting's own read-only runtime reporter), fail2ban, fwupd, getty@tty1, lxd-agent, ModemManager, multipathd, networkd-dispatcher, **nginx**, polkit, rsyslog, serial-getty@ttyS0, ssh, systemd-journald, systemd-logind, systemd-networkd, systemd-resolved, systemd-udevd, udisks2, unattended-upgrades, user@1000.

## Web server
- nginx 1.28.3, config style: one file per site under `/etc/nginx/sites-available/`, symlinked into `sites-enabled/`. Existing sites: `damapan`, `shuttle.exijn.com.conf`.
- certbot is installed; existing certs under `/etc/letsencrypt/live/`: `damapan.exijn.com`, `inryeok-bot.duckdns.org`, `shuttle.exijn.com`.
- Pattern used by the existing `shuttle.exijn.com.conf`: a `server { listen 443 ssl; ... proxy_pass http://127.0.0.1:<port>; }` block plus an HTTP→HTTPS redirect block, both marked "managed by Certbot". hookline's config follows the same shape (see `deploy/nginx/hookline.exijn.com.conf`).

## Docker
Docker Engine is running with 3 containers already (unrelated to hookline, not touched): `gujigi-collector-worker`, `gujigi-gujigi`, `shuttle` (the one reverse-proxied at `shuttle.exijn.com`, port 3100 on loopback only).

## Runtime
- Node v22.22.1 and npm are installed system-wide (`/usr/bin/node`). No pm2. Apps that run continuously use systemd units directly (see `damapan-server.service` as the existing pattern), one unit per app, `User=ubuntu`, `WorkingDirectory=/opt/<app>/...`.
- App directories live under `/opt/<name>/`. hookline's own directory is `/opt/hookline/` with a `releases/<timestamp>/` + `current` symlink layout (see `scripts/deploy.sh`), matching the release-and-symlink style the handoff asked for.

## Access
- Passwordless `sudo` is available for the `ubuntu` user (needed to write/enable the systemd unit and, later, to reload nginx and run certbot). Used only for hookline's own unit/config per `CLAUDE.md`'s server-safety rules — never to touch another service.

## DNS (checked from the dev machine, 2026-12-29)
- `exijn.com`'s nameservers are Gabia's (`ns1.gabia.co.kr`, `ns.gabia.co.kr`, `ns.gabia.net`) — consistent with PLAN.ko.md ("가비아의 exijn.com에 서브도메인 추가").
- `hookline.exijn.com` currently has **no DNS record** (NXDOMAIN) — same for `shuttle.exijn.com`, an already-hosted-here site, which also doesn't resolve publicly right now. So this isn't specific to hookline; the subdomain simply hasn't been pointed at this host yet.
- Per KICKOFF, since DNS doesn't point here yet: the app and its systemd service are deployed and verified on `127.0.0.1:8420`, but the public nginx site + HTTPS cert are **not** enabled yet. See `docs/BLOCKED.md` for the exact commands to finish this once the subdomain is added in Gabia.

## What hookline adds (and only this)
- Directory: `/opt/hookline/` (`releases/<timestamp>/`, `current` symlink)
- Service: `/etc/systemd/system/hookline.service`, `User=ubuntu`, binds `127.0.0.1:8420` only
- Site config (prepared, not yet enabled): `/etc/nginx/sites-available/hookline.exijn.com.conf`

Nothing else on the server is stopped, restarted, edited, or deleted.
