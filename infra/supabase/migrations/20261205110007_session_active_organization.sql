-- Session-bound ISP organization context.
-- Source: RBAC_PERMISSION_MATRIX_v1.1 §8; SYSTEM_ARCHITECTURE_v1.1 §7.4.
-- No existing business rows are rewritten.

alter table app.user_sessions
  add column active_organization_id uuid references app.organizations(id) on delete restrict;

-- Context changes are only allowed through the audited SECURITY DEFINER API.
-- The runtime may still touch session activity, MFA and revocation fields.
revoke update on app.user_sessions from api_runtime;
grant update (last_seen_at, mfa_verified_at, revoked_at, revoked_reason)
  on app.user_sessions to api_runtime;

create index user_sessions_active_organization_idx
  on app.user_sessions (active_organization_id)
  where active_organization_id is not null;

create or replace function app.enforce_session_active_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if new.active_organization_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from app.organization_members m
    join app.organizations o on o.id = m.organization_id
    join app.roles r on r.id = m.role_id
    where m.profile_id = new.profile_id
      and m.organization_id = new.active_organization_id
      and m.status = 'active'
      and r.scope_type = 'isp'
      and o.organization_type = 'isp'
      and o.status in ('pending', 'approved')
  ) then
    raise exception 'SESSION_ORGANIZATION_INVALID'
      using errcode = '23514';
  end if;
  return new;
end
$fn$;

create trigger user_sessions_active_organization_guard
  before insert or update of active_organization_id, profile_id on app.user_sessions
  for each row execute function app.enforce_session_active_organization();

create or replace function app.current_session_id()
returns uuid
language plpgsql
stable
set search_path = ''
as $fn$
declare
  v_session text := app.current_claims() ->> 'session_id';
begin
  if v_session is null
     or v_session !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return v_session::uuid;
end
$fn$;

create or replace function app.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $fn$
  select s.active_organization_id
  from app.user_sessions s
  where s.session_id = app.current_session_id()
    and s.profile_id = app.current_profile_id()
    and s.revoked_at is null
$fn$;

create or replace function app.resolve_session_organization()
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_session uuid := app.current_session_id();
  v_profile uuid := app.current_profile_id();
  v_active uuid;
  v_candidates uuid[];
begin
  if v_session is null or v_profile is null then
    return null;
  end if;

  select s.active_organization_id into v_active
  from app.user_sessions s
  where s.session_id = v_session and s.profile_id = v_profile and s.revoked_at is null;
  if not found then
    return null;
  end if;

  if v_active is not null and not exists (
    select 1
    from app.organization_members m
    join app.organizations o on o.id = m.organization_id
    join app.roles r on r.id = m.role_id
    where m.profile_id = v_profile and m.organization_id = v_active
      and m.status = 'active' and r.scope_type = 'isp'
      and o.organization_type = 'isp' and o.status in ('pending', 'approved')
  ) then
    update app.user_sessions set active_organization_id = null
    where session_id = v_session and profile_id = v_profile and revoked_at is null;
    v_active := null;
  end if;

  if v_active is null then
    select array_agg(candidate.id order by candidate.id) into v_candidates
    from (
      select o.id
      from app.organization_members m
      join app.organizations o on o.id = m.organization_id
      join app.roles r on r.id = m.role_id
      where m.profile_id = v_profile and m.status = 'active'
        and r.scope_type = 'isp' and o.organization_type = 'isp'
        and o.status in ('pending', 'approved')
      order by o.id limit 2
    ) candidate;

    if coalesce(cardinality(v_candidates), 0) = 1 then
      update app.user_sessions set active_organization_id = v_candidates[1]
      where session_id = v_session and profile_id = v_profile
        and active_organization_id is null and revoked_at is null;
      select s.active_organization_id into v_active
      from app.user_sessions s where s.session_id = v_session and s.profile_id = v_profile;
    end if;
  end if;
  return v_active;
end
$fn$;

create or replace function app.set_session_organization(p_organization_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_session uuid := app.current_session_id();
  v_profile uuid := app.current_profile_id();
begin
  if v_session is null or v_profile is null then
    return false;
  end if;
  if not exists (
    select 1
    from app.organization_members m
    join app.organizations o on o.id = m.organization_id
    join app.roles r on r.id = m.role_id
    where m.profile_id = v_profile and m.organization_id = p_organization_id
      and m.status = 'active' and r.scope_type = 'isp'
      and o.organization_type = 'isp' and o.status in ('pending', 'approved')
  ) then
    return false;
  end if;

  update app.user_sessions set active_organization_id = p_organization_id
  where session_id = v_session and profile_id = v_profile and revoked_at is null;
  return found;
end
$fn$;

revoke all on function app.enforce_session_active_organization(),
  app.current_session_id(), app.current_organization_id(),
  app.resolve_session_organization(), app.set_session_organization(uuid) from public;
grant execute on function app.current_session_id(), app.current_organization_id(),
  app.resolve_session_organization(), app.set_session_organization(uuid) to api_runtime;

create or replace function app.has_org_permission(p_org uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select app.actor_is_active() and exists (
    select 1
    from app.organization_members om
    join app.organizations o on o.id = om.organization_id
    join app.role_permissions rp on rp.role_id = om.role_id
    join app.permissions pm on pm.id = rp.permission_id
    where om.organization_id = p_org
      and om.profile_id = app.current_profile_id()
      and om.status = 'active'
      and o.status in ('pending', 'approved')
      and (o.organization_type <> 'isp' or app.current_organization_id() = p_org)
      and pm.key = p_key
  )
$fn$;

create or replace function app.is_org_member(p_org uuid, p_role_keys text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select app.actor_is_active() and exists (
    select 1
    from app.organization_members om
    join app.organizations o on o.id = om.organization_id
    join app.roles r on r.id = om.role_id
    where om.organization_id = p_org
      and om.profile_id = app.current_profile_id()
      and om.status = 'active'
      and o.status in ('pending', 'approved')
      and (o.organization_type <> 'isp' or app.current_organization_id() = p_org)
      and (p_role_keys is null or r.key = any (p_role_keys))
  )
$fn$;

create or replace function partner.actor_operational_partner_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $fn$
  select p.id
  from partner.isp_partners p
  where app.is_org_member(p.organization_id, array['isp_admin', 'isp_operator'])
    and p.application_status = 'approved'
    and p.operational_status = 'active'
$fn$;

drop policy mosque_members_write on mosque.mosque_members;

alter policy mosque_members_select on mosque.mosque_members
  using (
    mosque.can_read(mosque_id)
    or (
      public_visible
      and status = 'active'
      and exists (
        select 1 from mosque.mosques m
        where m.id = mosque_members.mosque_id and m.public_visibility
      )
    )
    or exists (
      select 1 from mosque.mosques m
      where m.id = mosque_members.mosque_id
        and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
             or app.has_permission('mosque.update_scoped', m.region_id))
    )
  );

create policy mosque_members_insert on mosque.mosque_members for insert to api_runtime
  with check (exists (
    select 1 from mosque.mosques m
    where m.id = mosque_id
      and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
           or app.has_permission('mosque.update_scoped', m.region_id))
  ));

create policy mosque_members_update on mosque.mosque_members for update to api_runtime
  using (exists (
    select 1 from mosque.mosques m
    where m.id = mosque_id
      and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
           or app.has_permission('mosque.update_scoped', m.region_id))
  ))
  with check (exists (
    select 1 from mosque.mosques m
    where m.id = mosque_id
      and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
           or app.has_permission('mosque.update_scoped', m.region_id))
  ));

create policy mosque_members_delete on mosque.mosque_members for delete to api_runtime
  using (exists (
    select 1 from mosque.mosques m
    where m.id = mosque_id
      and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
           or app.has_permission('mosque.update_scoped', m.region_id))
  ));

drop policy jobs_update on dispatch.service_jobs;
create policy jobs_update on dispatch.service_jobs for update to api_runtime
  using (app.has_permission('job.assignment.create') or app.has_permission('job.evidence.review')
         or dispatch.isp_can_execute_job(id))
  with check (app.has_permission('job.assignment.create') or app.has_permission('job.evidence.review')
              or dispatch.isp_can_execute_job(id));


-- The event trigger itself executes as its owner. Application API roles do not
-- need direct EXECUTE on this SECURITY DEFINER event-trigger function.
do $migration$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from anon, authenticated, service_role';
  end if;
end
$migration$;
