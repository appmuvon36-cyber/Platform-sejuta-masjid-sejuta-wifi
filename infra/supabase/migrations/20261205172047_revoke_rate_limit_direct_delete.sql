-- Keep rate-limit retention maintenance behind its narrowly scoped function.
-- The API runtime must not receive a direct DELETE capability on this table.
-- This migration is additive/privilege-only and does not modify application data.
--
-- Apply to the production Supabase project only after owner approval, following
-- the repository migration runbook. Do not execute ad-hoc SQL in production.

begin;

revoke delete on table app.rate_limit_counters from api_runtime;

do $verification$
begin
  if has_table_privilege('api_runtime', 'app.rate_limit_counters', 'DELETE') then
    raise exception 'api_runtime still has direct DELETE on app.rate_limit_counters';
  end if;
end
$verification$;

commit;
