-- 0009_allocation_jobs
-- Provider assignments, assigned leads, field policies, service jobs, job
-- events and evidence, with ISP isolation and automatic access expiry.
-- Source: DATABASE_SCHEMA_v1.1 §12; RBAC_PERMISSION_MATRIX_v1.1 §6, §8, §10;
--         API_CONTRACTS_v1.1 (ISP jobs, access_expires_at, ACCESS_EXPIRED).

-- ---------------------------------------------------------------------------
-- dispatch.isp_assignments
-- ---------------------------------------------------------------------------
create table dispatch.isp_assignments (
  id                   uuid primary key default gen_random_uuid(),
  campaign_id          uuid not null references campaign.campaigns (id) on delete restrict,
  isp_partner_id       uuid not null references partner.isp_partners (id) on delete restrict,
  assignment_type      text not null check (assignment_type in ('mosque_service', 'household_leads', 'mixed')),
  allocation_mode      text not null check (allocation_mode in ('single_isp', 'multi_isp')),
  status               text not null default 'draft' check (status in (
                         'draft', 'approved', 'active', 'paused', 'completed', 'revoked', 'expired')),
  purpose_code         text not null references privacy.processing_purposes (purpose_code),
  selection_rationale  text not null check (char_length(selection_rationale) between 10 and 4000),
  override_approval_id uuid references app.approval_requests (id),
  due_at               timestamptz,
  access_expires_at    timestamptz not null,
  activated_at         timestamptz,
  ended_at             timestamptz,
  end_reason_code      text,
  assigned_by          uuid not null references app.profiles (id),
  approved_by          uuid references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  version              integer not null default 1,
  check (approved_by is null or approved_by <> assigned_by),
  check (status in ('draft') or approved_by is not null),
  check (status not in ('completed', 'revoked', 'expired') or ended_at is not null),
  check (access_expires_at > created_at)
);
select app.make_mutable('dispatch.isp_assignments');
create index isp_assignments_partner_idx on dispatch.isp_assignments (isp_partner_id, status, due_at);
create index isp_assignments_campaign_idx on dispatch.isp_assignments (campaign_id, status);
create index isp_assignments_purpose_idx on dispatch.isp_assignments (purpose_code);
create index isp_assignments_override_idx on dispatch.isp_assignments (override_approval_id);
create unique index isp_assignments_single_active_uidx on dispatch.isp_assignments (campaign_id)
  where allocation_mode = 'single_isp' and status in ('approved', 'active', 'paused');

create or replace function dispatch.enforce_assignment_state()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_partner partner.isp_partners%rowtype;
  v_campaign_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'INVALID_STATE_TRANSITION: assignments start as draft' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.campaign_id, new.isp_partner_id, new.assignment_type, new.allocation_mode, new.purpose_code, new.assigned_by)
     is distinct from
     (old.campaign_id, old.isp_partner_id, old.assignment_type, old.allocation_mode, old.purpose_code, old.assigned_by) then
    raise exception 'IMMUTABLE_FIELDS: revoke and create a new assignment instead' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('draft', 'approved'), ('draft', 'revoked'),
       ('approved', 'active'), ('approved', 'revoked'),
       ('active', 'paused'), ('active', 'completed'), ('active', 'revoked'), ('active', 'expired'),
       ('paused', 'active'), ('paused', 'revoked'), ('paused', 'expired')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  if new.status = 'approved' then
    new.approved_by := app.current_profile_id();
    if new.approved_by is null or new.approved_by = new.assigned_by then
      raise exception 'SELF_APPROVAL_FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  if new.status = 'active' then
    select * into v_partner from partner.isp_partners where id = new.isp_partner_id;
    if v_partner.application_status <> 'approved' or v_partner.operational_status <> 'active' then
      raise exception 'PARTNER_NOT_ELIGIBLE' using errcode = '55000';
    end if;
    select status into v_campaign_status from campaign.campaigns where id = new.campaign_id;
    if v_campaign_status not in ('target_reached', 'isp_validation', 'customer_confirmation', 'installation',
                                 'activation_pending', 'active', 'renewal_review', 'renewed') then
      raise exception 'CAMPAIGN_NOT_READY_FOR_ALLOCATION' using errcode = '55000';
    end if;
    if new.access_expires_at <= now() then
      raise exception 'JOB_ASSIGNMENT_EXPIRED' using errcode = '55000';
    end if;
    new.activated_at := coalesce(new.activated_at, now());
  end if;

  if new.status in ('completed', 'revoked', 'expired') then
    new.ended_at := now();
    new.end_reason_code := coalesce(new.end_reason_code,
                                    left(nullif(current_setting('app.reason_code', true), ''), 64),
                                    upper(new.status));
  end if;
  return new;
end
$$;
create trigger enforce_assignment_state
  before insert or update on dispatch.isp_assignments
  for each row execute function dispatch.enforce_assignment_state();

-- ---------------------------------------------------------------------------
-- dispatch.assignment_field_policies: server-side allowlist of household
-- fields an ISP may receive per job type (RBAC §6.1 "Assigned ISP" column).
-- Governance configuration from the baseline document, not seed data.
-- ---------------------------------------------------------------------------
create table dispatch.assignment_field_policies (
  job_type        text primary key check (job_type in (
                    'coverage_check', 'customer_contact', 'home_installation', 'mosque_installation', 'repair')),
  allowed_fields  text[] not null,
  description     text not null,
  updated_by      uuid references app.profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (allowed_fields <@ array['public_reference', 'household_name', 'phone', 'preferred_contact_channel',
                                 'area_codes', 'postal_code', 'address_line', 'coordinates',
                                 'provider_contact_consent_status']::text[])
);
select app.make_mutable('dispatch.assignment_field_policies');

insert into dispatch.assignment_field_policies (job_type, allowed_fields, description) values
  ('coverage_check',      array['public_reference', 'area_codes', 'postal_code'],
   'Coarse location only; no identity or contact (RBAC 6.1).'),
  ('customer_contact',    array['public_reference', 'household_name', 'phone', 'preferred_contact_channel',
                                'area_codes', 'provider_contact_consent_status'],
   'Name and phone while assigned and active; no exact address.'),
  ('home_installation',   array['public_reference', 'household_name', 'phone', 'preferred_contact_channel',
                                'area_codes', 'postal_code', 'address_line', 'coordinates',
                                'provider_contact_consent_status'],
   'Exact address and coordinates only for an assigned active installation.'),
  ('mosque_installation', array['area_codes'],
   'Mosque installation; no household data.'),
  ('repair',              array['public_reference', 'household_name', 'phone', 'preferred_contact_channel',
                                'area_codes', 'postal_code', 'address_line', 'provider_contact_consent_status'],
   'Repair visit for an existing assigned customer.');

-- ---------------------------------------------------------------------------
-- dispatch.assignment_leads
-- ---------------------------------------------------------------------------
create table dispatch.assignment_leads (
  id                uuid primary key default gen_random_uuid(),
  assignment_id     uuid not null references dispatch.isp_assignments (id) on delete restrict,
  interest_form_id  uuid not null references household.interest_forms (id) on delete restrict,
  scope_status      text not null default 'active' check (scope_status in ('active', 'released')),
  assigned_at       timestamptz not null default now(),
  released_at       timestamptz,
  release_reason    text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((scope_status = 'released') = (released_at is not null))
);
select app.make_mutable('dispatch.assignment_leads');
create index assignment_leads_assignment_idx on dispatch.assignment_leads (assignment_id, scope_status);
-- One active assignment per lead (DATABASE_SCHEMA §12.2).
create unique index assignment_leads_active_uidx on dispatch.assignment_leads (interest_form_id)
  where scope_status = 'active';

create or replace function dispatch.check_assignment_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_form household.interest_forms%rowtype;
  v_assignment dispatch.isp_assignments%rowtype;
begin
  if tg_op = 'UPDATE' then
    if (new.assignment_id, new.interest_form_id, new.assigned_at) is distinct from
       (old.assignment_id, old.interest_form_id, old.assigned_at)
       or old.scope_status = 'released' then
      raise exception 'IMMUTABLE_FIELDS: leads can only be released' using errcode = '42501';
    end if;
    return new;
  end if;

  select * into v_assignment from dispatch.isp_assignments where id = new.assignment_id;
  select * into v_form from household.interest_forms where id = new.interest_form_id;
  if v_assignment.assignment_type = 'mosque_service' then
    raise exception 'VALIDATION_ERROR: mosque service assignments carry no household leads' using errcode = '22023';
  end if;
  if v_assignment.status not in ('approved', 'active') then
    raise exception 'INVALID_STATE_TRANSITION: assignment is %', v_assignment.status using errcode = '55000';
  end if;
  if v_form.campaign_id <> v_assignment.campaign_id then
    raise exception 'VALIDATION_ERROR: lead belongs to another campaign' using errcode = '22023';
  end if;
  if v_form.status not in ('valid', 'referred') then
    raise exception 'LEAD_NOT_ELIGIBLE: interest status is %', v_form.status using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger check_assignment_lead
  before insert or update on dispatch.assignment_leads
  for each row execute function dispatch.check_assignment_lead();

create or replace function dispatch.after_lead_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update household.interest_forms set status = 'referred'
   where id = new.interest_form_id and status = 'valid';
  return null;
end
$$;
create trigger after_lead_insert
  after insert on dispatch.assignment_leads
  for each row execute function dispatch.after_lead_insert();

-- ---------------------------------------------------------------------------
-- dispatch.service_jobs
-- isp_partner_id is copied from the assignment and immutable, so isolation
-- checks never trust a client-supplied provider id (RBAC §8.4).
-- ---------------------------------------------------------------------------
create table dispatch.service_jobs (
  id                 uuid primary key default gen_random_uuid(),
  assignment_id      uuid not null references dispatch.isp_assignments (id) on delete restrict,
  isp_partner_id     uuid not null references partner.isp_partners (id),
  job_type           text not null references dispatch.assignment_field_policies (job_type),
  assignment_lead_id uuid references dispatch.assignment_leads (id),
  mosque_id          uuid references mosque.mosques (id),
  status             text not null default 'assigned' check (status in (
                       'assigned', 'accepted', 'declined', 'scheduled', 'in_progress',
                       'completion_submitted', 'returned', 'verified', 'cancelled', 'expired')),
  priority           smallint not null default 3 check (priority between 1 and 5),
  scheduled_at       timestamptz,
  due_at             timestamptz,
  access_expires_at  timestamptz not null,
  completed_at       timestamptz,
  verified_at        timestamptz,
  verified_by        uuid references app.profiles (id),
  status_reason_code text,
  created_by         uuid references app.profiles (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  version            integer not null default 1,
  -- Household jobs reference exactly one lead; mosque installation one mosque.
  check ((job_type = 'mosque_installation') = (mosque_id is not null)),
  check ((job_type = 'mosque_installation') = (assignment_lead_id is null)),
  check (status <> 'completion_submitted' or completed_at is not null),
  check (status <> 'verified' or (verified_at is not null and verified_by is not null)),
  check (access_expires_at > created_at)
);
select app.make_mutable('dispatch.service_jobs');
create index service_jobs_assignment_idx on dispatch.service_jobs (assignment_id, status, due_at);
create index service_jobs_partner_idx on dispatch.service_jobs (isp_partner_id, status, access_expires_at);
create index service_jobs_lead_idx on dispatch.service_jobs (assignment_lead_id);
create index service_jobs_mosque_idx on dispatch.service_jobs (mosque_id);

create or replace function dispatch.job_is_open(p_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('assigned', 'accepted', 'scheduled', 'in_progress', 'completion_submitted', 'returned')
$$;

create or replace function dispatch.enforce_job_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment dispatch.isp_assignments%rowtype;
  v_lead       dispatch.assignment_leads%rowtype;
  v_is_isp     boolean;
begin
  if tg_op = 'INSERT' then
    select * into v_assignment from dispatch.isp_assignments where id = new.assignment_id;
    if v_assignment.status <> 'active' then
      raise exception 'INVALID_STATE_TRANSITION: assignment is %', v_assignment.status using errcode = '55000';
    end if;
    new.isp_partner_id := v_assignment.isp_partner_id;
    new.access_expires_at := least(new.access_expires_at, v_assignment.access_expires_at);
    if new.status <> 'assigned' then
      raise exception 'INVALID_STATE_TRANSITION: jobs start as assigned' using errcode = '55000';
    end if;
    if new.assignment_lead_id is not null then
      select * into v_lead from dispatch.assignment_leads where id = new.assignment_lead_id;
      if v_lead.assignment_id <> new.assignment_id or v_lead.scope_status <> 'active' then
        raise exception 'VALIDATION_ERROR: lead is not active on this assignment' using errcode = '22023';
      end if;
    end if;
    if new.mosque_id is not null and not exists (
         select 1 from campaign.campaigns c where c.id = v_assignment.campaign_id and c.mosque_id = new.mosque_id) then
      raise exception 'VALIDATION_ERROR: mosque does not own the assignment campaign' using errcode = '22023';
    end if;
    return new;
  end if;

  if (new.assignment_id, new.isp_partner_id, new.job_type, new.assignment_lead_id, new.mosque_id, new.created_by)
     is distinct from
     (old.assignment_id, old.isp_partner_id, old.job_type, old.assignment_lead_id, old.mosque_id, old.created_by) then
    raise exception 'IMMUTABLE_FIELDS: job identity cannot change' using errcode = '42501';
  end if;
  if new.access_expires_at > old.access_expires_at and not app.has_permission('job.assignment.create') then
    raise exception 'FORBIDDEN: only allocation operators may extend access' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('assigned', 'accepted'), ('assigned', 'declined'), ('assigned', 'cancelled'), ('assigned', 'expired'),
       ('accepted', 'scheduled'), ('accepted', 'in_progress'), ('accepted', 'cancelled'), ('accepted', 'expired'),
       ('scheduled', 'in_progress'), ('scheduled', 'cancelled'), ('scheduled', 'expired'),
       ('in_progress', 'completion_submitted'), ('in_progress', 'cancelled'),
       ('completion_submitted', 'verified'), ('completion_submitted', 'returned'),
       ('returned', 'in_progress'), ('returned', 'cancelled')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  -- An ISP actor may only drive its own execution steps (RBAC §8.6-§8.7).
  v_is_isp := new.isp_partner_id in (select partner.actor_operational_partner_ids())
              and not app.has_permission('job.read_scoped');
  if v_is_isp and new.status not in ('accepted', 'declined', 'scheduled', 'in_progress', 'completion_submitted') then
    raise exception 'FORBIDDEN: ISP cannot set job status %', new.status using errcode = '42501';
  end if;

  case new.status
    when 'scheduled' then
      if new.scheduled_at is null or new.scheduled_at <= now() then
        raise exception 'VALIDATION_ERROR: scheduled_at must be in the future' using errcode = '22023';
      end if;
    when 'completion_submitted' then
      if not exists (select 1 from dispatch.job_evidence e where e.job_id = new.id and e.scan_status = 'clean') then
        raise exception 'EVIDENCE_REQUIRED' using errcode = '55000';
      end if;
      new.completed_at := now();
    when 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
      if new.verified_by is null or exists (
           select 1 from partner.isp_partners p
           where p.id = new.isp_partner_id and app.is_org_member(p.organization_id)) then
        raise exception 'INDEPENDENT_VERIFICATION_REQUIRED' using errcode = '42501';
      end if;
    else null;
  end case;
  new.status_reason_code := left(nullif(current_setting('app.reason_code', true), ''), 64);
  return new;
end
$$;
-- job_evidence is created below; the trigger body resolves it at run time.
create trigger enforce_job_state
  before insert or update on dispatch.service_jobs
  for each row execute function dispatch.enforce_job_state();

-- ---------------------------------------------------------------------------
-- dispatch.job_events (append-only) and dispatch.job_evidence
-- ---------------------------------------------------------------------------
create table dispatch.job_events (
  id                uuid primary key default gen_random_uuid(),
  job_id            uuid not null references dispatch.service_jobs (id) on delete restrict,
  event_type        text not null check (event_type in ('status_changed', 'evidence_uploaded', 'evidence_reviewed', 'note')),
  from_status       text,
  to_status         text,
  actor_profile_id  uuid references app.profiles (id),
  source            text not null default 'api' check (source in ('api', 'isp_api', 'worker', 'system')),
  reason_code       text,
  evidence_id       uuid,
  occurred_at       timestamptz not null default now(),
  request_id        text
);
select app.make_append_only('dispatch.job_events');
create index job_events_job_idx on dispatch.job_events (job_id, occurred_at desc);

create table dispatch.job_evidence (
  id                   uuid primary key default gen_random_uuid(),
  job_id               uuid not null references dispatch.service_jobs (id) on delete restrict,
  evidence_type        text not null check (evidence_type in (
                         'installation_photo', 'speed_test', 'signed_handover', 'router_serial', 'other')),
  storage_bucket       text not null check (storage_bucket ~ '^[a-z0-9-]{3,63}$'),
  storage_object_path  text not null check (storage_object_path !~ '(^/|\.\.|://)' and char_length(storage_object_path) <= 512),
  mime_type            text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  file_size_bytes      bigint not null check (file_size_bytes between 1 and 20971520),
  checksum_sha256      text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  captured_at          timestamptz,
  scan_status          text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected', 'failed')),
  review_status        text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  review_note          text,
  reviewed_by          uuid references app.profiles (id),
  reviewed_at          timestamptz,
  uploaded_by          uuid not null references app.profiles (id),
  retention_class      text not null default 'service_verification',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (storage_bucket, storage_object_path),
  check (review_status = 'pending' or (reviewed_by is not null and reviewed_at is not null)),
  check (review_status <> 'approved' or scan_status = 'clean'),
  check (reviewed_by is null or reviewed_by <> uploaded_by)
);
select app.make_mutable('dispatch.job_evidence');
create index job_evidence_job_idx on dispatch.job_evidence (job_id, review_status);

create or replace function dispatch.after_evidence_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into dispatch.job_events (job_id, event_type, actor_profile_id, evidence_id, request_id)
    values (new.job_id, 'evidence_uploaded', app.current_profile_id(), new.id, app.current_request_id());
  elsif new.review_status is distinct from old.review_status then
    insert into dispatch.job_events (job_id, event_type, actor_profile_id, evidence_id, reason_code, request_id)
    values (new.job_id, 'evidence_reviewed', app.current_profile_id(), new.id, new.review_status,
            app.current_request_id());
  end if;
  return null;
end
$$;
create trigger after_evidence_change
  after insert or update on dispatch.job_evidence
  for each row execute function dispatch.after_evidence_change();

-- Evidence may only be added while the job is open.
create or replace function dispatch.check_evidence_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from dispatch.service_jobs j
                 where j.id = new.job_id and j.status in ('accepted', 'scheduled', 'in_progress', 'returned')) then
    raise exception 'INVALID_STATE_TRANSITION: evidence can only be added to an open job' using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger check_evidence_insert
  before insert on dispatch.job_evidence
  for each row execute function dispatch.check_evidence_insert();

-- ---------------------------------------------------------------------------
-- Job side effects: history, data access grants and outbox.
-- A household job grants the ISP organization the field allowlist of its job
-- type, bounded by the job's access expiry and backed by the household's
-- granted consent for the assignment purpose. Closing the job revokes it.
-- ---------------------------------------------------------------------------
create or replace function dispatch.after_job_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    if new.access_expires_at is distinct from old.access_expires_at then
      -- Grants are immutable: shorten or extend by re-issuing.
      update privacy.data_access_grants set status = 'revoked', revoked_at = now(),
             revoked_by = app.current_profile_id(), revoke_reason_code = 'ACCESS_WINDOW_CHANGED'
       where source_reference_type = 'service_job' and source_reference_id = new.id and status = 'active';
      if dispatch.job_is_open(new.status) and new.access_expires_at > now() then
        perform dispatch.issue_job_grant(new);
      end if;
    end if;
    return null;
  end if;

  insert into dispatch.job_events (job_id, event_type, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, 'status_changed', case when tg_op = 'UPDATE' then old.status end, new.status,
          app.current_profile_id(), new.status_reason_code, app.current_request_id());

  if tg_op = 'INSERT' then
    perform dispatch.issue_job_grant(new);
    perform integration.enqueue('service_job', new.id, 'isp.job.created',
                                jsonb_build_object('job_id', new.id, 'isp_partner_id', new.isp_partner_id,
                                                   'job_type', new.job_type));
  else
    if not dispatch.job_is_open(new.status) then
      update privacy.data_access_grants set status = 'revoked', revoked_at = now(),
             revoked_by = app.current_profile_id(), revoke_reason_code = 'JOB_' || upper(new.status)
       where source_reference_type = 'service_job' and source_reference_id = new.id and status = 'active';
    end if;
    perform integration.enqueue('service_job', new.id, 'isp.job.status_changed',
                                jsonb_build_object('job_id', new.id, 'status', new.status));
  end if;
  return null;
end
$$;

create or replace function dispatch.issue_job_grant(p_job dispatch.service_jobs)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment dispatch.isp_assignments%rowtype;
  v_form_id    uuid;
  v_household  uuid;
  v_consent    uuid;
  v_org        uuid;
  v_fields     text[];
begin
  if p_job.assignment_lead_id is null then
    return;
  end if;
  select * into v_assignment from dispatch.isp_assignments where id = p_job.assignment_id;
  select l.interest_form_id into v_form_id from dispatch.assignment_leads l where l.id = p_job.assignment_lead_id;
  select f.household_id into v_household from household.interest_forms f where f.id = v_form_id;

  select cr.id into v_consent
  from privacy.consent_records cr
  join privacy.processing_purposes pp on pp.id = cr.purpose_id
  where cr.household_id = v_household and pp.purpose_code = v_assignment.purpose_code
    and cr.consent_status = 'granted'
  order by cr.captured_at desc limit 1;
  if v_consent is null then
    raise exception 'CONSENT_MISSING: household has not consented to purpose %', v_assignment.purpose_code
      using errcode = '55000';
  end if;

  select organization_id into v_org from partner.isp_partners where id = p_job.isp_partner_id;
  select allowed_fields into v_fields from dispatch.assignment_field_policies where job_type = p_job.job_type;

  insert into privacy.data_access_grants (recipient_organization_id, resource_type, resource_id, purpose_code,
                                          allowed_fields, source_reference_type, source_reference_id,
                                          valid_until, approved_by, consent_record_id)
  values (v_org, 'household', v_household, v_assignment.purpose_code, to_jsonb(v_fields), 'service_job', p_job.id,
          p_job.access_expires_at, v_assignment.approved_by, v_consent);
end
$$;
revoke all on function dispatch.issue_job_grant(dispatch.service_jobs) from public;

create trigger after_job_change
  after insert or update on dispatch.service_jobs
  for each row execute function dispatch.after_job_change();

-- Withdrawn provider-contact consent revokes grants built on it.
create or replace function privacy.after_consent_withdrawn()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update privacy.data_access_grants set status = 'revoked', revoked_at = now(),
         revoked_by = app.current_profile_id(), revoke_reason_code = 'CONSENT_WITHDRAWN'
   where consent_record_id = new.id and status = 'active';
  return null;
end
$$;
create trigger after_consent_withdrawn
  after update of consent_status on privacy.consent_records
  for each row when (new.consent_status = 'withdrawn')
  execute function privacy.after_consent_withdrawn();

-- Ending an assignment releases leads and cancels open jobs (RBAC §8.8).
create or replace function dispatch.after_assignment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  if new.status in ('completed', 'revoked', 'expired') then
    -- Jobs awaiting verification keep their state; access already ends with
    -- the assignment (see dispatch.isp_can_access_job).
    update dispatch.service_jobs
       set status = case when new.status = 'expired' and status in ('assigned', 'accepted', 'scheduled')
                         then 'expired' else 'cancelled' end
     where assignment_id = new.id and dispatch.job_is_open(status) and status <> 'completion_submitted';
    update dispatch.assignment_leads set scope_status = 'released', released_at = now(),
           release_reason = 'ASSIGNMENT_' || upper(new.status)
     where assignment_id = new.id and scope_status = 'active';
  end if;
  perform integration.enqueue('isp_assignment', new.id,
                              case when new.status = 'active' and old.status = 'approved' then 'isp.assignment.created'
                                   else 'isp.assignment.status_changed' end,
                              jsonb_build_object('assignment_id', new.id, 'isp_partner_id', new.isp_partner_id,
                                                 'status', new.status));
  perform audit.record('isp_assignment.status_change', 'isp_assignment', new.id, 'success', new.end_reason_code,
                       jsonb_build_object('from', old.status, 'to', new.status));
  return null;
end
$$;
create trigger after_assignment_change
  after update on dispatch.isp_assignments
  for each row execute function dispatch.after_assignment_change();

-- Partner suspension/termination revokes its live assignments.
create or replace function dispatch.after_partner_suspended()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.application_status in ('suspended', 'terminated') or new.operational_status in ('suspended', 'inactive'))
     and (old.application_status, old.operational_status) is distinct from (new.application_status, new.operational_status) then
    perform set_config('app.reason_code', 'PARTNER_SUSPENDED', true);
    update dispatch.isp_assignments set status = 'revoked'
     where isp_partner_id = new.id and status in ('draft', 'approved', 'active', 'paused');
  end if;
  return null;
end
$$;
create trigger after_partner_suspended
  after update on partner.isp_partners
  for each row execute function dispatch.after_partner_suspended();

-- ---------------------------------------------------------------------------
-- Expiry sweep, run by the worker on a schedule: expires jobs and
-- assignments whose access window has passed and marks grants expired.
-- ---------------------------------------------------------------------------
create or replace function dispatch.expire_access()
returns table (jobs_expired integer, assignments_expired integer, grants_expired integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jobs integer;
  v_assignments integer;
  v_grants integer;
begin
  perform set_config('app.reason_code', 'ACCESS_WINDOW_ELAPSED', true);
  update dispatch.isp_assignments set status = 'expired'
   where status in ('active', 'paused') and access_expires_at <= now();
  get diagnostics v_assignments = row_count;

  update dispatch.service_jobs set status = 'expired'
   where status in ('assigned', 'accepted', 'scheduled') and access_expires_at <= now();
  get diagnostics v_jobs = row_count;

  update privacy.data_access_grants set status = 'expired'
   where status = 'active' and valid_until <= now();
  get diagnostics v_grants = row_count;

  return query select v_jobs, v_assignments, v_grants;
end
$$;
revoke all on function dispatch.expire_access() from public;
grant execute on function dispatch.expire_access() to worker_runtime;

-- ---------------------------------------------------------------------------
-- ISP access predicates used by RLS.
-- ---------------------------------------------------------------------------
create or replace function dispatch.isp_can_access_job(p_job uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from dispatch.service_jobs j
    join dispatch.isp_assignments a on a.id = j.assignment_id
    where j.id = p_job
      and j.isp_partner_id in (select partner.actor_operational_partner_ids())
      and dispatch.job_is_open(j.status)
      and j.access_expires_at > now()
      and a.status = 'active'
      and a.access_expires_at > now()
  )
$$;

-- ISP may read a household's contact data only through an active grant
-- issued for one of its open jobs.
create or replace function privacy.isp_can_read_household(p_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from privacy.data_access_grants g
    join partner.isp_partners p on p.organization_id = g.recipient_organization_id
    where g.resource_type = 'household'
      and g.resource_id = p_household
      and g.status = 'active'
      and g.valid_from <= now()
      and g.valid_until > now()
      and g.source_reference_type = 'service_job'
      and p.id in (select partner.actor_operational_partner_ids())
      and dispatch.isp_can_access_job(g.source_reference_id)
  )
$$;

revoke all on function dispatch.isp_can_access_job(uuid), privacy.isp_can_read_household(uuid) from public;
grant execute on function dispatch.isp_can_access_job(uuid), privacy.isp_can_read_household(uuid) to api_runtime;
