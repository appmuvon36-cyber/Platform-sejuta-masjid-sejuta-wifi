-- Test-only stand-in for the objects a Supabase project provides
-- (auth.users, anon/authenticated roles). Run ONLY against a disposable local
-- PostgreSQL before applying the migrations; never against Supabase.
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  created_at timestamptz not null default now()
);
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end
$$;


-- Model Supabase's SECURITY DEFINER event-trigger function so migration tests
-- verify that the default PUBLIC EXECUTE grant is removed.
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = ''
as $ begin return; end $;

-- Supabase Storage bucket registry (columns used by the migrations).
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
