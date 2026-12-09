-- P0 database test: workflows, invariants and RLS allow/deny under the real
-- runtime role (api_runtime), following RBAC_PERMISSION_MATRIX_v1.1 §10 and
-- DATABASE_SCHEMA_v1.1 §26.
--
-- Fixtures below exist only inside this disposable test database. They are
-- never loaded into a Supabase project. Run with infra/supabase/tests/run.sh.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

-- ---------------------------------------------------------------------------
-- Test helpers
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to api_runtime, worker_runtime;

create function tests.login(p_profile uuid, p_active_organization uuid default null)
returns void language plpgsql as $test$
declare
  v_session uuid := gen_random_uuid();
  v_active uuid := p_active_organization;
  v_candidates uuid[];
begin
  if p_profile is not null then
    if v_active is null then
      select array_agg(candidate.id order by candidate.id) into v_candidates
      from (
        select o.id
        from app.organization_members m
        join app.organizations o on o.id = m.organization_id
        join app.roles r on r.id = m.role_id
        where m.profile_id = p_profile and m.status = 'active'
          and o.organization_type = 'isp' and r.scope_type = 'isp'
          and o.status in ('pending', 'approved')
        order by o.id limit 2
      ) candidate;
      if coalesce(cardinality(v_candidates), 0) = 1 then
        v_active := v_candidates[1];
      end if;
    end if;
    insert into app.user_sessions (session_id, profile_id, active_organization_id)
    values (v_session, p_profile, v_active);
    perform set_config('request.jwt.claims',
      json_build_object('sub', p_profile, 'session_id', v_session)::text, false);
  else
    perform set_config('request.jwt.claims', '', false);
  end if;
  perform set_config('request.id', 'test-' || gen_random_uuid(), false);
  perform set_config('app.reason_code', '', false);
end $test$;

create function tests.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'ASSERTION FAILED: %', p_msg;
  end if;
  raise notice 'ok - %', p_msg;
end $$;

create function tests.fails(p_sql text, p_fragment text, p_msg text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_fragment in sqlerrm) = 0 then
      raise exception 'ASSERTION FAILED: % (expected "%", got "%")', p_msg, p_fragment, sqlerrm;
    end if;
    raise notice 'ok - % (%)', p_msg, p_fragment;
    return;
  end;
  raise exception 'ASSERTION FAILED: % (statement succeeded)', p_msg;
end $$;

create function tests.count(p_sql text) returns bigint language plpgsql as $$
declare v bigint;
begin
  execute 'select count(*) from (' || p_sql || ') q' into v;
  return v;
end $$;

grant execute on all functions in schema tests to api_runtime, worker_runtime;
create table tests.ids (k text primary key, v uuid not null);
grant select, insert, update on tests.ids to api_runtime;
create function tests.id(p_k text) returns uuid language sql stable as $$ select v from tests.ids where k = p_k $$;
create function tests.put(p_k text, p_v uuid) returns void language sql as $$
  insert into tests.ids values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;
grant execute on function tests.id(text), tests.put(text, uuid) to api_runtime;

-- ---------------------------------------------------------------------------
-- Fixture: users, platform role bootstrap, administrative codes
-- ---------------------------------------------------------------------------
insert into auth.users (id, email)
select ('00000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid, k || '@test.invalid'
from (values (1, 'u_mosque_a'), (2, 'u_mosque_b'), (3, 'campaign_op'), (4, 'alloc_op'), (5, 'partner_op'),
             (6, 'service_verifier'), (7, 'service_activator'), (8, 'privacy'), (9, 'identity'),
             (10, 'security'), (11, 'isp_a_admin'), (12, 'isp_a_op'), (13, 'isp_b_admin'), (14, 'isp_b_op'),
             (15, 'platform_admin'), (16, 'household_user'), (17, 'household_op'), (18, 'isp_probe_admin'), (19, 'isp_context_op')) v(n, k);

do $$
declare k text; n int := 0;
begin
  foreach k in array array['u_mosque_a', 'u_mosque_b', 'campaign_op', 'alloc_op', 'partner_op', 'service_verifier',
                           'service_activator', 'privacy', 'identity', 'security', 'isp_a_admin', 'isp_a_op',
                           'isp_b_admin', 'isp_b_op', 'platform_admin', 'household_user', 'household_op', 'isp_probe_admin', 'isp_context_op'] loop
    n := n + 1;
    perform tests.put(k, ('00000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid);
  end loop;
end $$;

select tests.ok((select count(*) from app.profiles) = 19, 'auth trigger provisions a profile per user');

insert into app.role_assignments (profile_id, role_id, scope_type, grant_channel, reason)
select tests.id(u), r.id, 'platform', 'bootstrap', 'test bootstrap'
from (values ('campaign_op', 'campaign_operator'), ('alloc_op', 'allocation_operator'),
             ('partner_op', 'partner_operator'), ('service_verifier', 'service_operator'),
             ('service_activator', 'service_operator'), ('privacy', 'privacy_officer'),
             ('identity', 'identity_admin'), ('security', 'security_admin'),
             ('platform_admin', 'platform_admin'), ('household_op', 'household_operator')) a(u, rk)
join app.roles r on r.key = a.rk;

-- Administrative codes go through the same importer as the official dataset.
create function tests.region_dump(p_rows text) returns text language sql immutable as $$
  select E'INSERT INTO wilayah (kode, nama)\r\nVALUES\r\n' || p_rows || ';' $$;
select tests.fails($$select app.import_region_codes(tests.region_dump('(''32'',''X'')'), 'test fixture source',
                     'test-1', 'https://example.invalid/w.sql', repeat('0', 64))$$,
                   'REGION_SOURCE_CHECKSUM_MISMATCH', 'region import verifies the source checksum');
select tests.ok((select village_count = 2 and district_count = 2 and removed_count = 0
                 from app.import_region_codes(d, 'test fixture source', 'test-1', 'https://example.invalid/w.sql',
                                              encode(sha256(convert_to(d, 'UTF8')), 'hex'))),
                'region import loads all four levels and records provenance')
from (select tests.region_dump(E'(''32'',''Test Province''),\r\n(''32.01'',''Test City''),\r\n'
       || E'(''32.01.01'',''Test District''),\r\n(''32.01.02'',''Other District''),\r\n'
       || E'(''32.01.01.2001'',''Test Village''),\r\n(''32.01.02.2001'',''Ba''''u Village'')') d) x;
select tests.ok((select name from app.villages where code = '32.01.02.2001') = 'Ba''u Village'
                and (select source_version from app.provinces where code = '32') = 'test-1',
                'region import unescapes names and stamps the source version');

-- ---------------------------------------------------------------------------
-- Supabase client roles have no access
-- ---------------------------------------------------------------------------
select tests.ok(not has_table_privilege('anon', 'app.profiles', 'select')
                and not has_table_privilege('authenticated', 'household.household_contacts', 'select')
                and not has_schema_privilege('anon', 'household', 'usage'),
                'anon/authenticated cannot reach business schemas');

-- ---------------------------------------------------------------------------
-- Region (platform admin)
-- ---------------------------------------------------------------------------
select tests.login(tests.id('platform_admin'));
set role api_runtime;
with x as (
  insert into app.regions (code, name, status, published_at) values ('test-region', 'Test Region', 'published', now())
  returning id)
select tests.put('region', id) from x;
insert into app.region_areas (region_id, province_code, city_code) values (tests.id('region'), '32', '32.01');
reset role;

-- ---------------------------------------------------------------------------
-- Mosque registration and verification
-- ---------------------------------------------------------------------------
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.put('org_a', app.register_organization('mosque', 'Yayasan Masjid A', 'Masjid A'));
with x as (
  insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, address_line,
                             latitude, longitude, location_precision, created_by)
  values ('organization', '32', '32.01', '32.01.01', '32.01.01.2001', 'Jl. Uji 1', -6.5, 106.8, 'exact',
          tests.id('u_mosque_a'))
  returning id)
select tests.put('addr_a', id) from x;
with x as (
  insert into mosque.mosques (organization_id, slug, name, address_id)
  values (tests.id('org_a'), 'masjid-a', 'Masjid A', tests.id('addr_a'))
  returning id)
select tests.put('mosque_a', id) from x;
select tests.fails($$update mosque.mosques set verification_status = 'verified' where id = tests.id('mosque_a')$$,
                   'INVALID_STATE_TRANSITION', 'mosque cannot jump draft -> verified');
update mosque.mosques set verification_status = 'submitted' where id = tests.id('mosque_a');
reset role;

select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
select tests.put('org_b', app.register_organization('mosque', 'Yayasan Masjid B', 'Masjid B'));
select tests.ok(tests.count('select 1 from mosque.mosques where id = tests.id(''mosque_a'')') = 0,
                'Mosque B cannot read unpublished Mosque A');
select tests.ok(tests.count('select 1 from app.organizations where id = tests.id(''org_a'')') = 0,
                'Mosque B cannot read Mosque A organization');
reset role;

select tests.login(tests.id('campaign_op'));
set role api_runtime;
update mosque.mosques set region_id = tests.id('region') where id = tests.id('mosque_a');
update mosque.mosques set verification_status = 'under_review' where id = tests.id('mosque_a');
update mosque.mosques set verification_status = 'verified' where id = tests.id('mosque_a');
update mosque.mosques set public_visibility = true where id = tests.id('mosque_a');
reset role;
select tests.ok((select status from app.organizations where id = tests.id('org_a')) = 'approved',
                'verified mosque approves its organization');

-- ---------------------------------------------------------------------------
-- Campaign lifecycle
-- ---------------------------------------------------------------------------
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, target_interest_count, created_by)
  values (tests.id('mosque_a'), 'wifi-masjid-a', 'WiFi Masjid A', 'Kampanye minat warga sekitar Masjid A', 2,
          tests.id('u_mosque_a'))
  returning id)
select tests.put('campaign', id) from x;
insert into campaign.campaign_eligibility_areas (campaign_id, province_code, city_code, district_code)
values (tests.id('campaign'), '32', '32.01', '32.01.01');
update campaign.campaigns set status = 'under_review' where id = tests.id('campaign');
select tests.fails($$update campaign.campaigns set status = 'approved' where id = tests.id('campaign')$$,
                   'FORBIDDEN', 'mosque admin cannot approve own campaign');
select tests.fails($$update campaign.campaigns set target_interest_count = 1 where id = tests.id('campaign')$$,
                   'FORBIDDEN', 'mosque admin cannot edit target after submission');
reset role;

select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
select tests.ok(tests.count('select 1 from campaign.campaigns where id = tests.id(''campaign'')') = 0,
                'Mosque B cannot read Mosque A campaign');
reset role;

select tests.login(tests.id('campaign_op'));
set role api_runtime;
update campaign.campaigns set status = 'approved' where id = tests.id('campaign');
update campaign.campaigns set status = 'published' where id = tests.id('campaign');
select tests.fails($$update campaign.campaigns set status = 'target_reached' where id = tests.id('campaign')$$,
                   'FORBIDDEN', 'target_reached cannot be set by hand');
reset role;
select tests.ok(exists (select 1 from integration.outbox_events where event_type = 'campaign.published'
                        and aggregate_id = tests.id('campaign')), 'publish writes campaign.published to outbox');
select tests.ok((select count(*) from campaign.campaign_events where campaign_id = tests.id('campaign')) = 4,
                'campaign transitions are recorded');

-- ---------------------------------------------------------------------------
-- Privacy configuration (privacy officer)
-- ---------------------------------------------------------------------------
select tests.ok((select array_agg(purpose_code order by purpose_code) from privacy.processing_purposes
                 where active and required_for_interest) = array['platform_processing']
                and exists (select 1 from privacy.processing_purposes
                            where purpose_code = 'program_updates' and active and not required_for_interest)
                and exists (select 1 from privacy.processing_purposes
                            where purpose_code = 'provider_contact_if_assigned' and not active),
                'purposes: platform processing required, updates optional, ISP sharing retired');
select tests.ok(exists (select 1 from privacy.consent_notices where notice_code = 'household_interest_privacy'
                        and version = '2.1' and effective_at <= now() and retired_at is null
                        and content_snapshot not like '%Google%' and content_snapshot like '%OpenStreetMap%')
                and (select count(*) from privacy.consent_notices where notice_code = 'household_interest_privacy'
                     and version in ('1.0', '2.0') and retired_at is not null) = 2
                and (select count(*) from privacy.consent_notices where notice_code = 'household_interest_privacy'
                     and retired_at is null) = 1,
                'privacy notice 2.1 (OpenStreetMap) is the only live version; 1.0 and 2.0 are retired');
select tests.login(tests.id('privacy'));
set role api_runtime;
insert into privacy.processing_purposes (purpose_code, name, description, lawful_basis, required_for_interest)
values ('program_administration', 'Program administration', 'Process interest for the campaign (test).', 'consent', true),
       ('program_feedback', 'Program feedback', 'Optional feedback survey about the program (test).', 'consent', false);
with x as (
  insert into privacy.consent_notices (notice_code, version, content_snapshot, content_sha256, effective_at)
  values ('household_interest', '2026-12', repeat('Test notice text. ', 5),
          encode(sha256(convert_to(repeat('Test notice text. ', 5), 'UTF8')), 'hex'), now() - interval '1 minute')
  returning id)
select tests.put('notice', id) from x;
select tests.fails($$update privacy.consent_notices set content_snapshot = 'changed' where id = tests.id('notice')$$,
                   'permission denied', 'runtime role cannot edit notice content');
reset role;
select tests.fails($$update privacy.consent_notices set content_snapshot = 'changed' where id = tests.id('notice')$$,
                   'IMMUTABLE_NOTICE', 'consent notice content is immutable even for owner');

-- ---------------------------------------------------------------------------
-- Public interest submission (anonymous)
-- ---------------------------------------------------------------------------
create function tests.submit(p_ref text, p_dedup text, p_district text, p_village text, p_consents jsonb,
                             p_pin bytea default '\x04'::bytea, p_channel text default 'web')
returns uuid language sql as $$
  select interest_form_id from household.submit_interest(
    p_campaign_id => tests.id('campaign'),
    p_public_reference_sha256 => encode(sha256(convert_to(p_ref, 'UTF8')), 'hex'),
    p_deduplication_key => encode(sha256(convert_to(p_dedup, 'UTF8')), 'hex'),
    p_key_version => 1::smallint,
    p_name_ciphertext => '\x01'::bytea,
    p_phone_ciphertext => '\x02'::bytea,
    p_phone_hmac => encode(sha256(convert_to('phone-' || p_dedup, 'UTF8')), 'hex'),
    p_preferred_contact_channel => 'whatsapp',
    p_province_code => '32', p_city_code => '32.01', p_district_code => p_district, p_village_code => p_village,
    p_postal_code => '16111',
    p_address_line_ciphertext => '\x03'::bytea,
    p_coordinates_ciphertext => p_pin, p_location_precision => 'exact',
    p_connectivity_need => 'home_internet',
    p_notice_id => tests.id('notice'),
    p_consents => p_consents,
    p_capture_channel => p_channel,
    p_terms_acknowledged => true)
$$;
grant execute on function tests.submit(text, text, text, text, jsonb, bytea, text) to api_runtime;

create function tests.consents(p_extra jsonb default '{}') returns jsonb language sql immutable as $$
  select '{"platform_processing": true, "program_administration": true}'::jsonb
         || p_extra $$;
grant execute on function tests.consents(jsonb) to api_runtime;

select tests.login(null);
set role api_runtime;
select tests.put('form1', tests.submit('ref-1', 'hh-1', '32.01.01', '32.01.01.2001',
                                       tests.consents('{"program_feedback": true}')));
select tests.ok((select status from household.interest_receipt(encode(sha256(convert_to('ref-1', 'UTF8')), 'hex'))) = 'valid',
                'interest that passes server checks is valid at once (no OTP)');
select tests.fails($$select tests.submit('ref-3', 'hh-1', '32.01.01', '32.01.01.2001', tests.consents())$$,
                   'DUPLICATE_INTEREST', 'duplicate household interest is rejected');
select tests.fails($$select tests.submit('ref-4', 'hh-4', '32.01.01', '32.01.01.2001',
                                         '{"program_administration": true}')$$,
                   'CONSENT_REQUIRED', 'platform processing consent is required');
select tests.fails($$select tests.submit('ref-11', 'hh-11', '32.01.01', '32.01.01.2001',
                                         tests.consents('{"provider_contact_if_assigned": true}'))$$,
                   'unknown consent purpose', 'retired ISP sharing purpose is no longer accepted');
select tests.fails($$select tests.submit('ref-5', 'hh-5', '32.01.02', '32.01.02.2001', tests.consents())$$,
                   'LOCATION_NOT_ELIGIBLE', 'address outside eligibility area is rejected');
select tests.fails($$select tests.submit('ref-6', 'hh-6', '32.01.01', '32.01.01.2001', tests.consents('{"marketing": true}'))$$,
                   'unknown consent purpose', 'unknown consent purposes are rejected');
select tests.fails($$select tests.submit('ref-7', 'hh-7', '32.01.01', '32.01.01.9999', tests.consents())$$,
                   'REGION_CODE_INVALID', 'unknown village code is rejected');
select tests.fails($$select tests.submit('ref-8', 'hh-8', '32.01.01', '32.01.02.2001', tests.consents())$$,
                   'REGION_CODE_INVALID', 'village outside its district is rejected');
select tests.fails($$select tests.submit('ref-9', 'hh-9', '32.01.01', null, tests.consents())$$,
                   'REGION_CODE_REQUIRED', 'household needs the full region chain');
select tests.fails($$select tests.submit('ref-10', 'hh-10', '32.01.01', '32.01.01.2001', tests.consents(), null)$$,
                   'LOCATION_PIN_REQUIRED', 'house location pin is required');
select tests.fails($$select tests.submit('ref-12', 'hh-12', '32.01.01', '32.01.01.2001', tests.consents(), '\x04', 'assisted')$$,
                   'FORBIDDEN', 'only the platform team can capture an assisted interest');
select tests.ok(tests.count('select 1 from household.interest_forms') = 0, 'anonymous caller cannot list interests');
select tests.ok(tests.count('select 1 from household.household_contacts') = 0, 'anonymous caller cannot read contacts');
update household.interest_forms set status = 'withdrawn' where id = tests.id('form1');
reset role;
select tests.ok((select status from household.interest_forms where id = tests.id('form1')) = 'valid',
                'anonymous caller cannot change interest status');
select tests.ok((select status from campaign.campaigns where id = tests.id('campaign')) = 'published'
                and (select public_progress_count from campaign.campaigns where id = tests.id('campaign')) = 1,
                'one valid interest does not reach target 2');
select tests.ok((select a.coordinates_ciphertext is not null and a.latitude is null and a.key_version = 1
                 from household.interest_forms f join household.households h on h.id = f.household_id
                 join app.addresses a on a.id = h.address_id where f.id = tests.id('form1')),
                'house pin is stored only as ciphertext');
select tests.fails($$insert into app.addresses (subject_type, province_code, city_code, district_code, village_code,
                                                coordinates_ciphertext, key_version, latitude, longitude, location_precision)
                     values ('household', '32', '32.01', '32.01.01', '32.01.01.2001', '\x05', 1, -6.5, 106.8, 'exact')$$,
                   'addresses_household_coordinates_encrypted', 'household coordinates cannot be stored in clear');

select tests.login(tests.id('household_op'));
set role api_runtime;
select tests.put('form2', tests.submit('ref-2', 'hh-2', '32.01.01', '32.01.01.2001', tests.consents(), '\x04', 'assisted'));
reset role;
select tests.ok((select h.primary_profile_id is null and f.submitted_by_profile_id = tests.id('household_op')
                        and f.capture_channel = 'assisted' and f.status = 'valid'
                 from household.interest_forms f join household.households h on h.id = f.household_id
                 where f.id = tests.id('form2'))
                and not exists (select 1 from privacy.consent_records where interest_form_id = tests.id('form2')
                                and profile_id is not null),
                'assisted capture is valid and never attaches the household or consent to the operator');
select tests.ok((select count(*) from privacy.consent_records where interest_form_id = tests.id('form1')) = 3
                and (select count(*) from privacy.consent_records where interest_form_id = tests.id('form2')) = 2,
                'consent evidence stored per granted purpose');
select tests.ok((select string_agg(to_status || ':' || coalesce(reason_code, ''), ',' order by occurred_at, to_status)
                 from household.interest_status_events where interest_form_id = tests.id('form2'))
                = 'submitted:,valid:SERVER_VALIDATED', 'server validation is recorded in the interest history');

-- Mosque sees aggregates only
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.ok(tests.count('select 1 from household.interest_forms') = 0, 'mosque admin cannot read household records');
select tests.ok(tests.count('select 1 from household.households') = 0, 'mosque admin cannot read households');
reset role;

select tests.ok((select status from campaign.campaigns where id = tests.id('campaign')) = 'target_reached',
                'target reached automatically at the valid count');
select tests.ok((select valid_interest_count from analytics.v_campaign_progress_public
                 where campaign_id = tests.id('campaign')) = 2, 'public progress view shows the real count');
select tests.ok(exists (select 1 from integration.outbox_events where event_type = 'campaign.target_reached'),
                'target reached writes outbox event');
select tests.ok(not exists (select 1 from campaign.reconcile_progress()), 'no counter drift');

-- Phone numbers are digits only
select tests.login(tests.id('household_user'));
set role api_runtime;
select tests.fails($$update app.profiles set phone_number = '+6281234567890' where id = tests.id('household_user')$$,
                   'profiles_phone_number_check', 'phone number must be digits only');
update app.profiles set phone_number = '081234567890' where id = tests.id('household_user');
reset role;
select tests.ok((select phone_number from app.profiles where id = tests.id('household_user')) = '081234567890',
                'digits-only phone number is accepted without verification');

-- A referenced code cannot disappear in a re-import.
select tests.fails($$select app.import_region_codes(d, 'test fixture source', 'test-2', 'https://example.invalid/w.sql',
                                                    encode(sha256(convert_to(d, 'UTF8')), 'hex'))
                     from (select tests.region_dump('(''32'',''Test Province''),(''32.01'',''Test City'')') d) x$$,
                   'foreign key', 're-import cannot remove codes still used by addresses');

-- ---------------------------------------------------------------------------
-- ISP onboarding
-- ---------------------------------------------------------------------------
create function tests.onboard_isp(p_admin text, p_name text, p_code text) returns uuid language plpgsql as $$
declare v_org uuid; v_partner uuid;
begin
  perform tests.login(tests.id(p_admin));
  set local role api_runtime;
  v_org := app.register_organization('isp', p_name || ' PT', p_name);
  if app.current_organization_id() is null then
    perform app.set_session_organization(v_org);
  end if;
  insert into partner.isp_partners (organization_id) values (v_org) returning id into v_partner;
  update partner.isp_partners set application_status = 'submitted' where id = v_partner;
  reset role;
  perform tests.login(tests.id('partner_op'));
  set local role api_runtime;
  update partner.isp_partners set application_status = 'under_review' where id = v_partner;
  update partner.isp_partners set application_status = 'approved', partner_code = p_code where id = v_partner;
  update partner.isp_partners set operational_status = 'active' where id = v_partner;
  reset role;
  return v_partner;
end $$;

-- Applicant cannot approve itself.
select tests.login(tests.id('isp_probe_admin'));
set role api_runtime;
select tests.put('org_isp_probe', app.register_organization('isp', 'Probe ISP PT', 'Probe ISP'));
select tests.ok(app.set_session_organization(tests.id('org_isp_probe')),
                'new ISP applicant selects its own organization context');
with x as (
  insert into partner.isp_partners (organization_id) values (tests.id('org_isp_probe'))
  returning id)
select tests.put('isp_probe', id) from x;
update partner.isp_partners set application_status = 'submitted' where id = tests.id('isp_probe');
select tests.fails($$update partner.isp_partners set application_status = 'under_review' where id = tests.id('isp_probe')$$,
                   'FORBIDDEN', 'ISP applicant cannot move own application to review');
reset role;

select tests.put('isp_a', tests.onboard_isp('isp_a_admin', 'ISP A', 'ISPA'));
select tests.put('isp_b', tests.onboard_isp('isp_b_admin', 'ISP B', 'ISPB'));
select tests.ok((select r.key from app.organization_members om join app.roles r on r.id = om.role_id
                 join partner.isp_partners p on p.organization_id = om.organization_id
                 where p.id = tests.id('isp_a') and om.profile_id = tests.id('isp_a_admin')) = 'isp_admin',
                'approved applicant becomes isp_admin');

-- Identity admin adds operators.
select tests.put('org_isp_a', (select organization_id from partner.isp_partners where id = tests.id('isp_a')));
select tests.put('org_isp_b', (select organization_id from partner.isp_partners where id = tests.id('isp_b')));
select tests.put('role_isp_operator', (select id from app.roles where key = 'isp_operator'));
select tests.login(tests.id('identity'));
set role api_runtime;
insert into app.organization_members (organization_id, profile_id, role_id, status, activated_at)
values (tests.id('org_isp_a'), tests.id('isp_a_op'), tests.id('role_isp_operator'), 'active', now()),
       (tests.id('org_isp_b'), tests.id('isp_b_op'), tests.id('role_isp_operator'), 'active', now());
select tests.fails($$insert into app.role_assignments (profile_id, role_id, scope_type, granted_by, approved_by, reason)
                     select tests.id('identity'), id, 'platform', tests.id('identity'), tests.id('security'), 'self elevation'
                     from app.roles where key = 'platform_admin'$$,
                   'violates', 'identity admin cannot grant a role to themselves');
reset role;

-- Packages: ISP drafts, platform verifies.
select tests.login(tests.id('isp_b_admin'));
set role api_runtime;
with x as (
  insert into partner.isp_packages (isp_partner_id, package_code, name, download_speed_mbps, upload_speed_mbps, monthly_price)
  values (tests.id('isp_b'), 'MSJ-50', 'Masjid 50', 50, 20, 0)
  returning id)
select tests.put('pkg_b', id) from x;
select tests.fails($$update partner.isp_packages set verified_by_platform = true where id = tests.id('pkg_b')$$,
                   'FORBIDDEN', 'ISP cannot verify its own package');
reset role;
select tests.login(tests.id('partner_op'));
set role api_runtime;
update partner.isp_packages set verified_by_platform = true where id = tests.id('pkg_b');
update partner.isp_packages set availability_status = 'available' where id = tests.id('pkg_b');
reset role;

-- ---------------------------------------------------------------------------
-- Household follow-up stays with the platform team; ISPs get no household data
-- ---------------------------------------------------------------------------
select tests.login(tests.id('alloc_op'));
set role api_runtime;
select tests.fails($$insert into dispatch.isp_assignments (campaign_id, isp_partner_id, assignment_type, allocation_mode,
                                                            purpose_code, selection_rationale, access_expires_at, assigned_by)
                     values (tests.id('campaign'), tests.id('isp_a'), 'household_leads', 'multi_isp', 'program_administration',
                             'Household leads are no longer shared (test).', now() + interval '7 days', tests.id('alloc_op'))$$,
                   'isp_assignments_assignment_type_check', 'household lead assignments to ISPs are impossible');
update household.interest_forms set status = 'contacted' where id = tests.id('form1');
reset role;
select tests.ok((select status from household.interest_forms where id = tests.id('form1')) = 'valid',
                'allocation operator cannot record household follow-up');
select tests.ok(to_regclass('dispatch.assignment_leads') is null and to_regclass('dispatch.assignment_field_policies') is null
                and to_regprocedure('privacy.isp_can_read_household(uuid)') is null,
                'no lead table, household field allowlist or ISP household predicate exists');
select tests.fails($$insert into privacy.data_access_grants (recipient_organization_id, resource_type, resource_id, purpose_code,
                                                              allowed_fields, valid_until)
                     select p.organization_id, 'household', gen_random_uuid(), 'program_administration', '["phone"]', now() + interval '1 day'
                     from partner.isp_partners p where p.id = tests.id('isp_a')$$,
                   'data_access_grants_resource_type_check', 'no data access grant can target a household');
select tests.fails($$insert into app.role_permissions (role_id, permission_id)
                     select r.id, p.id from app.roles r, app.permissions p
                     where r.key = 'isp_operator' and p.key = 'household_interest.read_scoped'$$,
                   'ISP roles cannot hold household or privacy permissions', 'ISP roles can never get household access');

select tests.login(tests.id('campaign_op'));
set role api_runtime;
update household.interest_forms set status = 'contacted' where id = tests.id('form1');
reset role;
select tests.ok((select status from household.interest_forms where id = tests.id('form1')) = 'contacted'
                and household.is_eligible_status('contacted'),
                'platform team records the contact and the interest still counts');

-- ---------------------------------------------------------------------------
-- Allocation, jobs and ISP isolation (mosque work only)
-- ---------------------------------------------------------------------------
select tests.login(tests.id('alloc_op'));
set role api_runtime;
with x as (
  insert into dispatch.isp_assignments (campaign_id, isp_partner_id, assignment_type, allocation_mode, purpose_code,
                                        selection_rationale, access_expires_at, assigned_by)
  values (tests.id('campaign'), tests.id('isp_a'), 'mosque_service', 'single_isp', 'program_administration',
          'Only verified provider covering the district (test).', now() + interval '7 days', tests.id('alloc_op'))
  returning id)
select tests.put('asg_a', id) from x;
select tests.fails($$update dispatch.isp_assignments set status = 'approved' where id = tests.id('asg_a')$$,
                   'SELF_APPROVAL_FORBIDDEN', 'allocation operator cannot approve own assignment');
update campaign.campaigns set status = 'isp_validation' where id = tests.id('campaign');
reset role;

select tests.login(tests.id('campaign_op'));
set role api_runtime;
update dispatch.isp_assignments set status = 'approved' where id = tests.id('asg_a');
reset role;

select tests.login(tests.id('alloc_op'));
set role api_runtime;
update dispatch.isp_assignments set status = 'active' where id = tests.id('asg_a');
with x as (
  insert into dispatch.service_jobs (assignment_id, isp_partner_id, job_type, mosque_id, access_expires_at, created_by)
  values (tests.id('asg_a'), tests.id('isp_b'), 'mosque_installation', tests.id('mosque_a'), now() + interval '30 days',
          tests.id('alloc_op'))
  returning id)
select tests.put('job1', id) from x;
select tests.fails($$insert into dispatch.service_jobs (assignment_id, isp_partner_id, job_type, mosque_id,
                                                         access_expires_at, created_by)
                     values (tests.id('asg_a'), tests.id('isp_a'), 'home_installation', tests.id('mosque_a'),
                             now() + interval '3 days', tests.id('alloc_op'))$$,
                   'violates check constraint', 'no household job types exist');
reset role;
select tests.ok((select isp_partner_id from dispatch.service_jobs where id = tests.id('job1')) = tests.id('isp_a'),
                'job provider id comes from the assignment, not the client');
select tests.ok((select access_expires_at from dispatch.service_jobs where id = tests.id('job1'))
                <= (select access_expires_at from dispatch.isp_assignments where id = tests.id('asg_a')),
                'job access is capped by assignment access');

select tests.login(tests.id('isp_a_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from dispatch.service_jobs') = 1, 'ISP A operator sees its assigned job');
select tests.ok(tests.count('select 1 from household.household_contacts') = 0
                and tests.count('select 1 from household.interest_forms') = 0
                and tests.count('select 1 from household.households') = 0
                and tests.count('select 1 from app.addresses where subject_type = ''household''') = 0,
                'assigned ISP sees no household contact, interest, household or address');
select tests.fails($$update dispatch.service_jobs set status = 'verified' where id = tests.id('job1')$$,
                   'INVALID_STATE_TRANSITION', 'ISP cannot jump to verified');
update dispatch.service_jobs set status = 'accepted' where id = tests.id('job1');
select tests.fails($$insert into dispatch.service_jobs (assignment_id, isp_partner_id, job_type, mosque_id,
                                                         access_expires_at, created_by)
                     values (tests.id('asg_a'), tests.id('isp_a'), 'mosque_installation', tests.id('mosque_a'),
                             now() + interval '1 day', tests.id('isp_a_op'))$$,
                   'row-level security', 'ISP cannot create or self-assign jobs');
select tests.fails($$update dispatch.isp_assignments set isp_partner_id = tests.id('isp_b') where id = tests.id('asg_a')$$,
                   'permission denied', 'ISP cannot change assignment provider');
select tests.ok((select status from dispatch.service_jobs where id = tests.id('job1')) = 'accepted',
                'ISP accepts its own job');
reset role;

select tests.login(tests.id('isp_b_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from dispatch.service_jobs') = 0, 'ISP B cannot list ISP A jobs');
select tests.ok(tests.count('select 1 from dispatch.service_jobs where id = tests.id(''job1'')') = 0,
                'ISP B cannot read ISP A job by guessed id');
reset role;

select tests.login(tests.id('alloc_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from household.household_contacts') = 0,
                'allocation operator has no default access to household contacts');
reset role;

-- Suspension immediately removes ISP A access.
select tests.login(tests.id('partner_op'));
set role api_runtime;
update partner.isp_partners set application_status = 'suspended' where id = tests.id('isp_a');
reset role;
select tests.ok((select status from dispatch.isp_assignments where id = tests.id('asg_a')) = 'revoked',
                'suspension revokes assignments');
select tests.ok((select status from dispatch.service_jobs where id = tests.id('job1')) = 'cancelled',
                'suspension cancels open jobs');
select tests.login(tests.id('isp_a_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from dispatch.service_jobs') = 0, 'suspended ISP loses access immediately');
reset role;

-- ---------------------------------------------------------------------------
-- Mosque installation, independent verification and activation
-- ---------------------------------------------------------------------------
select tests.login(tests.id('alloc_op'));
set role api_runtime;
with x as (
  insert into dispatch.isp_assignments (campaign_id, isp_partner_id, assignment_type, allocation_mode, purpose_code,
                                        selection_rationale, access_expires_at, assigned_by)
  values (tests.id('campaign'), tests.id('isp_b'), 'mosque_service', 'single_isp', 'program_administration',
          'Mosque installation by verified provider (test).', now() + interval '30 days', tests.id('alloc_op'))
  returning id)
select tests.put('asg_b', id) from x;
reset role;
select tests.login(tests.id('campaign_op'));
set role api_runtime;
update dispatch.isp_assignments set status = 'approved' where id = tests.id('asg_b');
reset role;
select tests.login(tests.id('alloc_op'));
set role api_runtime;
update dispatch.isp_assignments set status = 'active' where id = tests.id('asg_b');
update campaign.campaigns set status = 'installation' where id = tests.id('campaign');
with x as (
  insert into dispatch.service_jobs (assignment_id, isp_partner_id, job_type, mosque_id, access_expires_at, created_by)
  values (tests.id('asg_b'), tests.id('isp_b'), 'mosque_installation', tests.id('mosque_a'), now() + interval '20 days',
          tests.id('alloc_op'))
  returning id)
select tests.put('job_m', id) from x;
reset role;

select tests.login(tests.id('isp_b_op'));
set role api_runtime;
update dispatch.service_jobs set status = 'accepted' where id = tests.id('job_m');
update dispatch.service_jobs set status = 'in_progress' where id = tests.id('job_m');
with x as (
  insert into dispatch.job_evidence (job_id, evidence_type, storage_bucket, storage_object_path, mime_type,
                                     file_size_bytes, checksum_sha256, uploaded_by)
  values (tests.id('job_m'), 'installation_photo', 'job-evidence', 'jobs/test/photo.jpg', 'image/jpeg', 1024,
          repeat('a', 64), tests.id('isp_b_op'))
  returning id)
select tests.put('evidence', id) from x;
select tests.fails($$update dispatch.service_jobs set status = 'completion_submitted' where id = tests.id('job_m')$$,
                   'EVIDENCE_REQUIRED', 'completion needs malware-clean evidence');
reset role;
update dispatch.job_evidence set scan_status = 'clean' where id = tests.id('evidence');  -- scanner result
select tests.login(tests.id('isp_b_op'));
set role api_runtime;
update dispatch.service_jobs set status = 'completion_submitted' where id = tests.id('job_m');
select tests.fails($$update dispatch.service_jobs set status = 'verified' where id = tests.id('job_m')$$,
                   'FORBIDDEN', 'ISP cannot verify its own completion');
reset role;

select tests.login(tests.id('service_verifier'));
set role api_runtime;
update dispatch.job_evidence set review_status = 'approved', reviewed_by = tests.id('service_verifier'), reviewed_at = now()
 where id = tests.id('evidence');
update dispatch.service_jobs set status = 'verified' where id = tests.id('job_m');
with x as (
  insert into service.mosque_wifi_services (mosque_id, campaign_id, isp_partner_id, assignment_id, package_id,
                                            package_snapshot, created_by)
  values (tests.id('mosque_a'), tests.id('campaign'), tests.id('isp_b'), tests.id('asg_b'), tests.id('pkg_b'),
          '{"forged": true}', tests.id('service_verifier'))
  returning id)
select tests.put('svc', id) from x;
select tests.fails($$update service.mosque_wifi_services set service_status = 'contracted' where id = tests.id('svc')$$,
                   'AGREEMENT_OR_FUNDING_REQUIRED', 'contracting needs an agreement or funding reference');
update service.mosque_wifi_services set contract_reference = 'CTR-TEST-1', service_status = 'contracted' where id = tests.id('svc');
update service.mosque_wifi_services set service_status = 'scheduled' where id = tests.id('svc');
update service.mosque_wifi_services set service_status = 'installed' where id = tests.id('svc');
update service.mosque_wifi_services set installation_job_id = tests.id('job_m'), service_status = 'activation_pending'
 where id = tests.id('svc');
select tests.fails($$update service.mosque_wifi_services set service_status = 'active' where id = tests.id('svc')$$,
                   'INDEPENDENT_VERIFICATION_REQUIRED', 'verifier cannot also activate');
reset role;
select tests.ok((select package_snapshot ->> 'package_code' from service.mosque_wifi_services where id = tests.id('svc')) = 'MSJ-50'
                and not ((select package_snapshot from service.mosque_wifi_services where id = tests.id('svc')) ? 'forged'),
                'package snapshot is taken by the database');

select tests.login(tests.id('service_activator'));
set role api_runtime;
update service.mosque_wifi_services set service_status = 'active' where id = tests.id('svc');
reset role;
select tests.ok((select service_end_at = service.benefit_end(activated_at, 12) and service_start_at = activated_at
                 from service.mosque_wifi_services where id = tests.id('svc')),
                '12-month benefit starts at verified activation');
select tests.ok(service.benefit_end('2027-01-31 00:00+00', 1) = '2027-02-28 00:00+00'
                and service.benefit_end('2028-02-29 00:00+00', 12) = '2029-02-28 00:00+00',
                'benefit period uses calendar months');
select tests.ok((select status from campaign.campaigns where id = tests.id('campaign')) = 'active',
                'activation marks the campaign active');

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.ok(tests.count('select 1 from service.mosque_wifi_services where mosque_id = tests.id(''mosque_a'')') = 1,
                'mosque admin reads own service status');
reset role;
select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
select tests.ok(tests.count('select 1 from service.mosque_wifi_services') = 0, 'other mosque cannot read the service');
reset role;

-- ---------------------------------------------------------------------------
-- Audit, outbox and consent withdrawal
-- ---------------------------------------------------------------------------
select tests.fails($$update audit.audit_events set outcome = 'failure'$$, 'APPEND_ONLY', 'audit rows are immutable even for owner');
select tests.fails($$delete from campaign.campaign_events$$, 'APPEND_ONLY', 'campaign history is append-only');
select tests.login(tests.id('security'));
set role api_runtime;
select tests.fails($$delete from audit.audit_events$$, 'permission denied', 'runtime role has no delete on audit');
select tests.ok(tests.count('select 1 from audit.audit_events') > 0, 'security admin can read audit events');
reset role;
select tests.login(tests.id('isp_b_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from audit.audit_events') = 0, 'ISP operator cannot read audit events');
select tests.fails($$insert into audit.audit_events (actor_profile_id, action, resource_type, outcome)
                     values (tests.id('security'), 'test.forge', 'x', 'success')$$,
                   'row-level security', 'actor cannot be forged in audit events');
reset role;

select tests.login(null);
set role worker_runtime;
select tests.ok((select count(*) from integration.claim_outbox_events('worker-1', 100)) > 0, 'worker claims outbox events');
reset role;
select tests.ok(not exists (select 1 from integration.claim_outbox_events('worker-2', 100)),
                'leased events are not claimed twice');

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.fails($$select app.register_organization('platform_region', 'X', 'X')$$, 'cannot self-register',
                   'platform organizations cannot self-register');
reset role;

-- ---------------------------------------------------------------------------
-- Household master data for the platform team (household_operator)
-- ---------------------------------------------------------------------------
select tests.put('hh1', (select household_id from household.interest_forms where id = tests.id('form1')));
select tests.put('hh2', (select household_id from household.interest_forms where id = tests.id('form2')));
select tests.login(tests.id('household_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from household.household_contacts') = 2
                and tests.count('select 1 from household.interest_forms') = 2
                and tests.count('select 1 from app.addresses where subject_type = ''household''') = 2,
                'household operator reads every household contact, interest and address');
update household.household_contacts set phone_ciphertext = '\x22', phone_hmac = repeat('b', 64),
       preferred_contact_channel = 'phone_call' where household_id = tests.id('hh2');
update app.addresses set postal_code = '16112', coordinates_ciphertext = '\x24'
 where id = (select address_id from household.households where id = tests.id('hh2'));
select household.anonymize_household(tests.id('hh1'), 'OPERATOR_DELETE');
select tests.fails($$select household.anonymize_household(tests.id('hh1'), 'OPERATOR_DELETE')$$,
                   'already anonymized', 'a household is anonymized only once');
update household.household_contacts set phone_ciphertext = '\x23', phone_hmac = repeat('c', 64)
 where household_id = tests.id('hh1');
reset role;
select tests.ok((select phone_hmac = repeat('b', 64) and preferred_contact_channel = 'phone_call'
                 from household.household_contacts where household_id = tests.id('hh2'))
                and (select postal_code = '16112' and coordinates_ciphertext = '\x24' from app.addresses
                     where id = (select address_id from household.households where id = tests.id('hh2'))),
                'household operator corrects contact and address data');
select tests.ok((select name_ciphertext is null and phone_ciphertext is null and phone_hmac is null
                 from household.household_contacts where household_id = tests.id('hh1'))
                and (select address_line_ciphertext is null and coordinates_ciphertext is null and postal_code is null
                            and anonymized_at is not null and village_code = '32.01.01.2001'
                     from app.addresses where id = (select address_id from household.households where id = tests.id('hh1')))
                and (select anonymized_at is not null and primary_profile_id is null
                     from household.households where id = tests.id('hh1')),
                'anonymization erases contact and exact location, keeps region codes, and stays read-only');
select tests.ok((select status from household.interest_forms where id = tests.id('form1')) = 'withdrawn'
                and exists (select 1 from audit.audit_events where action = 'household.anonymize'
                            and resource_id = tests.id('hh1')),
                'anonymization ends open interests and is audited');
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.fails($$select household.anonymize_household(tests.id('hh2'), 'OPERATOR_DELETE')$$,
                   'FORBIDDEN', 'mosque admin cannot anonymize households');
reset role;
select tests.login(tests.id('isp_b_op'));
set role api_runtime;
select tests.ok(tests.count('select 1 from household.household_contacts') = 0, 'ISP still sees no household contact');
reset role;
select tests.login(tests.id('campaign_op'));
set role api_runtime;
select tests.fails($$update household.households set anonymized_at = now() where id = tests.id('hh2')$$,
                   'permission denied', 'anonymization only happens through anonymize_household');
reset role;


-- SECURITY DEFINER event-trigger function must not be callable via PostgREST.
select tests.ok(
  to_regprocedure('public.rls_auto_enable()') is not null
  and not has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE')
  and not has_function_privilege('service_role', 'public.rls_auto_enable()', 'EXECUTE'),
  'RLS auto-enable event trigger is not executable by API roles or PUBLIC'
);

-- ---------------------------------------------------------------------------
-- Session-bound ISP organization context
-- ---------------------------------------------------------------------------
select tests.login(tests.id('isp_context_op'));
set role api_runtime;
select tests.put('org_isp_context_a',
                 app.register_organization('isp', 'Context ISP A PT', 'Context ISP A'));
select tests.ok(app.set_session_organization(tests.id('org_isp_context_a')),
                'new ISP organization can be selected by its creator');
reset role;

-- Give both memberships the same canonical ISP admin capability so this test
-- isolates organization context rather than applicant-vs-admin permissions.
update app.organization_members
   set role_id = (select id from app.roles where key = 'isp_admin')
 where organization_id = tests.id('org_isp_context_a')
   and profile_id = tests.id('isp_context_op');

insert into app.organization_members (organization_id, profile_id, role_id, status, activated_at)
values (tests.id('org_isp_probe'), tests.id('isp_context_op'),
        (select id from app.roles where key = 'isp_admin'), 'active', now());

select tests.login(tests.id('isp_context_op'));
set role api_runtime;
select tests.ok(app.current_organization_id() is null,
                'multiple ISP memberships do not silently choose an organization');
select tests.ok(not app.has_org_permission(tests.id('org_isp_context_a'), 'job.assigned.read')
                and not app.has_org_permission(tests.id('org_isp_probe'), 'job.assigned.read'),
                'multiple ISP memberships do not merge organization permissions');
reset role;

select tests.login(tests.id('isp_context_op'), tests.id('org_isp_context_a'));
set role api_runtime;
select tests.ok(app.current_organization_id() = tests.id('org_isp_context_a'),
                'session resolves the explicitly selected ISP organization');
select tests.ok(app.has_org_permission(tests.id('org_isp_context_a'), 'job.assigned.read')
                and not app.has_org_permission(tests.id('org_isp_probe'), 'job.assigned.read'),
                'ISP organization grants are restricted to the session context');
select tests.ok(app.is_org_member(tests.id('org_isp_context_a'), array['isp_admin'])
                and not app.is_org_member(tests.id('org_isp_probe'), array['isp_admin']),
                'ISP membership checks expose only the selected organization');
reset role;

select tests.login(tests.id('isp_context_op'), tests.id('org_isp_probe'));
set role api_runtime;
select tests.ok(app.current_organization_id() = tests.id('org_isp_probe')
                and app.has_org_permission(tests.id('org_isp_probe'), 'job.assigned.read')
                and not app.has_org_permission(tests.id('org_isp_context_a'), 'job.assigned.read'),
                'the same actor can switch context without merging ISP tenants');
reset role;

select tests.login(tests.id('isp_context_op'), tests.id('org_isp_context_a'));
set role api_runtime;
select tests.fails(
  $query$update app.user_sessions
      set active_organization_id = tests.id('org_isp_probe')
      where session_id = app.current_session_id()$query$,
  'permission denied',
  'runtime cannot change active organization outside the audited context function'
);
reset role;

select tests.fails($query$select tests.login(tests.id('isp_context_op'), tests.id('org_isp_a'))$query$,
                   'SESSION_ORGANIZATION_INVALID',
                   'a session cannot select an ISP organization without active membership');

select tests.login(tests.id('isp_context_op'), tests.id('org_isp_context_a'));
update app.user_sessions set revoked_at = now(), revoked_reason = 'test'
 where session_id = app.current_session_id();
set role api_runtime;
select tests.ok(app.current_organization_id() is null
                and not app.has_org_permission(tests.id('org_isp_context_a'), 'job.assigned.read'),
                'revoked session loses its selected ISP organization immediately');
reset role;


-- Dedicated login wrappers cannot bypass RLS and may only assume their group role.
select tests.ok(
  (select not rolcanlogin and not rolinherit and not rolbypassrls
   from pg_roles where rolname = 'smsw_api')
  and pg_has_role('smsw_api', 'api_runtime', 'SET'),
  'API login wrapper is non-inheriting, non-bypass and can assume api_runtime'
);
select tests.ok(
  (select rolcanlogin and not rolinherit and not rolbypassrls
   from pg_roles where rolname = 'smsw_api_login')
  and pg_has_role('smsw_api_login', 'api_runtime', 'SET'),
  'API login identity is non-inheriting, non-bypass and can assume api_runtime'
);
select tests.ok(
  (select not rolcanlogin and not rolinherit and not rolbypassrls
   from pg_roles where rolname = 'smsw_worker')
  and pg_has_role('smsw_worker', 'worker_runtime', 'SET'),
  'worker group role is non-login, non-inheriting, non-bypass and can assume worker_runtime'
);
select tests.ok(
  (select rolcanlogin and not rolinherit and not rolbypassrls
   from pg_roles where rolname = 'smsw_worker_login')
  and pg_has_role('smsw_worker_login', 'worker_runtime', 'SET'),
  'worker login identity is non-inheriting, non-bypass and can assume worker_runtime'
);
select tests.ok(
  (select not rolcanlogin and not rolinherit and not rolbypassrls
   from pg_roles where rolname = 'smsw_reporting')
  and pg_has_role('smsw_reporting', 'analytics_reader', 'SET'),
  'reporting login wrapper is non-inheriting, non-bypass and can assume analytics_reader'
);


select tests.ok(
  (select count(*) = 1 from pg_policies
   where schemaname = 'mosque' and tablename = 'mosque_members' and cmd = 'SELECT')
  and (select count(*) = 3 from pg_policies
       where schemaname = 'mosque' and tablename = 'mosque_members'
         and cmd in ('INSERT', 'UPDATE', 'DELETE'))
  and not exists (select 1 from pg_policies
                  where schemaname = 'mosque' and tablename = 'mosque_members' and cmd = 'ALL')
  and exists (select 1 from pg_policies
              where schemaname = 'mosque' and tablename = 'mosque_members'
                and policyname = 'mosque_members_select'
                and qual like '%mosque.member.manage%'),
  'mosque member read policy preserves manager access without an ALL policy'
);

-- ---------------------------------------------------------------------------
-- Data subject requests from households without an account
-- ---------------------------------------------------------------------------
create function tests.sha(p text) returns text language sql immutable as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
grant execute on function tests.sha(text) to api_runtime;
select tests.login(null);
set role api_runtime;
select tests.fails($$select * from privacy.submit_household_request(tests.sha('ref-2'), repeat('0', 64), 'access', tests.sha('dsr-x'))$$,
                   'PRIVACY_REQUEST_NOT_VERIFIED', 'a request needs the matching interest reference and phone');
select tests.fails($$select * from privacy.submit_household_request(tests.sha('ref-1'), repeat('a', 64), 'access', tests.sha('dsr-y'))$$,
                   'PRIVACY_REQUEST_NOT_VERIFIED', 'an anonymized household cannot be targeted');
select tests.put('dsr1', (select request_id from privacy.submit_household_request(tests.sha('ref-2'), repeat('b', 64),
                                                                                   'deletion', tests.sha('dsr-1'))));
select tests.fails($$select * from privacy.submit_household_request(tests.sha('ref-2'), repeat('b', 64), 'deletion', tests.sha('dsr-2'))$$,
                   'PRIVACY_REQUEST_PENDING', 'one open request per type and household');
select tests.ok((select status = 'received' and due_at > now() + interval '71 hours' and due_at <= now() + interval '72 hours'
                 from privacy.request_receipt(tests.sha('dsr-1'))),
                'the household tracks its request by reference; due in 72 hours');
select tests.ok(tests.count('select 1 from privacy.data_subject_requests') = 0, 'anonymous caller cannot list requests');
reset role;

select tests.login(tests.id('privacy'));
set role api_runtime;
select tests.fails($$update privacy.data_subject_requests set due_at = now() + interval '30 days' where id = tests.id('dsr1')$$,
                   'permission denied', 'the deadline cannot be moved');
select tests.fails($$update privacy.data_subject_requests set status = 'resolved', resolution_code = 'COMPLETED' where id = tests.id('dsr1')$$,
                   'INVALID_STATE_TRANSITION', 'a request is reviewed before it is resolved');
update privacy.data_subject_requests set status = 'in_review', assigned_to = tests.id('privacy') where id = tests.id('dsr1');
select tests.fails($$update privacy.data_subject_requests set status = 'resolved', resolution_code = 'COMPLETED' where id = tests.id('dsr1')$$,
                   'DELETION_NOT_COMPLETED', 'a deletion request is resolved only after anonymization');
select household.anonymize_household(tests.id('hh2'), 'DATA_SUBJECT_REQUEST');
update privacy.data_subject_requests set status = 'resolved', resolution_code = 'COMPLETED' where id = tests.id('dsr1');
reset role;
select tests.ok((select status = 'resolved' and resolved_at is not null from privacy.request_receipt(tests.sha('dsr-1')))
                and exists (select 1 from audit.audit_events where action = 'privacy.request.status_change'
                            and resource_id = tests.id('dsr1'))
                and exists (select 1 from integration.outbox_events where event_type = 'privacy.request.status_changed'
                            and aggregate_id = tests.id('dsr1')),
                'resolution is recorded, audited and published');

\o
\echo 'ALL P0 DATABASE TESTS PASSED'
