-- 0010_service_lifecycle
-- Mosque WiFi service records, activation invariants, 12-month benefit
-- period, lifecycle history, outages and renewal cases.
-- Source: DATABASE_SCHEMA_v1.1 §13; IMPLEMENTATION_ROADMAP_v1.1 Phase 08;
--         RBAC_PERMISSION_MATRIX_v1.1 §4 (activation verification vs activation).
--
-- sponsorship_allocation_id gets its FK when the sponsorship domain (0011,
-- P1) is migrated.

create table service.mosque_wifi_services (
  id                         uuid primary key default gen_random_uuid(),
  mosque_id                  uuid not null references mosque.mosques (id) on delete restrict,
  campaign_id                uuid not null references campaign.campaigns (id) on delete restrict,
  isp_partner_id             uuid not null references partner.isp_partners (id) on delete restrict,
  assignment_id              uuid not null references dispatch.isp_assignments (id) on delete restrict,
  installation_job_id        uuid references dispatch.service_jobs (id),
  package_id                 uuid not null references partner.isp_packages (id),
  sponsorship_allocation_id  uuid,
  service_status             text not null default 'pending_funding' check (service_status in (
                               'pending_funding', 'contracted', 'scheduled', 'installed', 'activation_pending',
                               'active', 'renewal_due', 'renewed', 'suspended', 'expired')),
  package_snapshot           jsonb not null check (jsonb_typeof(package_snapshot) = 'object'),
  contract_reference         text check (contract_reference is null or char_length(contract_reference) <= 120),
  benefit_term_months        smallint not null default 12 check (benefit_term_months between 1 and 60),
  installed_at               timestamptz,
  verified_at                timestamptz,
  verified_by                uuid references app.profiles (id),
  activated_at               timestamptz,
  activated_by               uuid references app.profiles (id),
  service_start_at           timestamptz,
  service_end_at             timestamptz,
  suspended_at               timestamptz,
  status_reason_code         text,
  created_by                 uuid references app.profiles (id),
  updated_by                 uuid references app.profiles (id),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  version                    integer not null default 1,
  -- DATABASE_SCHEMA §13.1 activation invariant.
  check (service_status not in ('active', 'renewal_due', 'renewed')
         or (activated_at is not null and service_start_at is not null and service_end_at is not null)),
  check (service_end_at is null or service_end_at > service_start_at),
  check (verified_by is null or activated_by is null or verified_by <> activated_by),
  check (activated_at is null or verified_at is not null)
);
select app.make_mutable('service.mosque_wifi_services');
create index mosque_wifi_services_mosque_idx on service.mosque_wifi_services (mosque_id, service_status, service_end_at);
create index mosque_wifi_services_campaign_idx on service.mosque_wifi_services (campaign_id);
create index mosque_wifi_services_partner_idx on service.mosque_wifi_services (isp_partner_id, service_status);
create index mosque_wifi_services_assignment_idx on service.mosque_wifi_services (assignment_id);
create index mosque_wifi_services_job_idx on service.mosque_wifi_services (installation_job_id);
create index mosque_wifi_services_package_idx on service.mosque_wifi_services (package_id);
create index mosque_wifi_services_end_idx on service.mosque_wifi_services (service_end_at)
  where service_status in ('active', 'renewal_due', 'renewed');
create unique index mosque_wifi_services_live_uidx on service.mosque_wifi_services (mosque_id)
  where service_status not in ('expired');

-- Benefit end: calendar months from the verified activation timestamp
-- (PostgreSQL month arithmetic clamps to month end, e.g. 31 Jan + 1 month).
create or replace function service.benefit_end(p_start timestamptz, p_months integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (p_start at time zone 'UTC' + make_interval(months => p_months)) at time zone 'UTC'
$$;

create or replace function service.enforce_service_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment dispatch.isp_assignments%rowtype;
  v_package    partner.isp_packages%rowtype;
  v_partner    partner.isp_partners%rowtype;
  v_job        dispatch.service_jobs%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into v_assignment from dispatch.isp_assignments where id = new.assignment_id;
    if v_assignment.campaign_id <> new.campaign_id or v_assignment.isp_partner_id <> new.isp_partner_id
       or v_assignment.assignment_type not in ('mosque_service', 'mixed') then
      raise exception 'VALIDATION_ERROR: assignment does not match campaign/provider/type' using errcode = '22023';
    end if;
    if not exists (select 1 from campaign.campaigns c where c.id = new.campaign_id and c.mosque_id = new.mosque_id) then
      raise exception 'VALIDATION_ERROR: campaign does not belong to mosque' using errcode = '22023';
    end if;
    select * into v_package from partner.isp_packages where id = new.package_id;
    if v_package.isp_partner_id <> new.isp_partner_id or not v_package.verified_by_platform then
      raise exception 'VALIDATION_ERROR: package must be a verified package of the provider' using errcode = '22023';
    end if;
    -- Snapshot is taken by the database, not supplied by the client.
    new.package_snapshot := jsonb_build_object(
      'package_id', v_package.id, 'package_code', v_package.package_code, 'name', v_package.name,
      'download_speed_mbps', v_package.download_speed_mbps, 'upload_speed_mbps', v_package.upload_speed_mbps,
      'monthly_price', v_package.monthly_price, 'installation_fee', v_package.installation_fee,
      'currency', v_package.currency, 'contract_term_months', v_package.contract_term_months,
      'snapshot_at', now());
    if new.service_status <> 'pending_funding' then
      raise exception 'INVALID_STATE_TRANSITION: services start as pending_funding' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.mosque_id, new.campaign_id, new.isp_partner_id, new.assignment_id, new.package_id, new.package_snapshot)
     is distinct from
     (old.mosque_id, old.campaign_id, old.isp_partner_id, old.assignment_id, old.package_id, old.package_snapshot) then
    raise exception 'IMMUTABLE_FIELDS: service identity and package snapshot cannot change' using errcode = '42501';
  end if;
  if old.activated_at is not null
     and (new.activated_at, new.service_start_at, new.verified_at, new.verified_by, new.activated_by)
         is distinct from
         (old.activated_at, old.service_start_at, old.verified_at, old.verified_by, old.activated_by) then
    raise exception 'IMMUTABLE_FIELDS: activation record cannot change' using errcode = '42501';
  end if;

  if new.service_status is not distinct from old.service_status then
    return new;
  end if;

  if (old.service_status, new.service_status) not in (
       ('pending_funding', 'contracted'), ('contracted', 'scheduled'), ('scheduled', 'installed'),
       ('installed', 'activation_pending'), ('activation_pending', 'active'), ('activation_pending', 'installed'),
       ('active', 'renewal_due'), ('active', 'suspended'), ('active', 'expired'),
       ('renewal_due', 'renewed'), ('renewal_due', 'suspended'), ('renewal_due', 'expired'),
       ('renewed', 'renewal_due'), ('renewed', 'suspended'), ('renewed', 'expired'),
       ('suspended', 'active'), ('suspended', 'expired')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.service_status, new.service_status using errcode = '55000';
  end if;

  case new.service_status
    when 'contracted' then
      if new.contract_reference is null and new.sponsorship_allocation_id is null then
        raise exception 'AGREEMENT_OR_FUNDING_REQUIRED' using errcode = '55000';
      end if;
    when 'installed' then
      if old.service_status = 'scheduled' then
        new.installed_at := coalesce(new.installed_at, now());
      end if;
    when 'activation_pending' then
      -- Independent verification of a verified installation job with
      -- approved evidence (RBAC §8.7: completion != verification).
      select * into v_job from dispatch.service_jobs where id = new.installation_job_id;
      if v_job.id is null or v_job.assignment_id <> new.assignment_id or v_job.job_type <> 'mosque_installation'
         or v_job.status <> 'verified' then
        raise exception 'INSTALLATION_NOT_VERIFIED' using errcode = '55000';
      end if;
      if not exists (select 1 from dispatch.job_evidence e where e.job_id = v_job.id and e.review_status = 'approved') then
        raise exception 'EVIDENCE_REQUIRED' using errcode = '55000';
      end if;
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
      if new.verified_by is null or exists (
           select 1 from partner.isp_partners p where p.id = new.isp_partner_id and app.is_org_member(p.organization_id)) then
        raise exception 'INDEPENDENT_VERIFICATION_REQUIRED' using errcode = '42501';
      end if;
    when 'active' then
      if old.service_status = 'activation_pending' then
        select * into v_partner from partner.isp_partners where id = new.isp_partner_id;
        if v_partner.application_status <> 'approved' or v_partner.operational_status <> 'active' then
          raise exception 'PARTNER_NOT_ELIGIBLE' using errcode = '55000';
        end if;
        if new.contract_reference is null and new.sponsorship_allocation_id is null then
          raise exception 'AGREEMENT_OR_FUNDING_REQUIRED' using errcode = '55000';
        end if;
        new.activated_by := app.current_profile_id();
        if new.activated_by is null or new.activated_by = new.verified_by then
          raise exception 'INDEPENDENT_VERIFICATION_REQUIRED: activator must differ from verifier' using errcode = '42501';
        end if;
        new.activated_at := now();
        new.service_start_at := new.activated_at;
        new.service_end_at := service.benefit_end(new.activated_at, new.benefit_term_months);
      end if;
      new.suspended_at := null;
    when 'renewed' then
      if new.service_end_at is null or new.service_end_at <= old.service_end_at then
        raise exception 'VALIDATION_ERROR: renewal must extend service_end_at' using errcode = '22023';
      end if;
    when 'suspended' then
      new.suspended_at := now();
    else null;
  end case;
  new.status_reason_code := left(nullif(current_setting('app.reason_code', true), ''), 64);
  return new;
end
$$;
create trigger enforce_service_state
  before insert or update on service.mosque_wifi_services
  for each row execute function service.enforce_service_state();

create table service.service_events (
  id                uuid primary key default gen_random_uuid(),
  service_id        uuid not null references service.mosque_wifi_services (id) on delete restrict,
  from_status       text,
  to_status         text not null,
  actor_profile_id  uuid references app.profiles (id),
  reason_code       text,
  occurred_at       timestamptz not null default now(),
  request_id        text
);
select app.make_append_only('service.service_events');
create index service_events_service_idx on service.service_events (service_id, occurred_at desc);

create or replace function service.after_service_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.service_status is not distinct from old.service_status then
    return null;
  end if;
  insert into service.service_events (service_id, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.service_status end, new.service_status,
          app.current_profile_id(), new.status_reason_code, app.current_request_id());

  if new.service_status = 'active' and tg_op = 'UPDATE' and old.service_status = 'activation_pending' then
    update campaign.campaigns set status = 'active' where id = new.campaign_id and status = 'activation_pending';
    perform integration.enqueue('mosque_wifi_service', new.id, 'mosque_wifi.activated',
                                jsonb_build_object('service_id', new.id, 'mosque_id', new.mosque_id,
                                                   'service_start_at', new.service_start_at,
                                                   'service_end_at', new.service_end_at));
  elsif new.service_status = 'activation_pending' then
    update campaign.campaigns set status = 'activation_pending' where id = new.campaign_id and status = 'installation';
    perform integration.enqueue('mosque_wifi_service', new.id, 'installation.verified',
                                jsonb_build_object('service_id', new.id, 'mosque_id', new.mosque_id));
  elsif new.service_status = 'renewal_due' then
    perform integration.enqueue('mosque_wifi_service', new.id, 'mosque_wifi.renewal_due',
                                jsonb_build_object('service_id', new.id, 'service_end_at', new.service_end_at));
  else
    perform integration.enqueue('mosque_wifi_service', new.id, 'mosque_wifi.status_changed',
                                jsonb_build_object('service_id', new.id, 'status', new.service_status));
  end if;
  perform audit.record('mosque_wifi.status_change', 'mosque_wifi_service', new.id, 'success', new.status_reason_code,
                       jsonb_build_object('to', new.service_status));
  return null;
end
$$;
create trigger after_service_change
  after insert or update on service.mosque_wifi_services
  for each row execute function service.after_service_change();

create table service.outages (
  id                  uuid primary key default gen_random_uuid(),
  service_id          uuid not null references service.mosque_wifi_services (id) on delete restrict,
  opened_at           timestamptz not null,
  closed_at           timestamptz,
  severity            text not null check (severity in ('minor', 'major', 'critical')),
  description         text not null check (char_length(description) between 5 and 2000),
  resolution          text,
  sla_breached        boolean,
  source              text not null check (source in ('mosque_report', 'isp_report', 'monitoring', 'platform')),
  evidence_reference  text,
  created_by          uuid references app.profiles (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (closed_at is null or closed_at >= opened_at),
  check (closed_at is null or resolution is not null)
);
select app.make_mutable('service.outages');
create index outages_service_idx on service.outages (service_id, opened_at desc);

create table service.renewal_cases (
  id                  uuid primary key default gen_random_uuid(),
  service_id          uuid not null references service.mosque_wifi_services (id) on delete restrict,
  period_end_at       timestamptz not null,
  reminder_90_sent_at timestamptz,
  reminder_60_sent_at timestamptz,
  reminder_30_sent_at timestamptz,
  funding_option      text check (funding_option in ('sponsor_renewal', 'mosque_self_funded', 'isp_continuation', 'none')),
  isp_continuation    boolean,
  status              text not null default 'open' check (status in ('open', 'decided', 'closed')),
  decision            text check (decision in ('renew', 'expire')),
  decided_by          uuid references app.profiles (id),
  decided_at          timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (service_id, period_end_at),
  check ((status = 'open') = (decision is null)),
  check (decision is null or (decided_by is not null and decided_at is not null))
);
select app.make_mutable('service.renewal_cases');

-- Worker sweep: moves services into renewal_due 90 days before the end and
-- expires services past their end. Returns the counts it changed.
create or replace function service.sweep_lifecycle()
returns table (renewal_due integer, expired integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due integer;
  v_expired integer;
begin
  perform set_config('app.reason_code', 'LIFECYCLE_SWEEP', true);
  insert into service.renewal_cases (service_id, period_end_at)
  select s.id, s.service_end_at from service.mosque_wifi_services s
  where s.service_status in ('active', 'renewed') and s.service_end_at <= now() + interval '90 days'
  on conflict (service_id, period_end_at) do nothing;

  update service.mosque_wifi_services set service_status = 'renewal_due'
   where service_status in ('active', 'renewed') and service_end_at <= now() + interval '90 days';
  get diagnostics v_due = row_count;

  update service.mosque_wifi_services set service_status = 'expired'
   where service_status in ('active', 'renewal_due', 'renewed', 'suspended') and service_end_at <= now();
  get diagnostics v_expired = row_count;

  return query select v_due, v_expired;
end
$$;
revoke all on function service.sweep_lifecycle() from public;
grant execute on function service.sweep_lifecycle() to worker_runtime;
