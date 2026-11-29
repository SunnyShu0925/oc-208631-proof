#!/usr/bin/env bash
# Runs inside node:24-bookworm-slim with --memory=1g --memory-swap=1g.
set -euo pipefail
echo "== phase=cold =="
node --import tsx /r/probe.mts cold
dd if=/dev/zero of=/var/tmp/fill bs=1M count=1500 status=none
cat /var/tmp/fill > /dev/null
echo "== phase=warm-cache =="
node --import tsx /r/probe.mts warm-cache
rm -f /var/tmp/fill
echo "== phase=anon-hot =="
node --import tsx /r/probe.mts anon-hot
