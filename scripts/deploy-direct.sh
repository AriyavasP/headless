#!/usr/bin/env bash
# Deploy without Docker: build the web (Next standalone) and the Go backend, keep each build in its own
# release folder, run them with PM2 and switch with a symlink. Meant to be run by Jenkins on the server itself
# (or by hand) from a checkout of the repo.
#
#   scripts/deploy-direct.sh deploy      build the checked-out commit, switch to it, health check, roll back on failure
#   scripts/deploy-direct.sh rollback    switch back to the previous release
#   scripts/deploy-direct.sh status
#
# Layout under APP_ROOT (default ~/rea):
#   releases/<commit>/web      Next standalone output
#   releases/<commit>/backend  Go binary
#   current -> releases/<commit>     previous -> the one before
#   shared/.env                runtime settings (Redis, DB, keys, SITE_URL). Never in git. Created by hand once.
#
# Needs on the machine: Node 24 (+ npm), Go (version of backend/go.mod), PM2 (npm i -g pm2), curl.
# git is optional: without it set COMMIT=<sha> (Jenkins sets GIT_COMMIT, which is used automatically).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="${APP_ROOT:-$HOME/rea}"
KEEP="${KEEP_RELEASES:-5}"
PM2_PREFIX="${PM2_PREFIX:-rea-dev}"
ENV_FILE="$APP_ROOT/shared/.env"
RELEASES="$APP_ROOT/releases"

log() { printf '[deploy-direct] %s\n' "$*"; }
die() { printf '[deploy-direct] ERROR: %s\n' "$*" >&2; exit 1; }

env_value() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true; }

check_tools() {
  local tool
  for tool in node npm go pm2 curl; do
    command -v "$tool" >/dev/null 2>&1 || die "missing command: $tool"
  done
  local major
  major="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$major" -ge 24 ] || die "Node 24 or newer is required (found $(node -v))"
}

wait_healthy() {
  local backend_port web_port i
  backend_port="$(env_value BACKEND_PORT)"; backend_port="${backend_port:-8090}"
  web_port="$(env_value WEB_PORT)"; web_port="${web_port:-3300}"
  log "Waiting up to 120s for backend (:$backend_port) and web (:$web_port)..."
  for i in $(seq 1 60); do
    if curl -fsS "http://127.0.0.1:${backend_port}/readyz" >/dev/null 2>&1 \
      && curl -fsS -o /dev/null "http://127.0.0.1:${web_port}/" >/dev/null 2>&1; then
      log "Health checks passed."
      return 0
    fi
    sleep 2
  done
  return 1
}

# (Re)start both processes from one release folder. Settings come from shared/.env, loaded by a small wrapper
# so the secrets never appear in the PM2 config or the process list.
start_release() {
  local dir="$1" backend_port web_port
  backend_port="$(env_value BACKEND_PORT)"; backend_port="${backend_port:-8090}"
  web_port="$(env_value WEB_PORT)"; web_port="${web_port:-3300}"

  pm2 delete "$PM2_PREFIX-web" "$PM2_PREFIX-backend" >/dev/null 2>&1 || true

  pm2 start bash --name "$PM2_PREFIX-backend" --cwd "$dir/backend" --time -- \
    -c "set -a; . '$ENV_FILE'; set +a; export PORT=$backend_port; exec ./server" >/dev/null
  pm2 start bash --name "$PM2_PREFIX-web" --cwd "$dir/web" --time -- \
    -c "set -a; . '$ENV_FILE'; set +a; export PORT=$web_port HOSTNAME=127.0.0.1 NODE_ENV=production BACKEND_URL=http://127.0.0.1:$backend_port; exec node server.js" >/dev/null
  pm2 save >/dev/null 2>&1 || true
}

point_to() {
  local dir="$1"
  ln -sfn "$dir" "$APP_ROOT/current"
}

prune() {
  local keep_current keep_previous dir
  keep_current="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
  keep_previous="$(readlink -f "$APP_ROOT/previous" 2>/dev/null || true)"
  # newest first; keep the newest $KEEP plus whatever current and previous point to
  ls -1dt "$RELEASES"/*/ 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r dir; do
    dir="${dir%/}"
    [ "$(readlink -f "$dir")" = "$keep_current" ] && continue
    [ "$(readlink -f "$dir")" = "$keep_previous" ] && continue
    log "Removing old release $(basename "$dir")"
    rm -rf "$dir"
  done
}

build() {
  local out="$1" site_url
  site_url="$(env_value SITE_URL)"

  log "Building the backend..."
  mkdir -p "$out/backend" "$out/web"
  (cd "$REPO_ROOT/backend" && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o "$out/backend/server" ./cmd/server)

  log "Building the web (SITE_URL=${site_url:-<live shop>})..."
  (
    cd "$REPO_ROOT"
    npm ci --no-audit --no-fund
    # canonical links, sitemap and robots are fixed at build time: empty means the live shop
    # keep the build inside the memory a small server has (override with BUILD_NODE_OPTIONS)
    SITE_URL="$site_url" NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="${BUILD_NODE_OPTIONS:---max-old-space-size=1536}" npm run build
    # next build rewrites this tracked file; put it back so the checkout stays clean for the next deploy
    { command -v git >/dev/null 2>&1 && git checkout -q -- next-env.d.ts 2>/dev/null; } || true
  )
  cp -R "$REPO_ROOT/.next/standalone/." "$out/web/"
  mkdir -p "$out/web/.next"
  cp -R "$REPO_ROOT/.next/static" "$out/web/.next/static"
  cp -R "$REPO_ROOT/public" "$out/web/public"
}

deploy() {
  check_tools
  [ -f "$ENV_FILE" ] || die "$ENV_FILE not found. Create it once from .env.prod.example (see PROGRESS.md)."
  local tag dir old
  tag="${COMMIT:-${GIT_COMMIT:-}}"
  if [ -n "$tag" ]; then
    tag="${tag:0:12}"
  elif command -v git >/dev/null 2>&1 && git -C "$REPO_ROOT" rev-parse HEAD >/dev/null 2>&1; then
    if [ "${ALLOW_DIRTY:-0}" != "1" ] && ! git -C "$REPO_ROOT" diff-index --quiet HEAD --; then
      die "Working tree is dirty. Commit or stash changes, or set ALLOW_DIRTY=1."
    fi
    tag="$(git -C "$REPO_ROOT" rev-parse --short=12 HEAD)"
  else
    die "Cannot tell which commit this is: install git or set COMMIT=<sha>."
  fi
  [[ "$tag" =~ ^[0-9a-zA-Z._-]{1,40}$ ]] || die "Invalid commit id: $tag"
  dir="$RELEASES/$tag"
  mkdir -p "$RELEASES"

  if [ -d "$dir" ] && [ "${FORCE:-0}" != "1" ]; then
    log "Release $tag already built, reusing it (FORCE=1 rebuilds)."
  else
    rm -rf "$dir"
    build "$dir" || { rm -rf "$dir"; die "Build failed. The running release was not touched."; }
  fi

  old="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
  log "Switching to $tag"
  point_to "$dir"
  start_release "$APP_ROOT/current"

  if wait_healthy; then
    if [ -n "$old" ] && [ "$old" != "$(readlink -f "$dir")" ]; then
      ln -sfn "$old" "$APP_ROOT/previous"
    fi
    log "Deployment successful. Release: $tag"
    prune
  else
    log "Release $tag is not healthy. Last log lines:"
    pm2 logs --nostream --lines 25 "$PM2_PREFIX-backend" 2>&1 | tail -30 >&2 || true
    pm2 logs --nostream --lines 25 "$PM2_PREFIX-web" 2>&1 | tail -30 >&2 || true
    if [ -n "$old" ] && [ -d "$old" ]; then
      log "Rolling back to $(basename "$old")"
      point_to "$old"
      start_release "$APP_ROOT/current"
      wait_healthy && log "Rollback successful." || log "Rollback did not become healthy either."
    else
      log "No earlier release to roll back to."
    fi
    exit 1
  fi
}

rollback() {
  check_tools
  [ -L "$APP_ROOT/previous" ] || die "No previous release recorded."
  local target current
  target="$(readlink -f "$APP_ROOT/previous")"
  current="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
  [ -d "$target" ] || die "Previous release folder is gone: $target"

  log "Rolling back to $(basename "$target")"
  point_to "$target"
  start_release "$APP_ROOT/current"
  if wait_healthy; then
    [ -n "$current" ] && ln -sfn "$current" "$APP_ROOT/previous"
    log "Rollback successful."
  else
    if [ -n "$current" ] && [ -d "$current" ]; then
      log "Target is not healthy. Restoring $(basename "$current")"
      point_to "$current"
      start_release "$APP_ROOT/current"
    fi
    die "Rollback failed health checks."
  fi
}

status() {
  echo "Current : $(basename "$(readlink -f "$APP_ROOT/current" 2>/dev/null || echo none)")"
  echo "Previous: $(basename "$(readlink -f "$APP_ROOT/previous" 2>/dev/null || echo none)")"
  echo "Releases:"; ls -1t "$RELEASES" 2>/dev/null | sed 's/^/  /'
  pm2 describe "$PM2_PREFIX-web" >/dev/null 2>&1 && pm2 list || echo "(PM2 processes not running)"
}

case "${1:-deploy}" in
  deploy) deploy ;;
  rollback) rollback ;;
  status) status ;;
  *) die "usage: $0 [deploy|rollback|status]" ;;
esac
