-- Caption AI — initial schema
-- Run this in the Supabase SQL editor (or `supabase db push` once you have
-- the CLI linked to your project) after creating a new Supabase project.

-- 1. Profiles ---------------------------------------------------------------
-- One row per authenticated user. trial_started_at is set automatically at
-- signup (see the trigger below) and is the single source of truth for the
-- trial countdown — see src/lib/trial.ts.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  trial_started_at timestamptz not null default now(),
  is_paid boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Deliberately no UPDATE policy for regular users. `trial_started_at` and
-- `is_paid` are the entire paywall — if users could UPDATE their own row
-- (even with a `using (auth.uid() = id)` check), they could set
-- `is_paid = true` or reset `trial_started_at` from the browser console via
-- the anon-key client, bypassing the trial entirely. With RLS enabled and no
-- policy, UPDATE is denied by default. Only the service-role key (used
-- server-side only, e.g. a future Stripe webhook) should ever change these
-- columns. If you later add user-editable profile fields (display name,
-- avatar), add a narrow policy or a SECURITY DEFINER function that only
-- touches those specific columns — never a blanket UPDATE policy on this
-- table.

-- Auto-create a profile (and start the trial clock) the moment someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Captions -----------------------------------------------------------
-- A single generated caption a user chose to save (the Results screen's
-- "Save" action). One request produces up to 3 options; only saved ones
-- land here.

create table if not exists public.captions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform_id text not null,
  tone text not null,
  body text not null,
  hashtags text[] not null default '{}',
  source_description text,
  image_url text,
  created_at timestamptz not null default now()
);

alter table public.captions enable row level security;

create policy "Users can view their own captions"
  on public.captions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own captions"
  on public.captions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own captions"
  on public.captions for delete
  using (auth.uid() = user_id);

-- 3. Generation log -------------------------------------------------------
-- One row per /api/generate call, whether or not the user saves a result.
-- Powers the "Captions generated" / "Platforms used" dashboard stats and,
-- later, freemium usage limits.

create table if not exists public.generation_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform_id text not null,
  provider text not null,
  created_at timestamptz not null default now()
);

alter table public.generation_log enable row level security;

create policy "Users can view their own generation log"
  on public.generation_log for select
  using (auth.uid() = user_id);

-- Deliberately no INSERT/UPDATE policy here. Writes go only through the two
-- SECURITY DEFINER functions below, which is what makes the rate limit
-- actually hold under concurrent requests — see the comment on
-- claim_generation_slot(). If regular_users could INSERT directly (as an
-- earlier version of this schema allowed), the /api/generate route's rate
-- limit could be read-then-write raced: fire N requests at once, each one
-- reads the same "4 so far" count before any of their inserts land, and all
-- N pass the < 5 check.

create table if not exists public.rate_limit_locks (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

-- No policies (RLS enabled, zero policies = zero access via the anon key).
-- This table only exists to be locked one row at a time inside
-- claim_generation_slot() below; nothing ever reads its contents.
alter table public.rate_limit_locks enable row level security;

-- Atomically checks-and-claims one rate-limit slot for the CALLING user
-- (auth.uid() — never a caller-supplied id, so one user can't spend
-- another user's budget) and inserts the generation_log row in the same
-- transaction. Returns the new row's id, or null if the user is over the
-- 5-per-60-seconds limit.
--
-- The `for update` on rate_limit_locks is what makes this safe under
-- concurrency: if two requests from the same user arrive at once, the
-- second one blocks on that row lock until the first transaction commits
-- (or rolls back), so it sees the first request's insert before running its
-- own count — a real serialization point, not a check that can be raced.
create or replace function public.claim_generation_slot(p_platform_id text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_count int;
  v_log_id uuid;
  -- Keep this list in sync with the `id` fields in src/lib/platforms.ts.
  -- Only matters if something calls this RPC directly with the anon key
  -- instead of going through /api/generate (which already filters against
  -- the same list) — impact of skipping this check would be self-scoped
  -- (garbage in the caller's own generation_log row) either way, but
  -- checking here means the DB layer doesn't just trust the app layer.
  v_known_platforms constant text[] := array[
    'instagram', 'linkedin', 'x', 'tiktok', 'facebook', 'pinterest', 'youtube', 'threads'
  ];
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  if p_platform_id is null or not (p_platform_id = any(v_known_platforms)) then
    raise exception 'unknown platform';
  end if;

  insert into public.rate_limit_locks (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  perform 1 from public.rate_limit_locks where user_id = v_user_id for update;

  select count(*) into v_count
  from public.generation_log
  where user_id = v_user_id
    and created_at > now() - interval '60 seconds';

  if v_count >= 5 then
    return null;
  end if;

  insert into public.generation_log (user_id, platform_id, provider)
  values (v_user_id, p_platform_id, 'pending')
  returning id into v_log_id;

  return v_log_id;
end;
$$;

revoke all on function public.claim_generation_slot(text) from public;
grant execute on function public.claim_generation_slot(text) to authenticated;

-- Fills in the real provider ("anthropic" / "openai" / "mock" / "error")
-- once /api/generate knows it. Scoped to rows the caller owns — this is the
-- only way generation_log rows are ever modified after creation, so there's
-- no generic UPDATE policy on the table for the anon-key client to (ab)use.
create or replace function public.mark_generation_result(p_log_id uuid, p_provider text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.generation_log
  set provider = p_provider
  where id = p_log_id
    and user_id = auth.uid();
end;
$$;

revoke all on function public.mark_generation_result(uuid, text) from public;
grant execute on function public.mark_generation_result(uuid, text) to authenticated;

-- 4. Storage --------------------------------------------------------------
-- Uploaded photos. Create the bucket once (uncomment if not already created
-- via the dashboard), private by default — signed URLs only.

-- insert into storage.buckets (id, name, public)
-- values ('caption-photos', 'caption-photos', false)
-- on conflict (id) do nothing;

-- create policy "Users can upload their own photos"
--   on storage.objects for insert
--   with check (bucket_id = 'caption-photos' and auth.uid()::text = (storage.foldername(name))[1]);

-- create policy "Users can read their own photos"
--   on storage.objects for select
--   using (bucket_id = 'caption-photos' and auth.uid()::text = (storage.foldername(name))[1]);
