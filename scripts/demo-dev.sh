#!/usr/bin/env bash
# Runs Bell fully locally: LiveKit dev server, Bell's token API, Vite.
# Open http://localhost:5174, sign in, join a room, press the Present button.
set -euo pipefail
cd "$(dirname "$0")/.."
trap 'kill 0' EXIT

livekit-server --dev --bind 0.0.0.0 2>&1 | grep --line-buffered -v DEBUG | sed -u 's/^/[livekit] /' &
node --watch --env-file=.env.local server/dev-api.mjs 2>&1 | sed -u 's/^/[api] /' &
DEMO_HTTP=1 npx vite --strictPort
