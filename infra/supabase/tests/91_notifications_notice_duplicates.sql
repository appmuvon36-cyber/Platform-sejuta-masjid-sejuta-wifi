-- Migration 20261212010000 (ADR 0013): campaign and mosque status changes
-- notify in-app instead of leaving unconsumed outbox events, the mosque
-- manager privacy notice is published, and a same-name mosque within 150 m
-- cannot be registered twice. Runs after 90_ and reuses its Mosque C.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('u_mosque_b')
                          and source_id = tests.id('mosque_c') and title = 'Masjid Anda terverifikasi'),
                'verification notifies the mosque managers');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('u_mosque_b')
                          and source_id = tests.id('campaign_c') and title = 'Kampanye Anda sudah terbit'),
                'publication notifies the mosque managers');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('campaign_op')
                          and source_id = tests.id('campaign_c') and title = 'Kampanye menunggu persetujuan'
                          and link_path = '/admin/campaigns'),
                'a filed campaign notifies the reviewers');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('campaign_op')
                          and source_id = tests.id('mosque_c') and title = 'Masjid baru terdaftar'),
                'a registration notifies the verifiers');
select tests.ok(not exists (select 1 from app.notifications where profile_id = tests.id('u_mosque_b')
                              and source_id = tests.id('campaign_c') and title = 'Kampanye menunggu persetujuan'),
                'the manager who filed the campaign is not notified of their own filing');
select tests.ok(not exists (select 1 from integration.outbox_events
                             where event_type in ('campaign.published', 'campaign.target_reached')),
                'campaign status changes leave no unconsumed outbox events');

select tests.ok(exists (select 1 from privacy.consent_notices
                         where notice_code = 'mosque_manager_privacy' and version = '1.0' and locale = 'id-ID'
                           and retired_at is null and position('nomor telepon' in content_snapshot) > 0
                           and position('Google' in content_snapshot) = 0),
                'the mosque manager privacy notice is published');

-- Same normalised name ("MASJID-C" = "Masjid C") about 30 m away is refused.
select tests.login(tests.id('u_mosque_b'));
insert into app.organizations (organization_type, legal_name, display_name)
values ('mosque', 'Yayasan Masjid Uji Ganda', 'Masjid Uji Ganda');
select tests.put('org_dup', id) from app.organizations where legal_name = 'Yayasan Masjid Uji Ganda';
with x as (
  insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, address_line,
                             latitude, longitude, location_precision, created_by)
  values ('organization', '32', '32.01', '32.01.01', '32.01.01.2001', 'Jl. Uji 3A', -6.50027, 106.8, 'exact',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('addr_c_near', id) from x;
with x as (
  insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, address_line,
                             latitude, longitude, location_precision, created_by)
  values ('organization', '32', '32.01', '32.01.01', '32.01.01.2001', 'Jl. Uji 9', -6.509, 106.8, 'exact',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('addr_c_far', id) from x;

select tests.fails($$insert into mosque.mosques (organization_id, slug, name, address_id)
                     values (tests.id('org_dup'), 'masjid-c-ganda', 'MASJID-C', tests.id('addr_c_near'))$$,
                   'MOSQUE_ALREADY_REGISTERED', 'a same-name mosque 30 m away is a duplicate');
-- One kilometre away it is another mosque with a common name.
insert into mosque.mosques (organization_id, slug, name, address_id)
values (tests.id('org_dup'), 'masjid-c-lain', 'Masjid C', tests.id('addr_c_far'));
select tests.ok(exists (select 1 from mosque.mosques where slug = 'masjid-c-lain'),
                'a same-name mosque 1 km away can register');
-- Renaming into a nearby duplicate is refused too.
update mosque.mosques set address_id = tests.id('addr_c_near'), name = 'Masjid D' where slug = 'masjid-c-lain';
select tests.fails($$update mosque.mosques set name = 'Masjid  C' where slug = 'masjid-c-lain'$$,
                   'MOSQUE_ALREADY_REGISTERED', 'renaming into a nearby duplicate is refused');
delete from mosque.mosques where slug = 'masjid-c-lain';

\o
select 'notifications, manager notice and duplicate guard: ok' as result;
