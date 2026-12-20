#!/bin/sh
set -eu

if [ -n "${ENVIO_ALCHEMY_API_KEY:-}" ]; then
    ENVIO_CONFIG=$(node ./scripts/configure-alchemy-fallback.mjs)
    export ENVIO_CONFIG
fi

exec pnpm envio start
