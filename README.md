# Kanban

Single-board Kanban app with an AI assistant. Next.js frontend, FastAPI backend, SQLite, OpenRouter.

## Run

Requires Docker and `OPENROUTER_API_KEY` in `.env`.

```
scripts/start.sh      # or scripts/start.ps1
scripts/stop.sh       # or scripts/stop.ps1
```

Open http://localhost:8000. Data persists in the `kanban-data` Docker volume.

## Test

```
cd backend && uv run pytest         # live AI test runs when OPENROUTER_API_KEY is set
cd frontend && npm test             # unit tests
cd frontend && npm run test:e2e     # end-to-end, needs the kanban image built
```
