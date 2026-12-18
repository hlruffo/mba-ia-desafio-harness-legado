#!/usr/bin/env bash
set -Eeuo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
RUNTIME="$ROOT/.balcao-runtime"
[ -d "$RUNTIME" ] || { echo 'Esta worktree ainda não tem .balcao-runtime.'; exit 0; }
if command -v sha256sum >/dev/null; then HASH=$(printf '%s' "$ROOT" | sha256sum | cut -c1-8); else HASH=$(printf '%s' "$ROOT" | shasum -a 256 | cut -c1-8); fi

for name in api worker web; do
  file="$RUNTIME/$name.pid"
  [ -f "$file" ] || continue
  pid=$(cat "$file")
  if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null; then
    command=$(ps -p "$pid" -o args= 2>/dev/null || true)
    if [[ "$command" == *"$ROOT"* ]]; then
      kill "$pid"
      for _ in $(seq 1 10); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
      kill -0 "$pid" 2>/dev/null && kill -TERM "$pid" 2>/dev/null || true
    fi
  fi
  rm -f "$file"
done

if [ -f "$RUNTIME/compose.yml" ]; then
  docker compose -p "balcao-$HASH" -f "$RUNTIME/compose.yml" down --volumes --remove-orphans
fi
echo "Processos e banco da worktree interrompidos. Uploads preservados em $RUNTIME/uploads."
