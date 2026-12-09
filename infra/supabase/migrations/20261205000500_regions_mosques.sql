-- 0005_regions_mosques
-- Administrative geography reference, operational regions, addresses and the
-- mosque domain.
-- Source: DATABASE_SCHEMA_v1.1 §6, §7; API_CONTRACTS_v1.1 §3, §4, §9 (regions).
--
-- The geography reference tables are created empty. They must be loaded from
-- the official Kemendagri administrative code dataset with source/version
-- metadata (DATABASE_SCHEMA §7.2). No administrative data is hardcoded here.

-- ---------------------------------------------------------------------------
-- Administrative geography reference (Kemendagri codes)
-- ---------------------------------------------------------------------------
create table app.provinces (
  code            text primary key check (code ~ '^[0-9]{2}$'),
  name            text not null,
  source          text not null,
  source_version  text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
select app.make_mutable('app.provinces');

create table app.cities (
  code            text primary key check (code ~ '^[0-9]{2}\.[0-9]{2}$'),
  province_code   text not null references app.provinces (code),
  name            text not null,
  source          text not null,
  source_version  text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (left(code, 2) = province_code)
);
select app.make_mutable('app.cities');
create index cities_province_idx on app.cities (province_code);

create table app.districts (
  code            text primary key check (code ~ '^[0-9]{2}\.[0-9]{2}\.[0-9]{2}$'),
  city_code       text not null references app.cities (code),
  name            text not null,
  source          text not null,
  source_version  text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (left(code, 5) = city_code)
);
select app.make_mutable('app.districts');
create index districts_city_idx on app.districts (city_code);

create table app.villages (
  code            text primary key check (code ~ '^[0-9]{2}\.[0-9]{2}\.[0-9]{2}\.[0-9]{4}$'),
  district_code   text not null references app.districts (code),
  name            text not null,
  source          text not null,
  source_version  text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (left(code, 8) = district_code)
);
select app.make_mutable('app.villages');
create index villages_district_idx on app.villages (district_code);

-- ---------------------------------------------------------------------------
-- Operational regions (platform-defined groupings of administrative areas)
-- ---------------------------------------------------------------------------
create table app.regions (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name          text not null check (char_length(name) between 2 and 120),
  status        text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at  timestamptz,
  created_by    uuid references app.profiles (id),
  updated_by    uuid references app.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
select app.make_mutable('app.regions');

create table app.region_areas (
  id             uuid primary key default gen_random_uuid(),
  region_id      uuid not null references app.regions (id) on delete cascade,
  province_code  text not null references app.provinces (code),
  city_code      text references app.cities (code),
  created_at     timestamptz not null default now(),
  check (city_code is null or left(city_code, 2) = province_code)
);
create unique index region_areas_uidx
  on app.region_areas (region_id, province_code, coalesce(city_code, ''));
create index region_areas_city_idx on app.region_areas (province_code, city_code);

alter table app.role_assignments
  add constraint role_assignments_region_fk foreign key (scope_id) references app.regions (id);

-- ---------------------------------------------------------------------------
-- app.addresses
-- Household address lines are stored only as application-encrypted
-- ciphertext (key held by FastAPI, versioned by key_version).
-- Organization (mosque/ISP) addresses are public-facing and stored in clear.
-- ---------------------------------------------------------------------------
create table app.addresses (
  id                       uuid primary key default gen_random_uuid(),
  subject_type             text not null check (subject_type in ('organization', 'household')),
  country_code             char(2) not null default 'ID' check (country_code ~ '^[A-Z]{2}$'),
  province_code            text references app.provinces (code),
  city_code                text references app.cities (code),
  district_code            text references app.districts (code),
  village_code             text references app.villages (code),
  postal_code              text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  address_line             text check (address_line is null or char_length(address_line) between 3 and 300),
  address_line_ciphertext  bytea,
  key_version              smallint check (key_version is null or key_version > 0),
  latitude                 numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  longitude                numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  location_precision       text check (location_precision in ('exact', 'approximate', 'area_only')),
  created_by               uuid references app.profiles (id),
  updated_by               uuid references app.profiles (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check ((latitude is null) or location_precision is not null),
  check ((address_line_ciphertext is null) = (key_version is null)),
  -- Household address text is never stored in clear.
  check (subject_type <> 'household' or address_line is null),
  check (subject_type <> 'organization' or address_line_ciphertext is null),
  check (city_code is null or (province_code is not null and left(city_code, 2) = province_code)),
  check (district_code is null or (city_code is not null and left(district_code, 5) = city_code)),
  check (village_code is null or (district_code is not null and left(village_code, 8) = district_code))
);
select app.make_mutable('app.addresses');
create index addresses_area_idx on app.addresses (province_code, city_code, district_code, village_code);

-- ---------------------------------------------------------------------------
-- mosque.mosques
-- ---------------------------------------------------------------------------
create table mosque.mosques (
  id                   uuid primary key default gen_random_uuid(),
  organization_id      uuid not null unique references app.organizations (id) on delete restrict,
  region_id            uuid references app.regions (id),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  name                 text not null check (char_length(name) between 3 and 200),
  description          text check (description is null or char_length(description) <= 5000),
  address_id           uuid references app.addresses (id),
  mosque_type          text check (mosque_type is null or mosque_type in (
                         -- Kemenag mosque/musala typology
                         'masjid_negara', 'masjid_nasional', 'masjid_raya', 'masjid_agung', 'masjid_besar',
                         'masjid_jami', 'masjid_bersejarah', 'masjid_tempat_publik', 'musala')),
  capacity_estimate    integer check (capacity_estimate is null or capacity_estimate > 0),
  verification_status  text not null default 'draft'
                       check (verification_status in ('draft', 'submitted', 'under_review', 'verified', 'rejected', 'suspended')),
  verification_note    text,
  public_visibility    boolean not null default false,
  submitted_at         timestamptz,
  verified_at          timestamptz,
  verified_by          uuid references app.profiles (id),
  created_by           uuid references app.profiles (id),
  updated_by           uuid references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  version              integer not null default 1,
  check (verification_status <> 'verified' or (verified_at is not null and verified_by is not null)),
  -- Only verified mosques may be publicly visible.
  check (not public_visibility or verification_status = 'verified'),
  check (verified_by is null or verified_by is distinct from created_by)
);
select app.make_mutable('mosque.mosques');
create index mosques_region_status_idx on mosque.mosques (region_id, verification_status);
create index mosques_public_idx on mosque.mosques (public_visibility) where public_visibility;
create index mosques_address_idx on mosque.mosques (address_id);

-- The mosque's organization must be of type mosque.
create or replace function mosque.check_mosque_org()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from app.organizations o
                 where o.id = new.organization_id and o.organization_type = 'mosque') then
    raise exception 'VALIDATION_ERROR: organization is not a mosque organization' using errcode = '23514';
  end if;
  if new.address_id is not null and not exists (
       select 1 from app.addresses a where a.id = new.address_id and a.subject_type = 'organization') then
    raise exception 'VALIDATION_ERROR: mosque address must be an organization address' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger check_mosque_org
  before insert or update of organization_id, address_id on mosque.mosques
  for each row execute function mosque.check_mosque_org();

-- ---------------------------------------------------------------------------
-- mosque.mosque_members: pengurus (management) roster and responsibilities.
-- Authorization is NOT derived from this table; it comes from
-- app.organization_members. profile_id is set when the person has an account.
-- ---------------------------------------------------------------------------
create table mosque.mosque_members (
  id              uuid primary key default gen_random_uuid(),
  mosque_id       uuid not null references mosque.mosques (id) on delete cascade,
  profile_id      uuid references app.profiles (id),
  full_name       text not null check (char_length(full_name) between 2 and 120),
  position_title  text not null check (char_length(position_title) between 2 and 80),
  public_visible  boolean not null default false,
  status          text not null default 'active' check (status in ('active', 'inactive')),
  valid_from      date not null default current_date,
  valid_until     date,
  created_by      uuid references app.profiles (id),
  updated_by      uuid references app.profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (valid_until is null or valid_until >= valid_from)
);
select app.make_mutable('mosque.mosque_members');
create index mosque_members_mosque_idx on mosque.mosque_members (mosque_id, status);
create index mosque_members_profile_idx on mosque.mosque_members (profile_id);

-- ---------------------------------------------------------------------------
-- mosque.mosque_documents: metadata only; bytes live in a private Storage
-- bucket. No public URLs are stored.
-- ---------------------------------------------------------------------------
create table mosque.mosque_documents (
  id                   uuid primary key default gen_random_uuid(),
  mosque_id            uuid not null references mosque.mosques (id) on delete restrict,
  document_type        text not null check (document_type in (
                         'registration_certificate', 'takmir_decree', 'land_certificate',
                         'domicile_letter', 'chairperson_identity', 'other')),
  storage_bucket       text not null check (storage_bucket ~ '^[a-z0-9-]{3,63}$'),
  storage_object_path  text not null check (storage_object_path !~ '(^/|\.\.|://)' and char_length(storage_object_path) <= 512),
  original_filename    text not null check (char_length(original_filename) between 1 and 255),
  mime_type            text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes      bigint not null check (file_size_bytes between 1 and 20971520),
  checksum_sha256      text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  scan_status          text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected', 'failed')),
  review_status        text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  review_note          text,
  reviewed_by          uuid references app.profiles (id),
  reviewed_at          timestamptz,
  retention_class      text not null default 'organization_verification',
  uploaded_by          uuid not null references app.profiles (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (storage_bucket, storage_object_path),
  check (review_status = 'pending' or (reviewed_by is not null and reviewed_at is not null)),
  check (review_status <> 'approved' or scan_status = 'clean'),
  check (reviewed_by is null or reviewed_by <> uploaded_by)
);
select app.make_mutable('mosque.mosque_documents');
create index mosque_documents_mosque_idx on mosque.mosque_documents (mosque_id, review_status);

-- Region a mosque belongs to, used by RLS region scoping.
create or replace function mosque.region_of(p_mosque uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select region_id from mosque.mosques where id = p_mosque
$$;

-- Actor may read operational mosque data: member of its organization, or a
-- platform permission in the mosque's region.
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
           or app.has_permission('mosque.read_scoped', m.region_id))
  )
$$;

revoke all on function mosque.region_of(uuid), mosque.can_read(uuid) from public;
grant execute on function mosque.region_of(uuid), mosque.can_read(uuid) to api_runtime;
