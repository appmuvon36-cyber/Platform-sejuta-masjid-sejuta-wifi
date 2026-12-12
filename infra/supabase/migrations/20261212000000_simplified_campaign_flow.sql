-- Shorter mosque and campaign flow, manager contacts (owner decision
-- 2026-12-12, ADR 0012).
--
-- * There is no separate "submit for verification" step: registering a mosque
--   is the request (the API moves it to 'submitted' in the registration
--   transaction). The platform verifies or rejects a submitted mosque in one
--   decision; 'under_review' stays only for rows already in it.
-- * A mosque manager files a campaign in one action, even before the mosque
--   is verified. The platform approves it in one action: the API verifies a
--   still-pending mosque, then moves the campaign through under_review ->
--   approved -> published in the same transaction. Approving or publishing
--   still needs a verified mosque, so no unverified mosque goes public.
-- * The official team reads mosque managers' account phone and email to follow
--   up registrations, campaigns and installations (new permission
--   mosque.contact.read, every read audited by the API).

-- 1. Mosque verification: a submitted mosque is verified or rejected directly.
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
         ('submitted', 'verified'), ('submitted', 'rejected'),
         ('under_review', 'verified'), ('under_review', 'rejected'), ('verified', 'suspended'),
         ('suspended', 'verified')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.verification_status, new.verification_status
        using errcode = '55000';
    end if;
    if new.verification_status = 'submitted' then new.submitted_at := now(); end if;
    if new.verification_status = 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
      -- A verified mosque is listed publicly (owner decision 2026-12-11);
      -- its managers can still hide it from the directory afterwards.
      new.public_visibility := true;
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

-- 1b. A rejected mosque must stay reachable by its managers so they can
--     correct it; saving the correction sends it back to the official team.
--     Its organization therefore returns to 'pending' instead of 'rejected'
--     (a rejected organization grants its members nothing).
create or replace function app.sync_org_status_from_mosque()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status is distinct from old.verification_status then
    update app.organizations
       set status = case new.verification_status when 'verified' then 'approved'
                                                 when 'rejected' then 'pending'
                                                 when 'suspended' then 'suspended' end,
           approved_at = case when new.verification_status = 'verified' then new.verified_at else approved_at end,
           approved_by = case when new.verification_status = 'verified' then new.verified_by else approved_by end
     where id = new.organization_id and new.verification_status in ('verified', 'rejected', 'suspended');
  end if;
  return null;
end
$$;

-- 2. Campaign state: filing needs a mosque that is registered and not
--    rejected or suspended; approval and publication need a verified mosque.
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

  if new.status in ('under_review', 'approved', 'published') then
    select m.verification_status into v_mosque_status
    from mosque.mosques m where m.id = new.mosque_id;
  end if;

  case new.status
    when 'under_review' then
      if v_mosque_status not in ('submitted', 'under_review', 'verified') then
        raise exception 'MOSQUE_NOT_ELIGIBLE' using errcode = '55000';
      end if;
      new.submitted_at := now();
    when 'approved' then
      if v_mosque_status <> 'verified' then
        raise exception 'MOSQUE_NOT_VERIFIED' using errcode = '55000';
      end if;
      new.approved_by := app.current_profile_id();
      new.approved_at := now();
      if new.approved_by is null then
        raise exception 'FORBIDDEN' using errcode = '42501';
      end if;
    when 'published' then
      if v_mosque_status <> 'verified' then
        raise exception 'MOSQUE_NOT_VERIFIED' using errcode = '55000';
      end if;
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

-- 3. Campaign guard: a reviewer may file a draft on the mosque's behalf as
--    part of approving it (one "Setujui" for campaigns left as drafts).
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
                                     or app.has_permission('campaign.create')
                                     or app.has_permission('campaign.review'), 'campaign submit');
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

-- One approval writes several status events in one transaction; now() is the
-- same for all of them, so the history could not be ordered. clock_timestamp()
-- keeps each event's own time.
alter table campaign.campaign_events alter column occurred_at set default clock_timestamp();

-- 4. Manager contacts for the official team.
insert into app.permissions (key, description) values
  ('mosque.contact.read', 'Read the account phone and email of mosque managers for follow-up')
on conflict (key) do nothing;

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id from app.roles r, app.permissions p
where r.key in ('campaign_operator', 'service_operator') and p.key = 'mosque.contact.read'
on conflict do nothing;

-- Account email lives in auth.users, which api_runtime cannot read; this
-- function returns only the contact fields of active managers of the given
-- mosques, and only to holders of mosque.contact.read.
create or replace function mosque.manager_contacts(p_mosque_ids uuid[])
returns table (mosque_id uuid, profile_id uuid, display_name text, role_key text,
               phone_number text, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_permission(app.has_permission('mosque.contact.read'), 'mosque.contact.read');
  if coalesce(cardinality(p_mosque_ids), 0) > 500 then
    raise exception 'VALIDATION_ERROR: at most 500 mosques per call' using errcode = '22023';
  end if;
  return query
    select m.id, p.id, p.display_name, r.key, p.phone_number, u.email::text
      from mosque.mosques m
      join app.organization_members om on om.organization_id = m.organization_id
                                      and om.status = 'active'
      join app.roles r on r.id = om.role_id
      join app.profiles p on p.id = om.profile_id
      left join auth.users u on u.id = p.id
     where m.id = any(p_mosque_ids)
     order by m.id, (r.key = 'mosque_admin') desc, p.display_name nulls last;
end
$$;
revoke all on function mosque.manager_contacts(uuid[]) from public;
grant execute on function mosque.manager_contacts(uuid[]) to api_runtime;

-- 5. Mosques still in 'draft' had registered but never pressed the old
--    "Ajukan Verifikasi" button; registration now counts as the request.
insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'mosque.verification.submit', 'mosque', m.id, 'success', 'REGISTRATION_IS_SUBMISSION',
       jsonb_build_object('migration', '20261212000000')
  from mosque.mosques m
 where m.verification_status = 'draft';

update mosque.mosques set verification_status = 'submitted' where verification_status = 'draft';

-- Organizations of rejected mosques return to 'pending' so their managers can
-- correct the data (see 1b).
insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'organization.status.update', 'organization', o.id, 'success', 'REJECTED_MOSQUE_CORRECTABLE',
       jsonb_build_object('from', 'rejected', 'to', 'pending', 'migration', '20261212000000')
  from app.organizations o
  join mosque.mosques m on m.organization_id = o.id
 where m.verification_status = 'rejected' and o.status = 'rejected';

update app.organizations o
   set status = 'pending'
  from mosque.mosques m
 where m.organization_id = o.id and m.verification_status = 'rejected' and o.status = 'rejected';

do $$
begin
  if exists (select 1 from mosque.mosques where verification_status = 'draft') then
    raise exception 'DRAFT_MOSQUE_REMAINS';
  end if;
  if not exists (select 1 from app.role_permissions rp
                   join app.roles r on r.id = rp.role_id
                   join app.permissions p on p.id = rp.permission_id
                  where r.key = 'campaign_operator' and p.key = 'mosque.contact.read') then
    raise exception 'CONTACT_PERMISSION_MISSING';
  end if;
end
$$;
