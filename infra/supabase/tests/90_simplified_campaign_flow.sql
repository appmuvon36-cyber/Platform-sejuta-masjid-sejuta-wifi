-- Shorter mosque and campaign flow (migration 20261212000000, ADR 0012):
-- a submitted mosque is verified in one decision, a campaign can be filed
-- before verification but is approved and published only for a verified
-- mosque, a reviewer can file a left-over draft while approving it, and only
-- holders of mosque.contact.read see managers' contacts. Runs after 10_-80_
-- in the same disposable database and reuses their fixtures.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

update auth.users set email = 'pengurus.c@example.test' where id = tests.id('u_mosque_b');
update app.profiles set phone_number = '081234567890' where id = tests.id('u_mosque_b');

-- Mosque B's organization exists from 10_; give it a mosque, submitted on registration.
select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
with x as (
  insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, address_line,
                             latitude, longitude, location_precision, created_by)
  values ('organization', '32', '32.01', '32.01.01', '32.01.01.2001', 'Jl. Uji 3', -6.5, 106.8, 'exact',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('addr_c', id) from x;
with x as (
  insert into mosque.mosques (organization_id, slug, name, address_id)
  values (tests.id('org_b'), 'masjid-c', 'Masjid C', tests.id('addr_c'))
  returning id)
select tests.put('mosque_c', id) from x;
update mosque.mosques set verification_status = 'submitted' where id = tests.id('mosque_c');

-- The manager files a campaign before the mosque is verified.
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)
  values (tests.id('mosque_c'), 'wifi-masjid-c', 'WiFi Masjid C', 'Kampanye sebelum verifikasi masjid',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('campaign_c', id) from x;
update campaign.campaigns set status = 'under_review' where id = tests.id('campaign_c');
reset role;
select tests.ok((select status = 'under_review' and submitted_at is not null
                   from campaign.campaigns where id = tests.id('campaign_c')),
                'a campaign can be filed while the mosque awaits verification');

-- Approval still needs a verified mosque.
select tests.login(tests.id('campaign_op'));
set role api_runtime;
select tests.fails($$update campaign.campaigns set status = 'approved' where id = tests.id('campaign_c')$$,
                   'MOSQUE_NOT_VERIFIED', 'an unverified mosque cannot have an approved campaign');
-- One decision verifies a submitted mosque, then the campaign is approved and published.
update mosque.mosques set verification_status = 'verified' where id = tests.id('mosque_c');
update campaign.campaigns set status = 'approved' where id = tests.id('campaign_c');
update campaign.campaigns set status = 'published' where id = tests.id('campaign_c');
reset role;
select tests.ok((select verification_status = 'verified' and public_visibility
                   from mosque.mosques where id = tests.id('mosque_c')),
                'a submitted mosque is verified directly, without under_review');
select tests.ok((select status = 'published' from campaign.campaigns where id = tests.id('campaign_c')),
                'the approved campaign is published in the same flow');

-- A reviewer can file a draft left by a manager while approving it.
select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)
  values (tests.id('mosque_c'), 'wifi-masjid-c-2', 'WiFi Masjid C Tahap 2', 'Draf yang tidak sempat diajukan',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('campaign_c2', id) from x;
reset role;
select tests.login(tests.id('campaign_op'));
set role api_runtime;
update campaign.campaigns set status = 'under_review' where id = tests.id('campaign_c2');
update campaign.campaigns set status = 'approved' where id = tests.id('campaign_c2');
reset role;
select tests.ok((select status = 'approved' from campaign.campaigns where id = tests.id('campaign_c2')),
                'a reviewer can file and approve a left-over draft');

-- Filing is refused for a rejected or suspended mosque (here: a draft left
-- before the suspension, filed by the platform since the suspended
-- organization no longer grants its managers anything).
select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)
  values (tests.id('mosque_c'), 'wifi-masjid-c-3', 'WiFi Masjid C Tahap 3', 'Draf sebelum masjid ditangguhkan',
          tests.id('u_mosque_b'))
  returning id)
select tests.put('campaign_c3', id) from x;
reset role;
select tests.login(tests.id('campaign_op'));
set role api_runtime;
update mosque.mosques set verification_status = 'suspended', verification_note = 'Uji tangguh'
 where id = tests.id('mosque_c');
select tests.fails($$update campaign.campaigns set status = 'under_review' where id = tests.id('campaign_c3')$$,
                   'MOSQUE_NOT_ELIGIBLE', 'a campaign of a suspended mosque cannot be filed');
reset role;

-- Managers' contacts: only for mosque.contact.read.
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.fails($$select * from mosque.manager_contacts(array[tests.id('mosque_c')])$$,
                   'FORBIDDEN', 'a mosque manager cannot read the contact list');
reset role;
select tests.login(tests.id('household_op'));
set role api_runtime;
select tests.fails($$select * from mosque.manager_contacts(array[tests.id('mosque_c')])$$,
                   'FORBIDDEN', 'a role without mosque.contact.read cannot read contacts');
reset role;
select tests.login(tests.id('campaign_op'));
set role api_runtime;
select tests.ok((select count(*) = 1 and bool_and(email = 'pengurus.c@example.test'
                                                  and phone_number = '081234567890'
                                                  and role_key = 'mosque_admin')
                   from mosque.manager_contacts(array[tests.id('mosque_c')])),
                'the campaign operator reads the manager''s account phone and email');
reset role;

\o
select 'simplified campaign flow: ok' as result;
