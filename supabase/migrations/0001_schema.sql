-- Project Optimiser schema
-- Ownership model: every table carries user_id referencing auth.users (Supabase Auth).
-- RLS is enabled as defense-in-depth; the backend (service role) always scopes
-- queries by the verified JWT subject.

create extension if not exists "pgcrypto";

-- ---------- job_descriptions ----------
create table if not exists public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Untitled role',
  company_name text not null default '',
  original_filename text not null,
  storage_path text not null,
  extracted_text text not null default '',
  structured_data jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_descriptions_user
  on public.job_descriptions (user_id, created_at desc);

-- ---------- resumes ----------
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  candidate_name text,
  original_filename text not null,
  storage_path text not null,
  extracted_text text not null default '',
  structured_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resumes_user on public.resumes (user_id, created_at desc);

-- ---------- analyses ----------
create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id uuid not null references public.job_descriptions (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  status text not null default 'processing'
    check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  progress jsonb,
  current_stage text not null default 'queued',
  match_score numeric(5, 1),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_analyses_user on public.analyses (user_id, created_at desc);
create index if not exists idx_analyses_job on public.analyses (job_id);
create index if not exists idx_analyses_resume on public.analyses (resume_id);
-- At most one active analysis per (job, resume) pair.
create unique index if not exists uq_analyses_job_resume_active
  on public.analyses (job_id, resume_id)
  where status in ('queued', 'processing');

-- ---------- analysis_reports ----------
create table if not exists public.analysis_reports (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.analyses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  report jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_analysis_reports_analysis
  on public.analysis_reports (analysis_id);

-- ---------- updated_at triggers ----------
create or replace function public.set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare t text;
begin
  foreach t in array array['job_descriptions', 'resumes', 'analyses', 'analysis_reports'] loop
    execute format('drop trigger if exists trg_set_updated_at on public.%I', t);
    execute format('create trigger trg_set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security (defense-in-depth) ----------
alter table public.job_descriptions enable row level security;
alter table public.resumes enable row level security;
alter table public.analyses enable row level security;
alter table public.analysis_reports enable row level security;

do $$
declare t text;
begin
  foreach t in array array['job_descriptions', 'resumes', 'analyses', 'analysis_reports'] loop
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format($p$
      create policy owner_all on public.%I
        for all using (auth.uid() = user_id) with check (auth.uid() = user_id)
    $p$, t);
  end loop;
end $$;
