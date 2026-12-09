-- Program internet packages a household picks on the interest form.
-- Source: owner decision (Farhan, 2026-12-09), ADR 0006. The households pay
-- outside the platform (no payments on the platform, ADR 0003); the chosen
-- package tells the platform team what to offer when they contact the
-- household. Packages are program-level, not tied to one ISP, and household
-- data still never goes to an ISP or vendor.
--
-- * household.program_packages: governance catalogue, seeded with the owner's
--   four packages. A package is retired by setting active = false, never deleted
--   while interests point to it.
-- * household.interest_forms.program_package_id: the package chosen.
-- * household.submit_interest_with_package: validates the package and calls
--   household.submit_interest in the same transaction.
-- Rerunnable.

create table if not exists household.program_packages (
  id                  uuid primary key default gen_random_uuid(),
  package_code        text not null unique check (package_code ~ '^[A-Z0-9][A-Z0-9_-]{1,39}$'),
  name                text not null check (char_length(name) between 2 and 120),
  download_speed_mbps integer not null check (download_speed_mbps between 1 and 100000),
  monthly_price       numeric(18, 2) not null check (monthly_price >= 0),
  currency            char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  sort_order          smallint not null default 0,
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'household.program_packages'::regclass
                 and tgname = 'touch_row') then
    perform app.make_mutable('household.program_packages');
  end if;
end
$$;

insert into household.program_packages (package_code, name, download_speed_mbps, monthly_price, sort_order)
values ('HOME-100', 'Internet Rumah 100 Mbps', 100, 219000, 10),
       ('HOME-250', 'Internet Rumah 250 Mbps', 250, 229000, 20),
       ('HOME-300', 'Internet Rumah 300 Mbps', 300, 239000, 30),
       ('HOME-400', 'Internet Rumah 400 Mbps', 400, 299000, 40)
on conflict (package_code) do nothing;

alter table household.program_packages enable row level security;
grant select on household.program_packages to api_runtime;
drop policy if exists program_packages_select on household.program_packages;
create policy program_packages_select on household.program_packages for select to api_runtime using (true);

alter table household.interest_forms
  add column if not exists program_package_id uuid references household.program_packages (id) on delete restrict;
create index if not exists interest_forms_program_package_idx on household.interest_forms (program_package_id);

create or replace function household.submit_interest_with_package(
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
  p_program_package_code      text
)
returns table (interest_form_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_package uuid;
  v_form    uuid;
  v_status  text;
begin
  select pp.id into v_package from household.program_packages pp
   where pp.package_code = p_program_package_code and pp.active;
  if v_package is null then
    raise exception 'PACKAGE_NOT_AVAILABLE' using errcode = '22023';
  end if;

  select s.interest_form_id, s.status into v_form, v_status
    from household.submit_interest(
      p_campaign_id, p_public_reference_sha256, p_deduplication_key, p_key_version,
      p_name_ciphertext, p_phone_ciphertext, p_phone_hmac, p_preferred_contact_channel,
      p_province_code, p_city_code, p_district_code, p_village_code, p_postal_code,
      p_address_line_ciphertext, p_coordinates_ciphertext, p_location_precision,
      p_connectivity_need, p_notice_id, p_consents, p_capture_channel, p_terms_acknowledged) s;

  update household.interest_forms set program_package_id = v_package where id = v_form;

  interest_form_id := v_form;
  status := v_status;
  return next;
end
$$;

revoke all on function household.submit_interest_with_package(uuid, text, text, smallint, bytea, bytea, text, text,
  text, text, text, text, text, bytea, bytea, text, text, uuid, jsonb, text, boolean, text) from public;
grant execute on function household.submit_interest_with_package(uuid, text, text, smallint, bytea, bytea, text, text,
  text, text, text, text, text, bytea, bytea, text, text, uuid, jsonb, text, boolean, text) to api_runtime;
