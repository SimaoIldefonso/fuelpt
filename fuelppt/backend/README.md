# FuelPT — Backend

FastAPI service backing the FuelPT mobile app.
See the [root README](../../README.md) for the full project overview.

## Stack

- FastAPI + Uvicorn
- SQLAlchemy 2.0 (async) + Alembic
- Pydantic v2 settings & schemas
- JWT auth (python-jose + passlib/bcrypt)
- Ollama for local LLM inference, Anthropic Claude API as optional fallback

## Layout

```
backend/
├── alembic/      # Migrations
├── models/       # SQLAlchemy ORM
├── schemas/      # Pydantic request/response models
├── routers/      # auth, user, foods, meals, dashboard, ai, coach, healthkit, sleep, progress
├── services/     # Business logic (nutrition calc, AI calls, coach)
├── seeds/        # Optional seed data
├── tests/
├── config.py
├── database.py
└── main.py
```

## Run locally

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # edit SECRET_KEY, OLLAMA_*, etc.
alembic upgrade head
uvicorn main:app --reload
```

Swagger UI: http://localhost:8000/docs

## Configuration

All settings come from environment variables (see `.env.example`). Notable keys:

| Key                       | Purpose                                                |
| ------------------------- | ------------------------------------------------------ |
| `SECRET_KEY`              | JWT signing key — **must** be overridden in prod       |
| `DATABASE_URL`            | SQLAlchemy URL (default: local SQLite via aiosqlite)   |
| `OLLAMA_BASE_URL`         | Ollama server URL                                      |
| `OLLAMA_VISION_MODEL`     | Vision model for food photo recognition                |
| `OLLAMA_CHAT_MODEL`       | Chat model for the AI coach                            |
| `ANTHROPIC_API_KEY`       | Optional — enables Claude fallback                     |
| `CLAUDE_FALLBACK_ENABLED` | Toggle the Claude fallback                             |
