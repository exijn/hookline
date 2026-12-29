# Blocked items

Format: item, reason, exact command for the owner to run/approve.

## 1. GitHub Actions deploy automation

**Reason:** CLAUDE.md and KICKOFF both say not to create deploy keys or repository secrets from here. A tests-only CI workflow is in place (`.github/workflows/test.yml`) and runs on every push/PR; it does not deploy.

**What the owner needs to do, if they want push-to-deploy later:**
- Generate a dedicated SSH deploy key (`ssh-keygen -t ed25519 -f hookline_deploy_key -N ""`), add the **public** half to `~/.ssh/authorized_keys` on the server for a key restricted (via `command=` prefix) to running `scripts/deploy.sh`, and add the **private** half as a repository secret (`Settings → Secrets and variables → Actions`) named e.g. `HOOKLINE_DEPLOY_KEY`.
- Add a second workflow (e.g. `.github/workflows/deploy.yml`) triggered on push to `main`, that loads the secret and runs `scripts/deploy.sh` (it already does build + test + upload + health-check + auto-rollback).

This is a deliberate manual step so no credential is ever generated or stored by an automated run.
