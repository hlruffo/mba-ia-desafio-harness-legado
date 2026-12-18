#!/usr/bin/env bash
set -Eeuo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
RUNTIME="$ROOT/.balcao-runtime"
mkdir -p "$RUNTIME/uploads" "$RUNTIME/logs"
if command -v sha256sum >/dev/null; then HASH=$(printf '%s' "$ROOT" | sha256sum | cut -c1-8); else HASH=$(printf '%s' "$ROOT" | shasum -a 256 | cut -c1-8); fi
API_PORT=$((24000 + 16#$HASH % 10000))
WEB_PORT=$((34000 + 16#$HASH % 10000))
DB_PORT=$((44000 + 16#$HASH % 10000))
PROJECT="balcao-$HASH"
API_URL="http://127.0.0.1:$API_PORT"

command -v docker >/dev/null || { echo 'Docker e docker compose são necessários.' >&2; exit 1; }
docker compose version >/dev/null

cat > "$RUNTIME/compose.yml" <<EOF
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: balcao
      POSTGRES_PASSWORD: balcao
      POSTGRES_DB: balcao
    ports:
      - "127.0.0.1:${DB_PORT}:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
volumes:
  postgres-data:
EOF

cat > "$RUNTIME/api.env" <<EOF
DATABASE_URL=postgresql://balcao:balcao@127.0.0.1:${DB_PORT}/balcao
NODE_ENV=development
PORT=${API_PORT}
JWT_SECRET=dev-secret
AI_MODE=fake
OPENAI_API_KEY=
UPLOAD_DIR="${RUNTIME}/uploads"
TRIAGE_INTERVAL_MS=2000
EOF

cat > "$RUNTIME/web.env" <<EOF
VITE_API_URL=${API_URL}
EOF

echo 'Instalando dependências travadas pelos lockfiles...'
npm ci --prefix "$ROOT"
npm ci --prefix "$ROOT/api"
npm ci --prefix "$ROOT/web"
(cd "$ROOT/api" && npx prisma generate)

docker compose -p "$PROJECT" -f "$RUNTIME/compose.yml" up -d
READY=0
for _ in $(seq 1 60); do
  if docker compose -p "$PROJECT" -f "$RUNTIME/compose.yml" exec -T db pg_isready -U balcao >/dev/null 2>&1; then READY=1; break; fi
  sleep 1
done
if [ "$READY" -ne 1 ]; then echo 'Postgres não ficou pronto em 60 segundos.' >&2; exit 1; fi

(
  set -a
  source "$RUNTIME/api.env"
  set +a
  cd "$ROOT/api"
  npx prisma migrate deploy
  npm run seed
)

stop_one() {
  local file=$1 pid command
  [ -f "$file" ] || return 0
  pid=$(cat "$file")
  if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null; then
    command=$(ps -p "$pid" -o args= 2>/dev/null || true)
    if [[ "$command" == *"$ROOT"* ]]; then kill "$pid"; fi
  fi
  rm -f "$file"
}

stop_one "$RUNTIME/api.pid"
stop_one "$RUNTIME/worker.pid"
stop_one "$RUNTIME/web.pid"

launch() {
  local log=$1
  shift
  if command -v setsid >/dev/null 2>&1 && setsid --help 2>&1 | grep -q -- '--wait'; then
    nohup setsid --wait "$@" >"$log" 2>&1 </dev/null &
  else
    nohup "$@" >"$log" 2>&1 </dev/null &
  fi
  printf '%s\n' "$!"
}

launch "$RUNTIME/logs/api.log" bash -c 'cd "$1"; set -a; source "$2/api.env"; set +a; exec "$1/api/node_modules/.bin/tsx" api/src/main.ts' _ "$ROOT" "$RUNTIME" >"$RUNTIME/api.pid"
launch "$RUNTIME/logs/worker.log" bash -c 'cd "$1"; set -a; source "$2/api.env"; set +a; exec "$1/api/node_modules/.bin/tsx" api/src/jobs/triage-worker.ts' _ "$ROOT" "$RUNTIME" >"$RUNTIME/worker.pid"
launch "$RUNTIME/logs/web.log" bash -c 'cd "$1/web"; set -a; source "$2/web.env"; set +a; exec "$1/web/node_modules/.bin/vite" --host 127.0.0.1 --port "$3" --strictPort' _ "$ROOT" "$RUNTIME" "$WEB_PORT" >"$RUNTIME/web.pid"

READY=0
for _ in $(seq 1 30); do
  for name in api worker web; do
    pid=$(cat "$RUNTIME/$name.pid")
    if ! kill -0 "$pid" 2>/dev/null; then echo "$name encerrou; consulte .balcao-runtime/logs/$name.log." >&2; exit 1; fi
  done
  if node --input-type=module -e 'const urls=process.argv.slice(1); const checks=await Promise.all(urls.map(async u=>{try{return (await fetch(u)).ok}catch{return false}})); process.exit(checks.every(Boolean)?0:1)' "$API_URL/api/health" "http://127.0.0.1:$WEB_PORT"; then READY=1; break; fi
  sleep 1
done
if [ "$READY" -ne 1 ]; then echo 'API e front não ficaram prontos; consulte .balcao-runtime/logs/.' >&2; exit 1; fi

git -C "$ROOT" config core.hooksPath .githooks

echo "API: $API_URL"
echo "Front: http://127.0.0.1:$WEB_PORT"
echo "Banco: balcao (Postgres isolado, porta $DB_PORT, projeto $PROJECT)"
echo "Uploads: $RUNTIME/uploads"
echo "PIDs: api=$(cat "$RUNTIME/api.pid") worker=$(cat "$RUNTIME/worker.pid") web=$(cat "$RUNTIME/web.pid")"
