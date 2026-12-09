#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
docker build -t kanban .
docker rm -f kanban >/dev/null 2>&1 || true
docker run -d --name kanban -p 8000:8000 --env-file .env -v kanban-data:/app/data kanban >/dev/null
echo "Kanban running at http://localhost:8000"
