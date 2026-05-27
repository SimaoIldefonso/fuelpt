# FuelPT — AI-Powered Personal Nutrition Coach

Local-first iOS nutrition tracker with a critical AI coach.
Full-stack monorepo: **React Native + Expo** (mobile) and **FastAPI** (backend) with **on-device LLMs** via Ollama and Claude API as a cloud fallback.

> **Fuel** — counts calories and macros.
> **PT** — acts as your Personal Trainer.

Built to solve a real personal problem (lean muscle gain on a fast metabolism) and engineered as a production-grade full-stack system: typed end-to-end, layered backend, modern mobile patterns, and a self-hostable infra story on a Raspberry Pi.

---

## Highlights

- **Full-stack TypeScript + Python** — React Native / Expo (TS) talking to an async FastAPI service.
- **AI integration** — Local Llama 3.2-Vision for food photo recognition, Llama 3.1 for the chat coach, Claude API as a cloud fallback when local inference times out.
- **Native iOS** — HealthKit + Apple Watch sync (active calories, HRV, sleep, steps, workouts), camera, barcode scanner, voice-to-meal STT.
- **Modern mobile stack** — Zustand for client state, TanStack Query for server state, React Hook Form + Zod for typed forms, Reanimated for 60 fps animations.
- **Backend done right** — SQLAlchemy 2.0 async, Alembic migrations, JWT auth, layered architecture (routers / schemas / services / models), Pydantic v2.
- **Self-hosted DevOps** — Designed to run on Raspberry Pi 5 with Tailscale VPN, Nginx reverse proxy, and systemd unit files.
- **Real domain modelling** — Mifflin-St Jeor TDEE, somatotype-adjusted macro targets, weekly trend reports.

---

## Architecture

```
 ┌────────────────────┐        Tailscale VPN         ┌──────────────────────────┐
 │  iPhone (Expo)     │ ───────────────────────────▶ │  Raspberry Pi 5          │
 │  React Native + TS │ ◀─────────────────────────── │  FastAPI + SQLAlchemy    │
 │  HealthKit / STT   │       JWT REST /api/v1/      │  Alembic + SQLite/PG     │
 └────────────────────┘                              │            │             │
                                                    │            ▼             │
                                                    │   ┌──────────────────┐   │
                                                    │   │ Ollama (local)   │   │
                                                    │   │ Llama 3.2-Vision │   │
                                                    │   │ Llama 3.1        │   │
                                                    │   └──────────────────┘   │
                                                    │            │             │
                                                    │            ▼ (fallback)  │
                                                    │   ┌──────────────────┐   │
                                                    │   │ Claude API       │   │
                                                    │   └──────────────────┘   │
                                                    └──────────────────────────┘
```

---

## Tech stack

| Layer         | Tools                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| **Mobile**    | React Native 0.81, Expo SDK 54, TypeScript 5.9, React Navigation 7                   |
| **State**     | Zustand, TanStack Query, React Hook Form, Zod                                        |
| **Native**    | HealthKit, expo-camera, expo-barcode-scanner, @react-native-voice, Reanimated 4      |
| **Backend**   | FastAPI, Pydantic v2, SQLAlchemy 2.0 async, Alembic, python-jose (JWT), passlib      |
| **Database**  | SQLite (dev) → PostgreSQL (prod)                                                     |
| **AI**        | Ollama (Llama 3.2-Vision, Llama 3.1), Anthropic Claude API (fallback), Open Food Facts |
| **Infra**     | Raspberry Pi 5, Tailscale, Nginx, systemd                                            |

---

## Features

- **Smart onboarding** — 10-step flow that captures body metrics, somatotype, activity level and goal, then auto-computes daily calorie and macro targets.
- **Three-mode meal logging** — Photo recognition (vision LLM), voice input (STT → AI parsing), or text/barcode search backed by a personal food library + Open Food Facts.
- **Critical AI coach** — Never agrees by default. Bases recommendations on the user's own data. Fires proactive alerts (e.g. *"17:00 — you're 40 g short on protein. With your metabolism, you can't recover tomorrow."*).
- **Apple Watch sync** — Real-time pull of active and basal calories, heart rate, HRV, steps, workouts, and sleep. Optional auto-adjustment of daily calorie target based on actual burn.
- **Progress tracking** — Weight chart with 7-day moving average, macro compliance heatmap, GitHub-style consistency calendar, weekly auto-generated coach report.
- **100 % private by default** — All data stays on-device or on the user's Raspberry Pi. Cloud fallback only fires when explicitly enabled.

---

## Project structure

```
HealthApp/
├── fuelppt/
│   └── backend/             # FastAPI service
│       ├── alembic/         # Database migrations
│       ├── models/          # SQLAlchemy ORM models
│       ├── schemas/         # Pydantic request/response schemas
│       ├── routers/         # API endpoints (auth, user, foods, meals,
│       │                    #   dashboard, ai, coach, healthkit, sleep, progress)
│       ├── services/        # Business logic (nutrition calc, AI, coach)
│       ├── tests/
│       ├── seeds/
│       ├── config.py
│       ├── database.py
│       ├── main.py
│       └── requirements.txt
└── fuelppt-mobile/          # React Native + Expo app
    ├── src/
    │   ├── screens/         # Today, Log, Coach, Progress, Profile, Onboarding…
    │   ├── navigation/      # Root + Main tab navigators
    │   ├── components/
    │   ├── services/        # axios client, HealthKit bridge, STT
    │   ├── hooks/           # useDashboard, useHealthKit, useFoods, …
    │   ├── store/           # Zustand stores (auth, nutrition, onboarding)
    │   ├── design/          # Tokens, theme (light + dark)
    │   └── types/
    ├── App.tsx
    ├── app.json
    └── package.json
```

---

## Getting started

### Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- **Ollama** ([ollama.com](https://ollama.com))
- **Expo CLI** (`npm install -g expo`)
- iOS device with Expo Go (or an iOS simulator on macOS)

### 1. Backend

```bash
cd fuelppt/backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # then edit SECRET_KEY and other values
alembic upgrade head
uvicorn main:app --reload
```

Swagger UI: http://localhost:8000/docs

### 2. Mobile

```bash
cd fuelppt-mobile
npm install
cp .env.example .env              # point EXPO_PUBLIC_API_URL at your backend
npx expo start
```

Scan the QR code with the Expo Go app on your iPhone.

### 3. Local AI (Ollama)

```bash
ollama pull llama3.2-vision       # food photo recognition
ollama pull llama3.1              # coach chat
ollama serve
```

The backend reads `OLLAMA_BASE_URL`, `OLLAMA_VISION_MODEL` and `OLLAMA_CHAT_MODEL` from `.env`.

### 4. (Optional) Cloud fallback

Set `ANTHROPIC_API_KEY` and `CLAUDE_FALLBACK_ENABLED=true` in `fuelppt/backend/.env` to use Claude as a fallback when Ollama times out.

---

## Status

Personal project under active development.

- Backend: MVP feature-complete across ten routers (auth, user, foods, meals, dashboard, AI, coach, HealthKit, sleep, progress).
- Mobile: onboarding, dashboard, meal logging, food library and coach screens implemented; progress and settings polish in progress.

---

## License

MIT — see [LICENSE](LICENSE).
