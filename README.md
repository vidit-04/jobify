# AI-Assisted Job Application MVP

Production-minded, safety-first MVP for semi-automated job applications:
- Fetch jobs from free APIs
- Generate resume, cover letter, and outreach drafts
- Track application states in a dashboard
- Open apply links for manual submission
- Optional Playwright assistance only after explicit user action

## Safety Model

- No auto-apply and no mass automation loops
- No LinkedIn/private platform scraping
- `Assist Apply` is user-triggered only and best-effort
- Playwright flow is intentionally conservative and stops on complex pages

## Tech Stack

- Next.js 16 App Router + TypeScript + Tailwind CSS
- NextAuth credentials auth + Prisma + MongoDB Atlas
- Axios, Zod, Nodemailer
- Gemini (preferred) or OpenAI fallback
- Playwright controlled mode

## Setup

1. Install dependencies:
   - `npm install`
2. Copy env template:
   - `cp .env.example .env` (or create `.env` manually on Windows)
3. Fill required env vars:
   - `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
   - At least one of `GEMINI_API_KEY` or `OPENAI_API_KEY`
   - Job API keys: `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `RAPIDAPI_KEY`
4. Generate Prisma client:
   - `npx prisma generate`
5. Run app:
   - `npm run dev`

## Core Data Flow

1. User logs in and opens dashboard.
2. User runs job fetch (`/api/jobs/fetch`) with query/location.
3. Jobs are normalized, deduplicated, and upserted in MongoDB.
4. Dashboard reads `/api/jobs/list` and `/api/dashboard/stats`.
5. User generates resume/cover/outreach drafts via AI routes.
6. User updates status (`saved -> ready -> applied -> interview/rejected`).
7. User clicks external apply link manually.
8. Optional `Assist Apply` triggers one controlled Playwright session.

## API Routes

- `POST /api/auth/register`
- `POST|GET /api/auth/[...nextauth]`
- `POST /api/jobs/fetch`
- `GET /api/jobs/list`
- `GET /api/dashboard/stats`
- `POST /api/applications/update-status`
- `POST /api/ai/resume`
- `POST /api/ai/cover-letter`
- `POST /api/ai/outreach`
- `POST /api/assist-apply/run`

## Folder Layout

- `app/dashboard` - protected dashboard UI
- `app/login` - credentials auth screen
- `app/api` - route handlers
- `components` - dashboard client components/providers
- `lib/db` - Prisma client
- `lib/ai` - AI provider abstraction and prompts
- `lib/utils` - validation, job normalization, controlled automation
- `prisma` - schema

## Notes For Production Hardening

- Add rate limiting and request audit logs for API routes
- Encrypt sensitive generated artifacts at rest
- Add CSRF and stricter session policies if needed
- Add queue-based worker for fetch/generation operations
- Rotate exposed secrets immediately if committed accidentally
