#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

WP_DIR="${WP_DIR:-$REPO_ROOT/../wordpress}"
LOCAL_WPCLI="${LOCAL_WPCLI:-wordpress-1577shop-wp-cli-1}"
REMOTE="${REMOTE:-webdev@cicd.1577shop.net}"
SSH_KEY="${SSH_KEY:-}"
STACK_ROOT="${STACK_ROOT:-/home/webdev/rea/dev-stack}"
PRODUCT_IDS="${PRODUCT_IDS:-202074,202079,205141,205145,205854}"
COUPON_CODES="${COUPON_CODES:-pc_XEDGWVXZ,rc_7CUGS7VD,pc_Q5BF3E7D,NPC_ADJ2ZUXB,MZAKCRHW}"

usage() {
  printf 'Usage: %s [--apply]\n' "$0" >&2
}

die() {
  printf '[promo-migrate] ERROR: %s\n' "$*" >&2
  exit 1
}

APPLY=0
if [ "$#" -gt 1 ]; then
  usage
  exit 2
fi
if [ "$#" -eq 1 ]; then
  if [ "$1" = "--apply" ]; then
    APPLY=1
  else
    usage
    exit 2
  fi
fi

[[ "$PRODUCT_IDS" =~ ^[0-9,]+$ ]] || die "PRODUCT_IDS must match ^[0-9,]+$"
[[ "$COUPON_CODES" =~ ^[A-Za-z0-9_,]+$ ]] || die "COUPON_CODES must match ^[A-Za-z0-9_,]+$"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

docker cp "$SCRIPT_DIR/promo-migrate.php" "$LOCAL_WPCLI:/tmp/promo-migrate.php"

RAW_OUTPUT="$(docker exec "$LOCAL_WPCLI" sh -c 'exec php -d memory_limit=768M "$(command -v wp)" eval-file /tmp/promo-migrate.php export "$0" "$1" --path=/var/www/html' "$PRODUCT_IDS" "$COUPON_CODES")"
JSON_LINE="$(printf '%s\n' "$RAW_OUTPUT" | grep '^PROMO_JSON:' | tail -1 || true)"
[ -n "$JSON_LINE" ] || die "export produced no PROMO_JSON line"
printf '%s\n' "${JSON_LINE#PROMO_JSON:}" > "$WORK/data.json"
[ -s "$WORK/data.json" ] || die "data.json is empty"

PLUGIN_DIR="$WP_DIR/wp-content/plugins/advanced-dynamic-pricing-for-woocommerce"
[ -d "$PLUGIN_DIR" ] || die "plugin directory not found: $PLUGIN_DIR"
COPYFILE_DISABLE=1 tar -czf "$WORK/adp.tar.gz" -C "$WP_DIR/wp-content/plugins" advanced-dynamic-pricing-for-woocommerce

UPLOAD_DIR="$WP_DIR/wp-content/uploads"
[ -d "$UPLOAD_DIR" ] || die "uploads directory not found: $UPLOAD_DIR"
python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1])); files=d.get("files", []); sys.stdout.write("\n".join(files) + ("\n" if files else ""))' "$WORK/data.json" > "$WORK/files.txt"
if [ -s "$WORK/files.txt" ]; then
  COPYFILE_DISABLE=1 tar -czf "$WORK/uploads.tar.gz" -C "$UPLOAD_DIR" -T "$WORK/files.txt"
else
  COPYFILE_DISABLE=1 tar -czf "$WORK/uploads.tar.gz" -C "$UPLOAD_DIR" -T /dev/null
fi

cp "$SCRIPT_DIR/promo-migrate.php" "$WORK/promo-migrate.php"
COPYFILE_DISABLE=1 tar -czf "$WORK/promo-migrate.tar.gz" -C "$WORK" promo-migrate.php data.json adp.tar.gz uploads.tar.gz

SSH_OPTS=()
if [ -n "$SSH_KEY" ]; then
  SSH_OPTS=(-i "$SSH_KEY" -o IdentitiesOnly=yes)
fi

ssh ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "$REMOTE" "mkdir -p \"$STACK_ROOT/incoming\""
scp ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "$WORK/promo-migrate.tar.gz" "$REMOTE:${STACK_ROOT}/incoming/promo-migrate.tar.gz"

ssh ${SSH_OPTS[@]+"${SSH_OPTS[@]}"} "$REMOTE" bash -s -- "$STACK_ROOT" "$APPLY" <<'REMOTE_SCRIPT'
set -euo pipefail

STACK_ROOT="$1"
APPLY="$2"
work="$STACK_ROOT/incoming/promo-migrate"
bundle="$STACK_ROOT/incoming/promo-migrate.tar.gz"

cleanup() {
  rm -rf "$work"
  rm -f "$bundle"
}
trap cleanup EXIT

rm -rf "$work"
mkdir -p "$work"
tar -xzf "$bundle" -C "$work"
chmod -R a+rX "$work"

ENV_FILE="$STACK_ROOT/.env"
env_value() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true; }
SHARED_NET="$(env_value SHARED_NET)"
HOST_STACK_ROOT="$(env_value HOST_STACK_ROOT)"

dc() {
  local shared
  shared="$(env_value SHARED_NET)"
  if [ -n "$shared" ]; then
    docker compose --project-directory "$STACK_ROOT" -f "$STACK_ROOT/docker-compose.yml" -f "$STACK_ROOT/docker-compose.override.yml" --env-file "$STACK_ROOT/.env" "$@"
  else
    docker compose --project-directory "$STACK_ROOT" -f "$STACK_ROOT/docker-compose.yml" --env-file "$STACK_ROOT/.env" "$@"
  fi
}

mount="$work"
if [ -n "$HOST_STACK_ROOT" ]; then
  mount="${HOST_STACK_ROOT%/}/incoming/promo-migrate"
fi

if [ "$APPLY" = "1" ]; then
  dc run --rm --no-deps --user 0 --entrypoint sh -v "$mount:/in:ro" wp-cli -c 'set -e; cd /var/www/html/wp-content; if [ ! -d plugins/advanced-dynamic-pricing-for-woocommerce ]; then tar -xzf /in/adp.tar.gz -C plugins; chown -R 82:82 plugins/advanced-dynamic-pricing-for-woocommerce; fi; up=/var/www/html/wp-content/uploads; tmp=/tmp/promo-uploads; rm -rf "$tmp"; mkdir -p "$tmp"; tar -xzf /in/uploads.tar.gz -C "$tmp"; cd "$tmp"; find . -type f -print | while IFS= read -r f; do rel="${f#./}"; dest="$up/$rel"; if [ ! -e "$dest" ]; then parent_rel="$(dirname "$rel")"; if [ "$parent_rel" != "." ]; then old_ifs=$IFS; IFS=/; cur="$up"; for part in $parent_rel; do cur="$cur/$part"; if [ ! -d "$cur" ]; then mkdir "$cur"; chown 82:82 "$cur"; fi; done; IFS=$old_ifs; fi; cp "$f" "$dest"; chown 82:82 "$dest"; fi; done; rm -rf "$tmp"' </dev/null
  dc run --rm --no-deps --entrypoint wp wp-cli --path=/var/www/html plugin activate advanced-dynamic-pricing-for-woocommerce </dev/null
fi

apply_arg=""
if [ "$APPLY" = "1" ]; then
  apply_arg="apply"
fi
dc run --rm --no-deps -v "$mount:/in:ro" --entrypoint wp wp-cli --path=/var/www/html eval-file /in/promo-migrate.php import /in/data.json $apply_arg </dev/null
REMOTE_SCRIPT
