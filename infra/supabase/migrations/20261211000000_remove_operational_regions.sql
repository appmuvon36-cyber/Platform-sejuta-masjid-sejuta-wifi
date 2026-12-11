-- Remove operational regions (owner decision 2026-12-11, ADR 0009).
-- Households anywhere in Indonesia may support any mosque (ADR 0008), so the
-- platform no longer groups provinces/cities into operational regions. All
-- platform grants are platform-wide; mosques, campaigns, sponsorships and ad
-- placements no longer carry a region; campaigns can be submitted for review
-- without one. The official administrative codes (app.provinces … villages,
-- app.region_code_imports, app.validate_region_codes) stay: addresses use them.

-- 0. Fail closed if anything still relies on a region-scoped grant or region org.
do $$
begin
  if exists (select 1 from app.role_assignments where scope_type <> 'platform') then
    raise exception 'REGION_ASSIGNMENTS_EXIST: revoke and review region-scoped role assignments first';
  end if;
  if exists (select 1 from app.organizations where organization_type = 'platform_region') then
    raise exception 'REGION_ORGANIZATIONS_EXIST: platform_region organizations exist';
  end if;
end
$$;

-- 1. Policies: every policy that calls app.has_permission is saved, dropped and
--    recreated against the new one-argument function. The region argument is
--    removed from the 13 policies that passed one; nothing else changes.
create temporary table _region_policies on commit drop as
select n.nspname as schema_name, c.relname as table_name, p.polname as policy_name,
       p.polpermissive as permissive,
       case p.polcmd when 'r' then 'select' when 'a' then 'insert' when 'w' then 'update'
                     when 'd' then 'delete' else 'all' end as command,
       coalesce((select string_agg(quote_ident(a.rolname), ', ' order by a.rolname)
                   from pg_roles a where a.oid = any (p.polroles)), 'public') as roles,
       regexp_replace(pg_get_expr(p.polqual, p.polrelid),
                      '(app\.has_permission\(''[a-z_.]+''::text), (m\.region_id|region_id|campaign\.region_of\(campaign_id\))\)',
                      '\1)', 'g') as using_expr,
       regexp_replace(pg_get_expr(p.polwithcheck, p.polrelid),
                      '(app\.has_permission\(''[a-z_.]+''::text), (m\.region_id|region_id|campaign\.region_of\(campaign_id\))\)',
                      '\1)', 'g') as check_expr
  from pg_policy p
  join pg_class c on c.oid = p.polrelid
  join pg_namespace n on n.oid = c.relnamespace
 where exists (select 1 from pg_depend d
                where d.classid = 'pg_policy'::regclass and d.objid = p.oid
                  and d.refobjid = 'app.has_permission(text, uuid)'::regprocedure)
   and not (n.nspname = 'app' and c.relname in ('regions', 'region_areas'));

do $$
declare
  r record;
begin
  if exists (select 1 from _region_policies
              where coalesce(using_expr, '') ~ 'region' or coalesce(check_expr, '') ~ 'region') then
    raise exception 'REGION_POLICY_REWRITE_INCOMPLETE';
  end if;
  for r in select * from _region_policies loop
    execute format('drop policy %I on %I.%I', r.policy_name, r.schema_name, r.table_name);
  end loop;
end
$$;

drop policy regions_select on app.regions;
drop policy regions_write on app.regions;
drop policy regions_update on app.regions;
drop policy region_areas_select on app.region_areas;
drop policy region_areas_insert on app.region_areas;
drop policy region_areas_delete on app.region_areas;

-- 2. Functions that took or derived a region.
drop function campaign.region_of(uuid);
drop function mosque.region_of(uuid);
drop function ads.eligible_ads(text, uuid);
drop function app.has_permission(text, uuid);

create function app.has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.actor_is_active() and exists (
    select 1
    from app.role_assignments ra
    join app.role_permissions rp on rp.role_id = ra.role_id
    join app.permissions pm on pm.id = rp.permission_id
    where ra.profile_id = app.current_profile_id()
      and pm.key = p_key
      and ra.revoked_at is null
      and ra.valid_from <= now()
      and (ra.expires_at is null or ra.expires_at > now())
  )
$$;
revoke all on function app.has_permission(text) from public;
grant execute on function app.has_permission(text) to api_runtime, worker_runtime;

do $$
declare
  r record;
begin
  for r in select * from _region_policies loop
    execute format('create policy %I on %I.%I as %s for %s to %s%s%s',
                   r.policy_name, r.schema_name, r.table_name,
                   case when r.permissive then 'permissive' else 'restrictive' end,
                   r.command, r.roles,
                   case when r.using_expr is not null then ' using (' || r.using_expr || ')' else '' end,
                   case when r.check_expr is not null then ' with check (' || r.check_expr || ')' else '' end);
  end loop;
end
$$;

create function ads.eligible_ads(p_placement_key text)
returns table (ad_campaign_id uuid, placement_id uuid, creative_id uuid, headline text, body text,
               call_to_action text, landing_url text, sponsored_label text, advertiser_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, p.id, cr.id, cr.headline, cr.body, cr.call_to_action, cr.landing_url, c.sponsored_label, a.name
  from ads.placements p
  join ads.ad_campaign_placements cp on cp.placement_id = p.id
  join ads.ad_campaigns c on c.id = cp.ad_campaign_id
  join ads.advertisers a on a.id = c.advertiser_id
  join ads.creatives cr on cr.ad_campaign_id = c.id and cr.moderation_state = 'approved'
  where p.key = p_placement_key and p.status = 'available'
    and c.status = 'published' and c.start_at <= now() and c.end_at > now()
    and a.verification_status = 'verified'
  order by c.published_at, cr.created_at
  limit 10
$$;
revoke all on function ads.eligible_ads(text) from public;
grant execute on function ads.eligible_ads(text) to api_runtime;

create or replace function campaign.can_edit(p_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id
    where c.id = p_campaign
      and ((c.status in ('draft', 'changes_required')
            and (app.has_org_permission(m.organization_id, 'campaign.request.create')
                 or app.has_permission('campaign.create')))
           or app.has_permission('campaign.review')
           or app.has_permission('campaign.publish'))
  )
$$;

create or replace function campaign.can_read(p_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from campaign.campaigns c
    join mosque.mosques m on m.id = c.mosque_id
    where c.id = p_campaign
      and (app.has_org_permission(m.organization_id, 'campaign.read_own')
           or app.has_permission('campaign.read_scoped'))
  )
$$;

create or replace function mosque.can_read(p_mosque uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from mosque.mosques m
    where m.id = p_mosque
      and (app.is_org_member(m.organization_id)
           or app.has_permission('mosque.read_scoped'))
  )
$$;

-- Submission for review needs a verified mosque only (no region any more).
create or replace function campaign.enforce_campaign_state()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_mosque_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'INVALID_STATE_TRANSITION: campaigns start as draft' using errcode = '55000';
    end if;
    if new.public_progress_count <> 0 then
      raise exception 'VALIDATION_ERROR: progress is derived, not supplied' using errcode = '22023';
    end if;
    return new;
  end if;

  -- Targets and ownership are frozen once the campaign leaves editing.
  if old.status not in ('draft', 'changes_required')
     and (new.mosque_id, new.target_interest_count, new.slug)
         is distinct from (old.mosque_id, old.target_interest_count, old.slug) then
    raise exception 'IMMUTABLE_FIELDS: mosque, target and slug are locked after review submission'
      using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if not campaign.allowed_transition(old.status, new.status) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  case new.status
    when 'under_review' then
      select m.verification_status into v_mosque_status
      from mosque.mosques m where m.id = new.mosque_id;
      if v_mosque_status <> 'verified' then
        raise exception 'MOSQUE_NOT_VERIFIED' using errcode = '55000';
      end if;
      new.submitted_at := now();
    when 'approved' then
      new.approved_by := app.current_profile_id();
      new.approved_at := now();
      if new.approved_by is null or new.approved_by = new.created_by then
        raise exception 'SELF_APPROVAL_FORBIDDEN' using errcode = '42501';
      end if;
    when 'published' then
      if new.collection_deadline is not null and new.collection_deadline <= now() then
        raise exception 'VALIDATION_ERROR: collection deadline must be in the future' using errcode = '22023';
      end if;
      new.published_at := now();
    when 'target_reached' then
      if new.public_progress_count < new.target_interest_count then
        raise exception 'TARGET_NOT_REACHED' using errcode = '55000';
      end if;
      new.target_reached_at := coalesce(new.target_reached_at, now());
    when 'cancelled', 'rejected', 'expired' then
      new.closed_at := now();
    else
      null;
  end case;

  return new;
end
$$;

create or replace function campaign.guard_campaigns()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if not app.is_direct_api_statement() then
    return new;
  end if;
  select m.organization_id into v_org from mosque.mosques m where m.id = new.mosque_id;

  if new.status is not distinct from old.status then
    perform app.require_permission(campaign.can_edit(new.id), 'campaign edit');
    return new;
  end if;

  case new.status
    when 'under_review' then
      perform app.require_permission(app.has_org_permission(v_org, 'campaign.request.create')
                                     or app.has_permission('campaign.create'), 'campaign submit');
    when 'approved', 'changes_required', 'rejected' then
      perform app.require_permission(app.has_permission('campaign.review'), 'campaign.review');
    when 'published', 'collecting', 'paused', 'expired' then
      perform app.require_permission(app.has_permission('campaign.publish'), 'campaign.publish');
    when 'cancelled' then
      perform app.require_permission(app.has_permission('campaign.publish')
                                     or (old.status in ('draft', 'changes_required')
                                         and app.has_org_permission(v_org, 'campaign.request.create')),
                                     'campaign cancel');
    when 'isp_validation', 'customer_confirmation', 'installation' then
      perform app.require_permission(app.has_permission('job.assignment.create'), 'job.assignment.create');
    when 'activation_pending', 'active', 'renewal_review', 'renewed' then
      perform app.require_permission(app.has_permission('service.manage'), 'service.manage');
    when 'target_reached' then
      raise exception 'FORBIDDEN: target_reached is derived from valid interests' using errcode = '42501';
    else
      raise exception 'FORBIDDEN: unsupported transition' using errcode = '42501';
  end case;
  return new;
end
$$;

create or replace function household.guard_interest_forms()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_own boolean;
begin
  if not app.is_direct_api_statement() or new.status is not distinct from old.status then
    return new;
  end if;
  v_own := household.is_own_household(new.household_id) or new.submitted_by_profile_id = app.current_profile_id();
  case new.status
    when 'valid', 'invalid', 'contacted', 'converted', 'closed' then
      perform app.require_permission(app.has_permission('household_interest.verify'), 'household_interest.verify');
    when 'withdrawn' then
      perform app.require_permission(v_own or app.has_permission('privacy.request.resolve'), 'interest withdrawal');
    else
      raise exception 'FORBIDDEN: status % cannot be set directly', new.status using errcode = '42501';
  end case;
  return new;
end
$$;

create or replace function mosque.guard_mosques()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_platform boolean;
begin
  if new.verification_status is distinct from old.verification_status then
    if (old.verification_status, new.verification_status) not in (
         ('draft', 'submitted'), ('rejected', 'submitted'), ('submitted', 'under_review'),
         ('under_review', 'verified'), ('under_review', 'rejected'), ('verified', 'suspended'),
         ('suspended', 'verified')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.verification_status, new.verification_status
        using errcode = '55000';
    end if;
    if new.verification_status = 'submitted' then new.submitted_at := now(); end if;
    if new.verification_status = 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
    if new.verification_status in ('rejected', 'suspended') then new.public_visibility := false; end if;
  end if;

  if not app.is_direct_api_statement() then
    return new;
  end if;
  v_platform := app.has_permission('mosque.verify');
  if new.verification_status is distinct from old.verification_status
     and new.verification_status not in ('submitted') then
    perform app.require_permission(v_platform, 'mosque.verify');
  end if;
  if new.verification_status = 'submitted' and old.verification_status is distinct from 'submitted' then
    perform app.require_permission(app.has_org_permission(new.organization_id, 'mosque.profile.update'),
                                   'mosque.profile.update');
  end if;
  if new.public_visibility is distinct from old.public_visibility then
    perform app.require_permission(v_platform or app.has_org_permission(new.organization_id, 'mosque.profile.update'),
                                   'mosque visibility');
  end if;
  if old.verification_status = 'verified' and new.verification_status = 'verified'
     and (new.name, new.slug) is distinct from (old.name, old.slug) and not v_platform then
    raise exception 'FORBIDDEN: verified mosque identity changes need re-verification' using errcode = '42501';
  end if;
  return new;
end
$$;

-- Role assignments are platform-wide only.
create or replace function app.check_role_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_scope text;
begin
  select scope_type into v_scope from app.roles where id = new.role_id;
  if v_scope <> 'platform' then
    raise exception 'ROLE_SCOPE_MISMATCH: only platform roles can be assigned here' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.profile_id, new.role_id,
                           new.grant_channel, new.granted_by, new.approved_by, new.valid_from)
                          is distinct from
                          (old.profile_id, old.role_id,
                           old.grant_channel, old.granted_by, old.approved_by, old.valid_from) then
    raise exception 'IMMUTABLE_GRANT: revoke and create a new assignment instead' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.revoked_at is not null then
    raise exception 'IMMUTABLE_GRANT: assignment already revoked' using errcode = '42501';
  end if;
  return new;
end
$$;

-- 3. Public projections without the region columns (otherwise unchanged).
drop view analytics.v_mosque_public;
drop view analytics.v_campaign_progress_public;

create view analytics.v_mosque_public as
select
  m.id,
  m.slug,
  m.name,
  m.description,
  m.mosque_type,
  m.verified_at,
  a.province_code,
  a.city_code,
  a.district_code,
  a.village_code,
  a.address_line,
  a.latitude,
  a.longitude
from mosque.mosques m
left join app.addresses a on a.id = m.address_id and a.subject_type = 'organization'
where m.public_visibility and m.verification_status = 'verified';

create view analytics.v_campaign_progress_public as
select
  c.id                     as campaign_id,
  c.slug                   as campaign_slug,
  c.title,
  c.summary,
  c.status,
  c.target_interest_count,
  (select count(*)::integer from household.interest_forms f
    where f.campaign_id = c.id and household.is_eligible_status(f.status)) as valid_interest_count,
  c.published_at,
  c.collection_deadline,
  c.target_reached_at,
  m.id                     as mosque_id,
  m.slug                   as mosque_slug,
  m.name                   as mosque_name,
  a.province_code,
  a.city_code,
  c.description
from campaign.campaigns c
join mosque.mosques m on m.id = c.mosque_id and m.public_visibility and m.verification_status = 'verified'
left join app.addresses a on a.id = m.address_id
where c.status in ('published', 'collecting', 'paused', 'target_reached', 'isp_validation',
                   'customer_confirmation', 'installation', 'activation_pending', 'active',
                   'renewal_review', 'renewed');

revoke all on analytics.v_campaign_progress_public, analytics.v_mosque_public from public;
grant select on analytics.v_campaign_progress_public, analytics.v_mosque_public to api_runtime, analytics_reader;

-- 4. Columns and tables.
drop index ads.ad_campaign_placements_uidx;
alter table ads.ad_campaign_placements drop column region_id;
create unique index ad_campaign_placements_uidx on ads.ad_campaign_placements (ad_campaign_id, placement_id);
alter table sponsor.sponsorships drop column region_id;
alter table mosque.mosques drop column region_id;

alter table app.role_assignments drop constraint role_assignments_region_fk;
alter table app.role_assignments drop constraint role_assignments_check;
alter table app.role_assignments drop constraint role_assignments_scope_type_check;
alter table app.role_assignments drop column scope_id;
alter table app.role_assignments drop column scope_type;

drop table app.region_areas;
drop table app.regions;

alter table app.organizations drop constraint organizations_organization_type_check;
alter table app.organizations add constraint organizations_organization_type_check
  check (organization_type in ('mosque', 'isp', 'sponsor'));

-- 5. RBAC catalogue (RBAC §2–§4 as amended by ADR 0009). Platform-wide
--    regional_operator assignments (active or revoked) are removed with the
--    role; each removal is recorded in the append-only audit log first.
insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'role.assignment.removed', 'role_assignment', ra.id, 'success',
       'OPERATIONAL_REGIONS_REMOVED',
       jsonb_build_object('role', 'regional_operator', 'profile_id', ra.profile_id,
                          'was_active', ra.revoked_at is null, 'migration', '20261211000000')
  from app.role_assignments ra join app.roles r on r.id = ra.role_id
 where r.key = 'regional_operator';
delete from app.role_assignments
 where role_id = (select id from app.roles where key = 'regional_operator');
delete from app.role_permissions
 where role_id = (select id from app.roles where key = 'regional_operator')
    or permission_id = (select id from app.permissions where key = 'region.manage');
delete from app.roles where key = 'regional_operator';
delete from app.permissions where key = 'region.manage';

update app.permissions set description = 'Read mosques across the platform' where key = 'mosque.read_scoped';
update app.permissions set description = 'Update mosques across the platform' where key = 'mosque.update_scoped';
update app.permissions set description = 'Create campaigns for any mosque' where key = 'campaign.create';
update app.permissions set description = 'Read campaigns across the platform' where key = 'campaign.read_scoped';
update app.roles set description = 'Review, approve, publish and manage campaigns.' where key = 'campaign_operator';
