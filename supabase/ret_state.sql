-- Saved Retirement calculator inputs, one row per user (same shape as pf_state and mtg_state).
-- Run once in the Supabase SQL editor.

create table if not exists public.ret_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.ret_state enable row level security;

drop policy if exists "Users read their own retirement plan" on public.ret_state;
create policy "Users read their own retirement plan"
  on public.ret_state for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users add their own retirement plan" on public.ret_state;
create policy "Users add their own retirement plan"
  on public.ret_state for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users update their own retirement plan" on public.ret_state;
create policy "Users update their own retirement plan"
  on public.ret_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
