#!/usr/bin/env bash
# Before/after runtime proof on the GHA runner (cgroup v2 + docker).
set -euo pipefail
mkdir -p proof/out
run_scenario() {
  docker run --rm --memory=1g --memory-swap=1g \
    -v "$PWD":/oc:ro -v "$PWD/proof":/r:ro -w /oc \
    node:24-bookworm-slim bash /r/scenario.sh
}
echo "===== OLD (baseline f3d7932f1eb sources injected) ====="
cp proof/baseline/diagnostic-memory.ts src/logging/diagnostic-memory.ts
cp proof/baseline/host-memory.ts src/infra/host-memory.ts
run_scenario | tee proof/out/old.txt
echo "===== NEW (fixed sources restored) ====="
git checkout -- src/logging/diagnostic-memory.ts src/infra/host-memory.ts
run_scenario | tee proof/out/new.txt
