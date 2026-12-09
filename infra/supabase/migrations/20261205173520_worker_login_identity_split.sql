-- Split the worker's NOLOGIN group role from the Railway login identity.
-- Password provisioning remains out-of-band and must never be committed.
alter role smsw_worker nologin noinherit nobypassrls;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'smsw_worker_login') then
    create role smsw_worker_login login noinherit nobypassrls;
  else
    alter role smsw_worker_login login noinherit nobypassrls;
  end if;
end
$$;

grant worker_runtime to smsw_worker_login;

do $$
begin
  if exists (
    select 1 from pg_catalog.pg_roles
     where rolname = 'smsw_worker'
       and (rolcanlogin or rolinherit or rolbypassrls)
  ) then
    raise exception 'SMSW_WORKER_GROUP_ROLE_CONFIGURATION_INVALID';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_roles r
     where r.rolname = 'smsw_worker_login'
       and r.rolcanlogin
       and not r.rolinherit
       and not r.rolbypassrls
       and pg_catalog.pg_has_role('smsw_worker_login', 'worker_runtime', 'SET')
  ) then
    raise exception 'SMSW_WORKER_LOGIN_ROLE_CONFIGURATION_INVALID';
  end if;
end
$$;
