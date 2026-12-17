#!/usr/bin/env bash
# Usage: scripts/deploy.sh [deploy|rollback|status]   (deploy is default)
set -euo pipefail

# Resolve repo root (parent of scripts/)
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

COMPOSE="docker compose -p rea-prod -f docker-compose.prod.yml --env-file .env.prod"
STATE_DIR=".deploy"
CURRENT_FILE="$STATE_DIR/current"
PREVIOUS_FILE="$STATE_DIR/previous"

log() { printf '[deploy] %s\n' "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

wait_healthy() {
    local tag="$1"
    local backend_port web_port

    # Read ports from .env.prod without sourcing, defaulting if missing
    backend_port="$(grep -E '^BACKEND_PORT=' .env.prod | cut -d= -f2- || true)"
    web_port="$(grep -E '^WEB_PORT=' .env.prod | cut -d= -f2- || true)"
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
    log "Pruning old local images (keeping current and previous tags)..."
    local current_tag previous_tag
    current_tag="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
    previous_tag="$(cat "$PREVIOUS_FILE" 2>/dev/null || true)"
    local keep_tags=()
    [ -n "$current_tag" ] && keep_tags+=("$current_tag")
    [ -n "$previous_tag" ] && keep_tags+=("$previous_tag")

    for image in rea-backend rea-web; do
        # docker image ls lists newest first; keep the 5 newest, never remove current/previous.
        local tags
        tags="$(docker image ls --format '{{.Tag}}' "$image")"
        local count=0
        while read -r tag; do
            [ -z "$tag" ] && continue
            if [[ " ${keep_tags[*]} " == *" $tag "* ]]; then
                continue
            fi
            count=$((count+1))
            if [ $count -gt 5 ]; then
                log "Removing ${image}:${tag}"
                docker image rm "${image}:${tag}" >/dev/null || true
            fi
        done <<< "$tags"
    done
}

deploy() {
    [ -f .env.prod ] || die ".env.prod not found. Copy .env.prod.example to .env.prod first."

    if [ "${ALLOW_DIRTY:-0}" != "1" ]; then
        if ! git diff-index --quiet HEAD --; then
            die "Working tree is dirty. Commit or stash changes, or set ALLOW_DIRTY=1."
        fi
    fi

    local tag
    tag="$(git rev-parse --short=12 HEAD)"
    if [ "${ALLOW_DIRTY:-0}" = "1" ] && ! git diff-index --quiet HEAD --; then
        tag="${tag}-dirty"
    fi
    log "Deploying tag: $tag"

    if [ "${SKIP_CHECKS:-0}" != "1" ]; then
        log "Running typecheck..."
        npm run typecheck
        log "Running unit tests..."
        npm test
        log "Running backend checks..."
        (cd backend && go vet ./... && go test -count=1 ./...)
    fi

    log "Building images..."
    REA_TAG="$tag" $COMPOSE build

    log "Starting services..."
    REA_TAG="$tag" $COMPOSE up -d --remove-orphans

    if wait_healthy "$tag"; then
        # Success
        mkdir -p "$STATE_DIR"
        if [ -f "$CURRENT_FILE" ]; then
            cp "$CURRENT_FILE" "$PREVIOUS_FILE"
        fi
        echo "$tag" > "$CURRENT_FILE"
        log "Deployment successful. Tag: $tag"
        prune_images
    else
        log "Health checks failed. Rolling back..."
        printf '%s\n' "$COMPOSE logs --tail=50 backend web" >&2
        $COMPOSE logs --tail=50 backend web >&2 || true
        if [ -f "$CURRENT_FILE" ]; then
            local previous_tag
            previous_tag="$(cat "$CURRENT_FILE")"
            log "Redeploying previous tag: $previous_tag"
            REA_TAG="$previous_tag" $COMPOSE up -d --remove-orphans
            if wait_healthy "$previous_tag"; then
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
    [ -f "$PREVIOUS_FILE" ] || die "No previous tag found in $PREVIOUS_FILE"
    local previous_tag
    previous_tag="$(cat "$PREVIOUS_FILE")"

    # Verify images exist locally
    docker image inspect "rea-backend:${previous_tag}" >/dev/null 2>&1 || \
        die "Image rea-backend:${previous_tag} not found locally."
    docker image inspect "rea-web:${previous_tag}" >/dev/null 2>&1 || \
        die "Image rea-web:${previous_tag} not found locally."

    log "Rolling back to tag: $previous_tag"
    REA_TAG="$previous_tag" $COMPOSE up -d --remove-orphans

    if wait_healthy "$previous_tag"; then
        # Swap current and previous
        local current_tag
        current_tag="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
        echo "$previous_tag" > "$CURRENT_FILE"
        if [ -n "$current_tag" ]; then
            echo "$current_tag" > "$PREVIOUS_FILE"
        else
            rm -f "$PREVIOUS_FILE"
        fi
        log "Rollback successful. Current: $previous_tag, Previous: ${current_tag:-none}"
    else
        die "Rollback failed health checks."
    fi
}

status() {
    echo "Current tag: $(cat "$CURRENT_FILE" 2>/dev/null || echo 'none')"
    echo "Previous tag: $(cat "$PREVIOUS_FILE" 2>/dev/null || echo 'none')"
    echo
    $COMPOSE ps
}

case "${1:-deploy}" in
    deploy) deploy ;;
    rollback) rollback ;;
    status) status ;;
    *) die "Unknown subcommand: $1" ;;
esac
