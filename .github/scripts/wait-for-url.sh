#!/usr/bin/env bash
# Waits until a URL returns HTTP 200. Azure cold-starts the app after a deploy
# (Always On is off on the B1 plan), so the first requests can 503 for a while.
# Usage: wait-for-url.sh <url> [timeout-seconds]
set -euo pipefail

url="$1"
timeout="${2:-600}"
elapsed=0

until [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$url")" = "200" ]; do
  if [ "$elapsed" -ge "$timeout" ]; then
    echo "Timed out after ${timeout}s waiting for $url"
    exit 1
  fi
  echo "Waiting for $url ... (${elapsed}s)"
  sleep 15
  elapsed=$((elapsed + 15))
done

echo "$url is up"
