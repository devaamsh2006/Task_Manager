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
