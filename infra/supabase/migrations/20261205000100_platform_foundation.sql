-- 0001_platform_foundation
-- Schemas, runtime database roles and shared helper functions.
-- Source: DATABASE_SCHEMA_v1.1 §2-§4, §23.1; IMPLEMENTATION_ROADMAP_v1.1 §4.
--
-- Business schemas are NOT exposed through PostgREST. FastAPI is the only
-- business access path (SYSTEM_ARCHITECTURE_v1.1). RLS is defense in depth.

-- ---------------------------------------------------------------------------
-- Domain schemas
-- ---------------------------------------------------------------------------
create schema if not exists app;
create schema if not exists mosque;
create schema if not exists campaign;
create schema if not exists household;
create schema if not exists privacy;
create schema if not exists partner;
create schema if not exists dispatch;
create schema if not exists service;
create schema if not exists audit;
create schema if not exists integration;
create schema if not exists analytics;

-- Nothing in the business schemas is reachable by the Supabase client roles.
do $$
declare
  s text;
  r text;
begin
  foreach s in array array['app','mosque','campaign','household','privacy','partner',
                           'dispatch','service','audit','integration','analytics'] loop
    execute format('revoke all on schema %I from public', s);
    foreach r in array array['anon','authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then
        execute format('revoke all on schema %I from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on tables from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on functions from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on sequences from %I', s, r);
      end if;
    end loop;
    execute format('alter default privileges in schema %I revoke execute on functions from public', s);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Runtime database roles (DATABASE_SCHEMA §23.1, RBAC §9)
-- Created NOLOGIN. Login credentials are provisioned per environment outside
-- the repository (e.g. a LOGIN role that is GRANTed api_runtime).
-- None of these roles has BYPASSRLS.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'api_runtime') then
    create role api_runtime nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'worker_runtime') then
    create role worker_runtime nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'analytics_reader') then
    create role analytics_reader nologin noinherit nobypassrls;
  end if;
end
$$;

grant usage on schema app, mosque, campaign, household, privacy, partner, dispatch,
  service, audit, integration, analytics to api_runtime;
grant usage on schema app, campaign, household, dispatch, service, audit, integration
  to worker_runtime;
grant usage on schema analytics to analytics_reader;

-- ---------------------------------------------------------------------------
-- Actor context
-- FastAPI verifies the Supabase JWT, then at the start of every transaction:
--   select set_config('request.jwt.claims', '<verified claims json>', true);
--   select set_config('request.id', '<request id>', true);
-- The same claim key is used by Supabase PostgREST, so auth.uid() and these
-- helpers agree.
-- ---------------------------------------------------------------------------
create or replace function app.current_claims()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

create or replace function app.current_profile_id()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_sub text := app.current_claims() ->> 'sub';
begin
  if v_sub is null or v_sub !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return v_sub::uuid;
end
$$;

create or replace function app.current_request_id()
returns text
language sql
stable
set search_path = ''
as $$
  select left(nullif(current_setting('request.id', true), ''), 128)
$$;

-- ---------------------------------------------------------------------------
-- Shared triggers
-- ---------------------------------------------------------------------------

-- Maintains updated_at, updated_by and (when present) optimistic version.
create or replace function app.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if to_jsonb(new) ? 'updated_by' then
    new := jsonb_populate_record(new, jsonb_build_object('updated_by', app.current_profile_id()));
  end if;
  if to_jsonb(new) ? 'version' then
    new := jsonb_populate_record(new, jsonb_build_object('version', (to_jsonb(old) ->> 'version')::int + 1));
  end if;
  return new;
end
$$;

-- Fills created_by from the actor when the caller did not supply it.
create or replace function app.stamp_creator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) ->> 'created_by') is null then
    new := jsonb_populate_record(new, jsonb_build_object('created_by', app.current_profile_id()));
  end if;
  return new;
end
$$;

-- Rejects UPDATE / DELETE / TRUNCATE on append-only tables, for every role.
create or replace function app.reject_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'APPEND_ONLY: % on %.% is not allowed', tg_op, tg_table_schema, tg_table_name
    using errcode = '42501';
end
$$;

-- Helper used by later migrations to attach the append-only guard.
create or replace function app.make_append_only(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('create trigger append_only_row before update or delete on %s '
                 'for each row execute function app.reject_mutation()', p_table);
  execute format('create trigger append_only_truncate before truncate on %s '
                 'for each statement execute function app.reject_mutation()', p_table);
end
$$;

-- Helper used by later migrations to attach touch/creator triggers.
create or replace function app.make_mutable(p_table regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('create trigger touch_row before update on %s '
                 'for each row execute function app.touch_row()', p_table);
  if exists (select 1 from pg_attribute
             where attrelid = p_table and attname = 'created_by' and not attisdropped) then
    execute format('create trigger stamp_creator before insert on %s '
                   'for each row execute function app.stamp_creator()', p_table);
  end if;
end
$$;

revoke all on function app.make_append_only(regclass) from public;
revoke all on function app.make_mutable(regclass) from public;

grant execute on function app.current_claims(), app.current_profile_id(), app.current_request_id()
  to api_runtime, worker_runtime;
