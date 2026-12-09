-- Households anywhere in Indonesia may support any open campaign (owner
-- decision 2026-12-09): campaigns no longer carry eligibility areas, and the
-- interest form no longer checks the household address against the campaign.
-- The mosque's location still places the campaign (region, ISP coverage).
-- Campaign photos are the mosque's gallery photos (content.gallery_items), so
-- the never-used campaign.campaign_media table is dropped as well.
-- The public campaign projection gains the description, which the campaign
-- form already collects and the public campaign page now shows.

-- 1. Interest submission without the area check (body otherwise unchanged
--    from 20261205002200_household_operator).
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

  if v_household is null then
    perform app.validate_region_codes(p_province_code, p_city_code, p_district_code, p_village_code, true);
    if p_coordinates_ciphertext is null or p_location_precision not in ('exact', 'approximate') then
      raise exception 'LOCATION_PIN_REQUIRED' using errcode = '22023';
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

-- 2. Publishing no longer requires eligibility areas.
create or replace function campaign.enforce_campaign_state()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_mosque_status text;
  v_mosque_region uuid;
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
      select m.verification_status, m.region_id into v_mosque_status, v_mosque_region
      from mosque.mosques m where m.id = new.mosque_id;
      if v_mosque_status <> 'verified' then
        raise exception 'MOSQUE_NOT_VERIFIED' using errcode = '55000';
      end if;
      if v_mosque_region is null then
        raise exception 'MOSQUE_REGION_REQUIRED' using errcode = '55000';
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

-- 3. Remove the area model and the unused campaign media table.
drop function campaign.address_is_eligible(uuid, text, text, text, text);
drop table campaign.campaign_eligibility_areas;
drop table campaign.campaign_media;

-- 4. Public projection: append the campaign description (approved public field).
create or replace view analytics.v_campaign_progress_public as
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
  r.code                   as region_code,
  r.name                   as region_name,
  a.province_code,
  a.city_code,
  c.description
from campaign.campaigns c
join mosque.mosques m on m.id = c.mosque_id and m.public_visibility and m.verification_status = 'verified'
left join app.regions r on r.id = m.region_id and r.status = 'published'
left join app.addresses a on a.id = m.address_id
where c.status in ('published', 'collecting', 'paused', 'target_reached', 'isp_validation',
                   'customer_confirmation', 'installation', 'activation_pending', 'active',
                   'renewal_review', 'renewed');
