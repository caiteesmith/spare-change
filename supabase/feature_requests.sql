-- Feature requests sent from the "Request a Feature" page.
-- Run once in the Supabase SQL editor.
-- Anyone can send a request; nobody can read them through the app.
-- Read them in the Supabase dashboard (Table Editor > feature_requests).

create table if not exists public.feature_requests (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid references auth.users (id) on delete set null default auth.uid(),
  area        text not null default 'Something new' check (char_length(area) <= 40),
  title       text not null check (char_length(trim(title)) between 3 and 120),
  details     text not null default '' check (char_length(details) <= 2000),
  email       text check (email is null or char_length(email) <= 254),
  status      text not null default 'new'
);

alter table public.feature_requests enable row level security;

-- Signed-out visitors and signed-in users can add a request.
-- A signed-in user can only attach their own id; status always starts as 'new'.
drop policy if exists "Anyone can send a feature request" on public.feature_requests;
create policy "Anyone can send a feature request"
  on public.feature_requests for insert
  to anon, authenticated
  with check ((user_id is null or user_id = auth.uid()) and status = 'new');

-- No select, update or delete policies: requests are private to you.
