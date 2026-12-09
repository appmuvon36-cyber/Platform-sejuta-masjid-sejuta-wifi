-- P1 database test: sponsorship, advertising, finance ledger and support
-- workflows, separation of duties and RLS under api_runtime
-- (RBAC_PERMISSION_MATRIX_v1.1 §7, §10; DATABASE_SCHEMA_v1.1 §26).
-- Runs after 10_p0_workflow_and_rls.sql in the same disposable database and
-- reuses its helpers (tests.*) and fixtures (campaign, svc, isp_a).

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

insert into auth.users (id, email)
select ('00000000-0000-4000-9000-' || lpad(to_hex(n), 12, '0'))::uuid, k || '@test.invalid'
from (values (1, 'spon_op1'), (2, 'spon_op2'), (3, 'spon_applicant'), (4, 'fin_op'), (5, 'fin_appr'),
             (6, 'ads_op1'), (7, 'ads_op2'), (8, 'support_op'), (9, 'requester'), (10, 'outsider')) v(n, k);
do $$
declare k text; n int := 0;
begin
  foreach k in array array['spon_op1', 'spon_op2', 'spon_applicant', 'fin_op', 'fin_appr', 'ads_op1', 'ads_op2',
                           'support_op', 'requester', 'outsider'] loop
    n := n + 1;
    perform tests.put(k, ('00000000-0000-4000-9000-' || lpad(to_hex(n), 12, '0'))::uuid);
  end loop;
end $$;

insert into app.role_assignments (profile_id, role_id, scope_type, grant_channel, reason)
select tests.id(u), r.id, 'platform', 'bootstrap', 'test bootstrap'
from (values ('spon_op1', 'sponsorship_operator'), ('spon_op2', 'sponsorship_operator'),
             ('fin_op', 'finance_operator'), ('fin_appr', 'finance_approver'),
             ('ads_op1', 'advertising_operator'), ('ads_op2', 'advertising_operator'),
             ('support_op', 'support_operator')) a(u, rk)
join app.roles r on r.key = a.rk;

-- ---------------------------------------------------------------------------
-- Sponsorship: inquiry -> onboarding -> independent verification
-- ---------------------------------------------------------------------------
select tests.login(tests.id('spon_applicant'));
set role api_runtime;
with x as (
  insert into sponsor.applications (applicant_profile_id, organization_name, organization_kind, contact_name,
                                    contact_email, contact_phone, program_interest, intended_amount)
  values (tests.id('spon_applicant'), 'PT Uji Sponsor', 'company', 'Kontak Uji', 'kontak@test.invalid',
          '081234567890', 'mosque_wifi', 50000000) returning id, reference_number)
select tests.put('spa', id), tests.ok(reference_number ~ '^SPA-[0-9]{6}-[0-9]{5}$', 'server generates the inquiry reference')
from x;
select tests.fails($$insert into sponsor.applications (applicant_profile_id, organization_name, organization_kind,
                     contact_name, contact_email, contact_phone, program_interest)
                     values (tests.id('spon_applicant'), 'PT Kedua', 'company', 'Kontak', 'k@test.invalid',
                             '08123456789', 'mosque_wifi')$$,
                   'sponsor_applications_open_uidx', 'one open inquiry per applicant');
select tests.fails($$insert into sponsor.applications (applicant_profile_id, organization_name, organization_kind,
                     contact_name, contact_email, contact_phone, program_interest)
                     values (tests.id('spon_applicant'), 'PT X', 'company', 'Kontak', 'k@test.invalid',
                             '+62-812', 'mosque_wifi')$$,
                   'check constraint', 'phone accepts digits only');
select tests.fails($$select sponsor.accept_application(tests.id('spa'), null)$$, 'FORBIDDEN',
                   'applicant cannot accept own inquiry');
reset role;

select tests.login(tests.id('outsider'));
set role api_runtime;
select tests.ok(tests.count('select 1 from sponsor.applications') = 0, 'other users cannot read inquiries');
reset role;

select tests.login(tests.id('spon_op1'));
set role api_runtime;
select tests.put('sponsor', sponsor.accept_application(tests.id('spa'), 'Dokumen lengkap'));
select tests.ok((select status from sponsor.applications where id = tests.id('spa')) = 'accepted',
                'operator accepts the inquiry');
select tests.fails($$update sponsor.sponsors set verification_status = 'verified' where id = tests.id('sponsor')$$,
                   'SELF_APPROVAL_FORBIDDEN', 'the onboarding operator cannot verify the sponsor');
select tests.fails($$insert into sponsor.sponsorships (sponsor_id, program_type, title, agreement_number,
                     committed_amount, start_date, end_date)
                     values (tests.id('sponsor'), 'mosque_wifi', 'Program Uji', 'AGR/TEST/001', 30000000,
                             current_date - 1, current_date + 365)$$,
                   'SPONSOR_NOT_VERIFIED', 'agreements require a verified sponsor');
reset role;

select tests.login(tests.id('spon_op2'));
set role api_runtime;
update sponsor.sponsors set verification_status = 'verified', risk_status = 'low' where id = tests.id('sponsor');
reset role;
select tests.ok((select o.status from app.organizations o join sponsor.sponsors s on s.organization_id = o.id
                 where s.id = tests.id('sponsor')) = 'approved', 'verification approves the sponsor organization');
select tests.ok(exists (select 1 from app.organization_members om join app.roles r on r.id = om.role_id
                        join sponsor.sponsors s on s.organization_id = om.organization_id
                        where s.id = tests.id('sponsor') and om.profile_id = tests.id('spon_applicant')
                          and r.key = 'sponsor_admin' and om.status = 'active'),
                'applicant becomes sponsor_admin');
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('spon_applicant')
                        and source_type = 'sponsor'), 'sponsor members are notified of verification');

-- Agreement: creator cannot activate
select tests.login(tests.id('spon_op1'));
set role api_runtime;
with x as (
  insert into sponsor.sponsorships (sponsor_id, program_type, title, agreement_number, committed_amount,
                                    start_date, end_date)
  values (tests.id('sponsor'), 'mosque_wifi', 'Program Uji', 'AGR/TEST/001', 30000000,
          current_date - 1, current_date + 365) returning id)
select tests.put('sp', id) from x;
select tests.fails($$update sponsor.sponsorships set status = 'active' where id = tests.id('sp')$$,
                   'SELF_APPROVAL_FORBIDDEN', 'agreement creator cannot activate it');
reset role;
select tests.login(tests.id('spon_op2'));
set role api_runtime;
update sponsor.sponsorships set status = 'active' where id = tests.id('sp');
select tests.fails($$update sponsor.sponsorships set funded_amount = 1 where id = tests.id('sp')$$,
                   'permission denied', 'funded amount is not writable by the API');
with x as (
  insert into sponsor.allocations (sponsorship_id, campaign_id, allocated_amount, purpose, allocated_by)
  values (tests.id('sp'), tests.id('campaign'), 10000000, 'installation', tests.id('spon_op2')) returning id)
select tests.put('alloc', id) from x;
reset role;

select tests.login(tests.id('spon_op1'));
set role api_runtime;
select tests.fails($$update sponsor.allocations set status = 'approved' where id = tests.id('alloc')$$,
                   'ALLOCATION_EXCEEDS_FUNDS', 'allocations cannot exceed funded amount');
reset role;

-- ---------------------------------------------------------------------------
-- Finance: chart of accounts, transaction posts a balanced journal and funds
-- the sponsorship; ledger is append-only
-- ---------------------------------------------------------------------------
select tests.login(tests.id('fin_op'));
set role api_runtime;
with x as (insert into finance.ledger_accounts (code, name, account_type) values ('1100', 'Bank Operasional', 'asset')
           returning id) select tests.put('acc_bank', id) from x;
with x as (insert into finance.ledger_accounts (code, name, account_type) values ('2100', 'Dana Sponsor Terikat', 'liability')
           returning id) select tests.put('acc_sponsor', id) from x;
with x as (insert into finance.ledger_accounts (code, name, account_type) values ('5100', 'Biaya Mitra ISP', 'expense')
           returning id) select tests.put('acc_isp', id) from x;
with x as (
  insert into finance.transactions (direction, category, counterparty_type, counterparty_name, sponsorship_id, amount,
                                    occurred_on, payment_method, external_reference, description,
                                    debit_account_id, credit_account_id, recorded_by)
  values ('inflow', 'sponsorship_payment', 'sponsor', 'PT Uji Sponsor', tests.id('sp'), 20000000, current_date,
          'bank_transfer', 'BANKREF-0001', 'Pembayaran termin 1', tests.id('acc_bank'), tests.id('acc_sponsor'),
          tests.id('fin_op')) returning id, journal_id, reference_number)
select tests.put('tx1', id), tests.ok(journal_id is not null and reference_number like 'TRX-%',
                                       'recording a transaction posts its journal')
from x;
select tests.ok((select sum(debit) = sum(credit) and count(*) = 2 from finance.ledger_entries
                 where journal_id = (select journal_id from finance.transactions where id = tests.id('tx1'))),
                'journal is balanced double entry');
select tests.fails($$update finance.transactions set amount = 1 where id = tests.id('tx1')$$,
                   'permission denied', 'transaction amount cannot be overwritten');
select tests.fails($$update finance.transactions set status = 'reversed' where id = tests.id('tx1')$$,
                   'DUAL_APPROVAL_REQUIRED', 'reversal requires an approved adjustment');
select tests.fails($$delete from finance.ledger_entries$$, 'permission denied', 'ledger entries cannot be deleted');
update finance.transactions set status = 'reconciled', reconciliation_reference = 'MUTASI-0001'
 where id = tests.id('tx1');
reset role;
select tests.ok((select funded_amount from sponsor.sponsorships where id = tests.id('sp')) = 20000000,
                'sponsorship payment raises the funded amount');
select tests.fails($$update finance.ledger_entries set debit = 0$$, 'APPEND_ONLY', 'ledger is append-only even for the owner');

select tests.login(tests.id('spon_op1'));
set role api_runtime;
update sponsor.allocations set status = 'approved' where id = tests.id('alloc');
reset role;
select tests.ok((select status from sponsor.allocations where id = tests.id('alloc')) = 'approved',
                'independent operator approves a funded allocation');

-- Sponsor portal sees only its own agreement and approved allocations
select tests.login(tests.id('spon_applicant'));
set role api_runtime;
select tests.ok(tests.count('select 1 from sponsor.sponsorships') = 1
                and tests.count('select 1 from sponsor.allocations') = 1, 'sponsor reads own agreement and allocations');
select tests.ok(tests.count('select 1 from finance.transactions') = 0, 'sponsor cannot read platform finance');
update sponsor.sponsors set public_acknowledgement = true, public_name = 'PT Uji Sponsor' where id = tests.id('sponsor');
select tests.fails($$update sponsor.sponsors set verification_status = 'suspended' where id = tests.id('sponsor')$$,
                   'FORBIDDEN', 'sponsor cannot change its verification');
reset role;
select tests.ok((select count(*) from analytics.v_public_sponsors) = 1, 'consented verified sponsor is acknowledged publicly');

-- ISP users never see finance or sponsorship
select tests.login(tests.id('isp_a_admin'));
set role api_runtime;
select tests.ok(tests.count('select 1 from finance.transactions') = 0
                and tests.count('select 1 from finance.ledger_entries') = 0
                and tests.count('select 1 from sponsor.sponsorships') = 0, 'ISP roles cannot read finance or sponsorship');
reset role;

-- Reversal: requester cannot approve; approver posts the mirror journal
select tests.login(tests.id('fin_op'));
set role api_runtime;
with x as (
  insert into finance.ledger_adjustments (adjustment_type, transaction_id, posting_date, reason, evidence_reference,
                                          requested_by)
  values ('reversal', tests.id('tx1'), current_date, 'Transfer ganda dari bank sponsor', 'MEMO-001', tests.id('fin_op'))
  returning id) select tests.put('adj_rev', id) from x;
select tests.fails($$update finance.ledger_adjustments set status = 'approved' where id = tests.id('adj_rev')$$,
                   'finance.ledger_adjustment.approve', 'requester cannot approve own adjustment');
reset role;
select tests.login(tests.id('fin_appr'));
set role api_runtime;
select tests.fails($$update finance.ledger_adjustments set status = 'approved' where id = tests.id('adj_rev')$$,
                   'ALLOCATION_EXCEEDS_FUNDS', 'reversal cannot strand approved allocations');
with u as (update finance.transactions set reconciliation_note = 'ubah' where id = tests.id('tx1') returning 1)
select tests.ok((select count(*) from u) = 0, 'finance approver cannot edit source transactions');
update finance.ledger_adjustments set status = 'rejected', decision_note = 'Alokasi masih aktif' where id = tests.id('adj_rev');
reset role;

-- Correction with lines
select tests.login(tests.id('fin_op'));
set role api_runtime;
with x as (
  insert into finance.ledger_adjustments (adjustment_type, posting_date, reason, evidence_reference, requested_by)
  values ('correction', current_date, 'Reklasifikasi biaya mitra ke dana terikat', 'MEMO-002', tests.id('fin_op'))
  returning id) select tests.put('adj_cor', id) from x;
insert into finance.ledger_adjustment_lines (adjustment_id, account_id, debit, credit)
values (tests.id('adj_cor'), tests.id('acc_isp'), 1500000, 0), (tests.id('adj_cor'), tests.id('acc_bank'), 0, 1500000);
reset role;
select tests.login(tests.id('fin_appr'));
set role api_runtime;
update finance.ledger_adjustments set status = 'approved' where id = tests.id('adj_cor');
select tests.ok((select journal_id is not null from finance.ledger_adjustments where id = tests.id('adj_cor')),
                'approved correction posts its journal');
reset role;

-- Settlement dual control
select tests.login(tests.id('fin_op'));
set role api_runtime;
with x as (
  insert into finance.settlements (isp_partner_id, period_start, period_end, gross_amount, contract_reference, prepared_by)
  values (tests.id('isp_a'), current_date - 30, current_date, 5000000, 'KONTRAK-ISP-A', tests.id('fin_op')) returning id)
select tests.put('stl', id) from x;
update finance.settlements set status = 'submitted' where id = tests.id('stl');
select tests.fails($$update finance.settlements set status = 'approved' where id = tests.id('stl')$$,
                   'finance.settlement.approve', 'preparer cannot approve own settlement');
reset role;
select tests.login(tests.id('fin_appr'));
set role api_runtime;
update finance.settlements set status = 'approved' where id = tests.id('stl');
reset role;
select tests.ok(exists (select 1 from app.notifications where profile_id = tests.id('fin_op') and source_type = 'settlement'),
                'preparer is notified of the decision');

-- ---------------------------------------------------------------------------
-- Advertising: reviewer must differ from creator; delivery only when published
-- ---------------------------------------------------------------------------
select tests.login(tests.id('ads_op1'));
set role api_runtime;
with x as (insert into ads.advertisers (name, billing_email) values ('Pengiklan Uji', 'billing@test.invalid') returning id)
select tests.put('adv', id) from x;
with x as (insert into ads.placements (key, name, page_context, format) values ('home.banner', 'Banner beranda', 'public_home', 'banner')
           returning id) select tests.put('plc', id) from x;
with x as (
  insert into ads.ad_campaigns (advertiser_id, name, objective, start_at, end_at, budget)
  values (tests.id('adv'), 'Iklan Uji', 'awareness', now() - interval '1 hour', now() + interval '30 days', 1000000)
  returning id) select tests.put('adc', id) from x;
select tests.fails($$update ads.ad_campaigns set status = 'in_review' where id = tests.id('adc')$$,
                   'needs at least one creative', 'review requires creative and placement');
insert into ads.creatives (ad_campaign_id, headline, landing_url)
values (tests.id('adc'), 'Dukung WiFi Masjid', 'https://example.org/promo');
insert into ads.ad_campaign_placements (ad_campaign_id, placement_id) values (tests.id('adc'), tests.id('plc'));
update ads.ad_campaigns set status = 'in_review' where id = tests.id('adc');
select tests.fails($$update ads.ad_campaigns set status = 'approved' where id = tests.id('adc')$$,
                   'SELF_APPROVAL_FORBIDDEN', 'submitter cannot approve own ad');
reset role;
select tests.login(tests.id('ads_op2'));
set role api_runtime;
update ads.ad_campaigns set status = 'approved' where id = tests.id('adc');
update ads.advertisers set verification_status = 'verified' where id = tests.id('adv');
select tests.ok(not exists (select 1 from ads.eligible_ads('home.banner')), 'approved but unpublished ads are not delivered');
update ads.ad_campaigns set status = 'published' where id = tests.id('adc');
select tests.ok((select count(*) from ads.eligible_ads('home.banner')) = 1, 'published ad is delivered');
select tests.ok(ads.record_event(tests.id('adc'), tests.id('plc'), 'impression', repeat('a', 64), false)
                and not ads.record_event(tests.id('adc'), tests.id('plc'), 'impression', repeat('a', 64), false),
                'duplicate ad events are deduplicated');
reset role;

-- ---------------------------------------------------------------------------
-- Support: requester sees own ticket and public events only
-- ---------------------------------------------------------------------------
select tests.login(tests.id('requester'));
set role api_runtime;
with x as (
  insert into support.tickets (requester_profile_id, subject, category)
  values (tests.id('requester'), 'Tidak bisa masuk ke akun', 'account') returning id, ticket_number)
select tests.put('tkt', id), tests.ok(ticket_number like 'TKT-%', 'server generates the ticket number') from x;
insert into support.ticket_events (ticket_id, event_type, visibility, body)
values (tests.id('tkt'), 'message', 'public', 'Saya lupa kata sandi');
select tests.fails($$insert into support.ticket_events (ticket_id, event_type, visibility, body)
                     values (tests.id('tkt'), 'internal_note', 'internal', 'x')$$,
                   'FORBIDDEN', 'requester cannot add internal notes');
select tests.fails($$update support.tickets set assigned_to = tests.id('support_op') where id = tests.id('tkt')$$,
                   'FORBIDDEN', 'requester cannot assign');
reset role;

select tests.login(tests.id('outsider'));
set role api_runtime;
select tests.ok(tests.count('select 1 from support.tickets') = 0, 'other users cannot read the ticket');
reset role;

select tests.login(tests.id('support_op'));
set role api_runtime;
update support.tickets set assigned_to = tests.id('support_op'), status = 'in_progress' where id = tests.id('tkt');
insert into support.ticket_events (ticket_id, event_type, visibility, body)
values (tests.id('tkt'), 'internal_note', 'internal', 'Cek log autentikasi'),
       (tests.id('tkt'), 'message', 'public', 'Silakan atur ulang kata sandi dari halaman masuk.');
select tests.fails($$update support.tickets set status = 'resolved' where id = tests.id('tkt')$$,
                   'resolution summary required', 'resolving requires a summary');
update support.tickets set status = 'resolved', resolution_summary = 'Panduan reset kata sandi dikirim'
 where id = tests.id('tkt');
reset role;

select tests.login(tests.id('requester'));
set role api_runtime;
select tests.ok(tests.count('select 1 from support.ticket_events where ticket_id = tests.id(''tkt'') and visibility = ''internal''') = 0,
                'internal notes are hidden from the requester');
select tests.ok((select first_response_at is not null from support.tickets where id = tests.id('tkt')),
                'first operator reply is timestamped');
update support.tickets set status = 'closed', satisfaction_rating = 5 where id = tests.id('tkt');
select tests.ok(tests.count('select 1 from app.notifications where source_type = ''ticket''') >= 2,
                'requester is notified of replies and status changes');
select tests.fails($$update app.notifications set title = 'x'$$, 'permission denied', 'notification content is immutable');
reset role;

\o
\echo 'ALL P1 DATABASE TESTS PASSED'
