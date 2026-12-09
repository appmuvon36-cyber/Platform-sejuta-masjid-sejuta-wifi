-- Program packages on the interest form (ADR 0006): the four owner packages are
-- seeded, an unknown or retired package is refused, and the chosen package is
-- stored on the interest. Runs after 10_-50_ and reuses their fixtures.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok((select count(*) from household.program_packages where active) = 4, 'four program packages are seeded');
select tests.ok((select string_agg(download_speed_mbps || ':' || monthly_price::int, ',' order by sort_order)
                   from household.program_packages) = '100:219000,250:229000,300:239000,400:299000',
                'package speeds and monthly prices match the owner decision');

-- Fixture: an open campaign (state set directly; the lifecycle is covered in 10_).
set session_replication_role = replica;
update campaign.campaigns
   set status = 'collecting', approved_at = now(), published_at = now()
 where id = tests.id('campaign_default_target');
set session_replication_role = origin;

create function tests.submit_package(p_ref text, p_package text, p_district text default '32.01.01',
                                     p_village text default '32.01.01.2001') returns uuid language sql as $$
  select interest_form_id from household.submit_interest_with_package(
    p_campaign_id => tests.id('campaign_default_target'),
    p_public_reference_sha256 => encode(sha256(convert_to(p_ref, 'UTF8')), 'hex'),
    p_deduplication_key => encode(sha256(convert_to('pkg-' || p_ref, 'UTF8')), 'hex'),
    p_key_version => 1::smallint,
    p_name_ciphertext => '\x01'::bytea,
    p_phone_ciphertext => '\x02'::bytea,
    p_phone_hmac => encode(sha256(convert_to('phone-pkg-' || p_ref, 'UTF8')), 'hex'),
    p_preferred_contact_channel => 'whatsapp',
    p_province_code => '32', p_city_code => '32.01', p_district_code => p_district, p_village_code => p_village,
    p_postal_code => '16111',
    p_address_line_ciphertext => '\x03'::bytea,
    p_coordinates_ciphertext => '\x04'::bytea, p_location_precision => 'exact',
    p_connectivity_need => 'home_internet',
    p_notice_id => tests.id('notice'),
    p_consents => tests.consents(),
    p_capture_channel => 'web',
    p_terms_acknowledged => true,
    p_program_package_code => p_package)
$$;
grant execute on function tests.submit_package(text, text, text, text) to api_runtime;

update household.program_packages set active = false where package_code = 'HOME-400';
select tests.login(null);
set role api_runtime;
select tests.fails($$select tests.submit_package('pkg-unknown', 'HOME-999')$$, 'PACKAGE_NOT_AVAILABLE',
                   'an unknown package is refused');
select tests.fails($$select tests.submit_package('pkg-retired', 'HOME-400')$$, 'PACKAGE_NOT_AVAILABLE',
                   'a retired package is refused');
select tests.put('pkg_form', tests.submit_package('pkg-ok', 'HOME-250'));
select tests.ok(tests.submit_package('pkg-far', 'HOME-100', '32.01.02', '32.01.02.2001') is not null,
                'a household outside the mosque district can support the campaign');
select tests.fails($$update household.interest_forms set program_package_id = null where id = tests.id('pkg_form')$$,
                   'permission denied', 'the runtime role cannot change the chosen package directly');
reset role;
update household.program_packages set active = true where package_code = 'HOME-400';

select tests.ok((select pp.package_code from household.interest_forms f
                   join household.program_packages pp on pp.id = f.program_package_id
                  where f.id = tests.id('pkg_form')) = 'HOME-250', 'the chosen package is stored on the interest');
select tests.ok((select status from household.interest_forms where id = tests.id('pkg_form')) = 'valid',
                'an interest with a package is valid and counts toward the target');

\o
\echo 'ALL PROGRAM PACKAGE DATABASE TESTS PASSED'
