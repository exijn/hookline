# Blocked items

Format: item, reason, exact command for the owner to run/approve.

## 1. Public site + HTTPS for hookline.exijn.com

**Reason:** `hookline.exijn.com` has no DNS record yet (checked 2026-12-29; `exijn.com`'s nameservers are Gabia's `ns1.gabia.co.kr`/`ns.gabia.co.kr`/`ns.gabia.net`, matching PLAN.ko.md's plan to add the subdomain there — this is the owner's own task, not something run from here). Per KICKOFF Phase 4: "If it points to the server, add the site and HTTPS. If not, finish everything else and record the DNS step." The app itself is fully deployed and verified (see `docs/reports/04-배포-결과.md`); only the public-facing nginx site + certificate are pending DNS.

**What the owner needs to do first (in Gabia's DNS manager for exijn.com):**
- Add an A record: `hookline` → the server's public IPv4 address (not printed here; the owner already knows it, or can get it from the Gabia/hosting panel for the other `*.exijn.com` records already pointing at this box, e.g. `shuttle`).
- Wait for it to propagate (usually minutes; can check with `nslookup hookline.exijn.com` from any machine).

**Exact commands to run once DNS resolves (from `ssh inryeok-old`):**
```bash
# 1. Back up nginx config state first (habit, not because this touches anything existing)
sudo cp -r /etc/nginx/sites-available /etc/nginx/sites-available.bak-$(date +%Y%m%d)

# 2. Install hookline's own site config (already prepared in this repo at deploy/nginx/hookline.exijn.com.conf)
sudo cp deploy/nginx/hookline.exijn.com.conf /etc/nginx/sites-available/hookline.exijn.com.conf
sudo ln -s /etc/nginx/sites-available/hookline.exijn.com.conf /etc/nginx/sites-enabled/hookline.exijn.com.conf

# 3. Test the config before touching the running server
sudo nginx -t

# 4. Only reload if the test passed
sudo systemctl reload nginx

# 5. Get the certificate (certbot will rewrite hookline.exijn.com.conf in place to add the HTTPS
#    block, exactly like it already did for /etc/nginx/sites-available/shuttle.exijn.com.conf)
sudo certbot --nginx -d hookline.exijn.com

# 6. Confirm
curl -s https://hookline.exijn.com/healthz
```
If anything here breaks another site, undo immediately: `sudo rm /etc/nginx/sites-enabled/hookline.exijn.com.conf && sudo nginx -t && sudo systemctl reload nginx`.

## 2. GitHub Actions deploy automation

**Reason:** CLAUDE.md and KICKOFF both say not to create deploy keys or repository secrets from here. A tests-only CI workflow is in place (`.github/workflows/test.yml`) and runs on every push/PR; it does not deploy.

**What the owner needs to do, if they want push-to-deploy later:**
- Generate a dedicated SSH deploy key (`ssh-keygen -t ed25519 -f hookline_deploy_key -N ""`), add the **public** half to `~/.ssh/authorized_keys` on the server for a key restricted (via `command=` prefix) to running `scripts/deploy.sh`, and add the **private** half as a repository secret (`Settings → Secrets and variables → Actions`) named e.g. `HOOKLINE_DEPLOY_KEY`.
- Add a second workflow (e.g. `.github/workflows/deploy.yml`) triggered on push to `main`, that loads the secret and runs `scripts/deploy.sh` (it already does build + test + upload + health-check + auto-rollback).

This is a deliberate manual step so no credential is ever generated or stored by an automated run.
