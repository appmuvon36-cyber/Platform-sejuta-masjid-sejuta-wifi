-- 0022_household_operator
-- Platform-team management of household interest (Super Admin master data):
-- role household_operator with permission household_interest.contact to read
-- and correct household contact and address data, assisted capture through
-- household.submit_interest, and deletion as anonymization.
-- Source: product owner decision (Farhan, 2026-12-05: master data with
--         selection, CRUD and a WhatsApp button on the phone column); ADR 0003.
--
-- Contact data stays application-encrypted: the API decrypts for display and
-- records every reveal (household.contact.read) in the audit log.

-- ---------------------------------------------------------------------------
-- 1. Permission and role. Governance configuration, not seed data.
-- ---------------------------------------------------------------------------
insert into app.permissions (key, description) values
  ('household_interest.contact', 'Read, correct and anonymize household contact data for platform follow-up');

insert into app.roles (key, name, description, scope_type, requires_mfa) values
  ('household_operator', 'Household operator',
   'Follow up household interest for the official platform team: contact data, assisted capture, anonymization.',
   'platform', true);

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id from app.roles r, app.permissions p
where r.key = 'household_operator'
  and p.key in ('household_interest.contact', 'household_interest.read_scoped', 'household_interest.verify',
                'household_interest.aggregate.read');

-- ---------------------------------------------------------------------------
-- 2. Anonymized household addresses keep only their region codes.
-- ---------------------------------------------------------------------------
alter table app.addresses add column anonymized_at timestamptz;
alter table app.addresses drop constraint addresses_household_pin_required;
alter table app.addresses add constraint addresses_household_pin_required
  check (subject_type <> 'household' or coordinates_ciphertext is not null or anonymized_at is not null);
alter table app.addresses add constraint addresses_anonymized_cleared
  check (anonymized_at is null or (subject_type = 'household' and address_line_ciphertext is null
                                   and coordinates_ciphertext is null and postal_code is null));

-- ---------------------------------------------------------------------------
-- 3. Contact and address access for the platform team. Anonymized
--    households are read-only.
-- ---------------------------------------------------------------------------
drop policy household_contacts_select on household.household_contacts;
create policy household_contacts_select on household.household_contacts for select to api_runtime
  using (household.is_own_household(household_id) or app.has_permission('privacy.request.resolve')
         or app.has_permission('household_interest.contact'));

drop policy household_contacts_update on household.household_contacts;
create policy household_contacts_update on household.household_contacts for update to api_runtime
  using ((household.is_own_household(household_id) or app.has_permission('privacy.request.resolve')
          or app.has_permission('household_interest.contact'))
         and exists (select 1 from household.households h where h.id = household_id and h.anonymized_at is null))
  with check (household.is_own_household(household_id) or app.has_permission('privacy.request.resolve')
              or app.has_permission('household_interest.contact'));

drop policy addresses_update on app.addresses;
create policy addresses_update on app.addresses for update to api_runtime
  using (
    (subject_type = 'organization' and exists (
       select 1 from mosque.mosques m where m.address_id = addresses.id
       and (app.has_org_permission(m.organization_id, 'mosque.profile.update')
            or app.has_permission('mosque.update_scoped', m.region_id))))
    or (subject_type = 'household' and anonymized_at is null and exists (
       select 1 from household.households h where h.address_id = addresses.id
       and (household.is_own_household(h.id) or app.has_permission('privacy.request.resolve')
            or app.has_permission('household_interest.contact')))))
  with check (true);

-- Anonymization only through household.anonymize_household().
revoke update (anonymized_at) on household.households from api_runtime;

-- ---------------------------------------------------------------------------
-- 4. Assisted capture: same server checks as the public form.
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
  -- Assisted capture is the platform team entering an interest on a
  -- household's behalf; it never attaches the household to the operator.
  if p_capture_channel = 'assisted' then
    perform app.require_permission(app.has_permission('household_interest.contact'), 'household_interest.contact');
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
  if v_actor is not null and p_capture_channel <> 'assisted' then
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
    values (case when p_capture_channel = 'assisted' then null else v_actor end, v_address)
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
    values (case when p_capture_channel = 'assisted' then null else v_actor end, v_household, v_form, v_purpose.id,
            p_notice_id, 'granted', p_capture_channel);
  end loop;

  -- All server checks passed: the interest is valid and counts now.
  perform set_config('app.reason_code', 'SERVER_VALIDATED', true);
  update household.interest_forms set status = 'valid' where id = v_form;
  perform set_config('app.reason_code', coalesce(v_reason, ''), true);

  perform audit.record('household_interest.submit', 'interest_form', v_form, 'success', null,
                       jsonb_build_object('campaign_id', p_campaign_id, 'capture_channel', p_capture_channel));

  return query select v_form, 'valid'::text;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. Delete = anonymize: contact and exact location are erased, open
--    interests end, region codes remain for aggregate counts. Irreversible.
-- ---------------------------------------------------------------------------
create or replace function household.anonymize_household(p_household_id uuid, p_reason_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household household.households%rowtype;
  v_prev      text := current_setting('app.reason_code', true);
begin
  perform app.require_permission(app.has_permission('household_interest.contact')
                                 or app.has_permission('privacy.request.resolve'), 'household anonymization');
  if p_reason_code is null or p_reason_code !~ '^[A-Z][A-Z_]{2,63}$' then
    raise exception 'VALIDATION_ERROR: reason code must be an upper-case code' using errcode = '22023';
  end if;
  select * into v_household from household.households where id = p_household_id for update;
  if not found then
    raise exception 'NOT_FOUND: household' using errcode = 'P0002';
  end if;
  if v_household.anonymized_at is not null then
    raise exception 'INVALID_STATE_TRANSITION: household already anonymized' using errcode = '55000';
  end if;

  perform set_config('app.reason_code', p_reason_code, true);
  update household.interest_forms set status = 'withdrawn'
   where household_id = p_household_id and status in ('submitted', 'valid', 'contacted');
  update household.interest_forms set status = 'closed'
   where household_id = p_household_id and status = 'converted';
  perform set_config('app.reason_code', coalesce(v_prev, ''), true);

  update household.household_contacts
     set name_ciphertext = null, phone_ciphertext = null, phone_hmac = null, preferred_contact_channel = null
   where household_id = p_household_id;
  update app.addresses
     set address_line_ciphertext = null, coordinates_ciphertext = null, key_version = null, postal_code = null,
         location_precision = null, anonymized_at = now(), updated_by = app.current_profile_id()
   where id = v_household.address_id;
  update household.households set anonymized_at = now(), primary_profile_id = null where id = p_household_id;

  perform audit.record('household.anonymize', 'household', p_household_id, 'success', p_reason_code, '{}'::jsonb);
end
$$;
revoke all on function household.anonymize_household(uuid, text) from public;
grant execute on function household.anonymize_household(uuid, text) to api_runtime;
