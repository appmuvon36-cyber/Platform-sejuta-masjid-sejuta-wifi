-- 0016_region_code_import
-- Repeatable import of the official Kemendagri administrative codes, import
-- provenance, and server-side region code validation.
-- Source: DATABASE_SCHEMA_v1.1 §7.2; AGENTS.md §2 (official reference data
--         imported from the official source with attribution and a
--         repeatable script); ADR 0002.
--
-- The geography rows are not part of this migration. They are loaded by
-- infra/supabase/scripts/import_region_codes.py, which pins the source file
-- by commit and SHA-256 and calls app.import_region_codes().

-- ---------------------------------------------------------------------------
-- app.region_code_imports: append-only provenance of every import.
-- ---------------------------------------------------------------------------
create table app.region_code_imports (
  id              uuid primary key default gen_random_uuid(),
  source          text not null check (char_length(source) between 10 and 300),
  source_version  text not null check (char_length(source_version) between 3 and 80),
  source_url      text not null check (source_url ~ '^https://[A-Za-z0-9./_%-]+$'),
  content_sha256  text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  province_count  integer not null check (province_count > 0),
  city_count      integer not null check (city_count > 0),
  district_count  integer not null check (district_count > 0),
  village_count   integer not null check (village_count > 0),
  removed_count   integer not null default 0 check (removed_count >= 0),
  imported_by     text not null default current_user,
  imported_at     timestamptz not null default now()
);
select app.make_append_only('app.region_code_imports');
alter table app.region_code_imports enable row level security;
-- Attribution of public reference data, shown next to region pickers.
grant select on app.region_code_imports to api_runtime;
create policy region_code_imports_select on app.region_code_imports for select to api_runtime using (true);

-- ---------------------------------------------------------------------------
-- app.import_region_codes: parses the published dump (rows of the form
-- ('11.01.01.2001','Name')), verifies its checksum, upserts all four levels
-- and removes codes that the source no longer contains. A removed code that
-- is still referenced fails the whole import (foreign keys), so the import
-- never silently orphans addresses. Owner-only.
-- ---------------------------------------------------------------------------
create or replace function app.import_region_codes(p_dump text, p_source text, p_source_version text,
                                                   p_source_url text, p_expected_sha256 text)
returns app.region_code_imports
language plpgsql
set search_path = ''
as $$
declare
  v_sha     text := encode(sha256(convert_to(p_dump, 'UTF8')), 'hex');
  v_removed integer := 0;
  v_n       integer;
  v_row     app.region_code_imports;
begin
  if v_sha <> lower(p_expected_sha256) then
    raise exception 'REGION_SOURCE_CHECKSUM_MISMATCH: expected %, got %', lower(p_expected_sha256), v_sha
      using errcode = '22023';
  end if;

  drop table if exists pg_temp.region_src;
  create temporary table region_src (code text primary key, name text not null) on commit drop;
  insert into pg_temp.region_src (code, name)
  select r.m[1], btrim(replace(r.m[2], '''''', ''''))
  from regexp_matches(p_dump, '\(''([0-9.]+)'',''((?:[^'']|'''')*)''\)', 'g') as r(m);

  if exists (select 1 from pg_temp.region_src
             where code !~ '^[0-9]{2}(\.[0-9]{2}(\.[0-9]{2}(\.[0-9]{4})?)?)?$' or name = '') then
    raise exception 'REGION_SOURCE_INVALID: malformed code or empty name' using errcode = '22023';
  end if;

  insert into app.provinces (code, name, source, source_version)
  select code, name, p_source, p_source_version from pg_temp.region_src where length(code) = 2
  on conflict (code) do update set name = excluded.name, source = excluded.source,
                                   source_version = excluded.source_version
  where (app.provinces.name, app.provinces.source_version) is distinct from (excluded.name, excluded.source_version);

  insert into app.cities (code, province_code, name, source, source_version)
  select code, left(code, 2), name, p_source, p_source_version from pg_temp.region_src where length(code) = 5
  on conflict (code) do update set name = excluded.name, source = excluded.source,
                                   source_version = excluded.source_version
  where (app.cities.name, app.cities.source_version) is distinct from (excluded.name, excluded.source_version);

  insert into app.districts (code, city_code, name, source, source_version)
  select code, left(code, 5), name, p_source, p_source_version from pg_temp.region_src where length(code) = 8
  on conflict (code) do update set name = excluded.name, source = excluded.source,
                                   source_version = excluded.source_version
  where (app.districts.name, app.districts.source_version) is distinct from (excluded.name, excluded.source_version);

  insert into app.villages (code, district_code, name, source, source_version)
  select code, left(code, 8), name, p_source, p_source_version from pg_temp.region_src where length(code) = 13
  on conflict (code) do update set name = excluded.name, source = excluded.source,
                                   source_version = excluded.source_version
  where (app.villages.name, app.villages.source_version) is distinct from (excluded.name, excluded.source_version);

  delete from app.villages v where not exists (select 1 from pg_temp.region_src s where s.code = v.code);
  get diagnostics v_n = row_count; v_removed := v_removed + v_n;
  delete from app.districts d where not exists (select 1 from pg_temp.region_src s where s.code = d.code);
  get diagnostics v_n = row_count; v_removed := v_removed + v_n;
  delete from app.cities c where not exists (select 1 from pg_temp.region_src s where s.code = c.code);
  get diagnostics v_n = row_count; v_removed := v_removed + v_n;
  delete from app.provinces p where not exists (select 1 from pg_temp.region_src s where s.code = p.code);
  get diagnostics v_n = row_count; v_removed := v_removed + v_n;

  insert into app.region_code_imports (source, source_version, source_url, content_sha256, province_count,
                                       city_count, district_count, village_count, removed_count)
  select p_source, p_source_version, p_source_url, v_sha,
         count(*) filter (where length(code) = 2), count(*) filter (where length(code) = 5),
         count(*) filter (where length(code) = 8), count(*) filter (where length(code) = 13), v_removed
  from pg_temp.region_src
  returning * into v_row;
  return v_row;
end
$$;
revoke all on function app.import_region_codes(text, text, text, text, text) from public;

-- ---------------------------------------------------------------------------
-- app.validate_region_codes: every supplied code must exist in the imported
-- reference and belong to its parent. Raises REGION_CODE_REQUIRED or
-- REGION_CODE_INVALID (22023) so the API can return a field error.
-- ---------------------------------------------------------------------------
create or replace function app.validate_region_codes(p_province text, p_city text, p_district text,
                                                     p_village text, p_require_village boolean)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_require_village and (p_province is null or p_city is null or p_district is null or p_village is null) then
    raise exception 'REGION_CODE_REQUIRED: province, city, district and village codes are required'
      using errcode = '22023';
  end if;
  if p_province is not null and not exists (select 1 from app.provinces where code = p_province) then
    raise exception 'REGION_CODE_INVALID: province %', p_province using errcode = '22023';
  end if;
  if p_city is not null and not exists (select 1 from app.cities where code = p_city and province_code = p_province) then
    raise exception 'REGION_CODE_INVALID: city %', p_city using errcode = '22023';
  end if;
  if p_district is not null and not exists (select 1 from app.districts where code = p_district and city_code = p_city) then
    raise exception 'REGION_CODE_INVALID: district %', p_district using errcode = '22023';
  end if;
  if p_village is not null and not exists (select 1 from app.villages where code = p_village and district_code = p_district) then
    raise exception 'REGION_CODE_INVALID: village %', p_village using errcode = '22023';
  end if;
end
$$;
revoke all on function app.validate_region_codes(text, text, text, text, boolean) from public;
grant execute on function app.validate_region_codes(text, text, text, text, boolean) to api_runtime;

-- Every address is checked; household addresses need the full chain down to
-- the village because campaign eligibility and ISP coverage use it.
create or replace function app.check_address_region()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform app.validate_region_codes(new.province_code, new.city_code, new.district_code, new.village_code,
                                    new.subject_type = 'household');
  return new;
end
$$;
create trigger check_address_region
  before insert or update of province_code, city_code, district_code, village_code, subject_type on app.addresses
  for each row execute function app.check_address_region();
