# Project Optimiser

**AI-powered resume and job-description matching for recruiters.**

Project Optimiser helps recruitment teams evaluate resumes against job descriptions with evidence-based match reports. Recruiters upload a job description and one or more resumes, run a scan, review each candidate's match report, and compare candidates side by side.

The platform is a **decision-support tool**: match scores guide recruiter attention — they are never presented as automated hiring decisions, and skills without resume evidence are never treated as proof that a candidate lacks a skill.

> **Current stage — frontend only.** The entire application runs on a local mock service layer (simulated auth, uploads, scanning and data). No backend or database is required. The mock layer implements the same interface the real REST API will use, so swapping to the live backend (Prompt 2) is a one-line change.

---

## Features

- **Login / registration / forgot-password** — validated forms (React Hook Form + Zod) with a clearly isolated mock auth provider, ready for Supabase.
- **Responsive dashboard layout** — collapsible desktop sidebar, slide-over navigation on mobile, user profile area and sign-out.
- **Overview dashboard** — jobs analysed, resumes processed, analyses completed, average match score, recent analyses, recent job descriptions and a quick action to start a new analysis.
- **New Analysis** — job-description upload (PDF/DOCX, drag-and-drop or file picker, size/type validation, remove/replace) and multi-resume upload with per-file status, plus a scan action that activates only when a valid job description and at least one resume are uploaded.
- **Scan progress** — seven named processing stages (validating → extracting → structuring → matching → scoring → report → validation) with a progress bar, percentage, stage checklist, per-resume cards and a genuine cancel action. Progress is time-based in the mock and survives page reloads, mirroring future backend status polling.
- **Analysis results** — overall match score with interpretation, score breakdown by category (Recharts), three-state skill evidence (demonstrated / related experience / no evidence found), relevant experience, project alignment, education alignment, strengths, suggested improvements, resume evidence and recruiter recommendations.
- **Jobs & candidates management** — searchable, filterable lists with job detail pages and candidate report links.
- **Candidate comparison** — side-by-side comparison of completed analyses for the same job, with category coverage bars and guidance on how to read the comparison.
- **Analysis history** — search, status filters and pagination.
- **Settings** — profile form, notification preferences and sign-out.

## Tech stack

| Purpose | Technology |
| --- | --- |
| UI framework | React 18 + TypeScript |
| Build tool | Vite 6 |
| Styling | Tailwind CSS 3 (shadcn/ui-pattern components) |
| Routing | React Router 6 |
| Forms & validation | React Hook Form + Zod |
| Data fetching / caching | TanStack Query 5 |
| Charts | Recharts 2 |
| Icons | Lucide React |

## Project structure

```
project-optimiser/
├── README.md
├── .gitignore
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    └── src/
        ├── main.tsx                  # entry point
        ├── vite-env.d.ts             # typed env vars
        ├── app/
        │   ├── providers.tsx         # QueryClient, Router, Auth, ErrorBoundary
        │   └── router.tsx            # route table (login + protected app)
        ├── styles/globals.css
        ├── lib/utils.ts              # cn(), formatters
        ├── types/                    # shared domain types
        ├── schemas/                  # zod form + file validation
        ├── services/
        │   ├── types.ts              # OptimiserApi service interface
        │   ├── index.ts              # service switch (mock ⇄ live)
        │   ├── api/                  # REST client + endpoint wrappers (future)
        │   └── mock/                 # mock data, generator, mockApi
        ├── hooks/                    # useAuth context, TanStack Query hooks
        ├── components/
        │   ├── ui/                   # button, card, input, label, badge, progress, skeleton
        │   ├── layout/               # AppLayout, ProtectedRoute, ErrorBoundary
        │   └── common/               # StateViews, StatCard, FileDropzone, ScoreRing
        └── features/                 # feature-based pages
            ├── auth/                 # LoginPage
            ├── dashboard/            # OverviewPage
            ├── analyses/             # NewAnalysis, Processing, Results, History
            ├── jobs/                 # JobsPage, JobDetailPage
            ├── candidates/          # CandidatesPage
            ├── comparison/           # ComparisonPage
            └── settings/             # SettingsPage
```

## Local development

Requirements: Node.js 18+ (tested on Node 22) and npm.

```bash
cd frontend
npm install
npm run dev        # start the dev server (Vite)
```

Other commands:

```bash
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production build → dist/
npm run preview    # preview the production build
```

## Environment configuration

Copy the example file and adjust as needed:

```bash
cp frontend/.env.example frontend/.env
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL of the future REST API | `http://localhost:8000` |

- The variable is **not used while the mock service is active** — it is consumed by `src/services/api/client.ts` once the live implementation is enabled.
- No secrets belong in frontend code or in `.env` files committed to this repository (`.env` is git-ignored; only `.env.example` is committed).

## The mock service layer

All application data comes from `src/services/mock/mockApi.ts`, a localStorage-backed store seeded with fictional demo companies, jobs and candidates. It implements the `OptimiserApi` interface (`src/services/types.ts`):

- simulated login / registration / password reset (any valid email + 8-character password signs in);
- job-description and resume uploads with the same PDF/DOCX and 5 MB validation the real API will enforce;
- a time-based, seven-stage scan lifecycle that resolves lazily on read — progress survives reloads and cancellation is fully supported;
- deterministic, seeded result generation so demo data stays consistent;
- listings, filters, pagination, dashboard statistics and candidate comparison.

No page component imports mock data directly — everything flows through the service interface via TanStack Query hooks, and every screen that shows generated content labels it as demo data.

### Switching to the real backend (Prompt 2)

`src/services/index.ts` selects the implementation:

```ts
export const USE_MOCK_API = true
export const api: OptimiserApi = mockApi
```

Implement the live service against `src/services/api/` (REST wrappers for the endpoints below are already scaffolded), then flip `USE_MOCK_API` to `false`. No component changes are required.

Planned backend endpoints:

| Method | Path |
| --- | --- |
| POST | `/api/v1/jobs/upload` |
| POST | `/api/v1/resumes/upload` |
| POST | `/api/v1/analyses` |
| GET | `/api/v1/analyses/{analysis_id}` |
| GET | `/api/v1/analyses` |
| GET | `/api/v1/jobs` |
| GET | `/api/v1/jobs/{job_id}/candidates` |
| GET | `/api/v1/candidates` |
| DELETE | `/api/v1/resumes/{resume_id}` |
| GET | `/api/v1/health` |

## Deployment (Vercel)

The mock-powered frontend deploys to Vercel with no backend:

- **Repository:** `project-optimiser`
- **Root directory:** `frontend`
- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:** `VITE_API_BASE_URL` (e.g. your future API base URL; unused while mock mode is active)

## Responsible-use notes

- Match scores are indicative, 0–100, and support decisions — they never make hiring decisions.
- "No evidence found" describes the resume, not the candidate: it means the skill was not demonstrated in the document, not that the person lacks it.
- All demo data is fictional; every screen that shows generated content marks it as such.
