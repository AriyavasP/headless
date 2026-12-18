#!/usr/bin/env bash
# Usage: ci/notify-line.sh "message text"
# No "set -e": this script must never fail a build.
set -uo pipefail

message="${1:-}"
if [ -z "${LINE_CHANNEL_TOKEN:-}" ] || [ -z "${LINE_TARGET_ID:-}" ]; then
    echo "notify skipped (LINE credentials not set)"
    exit 0
fi

truncated="${message:0:4800}"
payload="$(jq -n --arg to "$LINE_TARGET_ID" --arg text "$truncated" '{to: $to, messages: [{type: "text", text: $text}]}')" || { echo "notify skipped (jq failed)"; exit 0; }

umask 077
header_file="$(mktemp)"
trap 'rm -f "$header_file"' EXIT
printf 'Authorization: Bearer %s\n' "$LINE_CHANNEL_TOKEN" > "$header_file"

http_code="$(curl -sS -m 10 -o /dev/null -w '%{http_code}' -X POST \
    -H @"$header_file" \
    -H 'Content-Type: application/json' \
    -d "$payload" \
    https://api.line.me/v2/bot/message/push 2>/dev/null)" || true
http_code="${http_code:-000}"

echo "notify http ${http_code}"
exit 0
