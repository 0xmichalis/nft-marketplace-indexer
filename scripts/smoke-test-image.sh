#!/usr/bin/env bash
set -euo pipefail

docker run --rm --network none --entrypoint sh "$1" -ec '
    test -s /etc/ssl/certs/ca-certificates.crt
    export ENVIO_ALCHEMY_API_KEY=sentinel-ci-key
    ENVIO_CONFIG=$(node ./scripts/configure-alchemy-fallback.mjs)
    export ENVIO_CONFIG
    pnpm envio codegen
    test -s "$ENVIO_CONFIG"
'
