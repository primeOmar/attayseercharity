-- Admin platform — Attayseer Development Foundation
-- Run after 0001_donor_panel.sql, once, in Supabase → SQL Editor.
-- Safe to re-run: every statement is idempotent.
--
-- Design notes
--   * Every table has row-level security ON. Tables without policies are
--     reachable only by the server's service-role key, which every admin screen
--     uses after checking the staff member's permission in code. Donors keep
--     reading only their own profile (0001).
--   * Paystack stays the payment authority. `donations` is a verified copy,
--     written only from signed webhooks, API verification and reconciliation —
--     never typed in by hand — and de-duplicated by (provider, reference).
--   * Large files live in Supabase Storage (bucket `media`); tables hold only
--     their paths and metadata.

-- ---------------------------------------------------------------------------
-- Staff accounts & roles
-- ---------------------------------------------------------------------------
create table if not exists public.staff (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  role        text not null check (role in ('super_admin', 'admin', 'finance', 'content', 'campaigns', 'volunteers')),
  status      text not null default 'active' check (status in ('active', 'suspended')),
  invited_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.staff enable row level security;

-- ---------------------------------------------------------------------------
-- Audit log (append-only from the server)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  actor_email  text,
  action       text not null,              -- e.g. "content.publish", "donation.refund"
  entity       text not null,              -- e.g. "site_content", "donation"
  entity_id    text,
  summary      text,
  before       jsonb,
  after        jsonb,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now()
);
alter table public.audit_log enable row level security;
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_entity_idx on public.audit_log (entity, entity_id);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Website content documents (settings, navigation, homepage, page headers…)
-- draft = what editors are working on; published = what the public site shows.
-- ---------------------------------------------------------------------------
create table if not exists public.site_content (
  key           text primary key check (key ~ '^[a-z0-9_.:-]+$'),
  draft         jsonb,
  published     jsonb,
  scheduled_at  timestamptz,               -- publish the draft automatically at this time
  published_at  timestamptz,
  published_by  uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null
);
alter table public.site_content enable row level security;

-- ---------------------------------------------------------------------------
-- Content collections: programmes, impact projects, events, news & stories,
-- testimonials, partners, custom pages and email templates share one shape.
-- Collection-specific fields live in `data` (validated by the app's schemas).
-- ---------------------------------------------------------------------------
create table if not exists public.entries (
  id            uuid primary key default gen_random_uuid(),
  collection    text not null check (collection ~ '^[a-z_]+$'),
  slug          text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text not null check (char_length(title) between 1 and 200),
  status        text not null default 'draft' check (status in ('draft', 'published', 'scheduled', 'archived')),
  data          jsonb not null default '{}'::jsonb,
  seo           jsonb not null default '{}'::jsonb,
  featured      boolean not null default false,
  sort_order    integer not null default 0,
  publish_at    timestamptz,               -- for status = 'scheduled'
  published_at  timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (collection, slug)
);
alter table public.entries enable row level security;
create index if not exists entries_collection_idx on public.entries (collection, status, sort_order, published_at desc);
create index if not exists entries_search_idx on public.entries using gin (to_tsvector('simple', title || ' ' || coalesce(data->>'summary', '')));

-- ---------------------------------------------------------------------------
-- Media library (files in Storage bucket `media`)
-- ---------------------------------------------------------------------------
create table if not exists public.media (
  id          uuid primary key default gen_random_uuid(),
  path        text not null unique,          -- object path inside the bucket
  file_name   text not null,
  title       text not null,
  folder      text not null default '',
  mime        text not null,
  size        bigint not null check (size >= 0),
  width       integer,
  height      integer,
  alt         text not null default '',
  caption     text not null default '',
  version     integer not null default 1,    -- bumped on replace (cache-busting)
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.media enable row level security;
create index if not exists media_folder_idx on public.media (folder, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml',
              'video/mp4', 'video/webm', 'application/pdf'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Donations (verified copy of payment-provider records)
-- ---------------------------------------------------------------------------
create table if not exists public.donations (
  id                uuid primary key default gen_random_uuid(),
  provider          text not null default 'paystack',
  reference         text not null,
  provider_id       text,                    -- provider's transaction id
  email             text not null,
  profile_id        uuid references public.profiles (id) on delete set null,
  donor_name        text,
  amount            numeric(14, 2) not null check (amount >= 0),   -- charged amount
  currency          text not null,
  fees              numeric(14, 2) not null default 0,
  pledged_amount    numeric(14, 2),          -- e.g. USD shown to the donor
  pledged_currency  text,
  channel           text,                    -- card, mobile_money, bank, …
  country           text,                    -- card/issuer country when known
  campaign          text,                    -- designation slug, or 'general'
  campaign_label    text,
  type              text not null default 'one_time' check (type in ('one_time', 'monthly')),
  status            text not null default 'pending'
                      check (status in ('pending', 'successful', 'failed', 'cancelled', 'refunded')),
  refunded_amount   numeric(14, 2) not null default 0,
  anonymous         boolean not null default false,
  subscription_code text,
  paid_at           timestamptz,
  verified_at       timestamptz,             -- last time the provider confirmed this record
  metadata          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (provider, reference)
);
alter table public.donations enable row level security;
create index if not exists donations_paid_idx on public.donations (status, paid_at desc);
create index if not exists donations_email_idx on public.donations (lower(email), paid_at desc);
create index if not exists donations_campaign_idx on public.donations (campaign, status);

-- Donors may read their own gifts (the panel still reads Paystack live too).
drop policy if exists "donations: read own" on public.donations;
create policy "donations: read own" on public.donations
  for select to authenticated using (lower(email) = lower(auth.jwt() ->> 'email'));

-- Raw webhook deliveries, for monitoring and replay protection
create table if not exists public.webhook_events (
  id            bigint generated always as identity primary key,
  provider      text not null,
  event         text not null,
  reference     text,
  dedupe_key    text not null unique,        -- sha256 of the raw body
  payload       jsonb not null,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  error         text
);
alter table public.webhook_events enable row level security;
create index if not exists webhook_events_received_idx on public.webhook_events (received_at desc);

-- ---------------------------------------------------------------------------
-- Donor CRM: admin-only fields and notes, keyed by email so donors who gave
-- without an account are included.
-- ---------------------------------------------------------------------------
create table if not exists public.donor_records (
  email       text primary key check (email = lower(email)),
  category    text,                          -- e.g. "Major donor", "Institution"
  tags        text[] not null default '{}',
  status      text not null default 'active' check (status in ('active', 'deactivated')),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);
alter table public.donor_records enable row level security;

create table if not exists public.donor_notes (
  id          bigint generated always as identity primary key,
  email       text not null check (email = lower(email)),
  body        text not null check (char_length(body) between 1 and 4000),
  author_id   uuid references public.profiles (id) on delete set null,
  author_name text,
  created_at  timestamptz not null default now()
);
alter table public.donor_notes enable row level security;
create index if not exists donor_notes_email_idx on public.donor_notes (email, created_at desc);

-- One row per donor (registered, gave, or both), with giving totals.
create or replace view public.donor_overview with (security_invoker = true) as
with gifts as (
  select lower(email) as email,
         count(*) filter (where status = 'successful')                               as gifts,
         coalesce(sum(amount - refunded_amount) filter (where status in ('successful', 'refunded') and currency = 'KES'), 0) as total_kes,
         coalesce(sum(amount - refunded_amount) filter (where status in ('successful', 'refunded') and currency = 'USD'), 0) as total_usd,
         min(paid_at) filter (where status = 'successful')                           as first_gift_at,
         max(paid_at) filter (where status = 'successful')                           as last_gift_at,
         bool_or(type = 'monthly' and status = 'successful')                         as has_monthly,
         (array_agg(donor_name order by paid_at desc nulls last) filter (where donor_name is not null))[1] as donor_name
  from public.donations
  group by lower(email)
), people as (
  select email from public.profiles
  union select email from gifts
  union select email from public.donor_records
)
select
  ppl.email,
  p.id                                    as profile_id,
  coalesce(p.full_name, g.donor_name)     as full_name,
  p.phone,
  p.country,
  p.created_at                            as registered_at,
  coalesce(p.notify_projects, false)      as notify_projects,
  coalesce(p.notify_reminders, false)     as notify_reminders,
  coalesce(g.gifts, 0)                    as gifts,
  coalesce(g.total_kes, 0)                as total_kes,
  coalesce(g.total_usd, 0)                as total_usd,
  g.first_gift_at,
  g.last_gift_at,
  coalesce(g.has_monthly, false)          as has_monthly,
  r.category,
  coalesce(r.tags, '{}')                  as tags,
  coalesce(r.status, 'active')            as status
from people ppl
left join public.profiles p      on p.email = ppl.email
left join gifts g                on g.email = ppl.email
left join public.donor_records r on r.email = ppl.email;
revoke all on public.donor_overview from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Campaigns (the existing `projects` table): richer fields + lifecycle
-- ---------------------------------------------------------------------------
alter table public.projects add column if not exists category    text;
alter table public.projects add column if not exists beneficiary text;
alter table public.projects add column if not exists start_date  date;
alter table public.projects add column if not exists end_date    date;
alter table public.projects add column if not exists image_url   text;     -- media-library image (overrides image_key)
alter table public.projects add column if not exists gallery     jsonb not null default '[]'::jsonb;
alter table public.projects add column if not exists cta_label   text;
alter table public.projects add column if not exists seo         jsonb not null default '{}'::jsonb;

alter table public.projects drop constraint if exists projects_status_check;
update public.projects set status = 'active'    where status = 'published';
update public.projects set status = 'completed' where status = 'closed';
alter table public.projects add constraint projects_status_check
  check (status in ('draft', 'upcoming', 'active', 'completed', 'paused', 'archived'));
comment on column public.projects.raised is
  'Offline/cash gifts recorded by finance. Online gifts are added automatically from verified donations.';

drop policy if exists "projects: public read published" on public.projects;
drop policy if exists "projects: public read live" on public.projects;
create policy "projects: public read live" on public.projects
  for select using (status in ('upcoming', 'active', 'completed', 'paused'));

create table if not exists public.campaign_updates (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 160),
  body        text not null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.campaign_updates enable row level security;
create index if not exists campaign_updates_project_idx on public.campaign_updates (project_id, created_at desc);

-- Verified online totals per campaign
create or replace view public.campaign_totals with (security_invoker = true) as
select campaign, currency,
       sum(amount - refunded_amount) as raised,
       count(*)                      as gifts,
       count(distinct lower(email))  as donors
from public.donations
where status in ('successful', 'refunded') and campaign is not null
group by campaign, currency;
revoke all on public.campaign_totals from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Volunteers
-- ---------------------------------------------------------------------------
create table if not exists public.volunteer_applications (
  id               uuid primary key default gen_random_uuid(),
  full_name        text not null check (char_length(full_name) between 2 and 120),
  email            text not null check (email = lower(email)),
  phone            text,
  location         text,
  interests        text[] not null default '{}',
  skills           text,
  availability     text,
  experience       text,
  message          text,
  status           text not null default 'new' check (status in ('new', 'contacted', 'approved', 'rejected', 'inactive')),
  assigned_program text,
  admin_notes      text,
  reviewed_by      uuid references public.profiles (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now()
);
alter table public.volunteer_applications enable row level security;
create index if not exists volunteer_applications_status_idx on public.volunteer_applications (status, created_at desc);

create table if not exists public.volunteer_activity (
  id             bigint generated always as identity primary key,
  application_id uuid not null references public.volunteer_applications (id) on delete cascade,
  activity_date  date not null,
  hours          numeric(6, 2) check (hours is null or hours >= 0),
  description    text not null,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);
alter table public.volunteer_activity enable row level security;

-- ---------------------------------------------------------------------------
-- Event registrations (events themselves are `entries` with collection 'events')
-- ---------------------------------------------------------------------------
create table if not exists public.event_registrations (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.entries (id) on delete cascade,
  full_name   text not null,
  email       text not null check (email = lower(email)),
  phone       text,
  guests      integer not null default 1 check (guests between 1 and 20),
  status      text not null default 'registered' check (status in ('registered', 'cancelled', 'attended')),
  created_at  timestamptz not null default now(),
  unique (event_id, email)
);
alter table public.event_registrations enable row level security;

-- ---------------------------------------------------------------------------
-- Email log (communication history) & form throttling
-- ---------------------------------------------------------------------------
create table if not exists public.email_log (
  id          bigint generated always as identity primary key,
  to_email    text not null,
  subject     text not null,
  category    text not null default 'transactional'
                check (category in ('transactional', 'account', 'marketing', 'admin', 'volunteer', 'event')),
  template    text,
  status      text not null check (status in ('sent', 'failed', 'skipped')),
  provider    text,
  error       text,
  sent_by     uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.email_log enable row level security;
create index if not exists email_log_to_idx on public.email_log (lower(to_email), created_at desc);
create index if not exists email_log_created_idx on public.email_log (created_at desc);

create table if not exists public.rate_events (
  id    bigint generated always as identity primary key,
  key   text not null,
  at    timestamptz not null default now()
);
alter table public.rate_events enable row level security;
create index if not exists rate_events_key_idx on public.rate_events (key, at desc);

-- ---------------------------------------------------------------------------
-- Profiles: donor account status (deactivated accounts cannot sign in)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (status in ('active', 'deactivated'));

-- ---------------------------------------------------------------------------
-- Newsletter subscribers (explicit opt-in from the website form)
-- ---------------------------------------------------------------------------
create table if not exists public.newsletter_subscribers (
  email            text primary key check (email = lower(email)),
  status           text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  source           text not null default 'website',
  subscribed_at    timestamptz not null default now(),
  unsubscribed_at  timestamptz
);
alter table public.newsletter_subscribers enable row level security;
