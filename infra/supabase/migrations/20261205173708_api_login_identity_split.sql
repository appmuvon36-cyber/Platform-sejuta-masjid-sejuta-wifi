-- Split the API's NOLOGIN group role from its dedicated Railway login identity.
-- The password is provisioned out-of-band and must never be stored in migrations.
alter role smsw_api nologin noinherit nobypassrls;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'smsw_api_login') then
    create role smsw_api_login login noinherit nobypassrls;
  else
    alter role smsw_api_login login noinherit nobypassrls;
  end if;
end
$$;

grant api_runtime to smsw_api_login;

do $$
begin
  if exists (
    select 1 from pg_catalog.pg_roles
     where rolname = 'smsw_api'
       and (rolcanlogin or rolinherit or rolbypassrls)
  ) then
    raise exception 'SMSW_API_GROUP_ROLE_CONFIGURATION_INVALID';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_roles r
     where r.rolname = 'smsw_api_login'
       and r.rolcanlogin
       and not r.rolinherit
       and not r.rolbypassrls
       and pg_catalog.pg_has_role('smsw_api_login', 'api_runtime', 'SET')
  ) then
    raise exception 'SMSW_API_LOGIN_ROLE_CONFIGURATION_INVALID';
  end if;
end
$$;
