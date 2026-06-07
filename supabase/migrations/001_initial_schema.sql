-- BoligVagt DK – initial database schema (STEP 9)
-- PostgreSQL / Supabase. Baseret på docs/DATABASE_SCHEMA.md.
--
-- Denne migration er FORBEREDELSE. Backend kører som standard på den lokale
-- in-memory devstore. Supabase er optional (se docs/SUPABASE_LOCAL_SETUP.md).
--
-- Ingen secrets i denne fil.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- updated_at trigger-hjælper
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- users / profiles
-- ---------------------------------------------------------------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  display_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- dream_homes
-- ---------------------------------------------------------------------------
create table if not exists dream_homes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  display_name text,
  street_name text not null,
  house_number text not null,
  postal_code text not null,
  city text,
  municipality text,
  normalized_key text not null,
  latitude double precision,
  longitude double precision,
  note text,
  dream_reason text,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  active boolean not null default true,
  current_status text default 'not_for_sale'
    check (current_status in ('not_for_sale','possibly_for_sale','for_sale','inactive')),
  last_checked_at timestamptz,
  last_matched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_dream_homes_user_key
  on dream_homes (user_id, normalized_key);
create index if not exists ix_dream_homes_user_active
  on dream_homes (user_id, active);

-- ---------------------------------------------------------------------------
-- saved_searches
-- ---------------------------------------------------------------------------
create table if not exists saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  area text,
  postal_code text,
  min_price integer,
  max_price integer,
  min_living_area integer,
  max_living_area integer,
  property_type text[] not null default '{}',
  build_year_from integer,
  build_year_to integer,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_saved_searches_user on saved_searches (user_id);

-- ---------------------------------------------------------------------------
-- property_listings (delte/serverejede)
-- ---------------------------------------------------------------------------
create table if not exists property_listings (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text,
  title text,
  address text,
  street_name text,
  house_number text,
  postal_code text,
  city text,
  municipality text,
  price integer,
  previous_price integer,
  living_area integer,
  plot_area integer,
  property_type text,
  build_year integer,
  estate_agent text,
  url text,
  status text,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_listings_source_external
  on property_listings (source, external_id);

-- ---------------------------------------------------------------------------
-- property_matches
-- ---------------------------------------------------------------------------
create table if not exists property_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  dream_home_id uuid references dream_homes(id) on delete set null,
  saved_search_id uuid references saved_searches(id) on delete set null,
  listing_id uuid references property_listings(id) on delete cascade,
  match_type text not null check (match_type in ('address','search')),
  match_reason text,
  score integer,
  status text,
  is_dream_home boolean not null default false,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ix_matches_user_listing on property_matches (user_id, listing_id);
create index if not exists ix_matches_dream_home on property_matches (dream_home_id);

-- ---------------------------------------------------------------------------
-- notification_logs
-- ---------------------------------------------------------------------------
create table if not exists notification_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  title text,
  message text,
  channels jsonb,
  channel_results jsonb,
  related_dream_home_id uuid,
  related_match_id uuid,
  related_listing_id uuid,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists ix_notifications_user_created
  on notification_logs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- dream_home_status_history
-- ---------------------------------------------------------------------------
create table if not exists dream_home_status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  dream_home_id uuid not null references dream_homes(id) on delete cascade,
  old_status text,
  new_status text not null,
  reason text,
  related_listing_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists ix_status_history_dream_home
  on dream_home_status_history (dream_home_id);

-- ---------------------------------------------------------------------------
-- price_history
-- ---------------------------------------------------------------------------
create table if not exists price_history (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references property_listings(id) on delete cascade,
  source text,
  old_price integer,
  new_price integer,
  changed_at timestamptz not null default now()
);

create index if not exists ix_price_history_listing_changed
  on price_history (listing_id, changed_at desc);

-- ---------------------------------------------------------------------------
-- scan_runs
-- ---------------------------------------------------------------------------
create table if not exists scan_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text,
  source_ids text[],
  total_listings_fetched integer,
  new_matches_count integer,
  updated_matches_count integer,
  deactivated_matches_count integer,
  errors jsonb
);

create index if not exists ix_scan_runs_started on scan_runs (started_at desc);

-- ---------------------------------------------------------------------------
-- data_sources
-- ---------------------------------------------------------------------------
create table if not exists data_sources (
  id text primary key,
  name text not null,
  enabled boolean not null default true,
  mode text not null default 'mock',
  last_success_at timestamptz,
  last_error_at timestamptz,
  last_error_message text
);

-- ---------------------------------------------------------------------------
-- notification_preferences
-- ---------------------------------------------------------------------------
create table if not exists notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  app_enabled boolean not null default true,
  email_enabled boolean not null default false,
  sms_enabled boolean not null default false,
  daily_summary_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- device_tokens (optional – til fremtidig push)
-- ---------------------------------------------------------------------------
create table if not exists device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token text not null,
  platform text,
  created_at timestamptz not null default now()
);

create unique index if not exists uq_device_tokens_token on device_tokens (token);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'users','profiles','dream_homes','saved_searches','property_listings',
    'property_matches','notification_preferences'
  ]
  loop
    execute format('drop trigger if exists trg_set_updated_at on %I;', t);
    execute format(
      'create trigger trg_set_updated_at before update on %I
         for each row execute function set_updated_at();', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security (FORBERED – ikke stram endnu)
-- ---------------------------------------------------------------------------
-- I STEP 9 bruger backend en service role-nøgle, som BYPASSER RLS, og der er
-- ingen rigtig auth endnu. Vi slår RLS til på brugertabellerne (sikker default:
-- blokerer anon/auth-brugere), men tilføjer endnu IKKE policies.
--
-- TODO (STEP 10, når rigtig auth bygges): tilføj policies som
--   create policy "egne data" on dream_homes for all
--     using (user_id = auth.uid()) with check (user_id = auth.uid());
-- og tilsvarende for de øvrige bruger-tabeller.

alter table users enable row level security;
alter table profiles enable row level security;
alter table dream_homes enable row level security;
alter table saved_searches enable row level security;
alter table property_matches enable row level security;
alter table notification_logs enable row level security;
alter table dream_home_status_history enable row level security;
alter table notification_preferences enable row level security;
alter table device_tokens enable row level security;
