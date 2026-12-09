-- Remove the implicit PUBLIC EXECUTE grant left by the earlier targeted revokes.
-- Event triggers execute under their owner; no PostgREST role needs to invoke this function.
do $migration$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated, service_role';
  end if;
end
$migration$;
