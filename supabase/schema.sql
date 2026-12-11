-- ClubSync PostgreSQL Schema for Supabase
-- Run this script in your Supabase SQL Editor to provision all tables and RLS policies.

create extension if not exists "pgcrypto";

-- 1. Club workspace settings
create table if not exists public.club_settings (
  id uuid primary key default gen_random_uuid(),
  club_name text not null,
  university text not null,
  academic_term text not null,
  contact_email text not null,
  slack_or_channel_note text default '',
  updated_at timestamptz not null default now()
);

-- 2. Club team members (linked to auth.users when signed up)
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  role text not null check (
    role in (
      'Club Secretary',
      'Events Lead',
      'Technical Lead',
      'Design Lead',
      'Operations Coordinator',
      'Treasury Lead',
      'Outreach Lead',
      'Member'
    )
  ),
  department text not null default 'Computer Science',
  year_of_study text not null default 'Junior',
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 3. Club events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  event_date date not null,
  venue text not null,
  status text not null default 'Planning' check (
    status in ('Planning', 'On Track', 'At Risk', 'Completed')
  ),
  lead_id uuid references public.team_members(id) on delete set null,
  expected_attendees integer not null default 50,
  budget_allocated numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Tasks linked to events and team members
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  event_id uuid references public.events(id) on delete cascade,
  assignee_id uuid references public.team_members(id) on delete set null,
  status text not null default 'To Do' check (
    status in ('To Do', 'In Progress', 'Completed')
  ),
  priority text not null default 'Medium' check (
    priority in ('High', 'Medium', 'Low')
  ),
  deadline date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Blockers linked to tasks and events
create table if not exists public.blockers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  task_id uuid references public.tasks(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  reported_by_id uuid references public.team_members(id) on delete set null,
  severity text not null default 'High' check (
    severity in ('Critical', 'High', 'Medium')
  ),
  status text not null default 'Open' check (
    status in ('Open', 'In Review', 'Resolved')
  ),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- 6. Activity timeline logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.team_members(id) on delete set null,
  event_id uuid references public.events(id) on delete cascade,
  action_type text not null check (
    action_type in ('event_created', 'task_created', 'task_moved', 'blocker_reported', 'blocker_resolved', 'member_added', 'event_updated')
  ),
  summary text not null,
  created_at timestamptz not null default now()
);

-- Indexes for fast workspace queries
create index if not exists idx_events_date on public.events (event_date);
create index if not exists idx_tasks_event_id on public.tasks (event_id);
create index if not exists idx_tasks_assignee_id on public.tasks (assignee_id);
create index if not exists idx_tasks_status on public.tasks (status);
create index if not exists idx_blockers_task_id on public.blockers (task_id);
create index if not exists idx_blockers_event_id on public.blockers (event_id);
create index if not exists idx_activity_logs_event_id on public.activity_logs (event_id);

-- Row Level Security (RLS)
alter table public.club_settings enable row level security;
alter table public.team_members enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.blockers enable row level security;
alter table public.activity_logs enable row level security;

-- Authenticated club workspace policies
create policy "Authenticated members can read club_settings"
  on public.club_settings for select to authenticated using (true);
create policy "Authenticated members can update club_settings"
  on public.club_settings for all to authenticated using (true) with check (true);

create policy "Authenticated members can access team_members"
  on public.team_members for all to authenticated using (true) with check (true);

create policy "Authenticated members can access events"
  on public.events for all to authenticated using (true) with check (true);

create policy "Authenticated members can access tasks"
  on public.tasks for all to authenticated using (true) with check (true);

create policy "Authenticated members can access blockers"
  on public.blockers for all to authenticated using (true) with check (true);

create policy "Authenticated members can access activity_logs"
  on public.activity_logs for all to authenticated using (true) with check (true);
