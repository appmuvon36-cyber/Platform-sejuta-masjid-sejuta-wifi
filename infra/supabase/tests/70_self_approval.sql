-- Self-approval is allowed (ADR 0010): the person who registered a mosque,
-- created a campaign or requested a role may also verify, approve or decide
-- it, as long as they hold the permission. Runs after 10_-60_ in the same
-- disposable database and reuses their fixtures.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

-- The campaign operator registers a mosque, then verifies it.
select tests.login(tests.id('campaign_op'));
set role api_runtime;
select tests.put('org_self', app.register_organization('mosque', 'Yayasan Masjid Mandiri', 'Masjid Mandiri'));
with x as (
  insert into app.addresses (subject_type, province_code, city_code, district_code, village_code, address_line,
                             latitude, longitude, location_precision, created_by)
  values ('organization', '32', '32.01', '32.01.01', '32.01.01.2001', 'Jl. Mandiri 1', -6.5, 106.8, 'exact',
          tests.id('campaign_op'))
  returning id)
select tests.put('addr_self', id) from x;
with x as (
  insert into mosque.mosques (organization_id, slug, name, address_id)
  values (tests.id('org_self'), 'masjid-mandiri', 'Masjid Mandiri', tests.id('addr_self'))
  returning id)
select tests.put('mosque_self', id) from x;
update mosque.mosques set verification_status = 'submitted' where id = tests.id('mosque_self');
update mosque.mosques set verification_status = 'under_review' where id = tests.id('mosque_self');
update mosque.mosques set verification_status = 'verified' where id = tests.id('mosque_self');
reset role;
select tests.ok((select verification_status = 'verified' and verified_by = created_by
                   from mosque.mosques where id = tests.id('mosque_self')),
                'the person who registered a mosque may verify it');

-- The same person creates a campaign for it and approves it.
select tests.login(tests.id('campaign_op'));
set role api_runtime;
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)
  values (tests.id('mosque_self'), 'wifi-masjid-mandiri', 'WiFi Masjid Mandiri',
          'Kampanye yang dibuat dan disetujui oleh orang yang sama', tests.id('campaign_op'))
  returning id)
select tests.put('campaign_self', id) from x;
update campaign.campaigns set status = 'under_review' where id = tests.id('campaign_self');
update campaign.campaigns set status = 'approved' where id = tests.id('campaign_self');
reset role;
select tests.ok((select status = 'approved' and approved_by = created_by
                   from campaign.campaigns where id = tests.id('campaign_self')),
                'the person who created a campaign may approve it');

-- A role request may be requested, decided and granted by one administrator,
-- for themselves.
insert into app.role_assignments (profile_id, role_id, grant_channel, reason)
select tests.id('identity'), r.id, 'bootstrap', 'test bootstrap' from app.roles r where r.key = 'security_admin';
select tests.login(tests.id('identity'));
set role api_runtime;
with x as (
  insert into app.approval_requests (operation_type, resource_type, resource_id, requested_by, reason,
                                     evidence_reference, expires_at)
  values ('role_elevation', 'profile', tests.id('identity'), tests.id('identity'), 'Uji persetujuan sendiri',
          'role:auditor', now() + interval '7 days')
  returning id)
select tests.put('self_request', id) from x;
update app.approval_requests set status = 'approved', decided_by = tests.id('identity'), decided_at = now()
where id = tests.id('self_request');
insert into app.role_assignments (profile_id, role_id, granted_by, approved_by, reason)
select tests.id('identity'), r.id, tests.id('identity'), tests.id('identity'), 'Uji persetujuan sendiri'
from app.roles r where r.key = 'auditor';
reset role;
select tests.ok(exists (select 1 from app.role_assignments ra join app.roles r on r.id = ra.role_id
                        where ra.profile_id = tests.id('identity') and r.key = 'auditor'
                          and ra.granted_by = ra.profile_id and ra.approved_by = ra.profile_id),
                'an administrator may request, approve and grant a role for themselves');

select tests.ok(not exists (
                  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname not in ('pg_catalog', 'information_schema')
                    and p.prosrc like '%SELF_APPROVAL_FORBIDDEN%'),
                'no database function forbids self-approval');

\o
\echo 'ALL SELF-APPROVAL DATABASE TESTS PASSED'
