-- Rate-limit retention maintenance without broad DELETE grants.
-- The API runtime may execute only this narrowly scoped operation. The
-- SECURITY DEFINER owner performs the deletion; the function has an empty
-- search_path and fully-qualified object names to prevent object shadowing.

create or replace function app.purge_expired_rate_limit_counters()
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  deleted_count bigint;
begin
  delete from app.rate_limit_counters
   where expires_at < statement_timestamp() - interval '1 minute';

  get diagnostics deleted_count = row_count;
  return deleted_count;
end
$function$;

revoke all on function app.purge_expired_rate_limit_counters() from public;
revoke all on function app.purge_expired_rate_limit_counters() from anon, authenticated, service_role;
grant execute on function app.purge_expired_rate_limit_counters() to api_runtime;

comment on function app.purge_expired_rate_limit_counters() is
  'Deletes only expired rate-limit counters for the API maintenance loop; callable by api_runtime only.';
