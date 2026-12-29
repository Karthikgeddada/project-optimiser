# Project Optimiser

**AI-powered resume and job-description matching for recruiters.**

Project Optimiser helps recruitment teams evaluate resumes against job descriptions with evidence-based match reports. Recruiters upload a job description and one or more resumes, run a scan, review each candidate's match report, and compare candidates side by side.

The platform is a **decision-support tool**: match scores guide recruiter attention — they are never presented as automated hiring decisions, and skills without resume evidence are never treated as proof that a candidate lacks a skill.

## Architecture

```
┌──────────────┐        ┌──────────────────────────────┐
│   Frontend   │  HTTPS │  FastAPI backend (Render)    │
│  React + TS  ├───────►│  /api/v1/*  + in-process     │
│  (Vercel)    │  JWT   │  analysis worker             │
└──────┬───────┘        └──────┬───────────────┬───────┘
       │  auth (anon key)      │ PostgREST     │ HTTPS
       ▼                       ▼               ▼
┌─────────────────────────────────────┐  ┌──────────────────┐
│  Supabase: Auth + Postgres (RLS)    │  │  OpenRouter LLM  │
│  + private Storage bucket           │  │  (extraction +   │
│  documents/{kind}/{user}/{uuid}.ext │  │   narrative)     │
└─────────────────────────────────────┘  └──────────────────┘
```

- **Frontend** (`frontend/`) — React 18 + TypeScript + Vite. Talks to the backend with the Supabase access token attached to every request.
- **Backend** (`backend/`) — FastAPI + Pydantic. Serves `/api/v1`, validates JWTs, extracts documents, runs the matching + scoring pipeline, and persists everything in Supabase.
- **Supabase** — Auth (users), Postgres (4 tables, RLS enabled) and a private Storage bucket for the uploaded PDF/DOCX files.
- **OpenRouter** — LLM used for structured extraction and report narrative only. **Scores are computed deterministically in Python; the LLM never computes a score.**

## The analysis pipeline

1. **validating** — job description and resume are loaded from Storage (ownership-checked).
2. **extracting** — PDF text via PyMuPDF (OCR fallback via pytesseract when available), DOCX via python-docx; extraction failure fails the analysis instead of producing an empty report.
3. **structuring** — LLM extracts a validated structure from both documents (skills, experience with dates, projects, education; JD: required/preferred skills, min years, education requirements).
4. **matching** — deterministic matchers: skill matcher (exact / synonym / curated related / not demonstrated, with verbatim evidence), experience matcher (date-range parsing with overlap merging), project matcher (TF-IDF cosine vs the job text), education matcher (degree-level comparison).
5. **scoring** — pure Python weighted score. Weights live in one place (`app/ai/scoring/score_calculator.py`):

   | Category | Weight |
   | --- | --- |
   | Required skills | 40% |
   | Preferred skills | 15% |
   | Relevant experience | 20% |
   | Project relevance | 15% |
   | Education | 10% |

   Related (not identical) skills earn 50% credit; a "documentation gap" never scores a candidate who simply didn't document dates.
6. **report** — the LLM writes the narrative (summary, strengths, improvements, recommendations) grounded in the Python matching digest; a deterministic fallback narrative is used if the LLM fails.
7. **validation** — the report validator neutralises "lacks"-style language, strips any evidence claim that cannot be traced to the resume, and normalises skill statuses before the report is stored.

Progress is persisted at every stage boundary and cancellation is checked between stages, so the frontend polling (800 ms) shows real state and survives page reloads. Analyses that were interrupted by a server restart are marked failed lazily after `STUCK_ANALYSIS_MINUTES`.

## Repository layout

```
project-optimiser/
├── backend/                  # FastAPI service (this repo, Prompt 2)
│   ├── app/
│   │   ├── core/             # settings, security (JWT), Supabase gateway, logging, errors
│   │   ├── document_processing/  # validation (magic bytes), pdf/docx extraction, cleaning
│   │   ├── ai/
│   │   │   ├── extraction/   # OpenRouter client + Pydantic-validated structures
│   │   │   ├── matching/     # skill / experience / project / education matchers
│   │   │   ├── scoring/      # weighted score calculator (single WEIGHTS source)
│   │   │   └── explanation/  # report narrative + validator
│   │   ├── repositories/     # user-scoped Supabase data access
│   │   ├── services/         # job / resume / analysis / candidate services
│   │   ├── workers/          # analysis worker + stage definitions
│   │   ├── schemas/          # camelCase API schemas matching the frontend types
│   │   └── api/v1/           # routers: health, auth, jobs, resumes, analyses, candidates
│   ├── tests/                # pytest suite (50 tests)
│   ├── Dockerfile            # python:3.12-slim, $PORT-aware uvicorn
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
├── supabase/migrations/      # 0001_schema.sql (tables + RLS), 0002_storage.sql (bucket)
└── frontend/                 # React app (Prompt 1)
    └── src/
        ├── services/         # OptimiserApi interface; api/ (live REST impl), mock/
        ├── lib/supabase.ts   # browser Supabase client (anon key only)
        └── hooks/useAuth.tsx # Supabase-backed auth context (mock mode still available)
```

## Backend API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/health` | liveness probe |
| GET | `/api/v1/auth/me` | identity from the verified JWT |
| POST | `/api/v1/jobs/upload` | multipart PDF/DOCX (201) |
| GET | `/api/v1/jobs` · GET `/api/v1/jobs/{id}` | |
| DELETE | `/api/v1/jobs/{id}` | soft-archive |
| POST | `/api/v1/resumes/upload` | multipart PDF/DOCX (201) |
| GET | `/api/v1/resumes` · DELETE `/api/v1/resumes/{id}` | delete cascades its analyses |
| POST | `/api/v1/analyses` | batch `{job_id, resume_ids}` → **202** |
| GET | `/api/v1/analyses` | search, status filter, pagination |
| GET | `/api/v1/analyses/{id}` | progress + result when completed |
| POST | `/api/v1/analyses/{id}/cancel` | |
| GET | `/api/v1/candidates` · GET `/api/v1/jobs/{id}/candidates` | |
| GET | `/api/v1/jobs/{id}/comparison` | completed analyses, sorted by score desc |

All endpoints require a valid Supabase access token (except `/health`), and every query is scoped to `user_id` from the verified token — ownership errors surface as 404.

## Database schema (Supabase)

- `job_descriptions` — title, company, original filename, storage path, extracted text, structured data, status.
- `resumes` — candidate name (filled by LLM extraction), filename, storage path, extracted text, structured data.
- `analyses` — status (`queued/processing/completed/failed/cancelled`), progress JSONB, current stage, match score, error message, timestamps; unique active analysis per (job, resume).
- `analysis_reports` — full JSONB report, one per analysis.

All tables: `user_id` FK to `auth.users` with cascade delete, `updated_at` triggers, indexes for user/job/resume lookups, **RLS enabled** with an owner-only policy (defense-in-depth; the backend also scopes every query by the token subject). Storage uses a single private `documents` bucket with user-prefixed paths (`jobs/{user_id}/...`, `resumes/{user_id}/...`).

## Local development

### Frontend

```bash
cd frontend
npm install
npm run dev        # Vite dev server
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build → dist/
```

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env         # fill in Supabase + OpenRouter values
uvicorn app.main:app --reload --port 8000
pytest                       # run the test suite
```

## Environment configuration

**Backend** (`backend/.env.example`):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase project credentials (service key is backend-only) |
| `SUPABASE_JWT_SECRET` | Only for legacy projects that sign JWTs with a shared secret |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | LLM for extraction + narrative |
| `FRONTEND_URL` | Allowed CORS origins (comma-separated) |
| `MAX_UPLOAD_SIZE_MB`, `STORAGE_BUCKET`, `STUCK_ANALYSIS_MINUTES`, `LOG_LEVEL`, `ENVIRONMENT` | tuning |

**Frontend** (`frontend/.env.example`):

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the backend |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Supabase anon credentials (browser-safe) |
| `VITE_USE_MOCK_API` | `true` runs the in-browser mock service for UI development |

The mock service (`frontend/src/services/mock/mockApi.ts`) is retained for local UI work; it implements the same `OptimiserApi` interface, so `VITE_USE_MOCK_API=true` restores the demo experience with zero code changes.

## Deployment

### Backend — Render

- **Type:** Web Service → Deploy from the repo, Docker environment (uses `backend/Dockerfile`, binds `$PORT`).
- **Root directory:** `backend`
- **Health check path:** `/api/v1/health`
- **Environment variables:** all backend vars above (`ENVIRONMENT=production` disables the docs UI).

### Database — Supabase

1. Create a project; note URL, anon key, service-role key (and the legacy JWT secret if shown).
2. Run `supabase/migrations/0001_schema.sql` then `0002_storage.sql` in the SQL editor.
3. Authentication → enable Email provider; set the Site URL to the Vercel domain.

### Frontend — Vercel

- **Root directory:** `frontend` · **Framework:** Vite · **Build:** `npm run build` · **Output:** `dist`
- **Environment variables:** `VITE_API_BASE_URL` (Render URL), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Testing

- **Backend:** 50 pytest tests covering health, auth (missing/invalid/expired tokens), ownership isolation, file validation, PDF/DOCX extraction, structured extraction (dedupe, clamps, malformed JSON), skill matching (synonyms, related vs demonstrated), experience date parsing, weighted scoring, report validation, and the full analysis lifecycle through the API.
- **Frontend:** `tsc --noEmit` strict typecheck plus a production Vite build.

## Responsible-use notes

- Match scores are indicative, 0–100, and support decisions — they never make hiring decisions.
- "No evidence found" describes the resume, not the candidate: it means the skill was not demonstrated in the document, not that the person lacks it.
- No secrets are committed: only `.env.example` files are in the repo, and uploads live in a private bucket with RLS.
- The in-process background worker is an MVP simplification; analyses interrupted by a restart are marked failed and can be re-run. A durable queue (e.g. a job runner) is the natural next step.
