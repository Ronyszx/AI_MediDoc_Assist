#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../backend"
export POSTGRES_PASSWORD
POSTGRES_PASSWORD="$(openssl rand -hex 24)"
container=$(docker run --rm -d -e POSTGRES_PASSWORD -e POSTGRES_DB=mediassist_pipeline_test \
    -p 127.0.0.1::5432 pgvector/pgvector:pg16)
trap 'docker stop "$container" >/dev/null' EXIT
export PIPELINE_DB_PORT
PIPELINE_DB_PORT=$(docker port "$container" 5432/tcp | cut -d: -f2)
for i in {1..30}; do
    if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d mediassist_pipeline_test >/dev/null; then
        break
    fi
    sleep 1
done
mvn -q -Dtest=WorkspacePipelineIT test
