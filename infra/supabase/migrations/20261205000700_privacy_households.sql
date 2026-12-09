-- 0007_privacy_households
-- Processing purposes, consent notices and records, households, encrypted
-- contacts, interest forms with derived campaign progress, data access grants
-- and events, data subject requests.
-- Source: DATABASE_SCHEMA_v1.1 §9, §10, §24; API_CONTRACTS_v1.1 §3.1, §5;
--         SYSTEM_ARCHITECTURE_v1.1 §7.2; RBAC_PERMISSION_MATRIX_v1.1 §6.1.
--
-- Processing purposes and notice texts are NOT inserted here: their wording,
-- lawful basis and retention need legal approval (MASTER_PRD §19).
-- Encrypted columns hold ciphertext produced by FastAPI; *_hmac columns hold
-- keyed HMAC digests used for deduplication (DATABASE_SCHEMA §4.4).

-- ---------------------------------------------------------------------------
-- privacy.processing_purposes
-- ---------------------------------------------------------------------------
create table privacy.processing_purposes (
  id                          uuid primary key default gen_random_uuid(),
  purpose_code                text not null unique check (purpose_code ~ '^[a-z][a-z_]{2,62}$'),
  name                        text not null check (char_length(name) between 3 and 160),
  description                 text not null check (char_length(description) between 10 and 4000),
  controller_organization_id  uuid references app.organizations (id),
  -- Lawful bases of UU No. 27/2022 (Pelindungan Data Pribadi) Art. 20.
  lawful_basis                text not null check (lawful_basis in (
                                'consent', 'contract', 'legal_obligation', 'vital_interest',
                                'public_task', 'legitimate_interest')),
  retention_period            interval,
  retention_note              text,
  required_for_interest       boolean not null default false,
  active                      boolean not null default true,
  version                     integer not null default 1,
  created_by                  uuid references app.profiles (id),
  updated_by                  uuid references app.profiles (id),
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  check (retention_period is null or retention_period > interval '0'),
  -- Marketing and other optional purposes cannot be bundled as required.
  check (not required_for_interest or lawful_basis <> 'legitimate_interest')
);
select app.make_mutable('privacy.processing_purposes');

-- ---------------------------------------------------------------------------
-- privacy.consent_notices: immutable versioned notice content. Only
-- retired_at may be set, once.
-- ---------------------------------------------------------------------------
create table privacy.consent_notices (
  id                uuid primary key default gen_random_uuid(),
  notice_code       text not null check (notice_code ~ '^[a-z][a-z0-9_]{2,62}$'),
  version           text not null check (version ~ '^[0-9A-Za-z.\-]{1,32}$'),
  locale            text not null default 'id-ID' check (locale ~ '^[a-z]{2}-[A-Z]{2}$'),
  content_snapshot  text not null check (char_length(content_snapshot) between 50 and 100000),
  content_sha256    text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  effective_at      timestamptz not null,
  retired_at        timestamptz,
  created_by        uuid references app.profiles (id),
  created_at        timestamptz not null default now(),
  unique (notice_code, version, locale),
  check (retired_at is null or retired_at > effective_at)
);
create trigger stamp_creator before insert on privacy.consent_notices
  for each row execute function app.stamp_creator();

create or replace function privacy.check_notice_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'APPEND_ONLY: consent notices cannot be deleted' using errcode = '42501';
  end if;
  if old.retired_at is not null
     or (to_jsonb(new) - 'retired_at') is distinct from (to_jsonb(old) - 'retired_at') then
    raise exception 'IMMUTABLE_NOTICE: only retirement may be recorded, once' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_notice_immutable
  before update or delete on privacy.consent_notices
  for each row execute function privacy.check_notice_immutable();

-- Notice content must hash to content_sha256.
create or replace function privacy.check_notice_checksum()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if encode(sha256(convert_to(new.content_snapshot, 'UTF8')), 'hex') <> new.content_sha256 then
    raise exception 'VALIDATION_ERROR: content_sha256 does not match content_snapshot' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger check_notice_checksum
  before insert on privacy.consent_notices
  for each row execute function privacy.check_notice_checksum();

-- ---------------------------------------------------------------------------
-- household.households
-- ---------------------------------------------------------------------------
create table household.households (
  id                   uuid primary key default gen_random_uuid(),
  primary_profile_id   uuid references app.profiles (id),
  address_id           uuid not null references app.addresses (id),
  household_reference  text not null unique default replace(gen_random_uuid()::text, '-', ''),
  verification_status  text not null default 'unverified'
                       check (verification_status in ('unverified', 'phone_verified', 'verified', 'rejected')),
  anonymized_at        timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
select app.make_mutable('household.households');
create index households_profile_idx on household.households (primary_profile_id);
create index households_address_idx on household.households (address_id);

create or replace function household.check_household_address()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from app.addresses a where a.id = new.address_id and a.subject_type = 'household') then
    raise exception 'VALIDATION_ERROR: household address must be a household-subject address' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger check_household_address
  before insert or update of address_id on household.households
  for each row execute function household.check_household_address();

-- Contact details, encrypted at the application layer.
create table household.household_contacts (
  household_id               uuid primary key references household.households (id) on delete cascade,
  name_ciphertext            bytea,
  phone_ciphertext           bytea,
  phone_hmac                 text check (phone_hmac is null or phone_hmac ~ '^[0-9a-f]{64}$'),
  key_version                smallint not null check (key_version > 0),
  preferred_contact_channel  text check (preferred_contact_channel in ('whatsapp', 'sms', 'phone_call')),
  phone_verified_at          timestamptz,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  check ((phone_ciphertext is null) = (phone_hmac is null)),
  check (phone_verified_at is null or phone_ciphertext is not null)
);
select app.make_mutable('household.household_contacts');
create index household_contacts_phone_hmac_idx on household.household_contacts (phone_hmac);

-- ---------------------------------------------------------------------------
-- household.interest_forms
-- preferred_package_id / preferred_isp_id FKs are added in 0008.
-- ---------------------------------------------------------------------------
create table household.interest_forms (
  id                            uuid primary key default gen_random_uuid(),
  campaign_id                   uuid not null references campaign.campaigns (id) on delete restrict,
  household_id                  uuid not null references household.households (id) on delete restrict,
  submitted_by_profile_id       uuid references app.profiles (id),
  public_reference_sha256       text not null unique check (public_reference_sha256 ~ '^[0-9a-f]{64}$'),
  preferred_package_id          uuid,
  preferred_isp_id              uuid,
  connectivity_need             text check (connectivity_need is null or connectivity_need ~ '^[a-z][a-z_]{2,39}$'),
  status                        text not null default 'submitted' check (status in (
                                  'submitted', 'phone_verified', 'valid', 'invalid', 'withdrawn',
                                  'referred', 'converted', 'closed')),
  submitted_at                  timestamptz not null default now(),
  phone_verified_at             timestamptz,
  validated_at                  timestamptz,
  validated_by                  uuid references app.profiles (id),
  withdrawn_at                  timestamptz,
  invalid_reason_code           text check (invalid_reason_code is null or invalid_reason_code ~ '^[A-Z][A-Z_]{2,63}$'),
  deduplication_key             text not null check (deduplication_key ~ '^[0-9a-f]{64}$'),
  campaign_terms_acknowledged_at timestamptz not null,
  capture_channel               text not null check (capture_channel in ('web', 'pwa', 'assisted')),
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  check (status <> 'valid' or validated_at is not null),
  check (status <> 'withdrawn' or withdrawn_at is not null),
  check (status <> 'invalid' or invalid_reason_code is not null),
  check (status <> 'phone_verified' or phone_verified_at is not null)
);
select app.make_mutable('household.interest_forms');
create index interest_forms_campaign_idx on household.interest_forms (campaign_id, status, submitted_at);
create index interest_forms_household_idx on household.interest_forms (household_id);
create index interest_forms_submitter_idx on household.interest_forms (submitted_by_profile_id);
-- One eligible interest per household per campaign; withdrawn/invalid forms
-- do not block a fresh submission.
create unique index interest_forms_household_campaign_uidx on household.interest_forms (campaign_id, household_id)
  where status not in ('withdrawn', 'invalid');
create unique index interest_forms_dedup_uidx on household.interest_forms (campaign_id, deduplication_key)
  where status not in ('withdrawn', 'invalid');

create table household.interest_status_events (
  id                uuid primary key default gen_random_uuid(),
  interest_form_id  uuid not null references household.interest_forms (id) on delete restrict,
  from_status       text,
  to_status         text not null,
  actor_profile_id  uuid references app.profiles (id),
  reason_code       text,
  occurred_at       timestamptz not null default now(),
  request_id        text
);
select app.make_append_only('household.interest_status_events');
create index interest_status_events_form_idx on household.interest_status_events (interest_form_id, occurred_at desc);

-- Statuses that count toward the campaign target.
create or replace function household.is_eligible_status(p_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('valid', 'referred', 'converted')
$$;

create or replace function household.enforce_interest_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'submitted' then
      raise exception 'INVALID_STATE_TRANSITION: interest forms start as submitted' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.campaign_id, new.household_id, new.deduplication_key, new.public_reference_sha256, new.submitted_at)
     is distinct from
     (old.campaign_id, old.household_id, old.deduplication_key, old.public_reference_sha256, old.submitted_at) then
    raise exception 'IMMUTABLE_FIELDS: submission identity cannot change' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('submitted', 'phone_verified'), ('submitted', 'valid'), ('submitted', 'invalid'), ('submitted', 'withdrawn'),
       ('phone_verified', 'valid'), ('phone_verified', 'invalid'), ('phone_verified', 'withdrawn'),
       ('valid', 'referred'), ('valid', 'invalid'), ('valid', 'withdrawn'), ('valid', 'closed'),
       ('referred', 'converted'), ('referred', 'withdrawn'), ('referred', 'closed'),
       ('converted', 'closed')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  case new.status
    when 'phone_verified' then new.phone_verified_at := coalesce(new.phone_verified_at, now());
    when 'valid' then
      new.validated_at := now();
      new.validated_by := app.current_profile_id();
    when 'withdrawn' then new.withdrawn_at := now();
    else null;
  end case;
  return new;
end
$$;
create trigger enforce_interest_state
  before insert or update on household.interest_forms
  for each row execute function household.enforce_interest_state();

-- History, outbox and campaign progress, all in the submitting transaction.
create or replace function household.after_interest_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign campaign.campaigns%rowtype;
  v_count    integer;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into household.interest_status_events (interest_form_id, from_status, to_status, actor_profile_id,
                                                reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, app.current_profile_id(),
          coalesce(new.invalid_reason_code, left(nullif(current_setting('app.reason_code', true), ''), 64)),
          app.current_request_id());

  if tg_op = 'INSERT' then
    perform integration.enqueue('interest_form', new.id, 'interest.submitted',
                                jsonb_build_object('interest_form_id', new.id, 'campaign_id', new.campaign_id));
  else
    perform integration.enqueue('interest_form', new.id, 'interest.status_changed',
                                jsonb_build_object('interest_form_id', new.id, 'campaign_id', new.campaign_id,
                                                   'status', new.status));
  end if;

  if household.is_eligible_status(new.status)
     is distinct from (tg_op = 'UPDATE' and household.is_eligible_status(old.status)) then
    -- Lock the campaign row so concurrent validations serialize.
    select * into v_campaign from campaign.campaigns where id = new.campaign_id for update;
    select count(*) into v_count from household.interest_forms f
    where f.campaign_id = new.campaign_id and household.is_eligible_status(f.status);

    update campaign.campaigns set public_progress_count = v_count where id = new.campaign_id;

    if v_count >= v_campaign.target_interest_count and v_campaign.status in ('published', 'collecting') then
      update campaign.campaigns set status = 'target_reached' where id = new.campaign_id;
    end if;
  end if;
  return null;
end
$$;
create trigger after_interest_change
  after insert or update of status on household.interest_forms
  for each row execute function household.after_interest_change();

-- ---------------------------------------------------------------------------
-- privacy.consent_records: one row per purpose decision. The only permitted
-- update is a single granted -> withdrawn transition.
-- ---------------------------------------------------------------------------
create table privacy.consent_records (
  id                  uuid primary key default gen_random_uuid(),
  profile_id          uuid references app.profiles (id),
  household_id        uuid references household.households (id),
  interest_form_id    uuid references household.interest_forms (id),
  purpose_id          uuid not null references privacy.processing_purposes (id),
  notice_id           uuid not null references privacy.consent_notices (id),
  consent_status      text not null check (consent_status in ('granted', 'withdrawn', 'not_required')),
  captured_at         timestamptz not null default now(),
  withdrawn_at        timestamptz,
  capture_channel     text not null check (capture_channel in ('web', 'pwa', 'assisted', 'account_settings')),
  ip_risk_metadata    jsonb check (ip_risk_metadata is null or jsonb_typeof(ip_risk_metadata) = 'object'),
  evidence_reference  text check (evidence_reference is null or char_length(evidence_reference) <= 512),
  created_at          timestamptz not null default now(),
  check (profile_id is not null or household_id is not null),
  check ((consent_status = 'withdrawn') = (withdrawn_at is not null))
);
create index consent_records_profile_idx on privacy.consent_records (profile_id, purpose_id, captured_at desc);
create index consent_records_household_idx on privacy.consent_records (household_id, purpose_id, captured_at desc);
create index consent_records_form_idx on privacy.consent_records (interest_form_id);

create or replace function privacy.check_consent_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'APPEND_ONLY: consent evidence cannot be deleted' using errcode = '42501';
  end if;
  if not (old.consent_status = 'granted' and new.consent_status = 'withdrawn'
          and (to_jsonb(new) - 'consent_status' - 'withdrawn_at')
              = (to_jsonb(old) - 'consent_status' - 'withdrawn_at')) then
    raise exception 'IMMUTABLE_CONSENT: only granted -> withdrawn is allowed' using errcode = '42501';
  end if;
  perform integration.enqueue('consent_record', new.id, 'privacy.consent_withdrawn',
                              jsonb_build_object('consent_record_id', new.id, 'purpose_id', new.purpose_id));
  return new;
end
$$;
create trigger check_consent_update
  before update or delete on privacy.consent_records
  for each row execute function privacy.check_consent_update();

-- ---------------------------------------------------------------------------
-- privacy.data_access_grants: time- and purpose-bound access, never a
-- substitute for authorization (DATABASE_SCHEMA §10.4).
-- ---------------------------------------------------------------------------
create table privacy.data_access_grants (
  id                         uuid primary key default gen_random_uuid(),
  recipient_organization_id  uuid not null references app.organizations (id),
  resource_type              text not null check (resource_type in ('household', 'interest_form', 'mosque_document', 'isp_document')),
  resource_id                uuid not null,
  purpose_code               text not null references privacy.processing_purposes (purpose_code),
  allowed_fields             jsonb not null check (jsonb_typeof(allowed_fields) = 'array' and jsonb_array_length(allowed_fields) > 0),
  source_reference_type      text check (source_reference_type in ('service_job', 'privacy_case', 'approval_request')),
  source_reference_id        uuid,
  valid_from                 timestamptz not null default now(),
  valid_until                timestamptz not null,
  revoked_at                 timestamptz,
  revoked_by                 uuid references app.profiles (id),
  revoke_reason_code         text,
  approved_by                uuid references app.profiles (id),
  consent_record_id          uuid references privacy.consent_records (id),
  status                     text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  check (valid_until > valid_from),
  check ((status = 'revoked') = (revoked_at is not null)),
  check ((source_reference_type is null) = (source_reference_id is null))
);
select app.make_mutable('privacy.data_access_grants');
create index data_access_grants_recipient_idx on privacy.data_access_grants (recipient_organization_id, status, valid_until);
create index data_access_grants_resource_idx on privacy.data_access_grants (resource_type, resource_id, status);
create index data_access_grants_source_idx on privacy.data_access_grants (source_reference_type, source_reference_id);

-- Only revocation/expiry may change a grant.
create or replace function privacy.check_grant_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'active' then
    raise exception 'INVALID_STATE_TRANSITION: grant already %', old.status using errcode = '55000';
  end if;
  if (to_jsonb(new) - 'status' - 'revoked_at' - 'revoked_by' - 'revoke_reason_code' - 'updated_at')
     is distinct from
     (to_jsonb(old) - 'status' - 'revoked_at' - 'revoked_by' - 'revoke_reason_code' - 'updated_at') then
    raise exception 'IMMUTABLE_GRANT: revoke and issue a new grant instead' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_grant_update
  before update on privacy.data_access_grants
  for each row execute function privacy.check_grant_update();

-- Append-only access log. Field names only, never values.
create table privacy.data_access_events (
  id                         uuid primary key default gen_random_uuid(),
  actor_profile_id           uuid references app.profiles (id),
  recipient_organization_id  uuid references app.organizations (id),
  resource_type              text not null,
  resource_id                uuid not null,
  action                     text not null check (action in ('view', 'download', 'export', 'update', 'reveal')),
  fields_accessed            text[] not null default '{}',
  purpose_code               text,
  grant_id                   uuid references privacy.data_access_grants (id),
  request_id                 text,
  occurred_at                timestamptz not null default now(),
  outcome                    text not null check (outcome in ('allowed', 'denied'))
);
select app.make_append_only('privacy.data_access_events');
create index data_access_events_recipient_idx on privacy.data_access_events (recipient_organization_id, occurred_at desc);
create index data_access_events_resource_idx on privacy.data_access_events (resource_type, resource_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- privacy.data_subject_requests
-- ---------------------------------------------------------------------------
create table privacy.data_subject_requests (
  id                    uuid primary key default gen_random_uuid(),
  requestor_profile_id  uuid references app.profiles (id),
  household_id          uuid references household.households (id),
  request_type          text not null check (request_type in (
                          'access', 'correction', 'deletion', 'objection', 'withdrawal', 'complaint')),
  verification_status   text not null default 'pending' check (verification_status in ('pending', 'verified', 'failed')),
  status                text not null default 'received' check (status in (
                          'received', 'in_review', 'awaiting_requestor', 'resolved', 'rejected', 'cancelled')),
  received_at           timestamptz not null default now(),
  due_at                timestamptz not null,
  resolved_at           timestamptz,
  resolution_code       text,
  assigned_to           uuid references app.profiles (id),
  details_redacted      text check (details_redacted is null or char_length(details_redacted) <= 4000),
  audit_reference       uuid,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (requestor_profile_id is not null or household_id is not null),
  check (due_at > received_at),
  check ((status in ('resolved', 'rejected')) = (resolved_at is not null and resolution_code is not null))
);
select app.make_mutable('privacy.data_subject_requests');
create index data_subject_requests_status_idx on privacy.data_subject_requests (status, due_at);
create index data_subject_requests_requestor_idx on privacy.data_subject_requests (requestor_profile_id);

create or replace function privacy.after_dsr_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform integration.enqueue('data_subject_request', new.id, 'privacy.request.created',
                              jsonb_build_object('request_id', new.id, 'request_type', new.request_type));
  return null;
end
$$;
create trigger after_dsr_insert
  after insert on privacy.data_subject_requests
  for each row execute function privacy.after_dsr_insert();

-- ---------------------------------------------------------------------------
-- household.submit_interest: the public submission command
-- (API_CONTRACTS §3.1, SYSTEM_ARCHITECTURE §7.2). FastAPI performs rate
-- limiting, anti-bot checks, phone normalization, encryption and HMAC, then
-- calls this function once per request. Everything below commits atomically.
-- ---------------------------------------------------------------------------
create or replace function household.submit_interest(
  p_campaign_id               uuid,
  p_public_reference_sha256   text,
  p_deduplication_key         text,
  p_key_version               smallint,
  p_name_ciphertext           bytea,
  p_phone_ciphertext          bytea,
  p_phone_hmac                text,
  p_preferred_contact_channel text,
  p_province_code             text,
  p_city_code                 text,
  p_district_code             text,
  p_village_code              text,
  p_postal_code               text,
  p_address_line_ciphertext   bytea,
  p_latitude                  numeric,
  p_longitude                 numeric,
  p_location_precision        text,
  p_connectivity_need         text,
  p_notice_id                 uuid,
  p_consents                  jsonb,
  p_capture_channel           text,
  p_terms_acknowledged        boolean,
  p_preferred_isp_id          uuid default null,
  p_preferred_package_id      uuid default null
)
returns table (interest_form_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor     uuid := app.current_profile_id();
  v_campaign  campaign.campaigns%rowtype;
  v_household uuid;
  v_address   uuid;
  v_form      uuid;
  v_purpose   record;
  v_key       text;
begin
  if p_terms_acknowledged is not true then
    raise exception 'TERMS_NOT_ACKNOWLEDGED' using errcode = '22023';
  end if;
  if p_phone_ciphertext is null or p_phone_hmac is null then
    raise exception 'VALIDATION_ERROR: phone is required' using errcode = '22023';
  end if;
  if p_consents is null or jsonb_typeof(p_consents) <> 'object' then
    raise exception 'VALIDATION_ERROR: consents must be an object' using errcode = '22023';
  end if;

  select * into v_campaign from campaign.campaigns where id = p_campaign_id;
  if not found or v_campaign.status not in ('published', 'collecting') then
    raise exception 'CAMPAIGN_NOT_ACCEPTING' using errcode = '55000';
  end if;
  if v_campaign.collection_deadline is not null and v_campaign.collection_deadline <= now() then
    raise exception 'CAMPAIGN_NOT_ACCEPTING' using errcode = '55000';
  end if;
  if not exists (select 1 from privacy.consent_notices n
                 where n.id = p_notice_id and n.effective_at <= now() and n.retired_at is null) then
    raise exception 'NOTICE_VERSION_INVALID' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_consents) loop
    if not exists (select 1 from privacy.processing_purposes pp where pp.purpose_code = v_key and pp.active) then
      raise exception 'VALIDATION_ERROR: unknown consent purpose %', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(p_consents -> v_key) <> 'boolean' then
      raise exception 'VALIDATION_ERROR: consent % must be boolean', v_key using errcode = '22023';
    end if;
  end loop;
  if not exists (select 1 from privacy.processing_purposes pp where pp.active and pp.required_for_interest) then
    raise exception 'PRIVACY_CONFIGURATION_MISSING' using errcode = '55000';
  end if;
  if exists (select 1 from privacy.processing_purposes pp
             where pp.active and pp.required_for_interest
               and coalesce((p_consents ->> pp.purpose_code)::boolean, false) is not true) then
    raise exception 'CONSENT_REQUIRED' using errcode = '22023';
  end if;

  if exists (select 1 from household.interest_forms f
             where f.campaign_id = p_campaign_id and f.deduplication_key = p_deduplication_key
               and f.status not in ('withdrawn', 'invalid')) then
    raise exception 'DUPLICATE_INTEREST' using errcode = '23505';
  end if;

  -- An authenticated subject reuses their household; otherwise a new one.
  if v_actor is not null then
    select h.id into v_household from household.households h
    where h.primary_profile_id = v_actor and h.anonymized_at is null
    order by h.created_at limit 1;
  end if;

  -- Eligibility is checked against the address the household is stored with.
  if v_household is not null then
    if not exists (select 1 from household.households h join app.addresses a on a.id = h.address_id
                   where h.id = v_household
                     and campaign.address_is_eligible(p_campaign_id, a.province_code, a.city_code,
                                                      a.district_code, a.village_code)) then
      raise exception 'LOCATION_NOT_ELIGIBLE' using errcode = '55000';
    end if;
  elsif not campaign.address_is_eligible(p_campaign_id, p_province_code, p_city_code, p_district_code, p_village_code) then
    raise exception 'LOCATION_NOT_ELIGIBLE' using errcode = '55000';
  end if;

  if v_household is null then
    insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, postal_code,
                               address_line_ciphertext, key_version, latitude, longitude, location_precision,
                               created_by)
    values ('household', p_province_code, p_city_code, p_district_code, p_village_code, p_postal_code,
            p_address_line_ciphertext, case when p_address_line_ciphertext is not null then p_key_version end,
            p_latitude, p_longitude, case when p_latitude is not null then p_location_precision end, v_actor)
    returning id into v_address;

    insert into household.households (primary_profile_id, address_id)
    values (v_actor, v_address)
    returning id into v_household;

    insert into household.household_contacts (household_id, name_ciphertext, phone_ciphertext, phone_hmac,
                                              key_version, preferred_contact_channel)
    values (v_household, p_name_ciphertext, p_phone_ciphertext, p_phone_hmac, p_key_version,
            p_preferred_contact_channel);
  end if;

  insert into household.interest_forms (campaign_id, household_id, submitted_by_profile_id, public_reference_sha256,
                                        preferred_package_id, preferred_isp_id, connectivity_need,
                                        deduplication_key, campaign_terms_acknowledged_at, capture_channel)
  values (p_campaign_id, v_household, v_actor, p_public_reference_sha256, p_preferred_package_id,
          p_preferred_isp_id, p_connectivity_need, p_deduplication_key, now(), p_capture_channel)
  returning id into v_form;

  for v_purpose in
    select pp.id, pp.purpose_code from privacy.processing_purposes pp
    where pp.active and (p_consents ->> pp.purpose_code)::boolean is true
  loop
    insert into privacy.consent_records (profile_id, household_id, interest_form_id, purpose_id, notice_id,
                                         consent_status, capture_channel)
    values (v_actor, v_household, v_form, v_purpose.id, p_notice_id, 'granted', p_capture_channel);
  end loop;

  perform audit.record('household_interest.submit', 'interest_form', v_form, 'success', null,
                       jsonb_build_object('campaign_id', p_campaign_id));

  return query select v_form, 'submitted'::text;
end
$$;

revoke all on function household.submit_interest(uuid, text, text, smallint, bytea, bytea, text, text, text, text,
  text, text, text, bytea, numeric, numeric, text, text, uuid, jsonb, text, boolean, uuid, uuid) from public;
grant execute on function household.submit_interest(uuid, text, text, smallint, bytea, bytea, text, text, text, text,
  text, text, text, bytea, numeric, numeric, text, text, uuid, jsonb, text, boolean, uuid, uuid) to api_runtime;

-- Receipt lookup by the hash of the opaque public reference
-- (GET /public/household-interests/{public_reference}). Status only.
create or replace function household.interest_receipt(p_public_reference_sha256 text)
returns table (status text, submitted_at timestamptz, campaign_slug text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.status, f.submitted_at, c.slug
  from household.interest_forms f
  join campaign.campaigns c on c.id = f.campaign_id
  where f.public_reference_sha256 = p_public_reference_sha256
$$;
revoke all on function household.interest_receipt(text) from public;
grant execute on function household.interest_receipt(text) to api_runtime;
