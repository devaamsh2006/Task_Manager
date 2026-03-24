# AI Smart Task Planner

AI Smart Task Planner is a full-stack productivity web app that converts high-level goals into a structured syllabus, day-wise plan, checkpoints, and progress dashboard.

## Stack

- Frontend: Next.js (App Router), Tailwind CSS, ShadCN-style components, Recharts, Framer Motion
- Backend: Next.js API routes
- Database: Supabase (PostgreSQL + JSONB)
- Auth: Clerk
- AI: OpenRouter (Llama free model)
- Email: Nodemailer (SMTP)
- Calendar: Google Calendar API

## Core Features

- Guided input flow:
	- Goal
	- Start date
	- Daily start time
	- Working days
	- Hours per day
	- Deadline (optional)
	- Reminder time
- AI plan generation pipeline:
	- Generate complete syllabus
	- Validate syllabus coverage and relevance
	- Refine if needed
	- Generate strict JSON day-wise plan + weekly milestones
	- JSON schema validation with retry logic
- Task management:
	- Mark complete/incomplete
	- Reschedule tasks
	- Track daily completion
- Dashboard:
	- Progress percentage
	- Topic-wise progress
	- Daily calendar-style trend chart
	- Weekly milestones
	- Streak tracking
- Integrations:
	- Send reminder email
	- Sync pending tasks to Google Calendar with notifications

## Setup

1. Install dependencies

	 npm install

2. Create environment file

	 Copy `.env.example` to `.env.local` and fill all required values.

3. Start dev server

	 npm run dev

4. Open app

	 http://localhost:3000

## Environment Variables

See `.env.example` for all keys:

- Clerk: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- OpenRouter: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- Google Calendar: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID`

## API Routes

- `POST /api/plan/generate`: Generate and save a new AI plan
- `GET /api/plans/current`: Fetch latest user plan
- `GET /api/dashboard`: Fetch dashboard aggregates
- `PATCH /api/tasks/:taskId/toggle`: Mark task complete/incomplete
- `PATCH /api/tasks/:taskId/reschedule`: Reschedule task date
- `POST /api/reminders/send`: Send reminder email for today
- `POST /api/calendar/sync`: Create Google Calendar events for pending tasks

## Notes

- Ensure OpenRouter responses stay valid JSON through schema validation + retries.
- The app is designed for real usability with persistent data and progress tracking.

## Supabase Table SQL

Run this SQL in Supabase SQL Editor:

```sql
create extension if not exists "pgcrypto";

create table if not exists public.plans (
	id uuid primary key default gen_random_uuid(),
	clerk_user_id text not null,
	goal text not null,
	start_date text not null,
	daily_start_time text not null,
	working_days int[] not null,
	hours_per_day numeric not null,
	deadline text,
	reminder_time text not null,
	syllabus jsonb not null default '[]'::jsonb,
	tasks jsonb not null default '[]'::jsonb,
	weekly_milestones jsonb not null default '[]'::jsonb,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index if not exists idx_plans_clerk_user_id on public.plans(clerk_user_id);
create index if not exists idx_plans_created_at on public.plans(created_at desc);
```
