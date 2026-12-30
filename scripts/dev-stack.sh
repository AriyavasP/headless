#!/usr/bin/env bash
# Run the dev Docker stack for WordPress, Redis, Postgres and Mailpit.
#
#   dev-stack.sh install BUNDLE.tar.gz [--replace]   first install, or replace WordPress files+DB with the bundle (--replace makes a backup first)
#   dev-stack.sh up | down | status | logs [service]
#   dev-stack.sh app-install BUNDLE.tar.gz   load the app images, start backend+web on SHARED_NET, health check, roll back to the previous tag on failure
#   dev-stack.sh app-rollback                switch the app back to the previous tag
#   dev-stack.sh app-status | app-logs [service]
#   dev-stack.sh backup                              dumps MariaDB + Postgres + tar of wp-content/uploads into $STACK_ROOT/backups (keeps newest KEEP_BACKUPS, default 7, per kind)
#   dev-stack.sh restore-db FILE.sql.gz              restore the WordPress DB from a backup (asks y/N unless YES=1)
#
# Settings: STACK_ROOT (default /srv/rea/dev-stack), HOST_STACK_ROOT and SHARED_NET (in $STACK_ROOT/.env, leave empty on a normal machine), KEEP_BACKUPS (default 7).
set -euo pipefail

STACK_ROOT="${STACK_ROOT:-/srv/rea/dev-stack}"
KEEP_BACKUPS="${KEEP_BACKUPS:-7}"
ENV_FILE="$STACK_ROOT/.env"
APP_ENV="$STACK_ROOT/app.env"
APP_STATE="$STACK_ROOT/.app-state"
BACKUPS_DIR="$STACK_ROOT/backups"
INCOMING_DIR="$STACK_ROOT/incoming"
LAST_BACKUP_STAMP=""

log() { printf '[dev-stack] %s\n' "$*"; }
die() { printf '[dev-stack] ERROR: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'USAGE'
Usage: dev-stack.sh <command> [args]

Commands:
  install BUNDLE.tar.gz [--replace]   first install, or replace WordPress files+DB with the bundle (--replace makes a backup first)
  up | down | status | logs [service]
  app-install BUNDLE.tar.gz   load the app images, start backend+web on SHARED_NET, health check, roll back to the previous tag on failure
  app-rollback                switch the app back to the previous tag
  app-status | app-logs [service]
  backup                              dumps MariaDB + Postgres + tar of wp-content/uploads into $STACK_ROOT/backups (keeps newest KEEP_BACKUPS, default 7, per kind)
  restore-db FILE.sql.gz              restore the WordPress DB from a backup (asks y/N unless YES=1)
  plugin-install FILE.tar.gz          install the rea-auth plugin from a tar.gz (backs up and restores on failure)
  help                                show this help
USAGE
}

dc() {
  local shared
  shared="$(env_value SHARED_NET)"
  if [ -n "$shared" ]; then
    docker compose --project-directory "$STACK_ROOT" -f "$STACK_ROOT/docker-compose.yml" -f "$STACK_ROOT/docker-compose.override.yml" --env-file "$STACK_ROOT/.env" "$@"
  else
    docker compose --project-directory "$STACK_ROOT" -f "$STACK_ROOT/docker-compose.yml" --env-file "$STACK_ROOT/.env" "$@"
  fi
}

dca() {
  local tag="$1" shared
  shift
  shared="$(env_value SHARED_NET)"
  REA_TAG="$tag" SHARED_NET="$shared" docker compose --project-directory "$STACK_ROOT" -f "$STACK_ROOT/docker-compose.app.yml" "$@"
}

env_value() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true; }

app_env_value() { grep -E "^$1=" "$APP_ENV" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true; }

host_path() {
  local path="$1" host_root
  host_root="$(env_value HOST_STACK_ROOT)"
  if [ -z "$host_root" ]; then
    printf '%s' "$path"
    return 0
  fi
  if [ "$path" = "$STACK_ROOT" ]; then
    printf '%s' "$host_root"
    return 0
  fi
  case "$path" in
    "$STACK_ROOT"/*)
      printf '%s%s' "${host_root%/}" "${path#$STACK_ROOT}"
      ;;
    *)
      die "path outside STACK_ROOT cannot be shared with the Docker host: $path"
      ;;
  esac
}

preconditions() {
  command -v docker >/dev/null 2>&1 || die "missing command: docker"
  docker compose version >/dev/null 2>&1 || die "docker compose is not available"
  [ -f "$ENV_FILE" ] || die "$ENV_FILE not found"
  local mode
  if stat -c %a "$ENV_FILE" >/dev/null 2>&1; then
    mode="$(stat -c %a "$ENV_FILE")"
  else
    mode="$(stat -f %Lp "$ENV_FILE" 2>/dev/null || true)"
  fi
  if [ "$mode" != "600" ]; then
    log "WARNING: $ENV_FILE mode is ${mode:-unknown} (expected 600)"
  fi
}

wp_root_local() {
  printf '%s' "$STACK_ROOT/wordpress"
}

check_stack_access() {
  local shared_net host_root token seen
  shared_net="$(env_value SHARED_NET)"
  if [ -n "$shared_net" ]; then
    docker network inspect "$shared_net" >/dev/null 2>&1 || die "network $shared_net not found"
  fi
  host_root="$(env_value HOST_STACK_ROOT)"
  if [ -n "$host_root" ]; then
    token="$(date +%s$$)"
    printf '%s' "$token" > "$STACK_ROOT/.host-check"
    seen="$(docker run --rm -v "$host_root:/s:ro" alpine:3.20 cat /s/.host-check 2>/dev/null || true)"
    rm -f "$STACK_ROOT/.host-check"
    [ "$seen" = "$token" ] || die "HOST_STACK_ROOT does not point to STACK_ROOT on the Docker host"
  fi
}

wp() {
  dc run --rm --no-deps --entrypoint wp wp-cli --path=/var/www/html "$@"
}

wait_healthy() {
  local svc="$1" i cid status
  i=1
  while [ "$i" -le 60 ]; do
    cid="$(dc ps -q "$svc" 2>/dev/null || true)"
    if [ -n "$cid" ]; then
      status="$(docker inspect -f '{{.State.Health.Status}}' "$cid" 2>/dev/null || true)"
      if [ "$status" = "healthy" ]; then
        return 0
      fi
    fi
    i=$((i + 1))
    sleep 2
  done
  dc logs --tail 50 "$svc" >&2 || true
  die "service $svc did not become healthy"
}

drop_recreate_wp_db() {
  dc exec -T db sh -c 'exec mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -e "$1"' sh "DROP DATABASE IF EXISTS wordpress; CREATE DATABASE wordpress CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; GRANT ALL PRIVILEGES ON wordpress.* TO 'wordpress'@'%'; FLUSH PRIVILEGES;"
}

import_wp_db() {
  local file="$1"
  if ! gzip -dc "$file" | dc exec -T db sh -c 'exec mariadb -uwordpress -p"$MARIADB_PASSWORD" wordpress'; then
    die "database import failed: $file"
  fi
}

check_url() {
  local path="$1" i
  i=1
  while [ "$i" -le 15 ]; do
    if dc exec -T web wget -q -O /dev/null --header 'X-Forwarded-Proto: https' "http://127.0.0.1$path"; then
      log "OK: $path"
      return 0
    fi
    if [ "$i" -lt 15 ]; then
      sleep 2
    fi
    i=$((i + 1))
  done
  log "FAIL: $path"
  return 1
}

check_redis() {
  local ping
  ping="$(dc exec -T redis sh -c 'redis-cli -a "$REDIS_PASSWORD" --no-auth-warning ping' 2>/dev/null | tr -d '\r\n' || true)"
  [ "$ping" = "PONG" ]
}

check_postgres() {
  dc exec -T postgres pg_isready >/dev/null 2>&1
}

prune_backups() {
  local prefix="$1" keep="$2" files f
  files="$(ls -1t "$BACKUPS_DIR/$prefix"-* 2>/dev/null | tail -n +"$((keep + 1))" || true)"
  [ -n "$files" ] || return 0
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    rm -f "$f"
  done <<<"$files"
}

cmd_backup() {
  case "$KEEP_BACKUPS" in
    ''|*[!0-9]*) die "KEEP_BACKUPS must be a number" ;;
  esac
  mkdir -p "$BACKUPS_DIR"
  local stamp db_file pg_file up_file wp_root
  stamp="$(date +%Y%m%d-%H%M%S)"
  db_file="$BACKUPS_DIR/wp-db-$stamp.sql.gz"
  pg_file="$BACKUPS_DIR/pg-$stamp.sql.gz"
  up_file="$BACKUPS_DIR/wp-uploads-$stamp.tar.gz"

  log "Backing up MariaDB..."
  if ! dc exec -T db sh -c 'exec mariadb-dump -uroot -p"$MARIADB_ROOT_PASSWORD" --single-transaction --quick --no-tablespaces wordpress' | gzip > "$db_file"; then
    die "MariaDB backup failed"
  fi

  log "Backing up Postgres..."
  if ! dc exec -T postgres sh -c 'exec pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$pg_file"; then
    die "Postgres backup failed"
  fi

  wp_root="$(wp_root_local)"
  if [ -d "$wp_root/wp-content/uploads" ]; then
    log "Backing up wp-content/uploads..."
    if ! dc run --rm --no-deps --user 0 --entrypoint tar wp-cli -czf - -C /var/www/html/wp-content uploads > "$up_file"; then
      die "uploads backup failed"
    fi
  fi

  chmod 600 "$db_file" "$pg_file"
  [ -s "$db_file" ] || die "backup file is empty: $db_file"
  [ -s "$pg_file" ] || die "backup file is empty: $pg_file"
  if [ -f "$up_file" ]; then
    chmod 600 "$up_file"
    [ -s "$up_file" ] || die "backup file is empty: $up_file"
  fi

  LAST_BACKUP_STAMP="$stamp"
  prune_backups wp-db "$KEEP_BACKUPS"
  prune_backups pg "$KEEP_BACKUPS"
  prune_backups wp-uploads "$KEEP_BACKUPS"
  log "Backup complete: $BACKUPS_DIR (stamp $stamp)"
}

cmd_restore_db() {
  local file="${1:-}" answer
  [ -n "$file" ] || die "usage: $0 restore-db FILE.sql.gz"
  [ -f "$file" ] || die "file not found: $file"
  if [ "${YES:-0}" != "1" ]; then
    printf '[dev-stack] Restore %s into WordPress DB? [y/N] ' "$file"
    answer=""
    read -r answer || true
    case "$answer" in
      y|Y|yes|YES) ;;
      *) die "Aborted" ;;
    esac
  fi
  dc stop wordpress wp-cli
  drop_recreate_wp_db
  import_wp_db "$file"
  dc start wordpress wp-cli
  wp cache flush
}

cmd_status() {
  dc ps
  check_url "/wp-json/" || true
  check_url "/wp-json/wc/store/v1/products?per_page=1" || true
  if check_redis; then
    log "OK: redis ping"
  else
    log "FAIL: redis ping"
  fi
  if check_postgres; then
    log "OK: postgres pg_isready"
  else
    log "FAIL: postgres pg_isready"
  fi
}

cmd_logs() {
  dc logs --tail 200 -f "$@"
}

cmd_up() {
  check_stack_access
  dc up -d
}

cmd_down() {
  # Never pass -v: volumes keep the data.
  dc down
}

app_preconditions() {
  local shared mode key val app_secret env_secret gtm
  shared="$(env_value SHARED_NET)"
  [ -n "$shared" ] || die "app needs SHARED_NET in $ENV_FILE"
  docker network inspect "$shared" >/dev/null 2>&1 || die "network $shared not found"
  [ -f "$APP_ENV" ] || die "$APP_ENV not found"
  if stat -c %a "$APP_ENV" >/dev/null 2>&1; then
    mode="$(stat -c %a "$APP_ENV")"
  else
    mode="$(stat -f %Lp "$APP_ENV" 2>/dev/null || true)"
  fi
  if [ "$mode" != "600" ]; then
    log "WARNING: $APP_ENV mode is ${mode:-unknown} (expected 600)"
  fi
  for key in BACKEND_API_KEY REA_AUTH_SECRET WOOCOMMERCE_BASE_URL DATABASE_URL REDIS_URL SITE_URL PUBLIC_URL; do
    val="$(app_env_value "$key")"
    [ -n "$val" ] || die "$key is empty in $APP_ENV"
  done
  app_secret="$(app_env_value REA_AUTH_SECRET)"
  env_secret="$(env_value REA_AUTH_SECRET)"
  [ "$app_secret" = "$env_secret" ] || die "REA_AUTH_SECRET differs between .env and app.env"
  gtm="$(app_env_value GTM_ID)"
  [ -z "$gtm" ] || die "GTM_ID must stay empty until the cookie consent banner exists (PDPA)"
}

app_health() {
  local tag="$1" i
  i=1
  while [ "$i" -le 60 ]; do
    if dca "$tag" exec -T frontend wget -q -O /dev/null http://127.0.0.1:3000/ && \
       dca "$tag" exec -T frontend wget -q -O /dev/null http://backend:8080/readyz; then
      log "OK: app health ($tag)"
      return 0
    fi
    if [ "$i" -lt 60 ]; then
      sleep 2
    fi
    i=$((i + 1))
  done
  log "FAIL: app health ($tag)"
  return 1
}

app_switch() {
  local tag="$1"
  dca "$tag" up -d --remove-orphans || return 1
  app_health "$tag"
}

cmd_app_install() {
  local file="${1:-}" top first listing bad line req tag bundle prev site_url app_site public_url public_host
  [ -n "$file" ] || die "usage: $0 app-install BUNDLE.tar.gz"
  [ "$#" -eq 1 ] || die "usage: $0 app-install BUNDLE.tar.gz"
  [ -f "$file" ] || die "bundle not found: $file"

  listing="$(tar -tzf "$file" 2>/dev/null)" || die "cannot read bundle: $file"
  [ -n "$listing" ] || die "empty bundle: $file"
  first="${listing%%$'\n'*}"
  top="${first%%/*}"
  [[ "$top" =~ ^rea-app-[0-9a-zA-Z._-]+$ ]] || die "not a rea-app bundle: $file"

  if grep -q '^/' <<<"$listing"; then
    die "bundle contains absolute paths"
  fi
  if grep -qE '(^|/)\.\.(/|$)' <<<"$listing"; then
    die "bundle contains unsafe paths"
  fi

  bad=0
  while IFS= read -r line; do
    case "$line" in
      "$top"/*) ;;
      *) bad=$((bad + 1)) ;;
    esac
  done <<<"$listing"
  [ "$bad" -eq 0 ] || die "bundle contains paths outside $top/"

  for req in images.tar.gz TAG SITE_URL docker-compose.app.yml app.env.example; do
    grep -qxF "$top/$req" <<<"$listing" || die "bundle missing $req"
  done

  mkdir -p "$INCOMING_DIR"
  bundle="$INCOMING_DIR/$top"
  rm -rf "$bundle"
  tar xzf "$file" -C "$INCOMING_DIR"
  [ -d "$bundle" ] || die "bundle did not unpack to $bundle"

  tag="$(tr -d '\r\n' < "$bundle/TAG" || true)"
  [ -n "$tag" ] || die "TAG is empty"
  [[ "$tag" =~ ^[0-9a-zA-Z._-]+$ ]] || die "invalid TAG: $tag"

  cp "$bundle/docker-compose.app.yml" "$STACK_ROOT/docker-compose.app.yml"
  cp "$bundle/app.env.example" "$STACK_ROOT/app.env.example"

  if [ ! -f "$APP_ENV" ]; then
    cp "$STACK_ROOT/app.env.example" "$APP_ENV"
    chmod 600 "$APP_ENV"
    die "fill $APP_ENV then run app-install again"
  fi

  app_preconditions

  site_url="$(tr -d '\r\n' < "$bundle/SITE_URL" || true)"
  app_site="$(app_env_value SITE_URL)"
  if [ "$site_url" != "$app_site" ]; then
    die "SITE_URL differs: bundle=$site_url app.env=$app_site"
  fi

  log "Loading app images (tag $tag)..."
  gzip -dc "$bundle/images.tar.gz" | docker load || die "docker load failed"

  prev=""
  if [ -f "$APP_STATE/current" ]; then
    prev="$(tr -d '\r\n' < "$APP_STATE/current" || true)"
  fi

  if app_switch "$tag"; then
    mkdir -p "$APP_STATE"
    if [ -n "$prev" ] && [ "$prev" != "$tag" ]; then
      printf '%s\n' "$prev" > "$APP_STATE/previous"
    fi
    printf '%s\n' "$tag" > "$APP_STATE/current"
    public_url="$(app_env_value PUBLIC_URL)"
    public_host="${public_url#*://}"
    public_host="${public_host%%/*}"
    log "App installed: tag $tag"
    log "Set these tunnel routes:"
    log "$public_host: path ws/.* -> http://rea-dev-backend:8080, everything else -> http://rea-dev-frontend:3000"
    prune_incoming
  else
    dca "$tag" ps >&2 || true
    dca "$tag" logs --tail 80 backend frontend >&2 || true
    if [ -n "$prev" ]; then
      log "Rolling back to previous tag: $prev"
      if app_switch "$prev"; then
        log "Rollback healthy: $prev"
      else
        log "Rollback did not become healthy: $prev"
      fi
      die "new tag unhealthy"
    fi
    die "app unhealthy, no previous tag"
  fi
}

cmd_app_rollback() {
  local prev cur
  prev=""
  if [ -f "$APP_STATE/previous" ]; then
    prev="$(tr -d '\r\n' < "$APP_STATE/previous" || true)"
  fi
  [ -n "$prev" ] || die "no previous tag"
  cur=""
  if [ -f "$APP_STATE/current" ]; then
    cur="$(tr -d '\r\n' < "$APP_STATE/current" || true)"
  fi
  log "Rolling back to tag: $prev"
  app_switch "$prev" || die "rollback tag $prev is unhealthy"
  printf '%s\n' "$prev" > "$APP_STATE/current"
  if [ -n "$cur" ]; then
    printf '%s\n' "$cur" > "$APP_STATE/previous"
  else
    rm -f "$APP_STATE/previous"
  fi
  log "Rollback done: current $prev, previous ${cur:-none}"
}

cmd_app_status() {
  local cur prev
  cur=""
  prev=""
  if [ -f "$APP_STATE/current" ]; then
    cur="$(tr -d '\r\n' < "$APP_STATE/current" || true)"
  fi
  if [ -f "$APP_STATE/previous" ]; then
    prev="$(tr -d '\r\n' < "$APP_STATE/previous" || true)"
  fi
  if [ -z "$cur" ]; then
    log "app not installed"
    return 0
  fi
  log "current: $cur"
  log "previous: ${prev:-none}"
  dca "$cur" ps
  if dca "$cur" exec -T frontend wget -q -O /dev/null http://127.0.0.1:3000/; then
    log "OK: http://127.0.0.1:3000/"
  else
    log "FAIL: http://127.0.0.1:3000/"
  fi
  if dca "$cur" exec -T frontend wget -q -O /dev/null http://backend:8080/readyz; then
    log "OK: http://backend:8080/readyz"
  else
    log "FAIL: http://backend:8080/readyz"
  fi
}

cmd_app_logs() {
  local cur
  cur=""
  if [ -f "$APP_STATE/current" ]; then
    cur="$(tr -d '\r\n' < "$APP_STATE/current" || true)"
  fi
  [ -n "$cur" ] || die "app not installed"
  dca "$cur" logs --tail 200 -f "$@"
}

prune_incoming() {
  local prefix old dir
  for prefix in wp-dev- rea-app-; do
    old="$(ls -1dt "$INCOMING_DIR/$prefix"* 2>/dev/null | tail -n +4 || true)"
    [ -n "$old" ] || continue
    while IFS= read -r dir; do
      [ -n "$dir" ] || continue
      [ -d "$dir" ] || continue
      rm -rf "$dir"
    done <<<"$old"
  done
}

cmd_plugin_install() {
  local file="${1:-}" listing bad line unpacked stamp wp_plugins plugin_dir backup_file
  [ -n "$file" ] || die "usage: $0 plugin-install FILE.tar.gz"
  [ "$#" -eq 1 ] || die "usage: $0 plugin-install FILE.tar.gz"
  [ -f "$file" ] || die "plugin archive not found: $file"

  listing="$(tar -tzf "$file" 2>/dev/null)" || die "cannot read plugin archive: $file"
  [ -n "$listing" ] || die "empty plugin archive: $file"

  if grep -q '^/' <<<"$listing"; then
    die "plugin archive contains absolute paths"
  fi
  if grep -qE '(^|/)\.\.(/|$)' <<<"$listing"; then
    die "plugin archive contains unsafe paths"
  fi

  bad=0
  while IFS= read -r line; do
    case "$line" in
      rea-auth/*) ;;
      *) bad=$((bad + 1)) ;;
    esac
  done <<<"$listing"
  [ "$bad" -eq 0 ] || die "plugin archive contains paths outside rea-auth/"
  grep -qxF "rea-auth/rea-auth.php" <<<"$listing" || die "plugin archive missing rea-auth/rea-auth.php"

  check_stack_access

  wp_plugins="$STACK_ROOT/wordpress/wp-content/plugins"
  plugin_dir="$wp_plugins/rea-auth"
  [ -f "$plugin_dir/rea-auth.php" ] || die "installed plugin not found: $plugin_dir/rea-auth.php"

  stamp="$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$INCOMING_DIR"
  unpacked="$INCOMING_DIR/plugin-$stamp"
  rm -rf "$unpacked"
  mkdir -p "$unpacked"
  tar xzf "$file" -C "$unpacked"
  [ -d "$unpacked/rea-auth" ] || die "plugin archive did not unpack rea-auth/"

  if ! dc run --rm --no-deps --user 0 --entrypoint sh -v "$(host_path "$unpacked"):/in:ro" wp-cli -c 'set -e; files="$(find /in/rea-auth -type f -name "*.php")"; [ -n "$files" ] || exit 0; printf "%s\n" "$files" | while IFS= read -r f; do php -l "$f" || exit 1; done' </dev/null; then
    die "plugin lint failed: $file"
  fi

  mkdir -p "$BACKUPS_DIR"
  backup_file="$BACKUPS_DIR/plugin-rea-auth-$stamp.tar.gz"
  if ! dc run --rm --no-deps --user 0 --entrypoint tar wp-cli -czf - -C /var/www/html/wp-content/plugins rea-auth > "$backup_file" </dev/null; then
    die "plugin backup failed"
  fi
  chmod 600 "$backup_file"
  [ -s "$backup_file" ] || die "backup file is empty: $backup_file"

  if ! {
    dc run --rm --no-deps --user 0 --entrypoint sh -v "$(host_path "$unpacked"):/in:ro" wp-cli -c 'set -e; rm -rf /var/www/html/wp-content/plugins/rea-auth.new /var/www/html/wp-content/plugins/rea-auth.old; cp -R /in/rea-auth /var/www/html/wp-content/plugins/rea-auth.new; chown -R 82:82 /var/www/html/wp-content/plugins/rea-auth.new; mv /var/www/html/wp-content/plugins/rea-auth /var/www/html/wp-content/plugins/rea-auth.old; mv /var/www/html/wp-content/plugins/rea-auth.new /var/www/html/wp-content/plugins/rea-auth; rm -rf /var/www/html/wp-content/plugins/rea-auth.old' </dev/null &&
    check_url "/wp-json/" </dev/null &&
    check_url "/wp-json/rea/v1/coupons" </dev/null
  }; then
    if ! dc run --rm --no-deps --user 0 --entrypoint sh -v "$(host_path "$backup_file"):/backup.tar.gz:ro" wp-cli -c 'set -e; rm -rf /var/www/html/wp-content/plugins/rea-auth /var/www/html/wp-content/plugins/rea-auth.new /var/www/html/wp-content/plugins/rea-auth.old; tar -xzf /backup.tar.gz -C /var/www/html/wp-content/plugins; chown -R 82:82 /var/www/html/wp-content/plugins/rea-auth' </dev/null; then
      die "plugin restore failed"
    fi
    die "plugin swap or health check failed; previous plugin was restored"
  fi

  prune_backups plugin-rea-auth "$KEEP_BACKUPS"
  rm -rf "$unpacked"
  log "Plugin installed: rea-auth"
}

cmd_install() {
  local file="${1:-}" replace=0 top first listing bad line req
  [ -n "$file" ] || die "usage: $0 install BUNDLE.tar.gz [--replace]"
  if [ "${2:-}" = "--replace" ]; then
    replace=1
  elif [ -n "${2:-}" ]; then
    die "usage: $0 install BUNDLE.tar.gz [--replace]"
  fi
  [ "$#" -le 2 ] || die "usage: $0 install BUNDLE.tar.gz [--replace]"
  [ -f "$file" ] || die "bundle not found: $file"

  listing="$(tar -tzf "$file" 2>/dev/null)" || die "cannot read bundle: $file"
  [ -n "$listing" ] || die "empty bundle: $file"
  first="${listing%%$'\n'*}"
  top="${first%%/*}"
  [[ "$top" =~ ^wp-dev-[0-9a-zA-Z._-]+$ ]] || die "not a wp-dev bundle: $file"

  if grep -q '^/' <<<"$listing"; then
    die "bundle contains absolute paths"
  fi
  if grep -qE '(^|/)\.\.(/|$)' <<<"$listing"; then
    die "bundle contains unsafe paths"
  fi

  bad=0
  while IFS= read -r line; do
    case "$line" in
      "$top"/*) ;;
      *) bad=$((bad + 1)) ;;
    esac
  done <<<"$listing"
  [ "$bad" -eq 0 ] || die "bundle contains paths outside $top/"

  for req in db.sql.gz files.tar.gz SOURCE_URL stack/docker-compose.yml; do
    grep -qxF "$top/$req" <<<"$listing" || die "bundle missing $req"
  done

  mkdir -p "$INCOMING_DIR"
  local bundle="$INCOMING_DIR/$top"
  rm -rf "$bundle"
  tar xzf "$file" -C "$INCOMING_DIR"
  [ -d "$bundle" ] || die "bundle did not unpack to $bundle"

  local stack_file
  for stack_file in docker-compose.yml docker-compose.override.yml nginx.conf uploads.ini wp-config.php .env.example; do
    [ -f "$bundle/stack/$stack_file" ] || die "bundle missing stack/$stack_file"
    cp "$bundle/stack/$stack_file" "$STACK_ROOT/$stack_file"
  done

  local missing key val
  missing=""
  while IFS= read -r line; do
    case "$line" in
      ''|'#'*) continue ;;
    esac
    case "$line" in
      *=*) ;;
      *) continue ;;
    esac
    key="${line%%=*}"
    case "$key" in
      ''|*[!A-Za-z0-9_]*) continue ;;
    esac
    if ! grep -qE "^${key}=" "$ENV_FILE"; then
      missing="$missing $key"
    fi
  done < "$bundle/stack/.env.example"
  [ -z "$missing" ] || die "missing keys in $ENV_FILE:$missing"

  for key in WP_PUBLIC_URL REA_AUTH_SECRET WP_DB_PASSWORD DB_ROOT_PASSWORD REDIS_PASSWORD POSTGRES_PASSWORD; do
    val="$(env_value "$key")"
    [ -n "$val" ] || die "$key is empty in $ENV_FILE"
  done

  check_stack_access

  log "Starting database, Redis, Postgres and Mailpit..."
  dc up -d db redis postgres mailpit
  wait_healthy db
  wait_healthy redis
  wait_healthy postgres

  local tables wp_root
  tables="$(dc exec -T db sh -c 'exec mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=\"wordpress\""' | tr -d '[:space:]' || true)"
  case "$tables" in
    ''|*[!0-9]*) die "cannot read WordPress table count" ;;
  esac
  wp_root="$(wp_root_local)"

  if [ "$tables" -gt 0 ] || [ -d "$wp_root/wp-includes" ]; then
    if [ "$replace" -ne 1 ]; then
      die "WordPress already installed, run backup then install --replace"
    fi
    log "Replacing existing WordPress data..."
    cmd_backup
    dc stop wordpress web wp-cli
    drop_recreate_wp_db
  fi

  mkdir -p "$wp_root"
  dc run --rm --no-deps --user 0 --entrypoint sh -v "$(host_path "$bundle"):/bundle:ro" wp-cli -c 'set -e; find /var/www/html -mindepth 1 -maxdepth 1 ! -name wp-config.php -exec rm -rf {} +; tar -xzf /bundle/files.tar.gz -C /var/www/html; find /var/www/html -path /var/www/html/wp-config.php -prune -o -exec chown 82:82 {} +; rm -f /var/www/html/.maintenance'

  import_wp_db "$bundle/db.sql.gz"
  dc up -d wordpress web wp-cli

  local source_url new_url
  source_url="$(tr -d '\r\n' < "$bundle/SOURCE_URL" || true)"
  [ -n "$source_url" ] || die "SOURCE_URL is empty"
  new_url="$(env_value WP_PUBLIC_URL)"
  while [ "${new_url%/}" != "$new_url" ]; do
    new_url="${new_url%/}"
  done
  if [ "$source_url" != "$new_url" ]; then
    log "Rewriting WordPress URL: $source_url -> $new_url"
    wp search-replace "$source_url" "$new_url" --all-tables-with-prefix --precise --skip-columns=guid --report-changed-only
  fi

  local frontend_source rea_frontend
  frontend_source="${FRONTEND_SOURCE_URL:-http://localhost:3000}"
  rea_frontend="$(env_value REA_FRONTEND_URL)"
  if [ -n "$rea_frontend" ] && [ "$frontend_source" != "$rea_frontend" ]; then
    log "Rewriting frontend URL: $frontend_source -> $rea_frontend"
    wp search-replace "$frontend_source" "$rea_frontend" --all-tables-with-prefix --precise --skip-columns=guid --report-changed-only
  fi

  wp cache flush
  wp rewrite flush
  wp redis status || true

  local failed=0
  if check_url "/wp-json/"; then :; else failed=1; fi
  if check_url "/wp-json/wc/store/v1/products?per_page=1"; then :; else failed=1; fi
  if check_redis; then log "OK: redis ping"; else log "FAIL: redis ping"; failed=1; fi
  if check_postgres; then log "OK: postgres pg_isready"; else log "FAIL: postgres pg_isready"; failed=1; fi
  if [ "$failed" -ne 0 ]; then
    dc ps >&2 || true
    dc logs --tail 80 wordpress web >&2 || true
    if [ -n "$LAST_BACKUP_STAMP" ]; then
      log "Backup was made in $BACKUPS_DIR (stamp $LAST_BACKUP_STAMP)."
    fi
    die "health checks failed. No automatic rollback. Use restore-db with the backup if needed."
  fi

  prune_incoming

  local wp_public_url mailpit_port wp_http_port redis_port pg_port pg_db pg_user shared_net
  wp_public_url="$(env_value WP_PUBLIC_URL)"
  mailpit_port="$(env_value MAILPIT_PORT)"; mailpit_port="${mailpit_port:-8025}"
  wp_http_port="$(env_value WP_HTTP_PORT)"; wp_http_port="${wp_http_port:-8081}"
  redis_port="$(env_value REDIS_PORT)"; redis_port="${redis_port:-6379}"
  pg_port="$(env_value POSTGRES_PORT)"; pg_port="${pg_port:-5432}"
  pg_db="$(env_value POSTGRES_DB)"; pg_db="${pg_db:-rea}"
  pg_user="$(env_value POSTGRES_USER)"; pg_user="${pg_user:-rea}"
  shared_net="$(env_value SHARED_NET)"

  log "WordPress URL: $wp_public_url"
  if [ -n "$shared_net" ]; then
    log "Add these lines to shared/.env:"
    printf 'WOOCOMMERCE_BASE_URL=http://rea-dev-web\n'
    printf 'DATABASE_URL=postgres://%s:POSTGRES_PASSWORD@rea-dev-postgres:5432/%s?sslmode=disable\n' "$pg_user" "$pg_db"
    printf 'REDIS_URL=redis://:REDIS_PASSWORD@rea-dev-redis:6379/0\n'
    log "Mailpit: http://rea-dev-mailpit:8025 (from containers on SHARED_NET)"
    log "Tunnel: point the WordPress hostname to http://rea-dev-web:80"
  else
    log "Mailpit: 127.0.0.1:$mailpit_port"
    log "Add these lines to shared/.env:"
    printf 'WOOCOMMERCE_BASE_URL=http://127.0.0.1:%s\n' "$wp_http_port"
    printf 'DATABASE_URL=postgres://%s:POSTGRES_PASSWORD@127.0.0.1:%s/%s?sslmode=disable\n' "$pg_user" "$pg_port" "$pg_db"
    printf 'REDIS_URL=redis://:REDIS_PASSWORD@127.0.0.1:%s/0\n' "$redis_port"
  fi
  log "Then restart the app so it reads shared/.env again: pm2 restart rea-dev-backend rea-dev-web"
}

main() {
  local cmd="${1:-}"
  case "$cmd" in
    "")
      usage
      exit 2
      ;;
    help|-h|--help)
      usage
      exit 0
      ;;
    install|up|down|status|logs|backup|restore-db|app-install|app-rollback|app-status|app-logs|plugin-install)
      ;;
    *)
      usage
      exit 2
      ;;
  esac
  preconditions
  shift
  case "$cmd" in
    install) cmd_install "$@" ;;
    up) cmd_up ;;
    down) cmd_down ;;
    status) cmd_status ;;
    logs) cmd_logs "$@" ;;
    backup) cmd_backup ;;
    restore-db) cmd_restore_db "$@" ;;
    app-install) cmd_app_install "$@" ;;
    app-rollback) cmd_app_rollback ;;
    app-status) cmd_app_status ;;
    app-logs) cmd_app_logs "$@" ;;
    plugin-install) cmd_plugin_install "$@" ;;
  esac
}

main "$@"
