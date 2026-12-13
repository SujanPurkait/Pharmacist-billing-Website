-- TrustMeds cloud sync: run this once in Supabase SQL Editor.
create table if not exists public.trustmeds_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.trustmeds_state enable row level security;
-- Each logged-in user can read/write ONLY their own row. No public access.
drop policy if exists "own row select" on public.trustmeds_state;
drop policy if exists "own row insert" on public.trustmeds_state;
drop policy if exists "own row update" on public.trustmeds_state;
create policy "own row select" on public.trustmeds_state for select using (auth.uid() = user_id);
create policy "own row insert" on public.trustmeds_state for insert with check (auth.uid() = user_id);
create policy "own row update" on public.trustmeds_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
