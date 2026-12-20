#!/usr/bin/env bash
set -euo pipefail

docker run --rm --network none --entrypoint test "$1" -s /etc/ssl/certs/ca-certificates.crt
