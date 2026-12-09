-- Mosque document malware scan test: outbox request on upload, worker-only
-- claim/settle functions, verdict effects, alerts and approval guard.
-- Runs after 10_-30_ in the same disposable database and reuses their fixtures
-- (mosque_a belongs to u_mosque_a; security holds security_admin).

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

grant select on tests.ids to worker_runtime;

create function tests.add_document(p_name text) returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into mosque.mosque_documents (mosque_id, document_type, storage_bucket, storage_object_path,
                                       original_filename, mime_type, file_size_bytes, checksum_sha256, uploaded_by)
  values (tests.id('mosque_a'), 'takmir_decree', 'mosque-documents',
          'mosque/' || tests.id('mosque_a') || '/' || gen_random_uuid() || '.pdf', p_name || '.pdf',
          'application/pdf', 2048, repeat('d', 64), tests.id('u_mosque_a'))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function tests.add_document(text) to api_runtime;

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.put('doc_clean', tests.add_document('sk-bersih'));
select tests.put('doc_bad', tests.add_document('sk-berbahaya'));
select tests.put('doc_fail', tests.add_document('sk-gagal'));
select tests.fails($$select * from integration.claim_mosque_document_scan_events('api', 5)$$, 'permission denied',
                   'the API role cannot claim scan events');
select tests.fails(format($$select mosque.settle_document_scan(%L, 'clean')$$, tests.id('doc_bad')),
                   'permission denied', 'the API role cannot record a verdict');
reset role;

select tests.ok((select count(*) from integration.outbox_events
                 where event_type = 'mosque.document.scan_requested' and status = 'pending'
                   and aggregate_id in (tests.id('doc_clean'), tests.id('doc_bad'), tests.id('doc_fail'))) = 3,
                'every upload requests a scan in the same transaction');

select tests.login(null);
set role worker_runtime;
select tests.ok((select count(*) from integration.claim_mosque_document_scan_events('worker-a', 50)
                 where aggregate_id in (tests.id('doc_clean'), tests.id('doc_bad'), tests.id('doc_fail'))) = 3,
                'the worker claims mosque scan events');
select tests.ok((select count(*) from integration.claim_mosque_document_scan_events('worker-b', 50)) = 0,
                'claimed events are not handed out twice');
select tests.fails($$select * from integration.claim_mosque_document_scan_events('bad worker!', 5)$$,
                   'VALIDATION_ERROR', 'worker ids are validated');
select tests.ok((select checksum_sha256 = repeat('d', 64) and storage_bucket = 'mosque-documents'
                 from mosque.document_for_scan(tests.id('doc_clean'))), 'the worker reads the file facts');
select tests.fails('select 1 from mosque.mosque_documents', 'permission denied',
                   'the worker cannot read the documents table directly');
select tests.ok(mosque.settle_document_scan(tests.id('doc_clean'), 'clean'), 'a clean verdict is recorded');
select tests.ok(not mosque.settle_document_scan(tests.id('doc_clean'), 'infected'),
                'a settled document ignores repeated verdicts');
select tests.ok(mosque.settle_document_scan(tests.id('doc_bad'), 'infected'), 'an infected verdict is recorded');
select tests.fails(format($$select mosque.settle_document_scan(%L, 'failed')$$, tests.id('doc_fail')),
                   'VALIDATION_ERROR', 'a failed scan needs an error code');
select tests.ok(mosque.settle_document_scan(tests.id('doc_fail'), 'failed', 'MALWARE_SCANNER_UNAVAILABLE'),
                'a failed scan is recorded');
reset role;

select tests.ok((select scan_status = 'clean' and scan_completed_at is not null and scan_engine = 'clamd'
                 from mosque.mosque_documents where id = tests.id('doc_clean')), 'the clean document is marked clean');
select tests.ok((select scan_status = 'infected' and scan_error_code = 'MALWARE_DETECTED'
                 from mosque.mosque_documents where id = tests.id('doc_bad')), 'the infected document is quarantined');
select tests.ok((select scan_status = 'failed' and scan_error_code = 'MALWARE_SCANNER_UNAVAILABLE'
                 from mosque.mosque_documents where id = tests.id('doc_fail')), 'the failed document is marked failed');
select tests.ok(exists (select 1 from audit.audit_events where action = 'mosque.document.scan_infected'
                        and resource_id = tests.id('doc_bad') and outcome = 'failure'), 'malware is audited');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('u_mosque_a')
                        and source_id = tests.id('doc_bad') and link_path = '/mosque/documents'),
                'the uploader is told the document was rejected');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('security')
                        and source_id = tests.id('doc_bad')), 'security staff are alerted');
select tests.ok(not exists (select 1 from app.notifications where source_id = tests.id('doc_clean')),
                'clean documents raise no notification');
select tests.fails($$update mosque.mosque_documents set review_status = 'approved', reviewed_by = tests.id('security'),
                     reviewed_at = now() where id = tests.id('doc_bad')$$,
                   'check constraint', 'an infected document can never be approved');

\o
\echo 'ALL MOSQUE DOCUMENT SCAN DATABASE TESTS PASSED'
