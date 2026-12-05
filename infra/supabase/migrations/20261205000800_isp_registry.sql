-- 0008_isp_registry
-- ISP partner application/registry, documents, coverage zones, packages and
-- contracts.
-- Source: DATABASE_SCHEMA_v1.1 §11; RBAC_PERMISSION_MATRIX_v1.1 §6.2, §8;
--         IMPLEMENTATION_ROADMAP_v1.1 Phase 06.
-- Commercial terms, pricing and commission are open decisions (MASTER_PRD
-- §19); contracts store references only.

create table partner.isp_partners (
  id                       uuid primary key default gen_random_uuid(),
  organization_id          uuid not null unique references app.organizations (id) on delete restrict,
  partner_code             text unique check (partner_code is null or partner_code ~ '^[A-Z0-9][A-Z0-9-]{2,31}$'),
  application_status       text not null default 'draft' check (application_status in (
                             'draft', 'submitted', 'under_review', 'changes_required', 'approved',
                             'rejected', 'suspended', 'terminated')),
  operational_status       text not null default 'onboarding' check (operational_status in (
                             'onboarding', 'active', 'paused', 'suspended', 'inactive')),
  license_reference        text check (license_reference is null or char_length(license_reference) <= 120),
  primary_contact          text check (primary_contact is null or char_length(primary_contact) <= 200),
  support_contact          text check (support_contact is null or char_length(support_contact) <= 200),
  review_note              text,
  submitted_at             timestamptz,
  approval_at              timestamptz,
  approved_by              uuid references app.profiles (id),
  suspended_at             timestamptz,
  status_reason_code       text,
  risk_tier                text check (risk_tier is null or risk_tier in ('low', 'medium', 'high')),
  created_by               uuid references app.profiles (id),
  updated_by               uuid references app.profiles (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  version                  integer not null default 1,
  check (application_status <> 'approved' or (approval_at is not null and approved_by is not null and partner_code is not null)),
  check (operational_status <> 'active' or application_status = 'approved'),
  check (approved_by is null or approved_by is distinct from created_by)
);
select app.make_mutable('partner.isp_partners');
create index isp_partners_status_idx on partner.isp_partners (application_status, operational_status);

create or replace function partner.enforce_partner_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from app.organizations o where o.id = new.organization_id and o.organization_type = 'isp') then
    raise exception 'VALIDATION_ERROR: organization is not an ISP organization' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    if new.application_status <> 'draft' or new.operational_status <> 'onboarding' then
      raise exception 'INVALID_STATE_TRANSITION: applications start as draft/onboarding' using errcode = '55000';
    end if;
    return new;
  end if;

  if new.application_status is distinct from old.application_status then
    if (old.application_status, new.application_status) not in (
         ('draft', 'submitted'), ('submitted', 'under_review'), ('under_review', 'changes_required'),
         ('under_review', 'approved'), ('under_review', 'rejected'), ('changes_required', 'submitted'),
         ('approved', 'suspended'), ('suspended', 'approved'), ('approved', 'terminated'),
         ('suspended', 'terminated')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.application_status, new.application_status
        using errcode = '55000';
    end if;
    case new.application_status
      when 'submitted' then new.submitted_at := now();
      when 'approved' then
        if old.application_status = 'under_review' then
          new.approval_at := now();
          new.approved_by := app.current_profile_id();
        end if;
        new.suspended_at := null;
      when 'suspended' then
        new.suspended_at := now();
        new.operational_status := 'suspended';
      when 'terminated' then
        new.operational_status := 'inactive';
      else null;
    end case;
  end if;
  return new;
end
$$;
create trigger enforce_partner_state
  before insert or update on partner.isp_partners
  for each row execute function partner.enforce_partner_state();

-- Suspension / termination immediately revokes outstanding data grants
-- (RBAC §8.8). Assignment revocation is added in 0009.
create or replace function partner.after_partner_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.application_status is distinct from old.application_status
     or new.operational_status is distinct from old.operational_status then
    if new.application_status in ('suspended', 'terminated') or new.operational_status in ('suspended', 'inactive') then
      update privacy.data_access_grants g
         set status = 'revoked', revoked_at = now(), revoked_by = app.current_profile_id(),
             revoke_reason_code = 'PARTNER_SUSPENDED'
       where g.recipient_organization_id = new.organization_id and g.status = 'active';
    end if;
    perform integration.enqueue('isp_partner', new.id, 'isp.partner.status_changed',
                                jsonb_build_object('isp_partner_id', new.id,
                                                   'application_status', new.application_status,
                                                   'operational_status', new.operational_status));
    perform audit.record('isp_partner.status_change', 'isp_partner', new.id, 'success',
                         left(nullif(current_setting('app.reason_code', true), ''), 64),
                         jsonb_build_object('from', old.application_status, 'to', new.application_status));
  end if;
  return null;
end
$$;
create trigger after_partner_change
  after update on partner.isp_partners
  for each row execute function partner.after_partner_change();

create table partner.isp_partner_documents (
  id                   uuid primary key default gen_random_uuid(),
  isp_partner_id       uuid not null references partner.isp_partners (id) on delete restrict,
  document_type        text not null check (document_type in (
                         'deed_of_establishment', 'business_license', 'telecom_license', 'tax_registration',
                         'director_identity', 'data_processing_agreement', 'sla_document', 'other')),
  storage_bucket       text not null check (storage_bucket ~ '^[a-z0-9-]{3,63}$'),
  storage_object_path  text not null check (storage_object_path !~ '(^/|\.\.|://)' and char_length(storage_object_path) <= 512),
  original_filename    text not null check (char_length(original_filename) between 1 and 255),
  mime_type            text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size_bytes      bigint not null check (file_size_bytes between 1 and 20971520),
  checksum_sha256      text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  scan_status          text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected', 'failed')),
  review_status        text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected', 'expired')),
  review_note          text,
  reviewed_by          uuid references app.profiles (id),
  reviewed_at          timestamptz,
  valid_until          date,
  uploaded_by          uuid not null references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (storage_bucket, storage_object_path),
  check (review_status = 'pending' or (reviewed_by is not null and reviewed_at is not null)),
  check (review_status <> 'approved' or scan_status = 'clean'),
  check (reviewed_by is null or reviewed_by <> uploaded_by)
);
select app.make_mutable('partner.isp_partner_documents');
create index isp_partner_documents_partner_idx on partner.isp_partner_documents (isp_partner_id, review_status);

create table partner.isp_coverage_zones (
  id                   uuid primary key default gen_random_uuid(),
  isp_partner_id       uuid not null references partner.isp_partners (id) on delete cascade,
  coverage_type        text not null check (coverage_type in ('administrative_area', 'address_check')),
  province_code        text not null references app.provinces (code),
  city_code            text references app.cities (code),
  district_code        text references app.districts (code),
  village_code         text references app.villages (code),
  verification_status  text not null default 'proposed' check (verification_status in ('proposed', 'verified', 'rejected', 'expired')),
  verified_at          timestamptz,
  verified_by          uuid references app.profiles (id),
  source               text not null check (source in ('isp_declared', 'platform_survey', 'isp_api')),
  valid_until          date,
  capacity_notes       text check (capacity_notes is null or char_length(capacity_notes) <= 2000),
  created_by           uuid references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (city_code is null or left(city_code, 2) = province_code),
  check (district_code is null or (city_code is not null and left(district_code, 5) = city_code)),
  check (village_code is null or (district_code is not null and left(village_code, 8) = district_code)),
  check (verification_status <> 'verified' or (verified_at is not null and verified_by is not null)),
  check (verified_by is null or verified_by is distinct from created_by)
);
select app.make_mutable('partner.isp_coverage_zones');
create index isp_coverage_zones_area_idx on partner.isp_coverage_zones
  (province_code, city_code, district_code, village_code) where verification_status = 'verified';
create index isp_coverage_zones_partner_idx on partner.isp_coverage_zones (isp_partner_id);

create table partner.isp_packages (
  id                     uuid primary key default gen_random_uuid(),
  isp_partner_id         uuid not null references partner.isp_partners (id) on delete restrict,
  package_code           text not null check (package_code ~ '^[A-Za-z0-9][A-Za-z0-9_-]{1,39}$'),
  name                   text not null check (char_length(name) between 2 and 120),
  download_speed_mbps    numeric(8, 2) not null check (download_speed_mbps > 0),
  upload_speed_mbps      numeric(8, 2) not null check (upload_speed_mbps > 0),
  monthly_price          numeric(18, 2) not null check (monthly_price >= 0),
  installation_fee       numeric(18, 2) not null default 0 check (installation_fee >= 0),
  currency               char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  contract_term_months   smallint check (contract_term_months is null or contract_term_months between 1 and 60),
  fair_usage_policy      text check (fair_usage_policy is null or char_length(fair_usage_policy) <= 2000),
  availability_status    text not null default 'draft' check (availability_status in ('draft', 'available', 'unavailable', 'retired')),
  valid_from             date not null default current_date,
  valid_until            date,
  verified_by_platform   boolean not null default false,
  verified_by            uuid references app.profiles (id),
  verified_at            timestamptz,
  created_by             uuid references app.profiles (id),
  updated_by             uuid references app.profiles (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (isp_partner_id, package_code),
  check (valid_until is null or valid_until >= valid_from),
  check (verified_by_platform = (verified_by is not null and verified_at is not null)),
  check (availability_status <> 'available' or verified_by_platform)
);
select app.make_mutable('partner.isp_packages');

-- Verified commercial fields are frozen; a change needs a new package code
-- so offers keep their snapshot meaning (DATABASE_SCHEMA §11.4).
create or replace function partner.check_package_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.verified_by_platform
     and (new.download_speed_mbps, new.upload_speed_mbps, new.monthly_price, new.installation_fee,
          new.currency, new.contract_term_months, new.fair_usage_policy, new.isp_partner_id, new.package_code)
         is distinct from
         (old.download_speed_mbps, old.upload_speed_mbps, old.monthly_price, old.installation_fee,
          old.currency, old.contract_term_months, old.fair_usage_policy, old.isp_partner_id, old.package_code) then
    raise exception 'IMMUTABLE_FIELDS: verified package terms cannot change; create a new package' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_package_update
  before update on partner.isp_packages
  for each row execute function partner.check_package_update();

create table partner.isp_contracts (
  id                              uuid primary key default gen_random_uuid(),
  isp_partner_id                  uuid not null references partner.isp_partners (id) on delete restrict,
  contract_number                 text not null unique check (char_length(contract_number) between 3 and 80),
  scope                           text not null check (char_length(scope) between 3 and 2000),
  start_date                      date not null,
  end_date                        date,
  commercial_terms_reference      text,
  sla_reference                   text,
  data_processing_agreement_ref   text,
  status                          text not null default 'draft' check (status in ('draft', 'pending_signature', 'active', 'expired', 'terminated')),
  signed_document_bucket          text check (signed_document_bucket is null or signed_document_bucket ~ '^[a-z0-9-]{3,63}$'),
  signed_document_path            text check (signed_document_path is null or (signed_document_path !~ '(^/|\.\.|://)' and char_length(signed_document_path) <= 512)),
  approved_by                     uuid references app.profiles (id),
  approved_at                     timestamptz,
  created_by                      uuid references app.profiles (id),
  updated_by                      uuid references app.profiles (id),
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now(),
  check (end_date is null or end_date > start_date),
  check (status <> 'active' or (approved_by is not null and approved_at is not null
                                and signed_document_path is not null and data_processing_agreement_ref is not null)),
  check ((signed_document_bucket is null) = (signed_document_path is null))
);
select app.make_mutable('partner.isp_contracts');
create index isp_contracts_partner_idx on partner.isp_contracts (isp_partner_id, status);

alter table household.interest_forms
  add constraint interest_forms_preferred_package_fk foreign key (preferred_package_id) references partner.isp_packages (id),
  add constraint interest_forms_preferred_isp_fk foreign key (preferred_isp_id) references partner.isp_partners (id);
create index interest_forms_preferred_isp_idx on household.interest_forms (preferred_isp_id);
create index interest_forms_preferred_package_idx on household.interest_forms (preferred_package_id);

-- ISP partner ids the actor works for (active membership, partner not
-- suspended/terminated).
create or replace function partner.actor_partner_ids(p_role_keys text[] default null)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from partner.isp_partners p
  where app.is_org_member(p.organization_id, p_role_keys)
    and p.application_status not in ('suspended', 'terminated', 'rejected')
$$;

-- Actor works for an ISP that may currently receive jobs and household data.
create or replace function partner.actor_operational_partner_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from partner.isp_partners p
  where app.is_org_member(p.organization_id, array['isp_admin', 'isp_operator'])
    and p.application_status = 'approved'
    and p.operational_status = 'active'
$$;

revoke all on function partner.actor_partner_ids(text[]), partner.actor_operational_partner_ids() from public;
grant execute on function partner.actor_partner_ids(text[]), partner.actor_operational_partner_ids() to api_runtime;
