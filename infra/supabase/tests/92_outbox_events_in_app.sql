-- Migration 20261212020000 (ADR 0014): workflow triggers notify in-app and
-- leave no unconsumed events in the outbox. Runs last and inspects what the
-- earlier suites (interest forms, ISP partners, assignments, jobs, WiFi
-- services, data subject requests) produced.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok(not exists (select 1 from integration.outbox_events
                             where event_type not like '%.scan_requested' and event_type <> 'test.lease_check'),
                'only consumed event types are written to the outbox');
select tests.ok(exists (select 1 from app.notifications n
                          join household.interest_forms f on f.id = n.source_id
                         where n.title = 'Minat warga baru' and n.link_path = '/admin/minat-warga'),
                'a new interest form notifies the official team');
select tests.ok(not exists (select 1 from app.notifications where source_type = 'interest_form'
                              and (body ~ '[0-9]{8,}' or body ilike '%jl.%')),
                'interest notifications carry no household contact data');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('privacy')
                          and source_id = tests.id('dsr1') and title = 'Permintaan privasi baru'),
                'a new data subject request notifies the privacy officer');
select tests.ok(not exists (select 1 from dispatch.service_jobs)
                or exists (select 1 from app.notifications where source_type = 'service_job'),
                'service jobs notify the partner or the reviewers');
select tests.ok(not exists (select 1 from service.mosque_wifi_services)
                or exists (select 1 from app.notifications where source_type = 'mosque_wifi_service'),
                'WiFi service changes notify the mosque');
select tests.ok(not exists (select 1 from partner.isp_partners p where p.application_status <> 'draft')
                or exists (select 1 from app.notifications where source_type = 'isp_partner'),
                'ISP partner status changes notify someone');
select tests.ok(not exists (select 1 from privacy.consent_records where consent_status = 'withdrawn')
                or exists (select 1 from app.notifications where source_type = 'consent_record'
                             and title = 'Persetujuan warga ditarik'),
                'a withdrawn consent notifies the official team');

\o
select 'workflow events in-app: ok' as result;
