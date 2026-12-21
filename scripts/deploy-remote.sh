#!/usr/bin/env bash
# Usage: deploy-remote.sh <check|deploy|rollback|status> [tag]
set -euo pipefail

STATE_DIR=".state"
CURRENT_FILE="$STATE_DIR/current"
PREVIOUS_FILE="$STATE_DIR/previous"

log() { printf '[deploy-remote] %s\n' "$*"; }
die() { printf '[deploy-remote] ERROR: %s\n' "$*" >&2; exit 1; }

subcommand="${1:-}"
case "$subcommand" in
    check) ;;
    deploy|rollback|status)
        if [ -z "${PROJECT:-}" ]; then die "PROJECT is required"; fi
        if [ -z "${REGISTRY:-}" ]; then die "REGISTRY is required"; fi
        export REGISTRY
        ;;
    *) die "Unknown subcommand: ${subcommand:-none}" ;;
esac

COMPOSE="docker compose -p ${PROJECT:-unset} -f docker-compose.server.yml --env-file .env"

wait_healthy() {
    local tag="$1"
    local backend_port web_port

    backend_port="$(grep -E '^BACKEND_PORT=' .env | cut -d= -f2- || true)"
    web_port="$(grep -E '^WEB_PORT=' .env | cut -d= -f2- || true)"
    backend_port="${backend_port:-8090}"
    web_port="${web_port:-3300}"

    local endpoint_backend="http://127.0.0.1:${backend_port}/readyz"
    local endpoint_web="http://127.0.0.1:${web_port}/"

    log "Waiting up to 120s for backend and web to become healthy (tag: $tag)..."
    local i=0
    while [ $i -lt 60 ]; do
        if curl -fsS "$endpoint_backend" >/dev/null 2>&1 && \
           curl -fsS -o /dev/null "$endpoint_web" >/dev/null 2>&1; then
            log "Health checks passed."
            return 0
        fi
        sleep 2
        i=$((i+1))
    done
    return 1
}

prune_images() {
    log "Pruning old images for $REGISTRY/rea-backend and $REGISTRY/rea-web..."
    local current_tag previous_tag
    current_tag="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
    previous_tag="$(cat "$PREVIOUS_FILE" 2>/dev/null || true)"
    local repo tag count

    for repo in "$REGISTRY/rea-backend" "$REGISTRY/rea-web"; do
        local tags
        tags="$(docker image ls --format '{{.Tag}}' "$repo" 2>/dev/null || true)"
        count=0
        while read -r tag; do
            [ -z "$tag" ] && continue
            if [ "$tag" = "$current_tag" ] || [ "$tag" = "$previous_tag" ]; then
                continue
            fi
            count=$((count+1))
            if [ $count -gt 3 ]; then
                log "Removing ${repo}:${tag}"
                docker image rm "${repo}:${tag}" >/dev/null || true
            fi
        done <<< "$tags"
    done
}

check() {
    command -v docker >/dev/null 2>&1 || die "docker not found"
    docker compose version >/dev/null 2>&1 || die "docker compose not found"

    local arch
    arch="$(uname -m)"
    if [ "$arch" != "x86_64" ] && [ "$arch" != "amd64" ]; then
        die "unsupported architecture: $arch"
    fi

    echo "check ok"
}

deploy() {
    local tag="${1:-}"
    [ -n "$tag" ] || die "tag required"
    [[ "$tag" =~ ^[0-9a-zA-Z._-]{1,128}$ ]] || die "Invalid tag: $tag"

    [ -f .env ] || die ".env not found"
    [ -f docker-compose.server.yml ] || die "docker-compose.server.yml not found"

    log "Deploying tag: $tag"
    REA_TAG="$tag" $COMPOSE pull

    if REA_TAG="$tag" $COMPOSE up -d --remove-orphans && wait_healthy "$tag"; then
        mkdir -p "$STATE_DIR"
        if [ -f "$CURRENT_FILE" ]; then
            cp "$CURRENT_FILE" "$PREVIOUS_FILE"
        fi
        echo "$tag" > "$CURRENT_FILE"
        log "deploy ok $tag"
        prune_images
    else
        log "Deploy failed. Printing last 50 log lines of backend and web..."
        REA_TAG="$tag" $COMPOSE logs --tail=50 backend web >&2 || true

        if [ -f "$CURRENT_FILE" ]; then
            local previous_tag
            previous_tag="$(cat "$CURRENT_FILE")"
            log "Redeploying last good tag: $previous_tag"
            if REA_TAG="$previous_tag" $COMPOSE up -d --remove-orphans && wait_healthy "$previous_tag"; then
                log "Rollback successful. Tag: $previous_tag"
            else
                log "Rollback did not become healthy."
            fi
        else
            log "No previous tag to roll back to."
        fi
        exit 1
    fi
}

rollback() {
    local target_tag="${1:-}"
    if [ -z "$target_tag" ]; then
        [ -f "$PREVIOUS_FILE" ] || die "No previous tag found in $PREVIOUS_FILE"
        target_tag="$(cat "$PREVIOUS_FILE")"
    fi
    [[ "$target_tag" =~ ^[0-9a-zA-Z._-]{1,128}$ ]] || die "Invalid tag: $target_tag"

    log "Rolling back to tag: $target_tag"
    REA_TAG="$target_tag" $COMPOSE pull

    if REA_TAG="$target_tag" $COMPOSE up -d --remove-orphans && wait_healthy "$target_tag"; then
        local current_tag
        current_tag="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
        echo "$target_tag" > "$CURRENT_FILE"
        if [ -n "$current_tag" ]; then
            echo "$current_tag" > "$PREVIOUS_FILE"
        else
            rm -f "$PREVIOUS_FILE"
        fi
        log "Rollback successful. Current: $target_tag, Previous: ${current_tag:-none}"
    else
        # Put the running version back so a failed rollback does not leave a broken stack.
        local running_tag
        running_tag="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
        if [ -n "$running_tag" ] && [ "$running_tag" != "$target_tag" ]; then
            log "Rollback target unhealthy. Restoring tag: $running_tag"
            REA_TAG="$running_tag" $COMPOSE up -d --remove-orphans && wait_healthy "$running_tag" || log "Restore did not become healthy."
        fi
        die "Rollback failed health checks."
    fi
}

status() {
    local tag_for_status
    tag_for_status="$(cat "$CURRENT_FILE" 2>/dev/null || echo unknown)"
    echo "Current tag: $(cat "$CURRENT_FILE" 2>/dev/null || echo 'none')"
    echo "Previous tag: $(cat "$PREVIOUS_FILE" 2>/dev/null || echo 'none')"
    echo
    REA_TAG="$tag_for_status" $COMPOSE ps
}

case "$subcommand" in
    check) check ;;
    deploy) deploy "${2:-}" ;;
    rollback) rollback "${2:-}" ;;
    status) status ;;
esac
