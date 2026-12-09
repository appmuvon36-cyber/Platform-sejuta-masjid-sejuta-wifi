-- 0006_campaigns
-- Campaigns, eligibility areas, media, state machine and append-only history.
-- Source: DATABASE_SCHEMA_v1.1 §8; API_CONTRACTS_v1.1 §4; MASTER_PRD_v1.1
-- (default target 25 valid household interests; target reached != active).
--
-- Status list follows DATABASE_SCHEMA §8.1, plus 'paused' which
-- API_CONTRACTS §4 (POST /campaigns/{id}/pause) and Roadmap Phase 04 require.

create table campaign.campaigns (
  id                     uuid primary key default gen_random_uuid(),
  mosque_id              uuid not null references mosque.mosques (id) on delete restrict,
  slug                   text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140),
  title                  text not null check (char_length(title) between 5 and 160),
  summary                text not null check (char_length(summary) between 10 and 500),
  description            text check (description is null or char_length(description) <= 10000),
  target_interest_count  integer not null default 25 check (target_interest_count > 0 and target_interest_count <= 10000),
  status                 text not null default 'draft' check (status in (
                           'draft', 'under_review', 'changes_required', 'approved', 'published',
                           'collecting', 'paused', 'target_reached', 'isp_validation',
                           'customer_confirmation', 'installation', 'activation_pending', 'active',
                           'renewal_review', 'renewed', 'expired', 'cancelled', 'rejected')),
  submitted_at           timestamptz,
  approved_at            timestamptz,
  published_at           timestamptz,
  collection_deadline    timestamptz,
  target_reached_at      timestamptz,
  closed_at              timestamptz,
  -- Cache only, maintained transactionally from eligible interest forms
  -- (0007). Never the source of truth (DATABASE_SCHEMA §8.1).
  public_progress_count  integer not null default 0 check (public_progress_count >= 0),
  created_by             uuid references app.profiles (id),
  approved_by            uuid references app.profiles (id),
  updated_by             uuid references app.profiles (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  version                integer not null default 1,
  check (approved_by is null or approved_by is distinct from created_by),
  check (status not in ('approved', 'published', 'collecting', 'paused', 'target_reached') or approved_at is not null),
  check (published_at is null or approved_at is not null),
  check (target_reached_at is null or published_at is not null),
  check (collection_deadline is null or published_at is null or collection_deadline > published_at)
);
select app.make_mutable('campaign.campaigns');
create index campaigns_status_idx on campaign.campaigns (status, published_at, collection_deadline);
create index campaigns_mosque_idx on campaign.campaigns (mosque_id, status);
create index campaigns_created_by_idx on campaign.campaigns (created_by);

-- Areas whose households may submit interest for the campaign.
create table campaign.campaign_eligibility_areas (
  id             uuid primary key default gen_random_uuid(),
  campaign_id    uuid not null references campaign.campaigns (id) on delete cascade,
  province_code  text not null references app.provinces (code),
  city_code      text references app.cities (code),
  district_code  text references app.districts (code),
  village_code   text references app.villages (code),
  created_by     uuid references app.profiles (id),
  created_at     timestamptz not null default now(),
  check (city_code is null or left(city_code, 2) = province_code),
  check (district_code is null or (city_code is not null and left(district_code, 5) = city_code)),
  check (village_code is null or (district_code is not null and left(village_code, 8) = district_code))
);
create unique index campaign_eligibility_areas_uidx on campaign.campaign_eligibility_areas
  (campaign_id, province_code, coalesce(city_code, ''), coalesce(district_code, ''), coalesce(village_code, ''));
create trigger stamp_creator before insert on campaign.campaign_eligibility_areas
  for each row execute function app.stamp_creator();

-- True when the address codes fall inside one of the campaign's areas.
create or replace function campaign.address_is_eligible(
  p_campaign uuid, p_province text, p_city text, p_district text, p_village text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from campaign.campaign_eligibility_areas a
    where a.campaign_id = p_campaign
      and a.province_code = p_province
      and (a.city_code is null or a.city_code = p_city)
      and (a.district_code is null or a.district_code = p_district)
      and (a.village_code is null or a.village_code = p_village)
  )
$$;

create table campaign.campaign_media (
  id                   uuid primary key default gen_random_uuid(),
  campaign_id          uuid not null references campaign.campaigns (id) on delete cascade,
  storage_bucket       text not null check (storage_bucket ~ '^[a-z0-9-]{3,63}$'),
  storage_object_path  text not null check (storage_object_path !~ '(^/|\.\.|://)' and char_length(storage_object_path) <= 512),
  mime_type            text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes      bigint not null check (file_size_bytes between 1 and 10485760),
  checksum_sha256      text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  alt_text             text not null check (char_length(alt_text) between 3 and 250),
  display_order        smallint not null default 0 check (display_order between 0 and 100),
  visibility           text not null default 'private' check (visibility in ('private', 'public')),
  scan_status          text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected', 'failed')),
  moderation_status    text not null default 'pending' check (moderation_status in ('pending', 'approved', 'rejected')),
  moderated_by         uuid references app.profiles (id),
  moderated_at         timestamptz,
  created_by           uuid references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (storage_bucket, storage_object_path),
  check (visibility <> 'public' or (moderation_status = 'approved' and scan_status = 'clean')),
  check (moderation_status = 'pending' or (moderated_by is not null and moderated_at is not null))
);
select app.make_mutable('campaign.campaign_media');
create index campaign_media_campaign_idx on campaign.campaign_media (campaign_id, display_order);

-- Append-only transition history (DATABASE_SCHEMA §8.2). Written by trigger.
create table campaign.campaign_events (
  id                  uuid primary key default gen_random_uuid(),
  campaign_id         uuid not null references campaign.campaigns (id) on delete restrict,
  from_status         text,
  to_status           text not null,
  actor_profile_id    uuid references app.profiles (id),
  reason_code         text check (reason_code is null or char_length(reason_code) <= 64),
  notes_redacted      text check (notes_redacted is null or char_length(notes_redacted) <= 2000),
  evidence_reference  text check (evidence_reference is null or char_length(evidence_reference) <= 512),
  occurred_at         timestamptz not null default now(),
  request_id          text
);
select app.make_append_only('campaign.campaign_events');
create index campaign_events_campaign_idx on campaign.campaign_events (campaign_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- State machine (defense in depth; FastAPI service layer is primary).
-- The API passes an optional reason via set_config('app.reason_code', ..., true).
-- ---------------------------------------------------------------------------
create or replace function campaign.allowed_transition(p_from text, p_to text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from, p_to) in (
    ('draft', 'under_review'), ('draft', 'cancelled'),
    ('under_review', 'approved'), ('under_review', 'changes_required'), ('under_review', 'rejected'),
    ('changes_required', 'under_review'), ('changes_required', 'cancelled'),
    ('approved', 'published'), ('approved', 'cancelled'),
    ('published', 'collecting'), ('published', 'target_reached'), ('published', 'paused'), ('published', 'cancelled'),
    ('collecting', 'target_reached'), ('collecting', 'paused'), ('collecting', 'expired'), ('collecting', 'cancelled'),
    ('paused', 'collecting'), ('paused', 'cancelled'),
    ('target_reached', 'isp_validation'), ('target_reached', 'cancelled'),
    ('isp_validation', 'customer_confirmation'), ('isp_validation', 'installation'), ('isp_validation', 'cancelled'),
    ('customer_confirmation', 'installation'), ('customer_confirmation', 'cancelled'),
    ('installation', 'activation_pending'), ('installation', 'cancelled'),
    ('activation_pending', 'active'), ('activation_pending', 'installation'),
    ('active', 'renewal_review'), ('active', 'expired'),
    ('renewal_review', 'renewed'), ('renewal_review', 'expired'),
    ('renewed', 'renewal_review'), ('renewed', 'expired')
  )
$$;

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
      if not exists (select 1 from campaign.campaign_eligibility_areas a where a.campaign_id = new.id) then
        raise exception 'ELIGIBILITY_AREA_REQUIRED' using errcode = '55000';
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
create trigger enforce_campaign_state
  before insert or update on campaign.campaigns
  for each row execute function campaign.enforce_campaign_state();

create or replace function campaign.record_campaign_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into campaign.campaign_events (campaign_id, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, app.current_profile_id(),
          left(nullif(current_setting('app.reason_code', true), ''), 64), app.current_request_id());

  if new.status = 'published' then
    perform integration.enqueue('campaign', new.id, 'campaign.published',
                                jsonb_build_object('campaign_id', new.id, 'mosque_id', new.mosque_id));
  elsif new.status = 'target_reached' then
    perform integration.enqueue('campaign', new.id, 'campaign.target_reached',
                                jsonb_build_object('campaign_id', new.id, 'mosque_id', new.mosque_id,
                                                   'valid_count', new.public_progress_count));
  end if;
  return null;
end
$$;
create trigger record_campaign_event
  after insert or update of status on campaign.campaigns
  for each row execute function campaign.record_campaign_event();

-- Actor may read operational campaign data.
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
           or app.has_permission('campaign.read_scoped', m.region_id))
  )
$$;

revoke all on function campaign.address_is_eligible(uuid, text, text, text, text),
  campaign.can_read(uuid) from public;
grant execute on function campaign.address_is_eligible(uuid, text, text, text, text),
  campaign.can_read(uuid) to api_runtime;
