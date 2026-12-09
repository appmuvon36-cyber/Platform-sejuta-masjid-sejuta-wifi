-- 0016b_interest_without_otp
-- Product decision by the owner (2026-12-05, ADR 0002):
--   * no OTP / phone verification anywhere; a phone number is digits only;
--   * the house location pin (picked on Google Maps) is required on the
--     household interest form and is stored encrypted like the address line;
--   * an interest that passes the server checks (campaign open, notice and
--     consents, region codes, eligibility, deduplication) is valid at once
--     and counts toward the target (MASTER_PRD §7.3 steps 6-7). Operators can
--     still mark it invalid, which removes it from the count.
-- Source: MASTER_PRD_v1.1 §6.4, §7.3; DATABASE_SCHEMA_v1.1 §9, §24.

-- ---------------------------------------------------------------------------
-- 1. Phone numbers: digits only, no verification state.
-- ---------------------------------------------------------------------------
alter table app.profiles drop column phone_verified_at;
alter table app.profiles rename column phone_e164 to phone_number;
alter table app.profiles drop constraint profiles_phone_e164_check;
alter table app.profiles add constraint profiles_phone_number_check
  check (phone_number is null or phone_number ~ '^[0-9]{8,15}$');

alter table household.household_contacts drop column phone_verified_at;

alter table household.households drop constraint households_verification_status_check;
alter table household.households add constraint households_verification_status_check
  check (verification_status in ('unverified', 'verified', 'rejected'));

alter table household.interest_forms drop column phone_verified_at;
alter table household.interest_forms drop constraint interest_forms_status_check;
alter table household.interest_forms add constraint interest_forms_status_check
  check (status in ('submitted', 'valid', 'invalid', 'withdrawn', 'referred', 'converted', 'closed'));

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
       ('submitted', 'valid'), ('submitted', 'invalid'), ('submitted', 'withdrawn'),
       ('valid', 'referred'), ('valid', 'invalid'), ('valid', 'withdrawn'), ('valid', 'closed'),
       ('referred', 'converted'), ('referred', 'withdrawn'), ('referred', 'closed'),
       ('converted', 'closed')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  case new.status
    when 'valid' then
      new.validated_at := now();
      new.validated_by := app.current_profile_id();
    when 'withdrawn' then new.withdrawn_at := now();
    else null;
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
  v_region uuid;
  v_own    boolean;
begin
  if not app.is_direct_api_statement() or new.status is not distinct from old.status then
    return new;
  end if;
  v_region := campaign.region_of(new.campaign_id);
  v_own := household.is_own_household(new.household_id) or new.submitted_by_profile_id = app.current_profile_id();
  case new.status
    when 'valid', 'invalid' then
      perform app.require_permission(app.has_permission('household_interest.verify', v_region), 'household_interest.verify');
    when 'withdrawn' then
      perform app.require_permission(v_own or app.has_permission('privacy.request.resolve'), 'interest withdrawal');
    when 'closed', 'converted' then
      perform app.require_permission(app.has_permission('service.manage') or app.has_permission('job.assignment.create'),
                                     'interest closure');
    else
      raise exception 'FORBIDDEN: % is set by the allocation workflow', new.status using errcode = '42501';
  end case;
  return new;
end
$$;

-- Without OTP there is no anonymous status update path.
drop policy interest_forms_update on household.interest_forms;
create policy interest_forms_update on household.interest_forms for update to api_runtime
  using (household.is_own_household(household_id) or submitted_by_profile_id = app.current_profile_id()
         or app.has_permission('household_interest.verify', campaign.region_of(campaign_id))
         or app.has_permission('privacy.request.resolve'))
  with check (true);

-- ---------------------------------------------------------------------------
-- 2. House location pin: application-encrypted for households.
-- ---------------------------------------------------------------------------
alter table app.addresses add column coordinates_ciphertext bytea;
alter table app.addresses drop constraint addresses_check2;
alter table app.addresses
  add constraint addresses_key_version_required
    check ((key_version is null) = (address_line_ciphertext is null and coordinates_ciphertext is null)),
  add constraint addresses_household_coordinates_encrypted
    check (subject_type <> 'household' or (latitude is null and longitude is null)),
  add constraint addresses_household_pin_required
    check (subject_type <> 'household' or coordinates_ciphertext is not null),
  add constraint addresses_organization_coordinates_clear
    check (subject_type <> 'organization' or coordinates_ciphertext is null),
  add constraint addresses_pin_precision
    check (coordinates_ciphertext is null or location_precision in ('exact', 'approximate'));
grant update (coordinates_ciphertext) on app.addresses to api_runtime;

-- ---------------------------------------------------------------------------
-- 3. household.submit_interest v2: digits-only phone (normalized and
-- encrypted by FastAPI), required encrypted pin, region code validation and
-- server validation in the same transaction.
-- ---------------------------------------------------------------------------
drop function household.submit_interest(uuid, text, text, smallint, bytea, bytea, text, text, text, text,
  text, text, text, bytea, numeric, numeric, text, text, uuid, jsonb, text, boolean, uuid, uuid);

create function household.submit_interest(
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
  p_coordinates_ciphertext    bytea,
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
  v_reason    text := current_setting('app.reason_code', true);
begin
  if p_terms_acknowledged is not true then
    raise exception 'TERMS_NOT_ACKNOWLEDGED' using errcode = '22023';
  end if;
  if p_name_ciphertext is null or p_phone_ciphertext is null or p_phone_hmac is null then
    raise exception 'VALIDATION_ERROR: name and phone are required' using errcode = '22023';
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

  if v_household is not null then
    -- Eligibility is checked against the address the household is stored with.
    if not exists (select 1 from household.households h join app.addresses a on a.id = h.address_id
                   where h.id = v_household
                     and campaign.address_is_eligible(p_campaign_id, a.province_code, a.city_code,
                                                      a.district_code, a.village_code)) then
      raise exception 'LOCATION_NOT_ELIGIBLE' using errcode = '55000';
    end if;
  else
    perform app.validate_region_codes(p_province_code, p_city_code, p_district_code, p_village_code, true);
    if p_coordinates_ciphertext is null or p_location_precision not in ('exact', 'approximate') then
      raise exception 'LOCATION_PIN_REQUIRED' using errcode = '22023';
    end if;
    if not campaign.address_is_eligible(p_campaign_id, p_province_code, p_city_code, p_district_code, p_village_code) then
      raise exception 'LOCATION_NOT_ELIGIBLE' using errcode = '55000';
    end if;

    insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, postal_code,
                               address_line_ciphertext, coordinates_ciphertext, key_version, location_precision,
                               created_by)
    values ('household', p_province_code, p_city_code, p_district_code, p_village_code, p_postal_code,
            p_address_line_ciphertext, p_coordinates_ciphertext, p_key_version, p_location_precision, v_actor)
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

  -- All server checks passed: the interest is valid and counts now.
  perform set_config('app.reason_code', 'SERVER_VALIDATED', true);
  update household.interest_forms set status = 'valid' where id = v_form;
  perform set_config('app.reason_code', coalesce(v_reason, ''), true);

  perform audit.record('household_interest.submit', 'interest_form', v_form, 'success', null,
                       jsonb_build_object('campaign_id', p_campaign_id));

  return query select v_form, 'valid'::text;
end
$$;

revoke all on function household.submit_interest(uuid, text, text, smallint, bytea, bytea, text, text, text, text,
  text, text, text, bytea, bytea, text, text, uuid, jsonb, text, boolean, uuid, uuid) from public;
grant execute on function household.submit_interest(uuid, text, text, smallint, bytea, bytea, text, text, text, text,
  text, text, text, bytea, bytea, text, text, uuid, jsonb, text, boolean, uuid, uuid) to api_runtime;
