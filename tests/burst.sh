set -eu
SUBQ_API_KEY=dummy node --require ./tests/delay.cjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3022 >/dev/null 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
node tests/burst.mjs
