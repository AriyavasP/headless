#!/usr/bin/env bash
# Package the Mac dev WordPress (files + MariaDB) for the dev server Docker stack in ci/dev-stack/.
#
#   scripts/wp-dev-package.sh
#
# Writes dist/wp-dev-<YYYYmmdd-HHMM>.tar.gz and prints its sha256.
# Environment overrides: WP_DIR, DB_CONTAINER, DB_NAME, OUT_DIR.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WP_DIR="${WP_DIR:-$REPO_ROOT/../wordpress}"
DB_CONTAINER="${DB_CONTAINER:-wordpress-1577shop-new-db-1}"
DB_NAME="${DB_NAME:-wordpress}"
OUT_DIR="${OUT_DIR:-$REPO_ROOT/dist}"

TMP_DIR=""
cleanup() {
  if [ -n "$TMP_DIR" ]; then rm -rf "$TMP_DIR"; fi
}
trap cleanup EXIT

log() { printf '[wp-dev-package] %s\n' "$*"; }
die() { printf '[wp-dev-package] ERROR: %s\n' "$*" >&2; exit 1; }

check_tools() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null 2>&1 || die "missing command: $tool"
  done
}

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    die "need sha256sum or shasum"
  fi
}

main() {
  check_tools docker tar gzip
  [ -d "$WP_DIR" ] || die "WP_DIR not found: $WP_DIR"

  local running
  running="$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null || true)"
  [ "$running" = "true" ] || die "DB container is not running: $DB_CONTAINER"

  local stamp tmp bundle bundle_name out
  stamp="$(date +%Y%m%d-%H%M)"
  TMP_DIR="$(mktemp -d)"
  tmp="$TMP_DIR"
  bundle_name="wp-dev-$stamp"
  bundle="$tmp/$bundle_name"
  mkdir -p "$bundle/stack"

  log "Dumping $DB_NAME from $DB_CONTAINER..."
  if ! docker exec "$DB_CONTAINER" sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --quick --no-tablespaces --default-character-set=utf8mb4 "$0"' "$DB_NAME" | gzip -9 > "$bundle/db.sql.gz"; then
    die "database dump failed"
  fi

  local count
  count="$(gzip -dc "$bundle/db.sql.gz" | grep -c 'CREATE TABLE `wp_options`' || true)"
  [ "${count:-0}" -gt 0 ] || die "database dump does not contain wp_options"

  if ! docker exec "$DB_CONTAINER" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -e "$1" "$0"' "$DB_NAME" "SELECT option_value FROM wp_options WHERE option_name='siteurl'" > "$bundle/SOURCE_URL"; then
    die "cannot read source URL from database"
  fi
  [ -s "$bundle/SOURCE_URL" ] || die "source URL is empty"

  log "Packing WordPress files from $WP_DIR..."
  local tar_version no_xattrs
  tar_version="$(tar --version 2>/dev/null || true)"
  no_xattrs=""
  case "$tar_version" in
    *bsdtar*) no_xattrs="--no-xattrs" ;;
  esac
  COPYFILE_DISABLE=1 tar $no_xattrs \
    --exclude './mariadb' \
    --exclude './nginx' \
    --exclude './docker-compose.yml' \
    --exclude './wp-config.php' \
    --exclude './wp-config-docker.php' \
    --exclude './uploads.ini' \
    --exclude './.maintenance' \
    --exclude '*.DS_Store' \
    --exclude '*.bak*' \
    --exclude '*.sql' \
    --exclude '*.sql.gz' \
    --exclude '*.log' \
    --exclude './.git' \
    --exclude '.env*' \
    --exclude './wp-content/upgrade' \
    --exclude './wp-content/upgrade-temp-backup' \
    --exclude './wp-content/cache' \
    -czf "$bundle/files.tar.gz" -C "$WP_DIR" .

  cp "$REPO_ROOT/ci/dev-stack/docker-compose.yml" "$bundle/stack/"
  cp "$REPO_ROOT/ci/dev-stack/docker-compose.override.yml" "$bundle/stack/"
  cp "$REPO_ROOT/ci/dev-stack/nginx.conf" "$bundle/stack/"
  cp "$REPO_ROOT/ci/dev-stack/uploads.ini" "$bundle/stack/"
  cp "$REPO_ROOT/ci/dev-stack/wp-config.php" "$bundle/stack/"
  cp "$REPO_ROOT/ci/dev-stack/.env.example" "$bundle/stack/"
  cp "$REPO_ROOT/scripts/dev-stack.sh" "$bundle/dev-stack.sh"
  chmod +x "$bundle/dev-stack.sh"

  local listing
  listing="$(tar -tzf "$bundle/files.tar.gz")" || die "cannot list files.tar.gz"
  if grep -qxF './wp-config.php' <<<"$listing"; then
    die "files.tar.gz contains wp-config.php"
  fi
  if grep -qE '(^|/)\.env' <<<"$listing"; then
    die "files.tar.gz contains a .env file"
  fi
  if grep -qE '(^|/)mariadb(/|$)' <<<"$listing"; then
    die "files.tar.gz contains mariadb/"
  fi
  if [ -n "$(find "$bundle" -name '.env' -type f 2>/dev/null)" ]; then
    die "bundle contains a .env file"
  fi

  mkdir -p "$OUT_DIR"
  out="$OUT_DIR/$bundle_name.tar.gz"
  COPYFILE_DISABLE=1 tar $no_xattrs -czf "$out" -C "$tmp" "$bundle_name"

  local sha
  sha="$(sha256_file "$out")"
  log "Package ready: $out ($(du -h "$out" | awk '{print $1}'))"
  log "SHA256: $sha"
  log "Next steps:"
  log "  scp $out webdev@<host>:/tmp/"
  log "  ssh webdev@<host> 'sha256sum /tmp/$(basename "$out")'"
  log "  ssh webdev@<host> 'tar xzf /tmp/$(basename "$out") -C /tmp'"
  log "  /tmp/$bundle_name/dev-stack.sh install /tmp/$(basename "$out")"
}

main "$@"
