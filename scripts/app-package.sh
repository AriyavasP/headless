#!/usr/bin/env bash
# Package the Go backend and Next web images for the dev server app stack.
# Usage: SITE_URL=https://dev.1577shop.net scripts/app-package.sh
set -euo pipefail

log() { printf '[app-package] %s\n' "$*"; }
die() { printf '[app-package] ERROR: %s\n' "$*" >&2; exit 1; }

if [ -z "${SITE_URL:-}" ]; then
  die "SITE_URL is required (empty means the live shop build, indexable; never for dev)"
fi
case "$SITE_URL" in
  */) die "SITE_URL must not have a trailing slash" ;;
esac
case "$SITE_URL" in
  https://*|http://*) ;;
  *) die "SITE_URL must start with https:// or http://" ;;
esac

for tool in git docker tar gzip; do
  command -v "$tool" >/dev/null 2>&1 || die "missing command: $tool"
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

tag="$(git rev-parse --short=12 HEAD)" || die "cannot read git HEAD"
if [ -n "$(git status --porcelain)" ]; then
  log "WARNING: uncommitted changes are NOT included (we build from the commit)"
fi

tmp="$(mktemp -d)"
cleanup() { rm -rf "$tmp"; }
trap cleanup EXIT

mkdir -p "$tmp/src"
git archive --format=tar HEAD | tar -x -C "$tmp/src"

log "Building rea-backend:$tag..."
docker build --platform linux/amd64 -t "rea-backend:$tag" -f "$tmp/src/backend/Dockerfile" "$tmp/src/backend"

log "Building rea-web:$tag (SITE_URL=$SITE_URL)..."
docker build --platform linux/amd64 --build-arg SITE_URL="$SITE_URL" -t "rea-web:$tag" -f "$tmp/src/Dockerfile" "$tmp/src"

bundle="$tmp/rea-app-$tag"
mkdir -p "$bundle"
log "Saving images..."
if ! docker save "rea-backend:$tag" "rea-web:$tag" | gzip -1 > "$bundle/images.tar.gz"; then
  die "docker save failed"
fi
printf '%s\n' "$tag" > "$bundle/TAG"
printf '%s\n' "$SITE_URL" > "$bundle/SITE_URL"
cp "$ROOT/ci/dev-stack/docker-compose.app.yml" "$bundle/docker-compose.app.yml"
cp "$ROOT/ci/dev-stack/app.env.example" "$bundle/app.env.example"
cp "$ROOT/scripts/dev-stack.sh" "$bundle/dev-stack.sh"
chmod +x "$bundle/dev-stack.sh"

mkdir -p "$ROOT/dist"
rel_out="dist/rea-app-$tag.tar.gz"
out_file="$ROOT/$rel_out"
COPYFILE_DISABLE=1 tar -czf "$out_file" -C "$tmp" "rea-app-$tag"

entries="$(tar -tzf "$out_file")" || die "cannot read archive: $out_file"
while IFS= read -r entry; do
  [ -n "$entry" ] || continue
  base="${entry##*/}"
  case "$base" in
    .env*|app.env) die "archive contains secret file: $entry" ;;
  esac
done <<<"$entries"

if command -v sha256sum >/dev/null 2>&1; then
  sha="$(sha256sum "$out_file" | awk '{print $1}')"
else
  sha="$(shasum -a 256 "$out_file" | awk '{print $1}')"
fi
size="$(du -h "$out_file" | awk '{print $1}')"

log "Package: $rel_out"
log "Size: $size"
log "SHA256: $sha"
log "Next steps:"
log "  scp $rel_out <user>@<host>:/home/webdev/rea/"
log "  ssh <user>@<host> 'sha256sum /home/webdev/rea/rea-app-$tag.tar.gz'  # must match $sha"
log "  ssh <user>@<host> 'tar xzf /home/webdev/rea/rea-app-$tag.tar.gz -C /home/webdev/rea'"
log "  ssh <user>@<host> 'STACK_ROOT=/home/webdev/rea/dev-stack /home/webdev/rea/rea-app-$tag/dev-stack.sh app-install /home/webdev/rea/rea-app-$tag.tar.gz'"
