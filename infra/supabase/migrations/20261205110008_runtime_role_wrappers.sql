-- Dedicated login wrappers for the least-privilege runtime group roles.
-- The Supabase management control plane remains the migration executor; no
-- database-owner or service-role connection string is configured in Railway.

do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'smsw_api') then
    create role smsw_api nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'smsw_worker') then
    create role smsw_worker nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'smsw_reporting') then
    create role smsw_reporting nologin noinherit nobypassrls;
  end if;
end
$roles$;

alter role smsw_api nologin noinherit nobypassrls;
alter role smsw_worker nologin noinherit nobypassrls;
alter role smsw_reporting nologin noinherit nobypassrls;

grant api_runtime to smsw_api;
grant worker_runtime to smsw_worker;
grant analytics_reader to smsw_reporting;

do $connect$
begin
  execute format(
    'grant connect on database %I to smsw_api, smsw_worker, smsw_reporting',
    current_database()
  );
end
$connect$;

comment on role smsw_api is
  'Login wrapper for API; NOINHERIT and NOBYPASSRLS; API switches to api_runtime per transaction.';
comment on role smsw_worker is
  'Login wrapper for background workers; NOINHERIT and NOBYPASSRLS; worker switches to worker_runtime.';
comment on role smsw_reporting is
  'Login wrapper for read-only reporting; NOINHERIT and NOBYPASSRLS; reporting switches to analytics_reader.';
