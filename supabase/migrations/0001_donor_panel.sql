-- Donor panel schema — Attayseer Development Foundation
-- Run once in Supabase → SQL Editor (or `supabase db push`).
--
-- Design notes
--   * Gifts are NOT stored here: Paystack is the system of record and the donor
--     panel reads a donor's history from Paystack by their verified email.
--   * Row-level security is on for every table. Donors can read/update only their
--     own profile. Projects are public when published. Everything else is written
--     only by the server with the service-role key.

-- ---------------------------------------------------------------------------
-- Profiles: one per auth user
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text not null,
  full_name        text,
  phone            text,
  country          text,
  -- Email preferences (explicit opt-in captured at onboarding)
  notify_projects  boolean not null default false,  -- new project announcements
  notify_reminders boolean not null default false,  -- occasional "give again" nudges
  onboarded_at     timestamptz,
  last_nudged_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Donors may not change their email or bookkeeping columns through the API.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, country, notify_projects, notify_reminders, onboarded_at, updated_at)
  on public.profiles to authenticated;

-- Create the profile automatically when someone first signs in.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync if the auth email ever changes.
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(new.email), updated_at = now() where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Projects (campaigns / initiatives published from the admin panel)
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text not null check (char_length(title) between 3 and 120),
  summary       text not null check (char_length(summary) between 10 and 400),
  body          text,
  cause_slug    text not null,
  image_key     text not null,                -- key into the site's image library
  when_label    text,                         -- e.g. "March 2027"
  goal          numeric(14, 2) check (goal is null or goal > 0),
  raised        numeric(14, 2) check (raised is null or raised >= 0),
  currency      text not null default 'KES' check (currency in ('KES', 'USD')),
  featured      boolean not null default false,
  status        text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  published_at  timestamptz,
  notified_at   timestamptz,                  -- set once the announcement email went out
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.projects enable row level security;

drop policy if exists "projects: public read published" on public.projects;
create policy "projects: public read published" on public.projects
  for select using (status in ('published', 'closed'));
-- No insert/update/delete policies: only the server (service role) writes.

create index if not exists projects_status_published_idx on public.projects (status, published_at desc);

-- ---------------------------------------------------------------------------
-- Sign-in email throttle (server only; no policies = no client access)
-- ---------------------------------------------------------------------------
create table if not exists public.auth_email_log (
  id       bigint generated always as identity primary key,
  email    text not null,
  sent_at  timestamptz not null default now()
);
alter table public.auth_email_log enable row level security;
create index if not exists auth_email_log_email_idx on public.auth_email_log (email, sent_at desc);

-- ---------------------------------------------------------------------------
-- Announcement send log (server only) — one row per project × donor, so a
-- retried publish can never email anyone twice.
-- ---------------------------------------------------------------------------
create table if not exists public.project_notifications (
  project_id  uuid not null references public.projects (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  sent_at     timestamptz not null default now(),
  primary key (project_id, profile_id)
);
alter table public.project_notifications enable row level security;
