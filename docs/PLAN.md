# Kanban MVP Plan

Single-board Kanban app: Next.js static frontend served by a FastAPI backend, SQLite storage, AI chat via OpenRouter (`openai/gpt-oss-120b`), packaged in Docker.

## Architecture

- `frontend/` - Next.js (App Router, static export), Tailwind CSS, dnd-kit for drag and drop, Vitest unit tests, Playwright e2e tests
- `backend/` - FastAPI app managed with uv; stdlib `sqlite3`; `openai` SDK pointed at OpenRouter; pytest unit tests
- `Dockerfile` - multi-stage: build static frontend, then Python image serving API at `/api` and the site at `/`
- `scripts/` - start/stop scripts (bash and PowerShell)
- SQLite file at `data/kanban.db` (Docker volume), created and seeded with dummy data if missing

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/board` | Columns with ordered cards |
| PATCH | `/api/columns/{id}` | Rename column |
| POST | `/api/cards` | Create card in a column |
| DELETE | `/api/cards/{id}` | Delete card |
| POST | `/api/cards/{id}/move` | Move card to column + position |
| POST | `/api/chat` | Natural-language request; AI applies actions; returns reply + board |

### AI design

The model receives the current board as JSON plus chat history and returns a structured output `{reply, actions[]}`, where each action is one of `create_card`, `delete_card`, `move_card`, `rename_column`. The backend validates and applies actions using the same functions as the REST API.

## Phases

### Phase 1 - Scaffolding
- [x] `.gitignore` (node_modules, .next, out, .venv, data, .env, test artifacts)
- [x] `backend/` uv project with FastAPI, pytest
- [x] `frontend/` Next.js project with Tailwind, Vitest, Playwright
- [x] Minimal README

### Phase 2 - Backend
- [x] SQLite schema (columns, cards), created and seeded on startup if missing
- [x] REST endpoints above, with 404 on unknown ids
- [x] Move logic keeps positions contiguous in source and target columns
- [x] Static site served at `/`
- [x] Unit tests cover every endpoint, seeding, move ordering, errors

### Phase 3 - AI
- [x] OpenRouter client with `openai/gpt-oss-120b` and structured output
- [x] Action application with validation (unknown ids ignored and reported)
- [x] `/api/chat` endpoint
- [x] Unit tests with mocked model call; one live smoke test against OpenRouter

### Phase 4 - Frontend
- [x] Board with 5 columns, dummy data from API
- [x] Inline column rename
- [x] Add card (title + details), delete card
- [x] Drag and drop within and between columns, persisted
- [x] AI chat sidebar; board refreshes after AI actions
- [x] Polished UI using the project color scheme, responsive
- [x] Unit tests for components and API client

### Phase 5 - Packaging
- [x] Dockerfile builds and runs; data persists in a volume
- [x] `scripts/start.sh`, `scripts/stop.sh`, `scripts/start.ps1`, `scripts/stop.ps1`

### Phase 6 - Integration testing
- [x] Playwright e2e against the running container: load, rename, add, delete, drag and drop, persistence after reload, AI chat creating a card
- [x] All defects found are fixed; all unit and e2e tests pass
- [x] Server left running at http://localhost:8000
