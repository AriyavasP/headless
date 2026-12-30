#!/usr/bin/env bash
# Deploy the packaged FE/BE app bundle to the dev server.
# Usage: scripts/deploy-dev-app.sh [--dry-run]
set -euo pipefail

log() { printf '[deploy-dev-app] %s\n' "$*"; }
die() { printf '[deploy-dev-app] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: scripts/deploy-dev-app.sh [--dry-run] [--check] [-h|--help]

Deploy the app bundle to the dev server (FE/BE).

Environment variables:
  SITE_URL       Build SITE_URL (default: https://dev.1577shop.net)
  REMOTE         SSH destination (default: webdev@cicd.1577shop.net)
  SSH_CONFIG     SSH config file passed to ssh and scp with -F
  DRY_RUN        1 prints commands without running them
  ALLOW_DIRTY    1 allows deploy with uncommitted changes
  ALLOW_OLDER    1 warns instead of failing when the server tag is not an ancestor of HEAD
  DEPLOY_PLUGIN  1 also builds and installs the rea-auth WordPress plugin

Options:
  --dry-run    Print commands without running steps 1 to 5
  --check      Connect, print the server tag, commits and app status; no build or upload
  -h, --help   Show this help
EOF
}

CHECK=0
DRY_RUN="${DRY_RUN:-0}"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --check) CHECK=1 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done

SITE_URL="${SITE_URL:-https://dev.1577shop.net}"
H="${REMOTE:-webdev@cicd.1577shop.net}"
REMOTE_DIR="/home/webdev/rea"
STACK_ROOT="/home/webdev/rea/dev-stack"
SSH_CONFIG="${SSH_CONFIG:-}"
DEPLOY_PLUGIN="${DEPLOY_PLUGIN:-0}"
ALLOW_OLDER="${ALLOW_OLDER:-0}"

if [ -n "$SSH_CONFIG" ]; then
  [ -f "$SSH_CONFIG" ] || die "SSH_CONFIG not found: $SSH_CONFIG"
fi

for tool in git ssh scp shasum awk; do
  command -v "$tool" >/dev/null 2>&1 || die "missing command: $tool"
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

print_cmd() {
  printf '[deploy-dev-app] DRY-RUN:'
  printf ' %q' "$@"
  printf '\n'
}

run_cmd() {
  if [ "$DRY_RUN" = "1" ]; then
    print_cmd "$@"
  else
    "$@"
  fi
}

run_ssh() {
  if [ -n "$SSH_CONFIG" ]; then
    run_cmd ssh -F "$SSH_CONFIG" "$@"
  else
    run_cmd ssh "$@"
  fi
}

run_scp() {
  if [ -n "$SSH_CONFIG" ]; then
    run_cmd scp -F "$SSH_CONFIG" "$@"
  else
    run_cmd scp "$@"
  fi
}

ssh_exec() {
  if [ -n "$SSH_CONFIG" ]; then
    ssh -F "$SSH_CONFIG" "$@"
  else
    ssh "$@"
  fi
}

fetch_server_tag() {
  local raw
  raw="$(ssh_exec "$H" "if [ -f '${STACK_ROOT}/.app-state/current' ]; then cat '${STACK_ROOT}/.app-state/current'; fi")" || return 1
  printf '%s' "$raw" | tr -d '\r\n'
}

check_older_version() {
  local tag="${1:-}"
  if [ -z "$tag" ]; then
    log "WARNING: no deployed app tag on server; skipping older-version check"
    return 0
  fi
  if ! git cat-file -e "${tag}^{commit}" 2>/dev/null; then
    log "WARNING: server tag $tag is not a commit in this repo; skipping older-version check"
    return 0
  fi
  if git merge-base --is-ancestor "$tag" HEAD; then
    return 0
  fi
  if [ "$ALLOW_OLDER" = "1" ]; then
    log "WARNING: server tag $tag is not an ancestor of HEAD; deploying would remove commits now on the server (ALLOW_OLDER=1)"
    return 0
  fi
  die "server tag $tag is not an ancestor of HEAD; deploying would remove commits now on the server (set ALLOW_OLDER=1 to override)"
}

verify_upload() {
  local local_path="$1" remote_path="$2" local_sha remote_sha
  if [ "$DRY_RUN" = "1" ]; then
    print_cmd shasum -a 256 "$local_path"
    run_ssh "$H" "sha256sum ${remote_path}"
  else
    if ! local_sha="$(shasum -a 256 "$local_path" | awk '{print $1}')"; then
      die "failed to compute local sha256"
    fi
    if ! remote_sha="$(ssh_exec "$H" "sha256sum ${remote_path}" | awk '{print $1}')"; then
      die "failed to compute remote sha256"
    fi
    if [ -z "$local_sha" ] || [ -z "$remote_sha" ]; then
      die "sha256 output was empty"
    fi
    if [ "$local_sha" != "$remote_sha" ]; then
      die "sha256 mismatch: local=$local_sha remote=$remote_sha"
    fi
  fi
}

run_app_package() {
  if [ "$DRY_RUN" = "1" ]; then
    printf '[deploy-dev-app] DRY-RUN: SITE_URL=%q %q\n' "$SITE_URL" "scripts/app-package.sh"
  else
    SITE_URL="$SITE_URL" scripts/app-package.sh
  fi
}

if [ "$CHECK" = "1" ]; then
  server_tag="$(fetch_server_tag)" || die "failed to read deployed app tag from $H"
  log "Server app tag: ${server_tag:-none}"
  if [ -n "$server_tag" ] && git cat-file -e "${server_tag}^{commit}" 2>/dev/null; then
    git log --oneline "${server_tag}..HEAD"
  fi
  check_older_version "$server_tag"
  ssh_exec "$H" "cd ${REMOTE_DIR} && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh app-status" || die "failed to read app status from $H"
  exit 0
fi

if [ "${ALLOW_DIRTY:-0}" != "1" ] && [ -n "$(git status --porcelain)" ]; then
  die "git working tree has uncommitted changes; commit first or set ALLOW_DIRTY=1"
fi

if [ "$DRY_RUN" != "1" ]; then
  server_tag="$(fetch_server_tag)" || die "failed to read deployed app tag from $H"
  check_older_version "$server_tag"
fi

# Step 1: package the app from the current commit.
run_app_package

tag="$(git rev-parse --short=12 HEAD)" || die "cannot read git HEAD"
N="rea-app-$tag"
local_rel="dist/$N.tar.gz"
local_file="$ROOT/$local_rel"
remote_file="${REMOTE_DIR}/${N}.tar.gz"

if [ "$DRY_RUN" != "1" ] && [ ! -f "$local_file" ]; then
  die "package not found: $local_rel"
fi

plugin_rel="dist/rea-auth-${tag}.tar.gz"
local_plugin_file="$ROOT/$plugin_rel"
remote_plugin_file="${REMOTE_DIR}/rea-auth-${tag}.tar.gz"
if [ "$DEPLOY_PLUGIN" = "1" ]; then
  run_cmd mkdir -p dist
  run_cmd git archive --format=tar.gz --prefix=rea-auth/ -o "$plugin_rel" HEAD:wordpress-plugin/rea-auth
  if [ "$DRY_RUN" != "1" ] && [ ! -f "$local_plugin_file" ]; then
    die "plugin package not found: $plugin_rel"
  fi
fi

# Step 2: upload the package.
run_scp "$local_file" "${H}:${REMOTE_DIR}/"
if [ "$DEPLOY_PLUGIN" = "1" ]; then
  run_scp "$local_plugin_file" "${H}:${REMOTE_DIR}/"
fi

# Step 3: verify checksums.
verify_upload "$local_file" "${REMOTE_DIR}/${N}.tar.gz"
if [ "$DEPLOY_PLUGIN" = "1" ]; then
  verify_upload "$local_plugin_file" "${REMOTE_DIR}/rea-auth-${tag}.tar.gz"
fi

# Step 4: install the package on the server.
stage_cmd="cd ${REMOTE_DIR} && tar xzf ${N}.tar.gz ${N}/dev-stack.sh && cp ${N}/dev-stack.sh dev-stack/"
run_ssh "$H" "$stage_cmd"
if [ "$DEPLOY_PLUGIN" = "1" ]; then
  plugin_install_cmd="cd ${REMOTE_DIR} && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh plugin-install ${remote_plugin_file}"
  run_ssh "$H" "$plugin_install_cmd"
fi
install_cmd="cd ${REMOTE_DIR} && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh app-install ${remote_file}"
run_ssh "$H" "$install_cmd"

# Step 5: print the app status.
status_cmd="cd ${REMOTE_DIR} && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh app-status"
run_ssh "$H" "$status_cmd"
