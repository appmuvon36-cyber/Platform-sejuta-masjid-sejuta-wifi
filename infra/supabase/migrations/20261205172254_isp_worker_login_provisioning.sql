-- Enable the existing dedicated worker wrapper as a login identity.
-- Keep the role NOINHERIT and NOBYPASSRLS; it must SET ROLE worker_runtime
-- transaction-locally. Provision the password out-of-band in the secured
-- database control plane and store the DSN only in Railway secrets.
alter role smsw_worker login noinherit nobypassrls;
grant worker_runtime to smsw_worker;

do $$
begin
  if not exists (
    select 1
      from pg_catalog.pg_roles
     where rolname = 'smsw_worker'
       and rolcanlogin
       and not rolinherit
       and not rolbypassrls
  ) then
    raise exception 'SMSW_WORKER_ROLE_CONFIGURATION_INVALID';
  end if;
end
$$;
