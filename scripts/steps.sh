#!/usr/bin/env bash
# Walk through the build -> run -> registry steps by hand, one at a time, on this machine.
#
#   scripts/steps.sh            run every step, pausing before each one
#   scripts/steps.sh 2          run only step 2
#   scripts/steps.sh -y         run every step without pausing
#   scripts/steps.sh down       stop what step 2 started (project rea-prod only)
#
# Steps
#   1  build both images and check them (size, user, no secret files inside)
#   2  run the stack with docker-compose.prod.yml (scripts/deploy.sh) and smoke test it
#   3  check the local Jenkins and registry answer
#   4  (manual) run the Jenkins job: prints what to click, then waits
#   5  push the images to the local registry, pull them back
#   6  (manual) deploy to a server: prints the commands, runs nothing
#
# It never touches containers outside the rea-prod compose project.
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

JENKINS_URL="${JENKINS_URL:-http://127.0.0.1:8085}"
LOCAL_REGISTRY="${LOCAL_REGISTRY:-localhost:5050}"
ASSUME_YES=0
TAG="$(git rev-parse --short=12 HEAD)"
PASS=() FAIL=()

log() { printf '\n\033[1m[step %s]\033[0m %s\n' "$1" "$2"; }
ok() { printf '  ok   %s\n' "$*"; }
bad() { printf '  FAIL %s\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || { echo "missing command: $1" >&2; exit 1; }; }

pause() {
  [ "$ASSUME_YES" = 1 ] && return 0
  read -r -p "  Run step $1 now? [Y/n/q] " answer
  case "${answer:-y}" in
    n | N) return 1 ;;
    q | Q) exit 0 ;;
    *) return 0 ;;
  esac
}

step1() {
  log 1 "Build images (tag $TAG)"
  docker build -q -t "rea-backend:$TAG" backend >/dev/null && ok "backend built"
  docker build -q -t "rea-web:$TAG" . >/dev/null && ok "web built"
  docker image ls --format '  {{.Repository}}:{{.Tag}}  {{.Size}}' | grep -E "rea-(backend|web):$TAG" || true

  local image leaks
  for image in rea-web rea-backend; do
    # the backend image has no shell, so list files through an export of its filesystem
    leaks="$(docker create --name rea-steps-inspect "$image:$TAG" >/dev/null && docker export rea-steps-inspect | tar -t 2>/dev/null | grep -E '(^|/)(\.env[^/]*|id_rsa[^/]*|[^/]*\.pem)$' | grep -v '^etc/ssl' || true; docker rm rea-steps-inspect >/dev/null)"
    if [ -n "$leaks" ]; then bad "$image contains: $leaks"; return 1; fi
    ok "$image has no .env or key files"
  done
}

step2() {
  log 2 "Run the stack (docker-compose.prod.yml) and smoke test"
  [ -f .env.prod ] || { bad ".env.prod missing (cp .env.prod.example .env.prod and fill it)"; return 1; }
  local backend_port web_port
  backend_port="$(grep -E '^BACKEND_PORT=' .env.prod | cut -d= -f2- || true)"; backend_port="${backend_port:-8090}"
  web_port="$(grep -E '^WEB_PORT=' .env.prod | cut -d= -f2- || true)"; web_port="${web_port:-3300}"

  # deploy.sh runs the checks, builds, starts, waits for health and rolls back on failure
  SKIP_CHECKS="${SKIP_CHECKS:-1}" scripts/deploy.sh deploy

  local path code
  for path in "/" "/products/" "/robots.txt" "/sitemap.xml"; do
    code="$(curl -s -o /dev/null -m60 -w '%{http_code}' "http://127.0.0.1:${web_port}${path}")"
    [ "$code" = 200 ] && ok "web $path 200" || { bad "web $path $code"; return 1; }
  done
  # an empty cart sends the visitor away from checkout, so 200 or a redirect both mean the page is alive
  code="$(curl -s -o /dev/null -m60 -w '%{http_code}' "http://127.0.0.1:${web_port}/checkout/")"
  case "$code" in 200 | 307) ok "web /checkout/ $code" ;; *) bad "web /checkout/ $code"; return 1 ;; esac
  code="$(curl -s -o /dev/null -m10 -w '%{http_code}' "http://127.0.0.1:${backend_port}/readyz")"
  [ "$code" = 200 ] && ok "backend /readyz 200" || { bad "backend /readyz $code"; return 1; }
  # unauthenticated API calls must be refused
  code="$(curl -s -o /dev/null -m10 -w '%{http_code}' "http://127.0.0.1:${backend_port}/api/products")"
  [ "$code" = 401 ] && ok "backend /api/products without key 401" || { bad "backend /api/products without key $code (expected 401)"; return 1; }
  echo "  Open http://127.0.0.1:${web_port}/ in a browser. Stop it with: scripts/steps.sh down"
}

step3() {
  log 3 "Jenkins and registry"
  local code
  code="$(curl -s -o /dev/null -m10 -w '%{http_code}' "$JENKINS_URL/login")"
  case "$code" in 200 | 403) ok "Jenkins answers at $JENKINS_URL ($code)" ;; *) bad "Jenkins at $JENKINS_URL returned $code"; return 1 ;; esac
  curl -fsS -m10 "http://$LOCAL_REGISTRY/v2/_catalog" >/dev/null && ok "registry answers at $LOCAL_REGISTRY" || { bad "registry at $LOCAL_REGISTRY"; return 1; }
  docker exec rea-jenkins docker version --format '{{.Server.Version}}' >/dev/null 2>&1 \
    && ok "Jenkins container can reach Docker" || bad "Jenkins container cannot run docker (the Jenkinsfile needs it)"
}

step4() {
  log 4 "Run the Jenkins job (manual)"
  cat <<EOF
  1. Open $JENKINS_URL and sign in.
  2. Open the pipeline job for this repository and choose "Build with Parameters"
     (or "Scan Multibranch Pipeline Now", then open branch feat/requirement-round-1).
  3. Leave REGISTRY empty for the first run: it checks and builds, and does not push.
  4. Read the console output. Fix what fails in the Jenkinsfile, commit and run again.
EOF
  [ "$ASSUME_YES" = 1 ] || read -r -p "  Press Enter when the build has finished " _
}

step5() {
  log 5 "Push to the local registry and pull back"
  local name
  for name in rea-backend rea-web; do
    docker tag "$name:$TAG" "$LOCAL_REGISTRY/$name:$TAG"
    docker push -q "$LOCAL_REGISTRY/$name:$TAG" >/dev/null && ok "pushed $name:$TAG"
    docker rmi "$LOCAL_REGISTRY/$name:$TAG" >/dev/null
    docker pull -q "$LOCAL_REGISTRY/$name:$TAG" >/dev/null && ok "pulled $name:$TAG back"
  done
}

step6() {
  log 6 "Deploy to a server (manual, nothing is run here)"
  cat <<EOF
  On the server, once an admin has created the user and given you its key:
    scripts/deploy-remote.sh check
    PROJECT=rea REGISTRY=<registry>/rea scripts/deploy-remote.sh deploy $TAG
    PROJECT=rea REGISTRY=<registry>/rea scripts/deploy-remote.sh status
    PROJECT=rea REGISTRY=<registry>/rea scripts/deploy-remote.sh rollback
  The server needs: docker compose, a .env next to docker-compose.server.yml, and access to the registry.
EOF
}

down() {
  docker compose -p rea-prod -f docker-compose.prod.yml --env-file .env.prod down
}

run() {
  local n="$1"
  pause "$n" || { echo "  skipped step $n"; return 0; }
  if "step$n"; then PASS+=("$n"); else FAIL+=("$n"); echo "  step $n failed" >&2; return 1; fi
}

main() {
  need docker; need curl; need git
  local only=""
  for arg in "$@"; do
    case "$arg" in
      -y) ASSUME_YES=1 ;;
      down) down; exit 0 ;;
      [1-6]) only="$arg" ;;
      *) echo "usage: $0 [-y] [1-6|down]" >&2; exit 2 ;;
    esac
  done

  if [ -n "$only" ]; then
    ASSUME_YES=1
    "step$only"
    exit $?
  fi

  local n
  for n in 1 2 3 4 5 6; do
    run "$n" || break
  done
  echo
  echo "passed: ${PASS[*]:-none}   failed: ${FAIL[*]:-none}"
  [ ${#FAIL[@]} -eq 0 ]
}

main "$@"
