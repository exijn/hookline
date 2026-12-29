# Blocked items

Format: item, reason, exact command for the owner to run/approve.

## 1. hookline.exijn.com's DNS A record points at the wrong IP

**Update 2026-12-29:** The nginx site itself is installed and enabled: config is at `/etc/nginx/sites-available/hookline.exijn.com.conf`, symlinked into `sites-enabled`, `nginx -t` passed, `nginx` reloaded, and a backup of the old `sites-available` was made first (`sites-available.bak-<timestamp>`). The app proxies correctly — `curl -H 'Host: hookline.exijn.com' http://127.0.0.1/healthz` from on the server returns `200 {"ok":true}`. `damapan.exijn.com` and `shuttle.exijn.com` were checked before and after and still answer normally; nothing else was touched.

**The blocker:** `hookline.exijn.com` currently resolves to the wrong address. `ssh inryeok-old`'s own `~/.ssh/config` entry and `damapan.exijn.com` (a working site on this same box) both use the server's real inbound-reachable public IP — see `docs/SERVER.md` (git-ignored) for the two actual values — while `ip -4 addr show` on the server confirms it has no public IP bound to any interface at all (only a private/NAT address on `enp5s0`); the owner-facing IP is the hosting provider's NAT-mapped public IP for this VM. The address DNS currently points to is something else — most likely just this box's outbound/egress NAT address (what `curl ifconfig.me` reports from inside), which is not necessarily the same address the provider forwards inbound traffic to. That mismatch is exactly why `certbot --nginx -d hookline.exijn.com` fails: Let's Encrypt's validator gets "Connection reset by peer" when it tries the wrong address — ufw (`80/tcp`, `443/tcp` open to anywhere) and nginx (listening on `0.0.0.0:80`) are both fine, the request just never reaches this box because it's aimed at the wrong IP.

**What the owner needs to do (in Gabia's DNS manager for exijn.com):**
- Change the `hookline` A record to the same IP `damapan` already uses — the value is in `docs/SERVER.md` (git-ignored; this is a public repository, so the address itself is never written here).
- Wait for it to propagate, then confirm: `nslookup hookline.exijn.com` should show that same address.

**Then, from `ssh inryeok-old`, the one remaining command:**
```bash
sudo certbot --nginx -d hookline.exijn.com
curl -s https://hookline.exijn.com/healthz
```
Everything else (nginx site, build, deploy, app itself) is already live — this is the only step left. If anything here ever needs to be undone: `sudo rm /etc/nginx/sites-enabled/hookline.exijn.com.conf && sudo nginx -t && sudo systemctl reload nginx`.

## 2. GitHub Actions deploy automation

**Reason:** CLAUDE.md and KICKOFF both say not to create deploy keys or repository secrets from here. A tests-only CI workflow is in place (`.github/workflows/test.yml`) and runs on every push/PR; it does not deploy.

**What the owner needs to do, if they want push-to-deploy later:**
- Generate a dedicated SSH deploy key (`ssh-keygen -t ed25519 -f hookline_deploy_key -N ""`), add the **public** half to `~/.ssh/authorized_keys` on the server for a key restricted (via `command=` prefix) to running `scripts/deploy.sh`, and add the **private** half as a repository secret (`Settings → Secrets and variables → Actions`) named e.g. `HOOKLINE_DEPLOY_KEY`.
- Add a second workflow (e.g. `.github/workflows/deploy.yml`) triggered on push to `main`, that loads the secret and runs `scripts/deploy.sh` (it already does build + test + upload + health-check + auto-rollback).

This is a deliberate manual step so no credential is ever generated or stored by an automated run.
