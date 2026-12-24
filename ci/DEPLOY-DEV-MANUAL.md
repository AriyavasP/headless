# Dev deploy by hand (no Docker) — what we did, for Jenkins later

> Superseded on 2026-12-24: the dev server now has Docker; see `DEPLOY-DEV-STACK.md`. Kept for the PM2 steps only.

Status: done once by hand on 2026-12-22 and working. Jenkins is **not** wired up yet; this file records the steps
so the Jenkins job can repeat them once the server is reachable from a public network.

No secrets in this file. Real values live only in `shared/.env` on the server.

## Shape of the setup

- Dev server: an Ubuntu 24.04 container (x86_64), user `webdev`, **no sudo**, no git, no Docker.
- Reachable only over SSH through a Cloudflare Tunnel (`ProxyCommand ... cloudflared access ssh`). The web ports are not
  published. The SSH hostname cannot also serve the web: a tunnel hostname points at one service.
- `webdev` can write only `/tmp` and `/var/tmp` (its home is owned by another user). Everything lives in `/var/tmp/webdev`,
  which may vanish if the container is recreated. Ask the admin for a persistent folder (`/srv/rea`) or `chown` of the home.
- Build happens on the developer machine (or Jenkins), **not** on the server. The server only unpacks and runs.
  (A test build on the server did fit in RAM: 3.9 GB total, lowest free ~350 MB, but it is tight.)

## One-time setup on the server (no sudo)

Variables used by every terminal session (set again after opening a new terminal):

```
export W=/var/tmp/webdev HOME=/var/tmp/webdev/home PM2_HOME=/var/tmp/webdev/pm2 npm_config_cache=/var/tmp/webdev/npm-cache
export PATH=$W/tools/node/bin:$W/tools/npm-global/bin:$PATH
export APP_ROOT=$W/rea
```

1. Node 24 (tar.gz from nodejs.org, checksum verified against `SHASUMS256.txt`), unpacked to `$W/tools`, symlink `$W/tools/node`.
2. PM2: `npm config set prefix $W/tools/npm-global && npm i -g pm2`.
3. Go is **not needed** on the server any more (only for building). It was installed once for the memory test.
4. Settings file, created once, `chmod 600`: `$APP_ROOT/shared/.env` (names only here):
   `WEB_PORT=3300`, `BACKEND_PORT=8090`, `SITE_URL`, `BACKEND_API_KEY` (random), `WOOCOMMERCE_BASE_URL`, `DATABASE_URL`,
   `REDIS_URL`, `REA_AUTH_SECRET`, `REA_OTP_MODE` (mock until real keys exist). Empty `WOOCOMMERCE_BASE_URL` and
   `DATABASE_URL` means built-in mock data. Full list: `.env.prod.example`.

## Each deploy (what Jenkins has to automate)

On the build machine (needs Node 24, Go matching `backend/go.mod`):

```
SITE_URL=https://<dev web hostname> scripts/deploy-direct.sh package
# -> dist/rea-<commit>.tar.gz   (linux/amd64; SITE_URL is baked in at build time)
sha256sum dist/rea-<commit>.tar.gz        # shasum -a 256 on macOS
scp dist/rea-<commit>.tar.gz webdev@<host>:/var/tmp/webdev/
```

On the server:

```
sha256sum rea-<commit>.tar.gz             # must equal the value from the build machine
mkdir -p unpack && tar xzf rea-<commit>.tar.gz -C unpack rea-<commit>/deploy-direct.sh
chmod +x unpack/rea-<commit>/deploy-direct.sh
unpack/rea-<commit>/deploy-direct.sh install $W/rea-<commit>.tar.gz
```

`install` checks the package paths, unpacks into `$APP_ROOT/releases/<commit>`, switches the `current` symlink,
restarts PM2 (`rea-dev-backend`, `rea-dev-web`), waits for health, and **rolls back by itself** if it is not healthy.
Other commands: `deploy-direct.sh rollback`, `deploy-direct.sh status`.

Checks from inside the server: `curl http://127.0.0.1:3300/` (200), `/robots.txt` (`Disallow: /` on non-live hosts),
`curl http://127.0.0.1:8090/readyz` (200).

Looking at it from a laptop while the server is private: `ssh -L 3400:127.0.0.1:3300 webdev@<host>` in one window, then
`http://localhost:3400` (use other local ports if 3300 and 8090 are taken on the laptop).

## Lessons that cost time (do not repeat)

- GNU `tar` closes the pipe early under `head` or `grep -q`, exit 141, and with `pipefail` the script died silently on Linux
  only. Read the listing once into a variable (done in `install_package`). Always test on Linux (`node:24-slim` container),
  not only on the Mac.
- `readlink -f` on GNU answers even for a missing target, so use `resolve()` (existing folders only).
- A package must not contain `.env*` files or macOS native libraries (`@img/sharp-darwin-*`); `package` strips them.
- Commands pasted into the wrong terminal (Mac vs container) were the most common source of confusing results.
- The GitHub repo did not have this branch or even `package-lock.json`, so the server could not fetch code. Build-and-ship avoids that.

## To do when the server is reachable from a public network (the Jenkins part)

1. Decide where Jenkins runs (same container, or elsewhere) and how it reaches the server (SSH key for a deploy user, not a password).
2. Add a `dev` target of mode "ship package" to `ci/targets.json` and `Jenkinsfile`: build `package`, verify checksum,
   `scp`, run `install` over SSH. Branch `dev` -> dev target. Secrets only as Jenkins credentials.
3. A web hostname for the dev site, set as `SITE_URL` (currently baked as `https://cicd.1577shop.net`, which is the SSH name; rebuild).
4. Persistent folder and ports confirmed by the admin; move `APP_ROOT` there.
5. Real WordPress dev URL, Redis, Postgres, OTP keys in `shared/.env` (typed on the server, never in the repo).
6. Production keeps the Docker flow (`scripts/deploy.sh`, `deploy-remote.sh`).
