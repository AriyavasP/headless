#!/usr/bin/env bash
# Deploy the packaged FE/BE app bundle to the dev server.
# Usage: scripts/deploy-dev-app.sh [--dry-run]
set -euo pipefail

log() { printf '[deploy-dev-app] %s\n' "$*"; }
die() { printf '[deploy-dev-app] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage: scripts/deploy-dev-app.sh [--dry-run] [-h|--help]

Deploy the app bundle to the dev server (FE/BE).

Environment variables:
  SITE_URL     Build SITE_URL (default: https://dev.1577shop.net)
  REMOTE       SSH destination (default: webdev@cicd.1577shop.net)
  DRY_RUN      1 prints commands without running them
  ALLOW_DIRTY  1 allows deploy with uncommitted changes

Options:
  --dry-run    Print commands without running steps 1 to 5
  -h, --help   Show this help
EOF
}

DRY_RUN="${DRY_RUN:-0}"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done

SITE_URL="${SITE_URL:-https://dev.1577shop.net}"
H="${REMOTE:-webdev@cicd.1577shop.net}"
REMOTE_DIR="/home/webdev/rea"
STACK_ROOT="/home/webdev/rea/dev-stack"

for tool in git ssh scp shasum awk; do
  command -v "$tool" >/dev/null 2>&1 || die "missing command: $tool"
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ "${ALLOW_DIRTY:-0}" != "1" ] && [ -n "$(git status --porcelain)" ]; then
  die "git working tree has uncommitted changes; commit first or set ALLOW_DIRTY=1"
fi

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

run_app_package() {
  if [ "$DRY_RUN" = "1" ]; then
    printf '[deploy-dev-app] DRY-RUN: SITE_URL=%q %q\n' "$SITE_URL" "scripts/app-package.sh"
  else
    SITE_URL="$SITE_URL" scripts/app-package.sh
  fi
}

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

# Step 2: upload the package.
run_cmd scp "$local_file" "${H}:${REMOTE_DIR}/"

# Step 3: verify checksums.
if [ "$DRY_RUN" = "1" ]; then
  print_cmd shasum -a 256 "$local_file"
  print_cmd ssh "$H" "sha256sum ${REMOTE_DIR}/${N}.tar.gz"
else
  if ! local_sha="$(shasum -a 256 "$local_file" | awk '{print $1}')"; then
    die "failed to compute local sha256"
  fi
  if ! remote_sha="$(ssh "$H" "sha256sum ${REMOTE_DIR}/${N}.tar.gz" | awk '{print $1}')"; then
    die "failed to compute remote sha256"
  fi
  if [ -z "$local_sha" ] || [ -z "$remote_sha" ]; then
    die "sha256 output was empty"
  fi
  if [ "$local_sha" != "$remote_sha" ]; then
    die "sha256 mismatch: local=$local_sha remote=$remote_sha"
  fi
fi

# Step 4: install the package on the server.
install_cmd="cd ${REMOTE_DIR} && tar xzf ${N}.tar.gz ${N}/dev-stack.sh && cp ${N}/dev-stack.sh dev-stack/ && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh app-install ${remote_file}"
run_cmd ssh "$H" "$install_cmd"

# Step 5: print the app status.
status_cmd="cd ${REMOTE_DIR} && STACK_ROOT=${STACK_ROOT} dev-stack/dev-stack.sh app-status"
run_cmd ssh "$H" "$status_cmd"
