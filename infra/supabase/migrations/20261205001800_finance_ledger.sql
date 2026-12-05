-- 0012_finance_ledger (logical group 0012; timestamped after 0011 sponsorship).
-- Chart of accounts, append-only double-entry ledger, finance transactions with
-- reconciliation, ledger adjustments and reversals under dual approval,
-- invoices and ISP settlements.
-- Source: DATABASE_SCHEMA_v1.1 §16, §2.10, §4.3; RBAC_PERMISSION_MATRIX_v1.1 §4, §6.3, §7, §10;
--         API_CONTRACTS_v1.1 §9.3; IMPLEMENTATION_ROADMAP_v1.1 Phase 09.
--
-- Not created on purpose: commission rules/events. The commission model and ISP
-- pricing are open decisions (MASTER_PRD §19); settlement amounts are entered by
-- finance from the signed agreement until that decision exists.
-- The chart of accounts is not seeded: it is an accounting decision made by the
-- finance team through the API (audited), not a repository default.

create schema if not exists finance;
do $$
declare
  r text;
begin
  execute 'revoke all on schema finance from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema finance from %I', r);
      execute format('alter default privileges in schema finance revoke all on tables from %I', r);
      execute format('alter default privileges in schema finance revoke all on functions from %I', r);
    end if;
  end loop;
  execute 'alter default privileges in schema finance revoke execute on functions from public';
end
$$;
grant usage on schema finance to api_runtime;

-- ---------------------------------------------------------------------------
-- 1. Permission catalogue (RBAC §3-§4: finance_operator F/C, finance_approver A,
-- auditor R). ISP and mosque roles receive nothing here.
-- ---------------------------------------------------------------------------
insert into app.permissions (key, description) values
  ('finance.summary.read',              'Read aggregated financial overview and reports'),
  ('finance.account.manage',            'Maintain the chart of ledger accounts'),
  ('finance.ledger.read',               'Read ledger journals and entries'),
  ('finance.transaction.read',          'Read finance transactions'),
  ('finance.transaction.record',        'Record finance transactions and post their journal'),
  ('finance.transaction.reconcile',     'Reconcile finance transactions against bank statements'),
  ('finance.ledger_adjustment.request', 'Request ledger adjustments and transaction reversals'),
  ('finance.ledger_adjustment.approve', 'Independently approve ledger adjustments and reversals'),
  ('finance.invoice.manage',            'Issue, void and settle invoices'),
  ('finance.settlement.manage',         'Prepare and submit partner settlements'),
  ('finance.settlement.approve',        'Independently approve partner settlements');

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('finance_operator', 'finance.summary.read'),
  ('finance_operator', 'finance.account.manage'),
  ('finance_operator', 'finance.ledger.read'),
  ('finance_operator', 'finance.transaction.read'),
  ('finance_operator', 'finance.transaction.record'),
  ('finance_operator', 'finance.transaction.reconcile'),
  ('finance_operator', 'finance.ledger_adjustment.request'),
  ('finance_operator', 'finance.invoice.manage'),
  ('finance_operator', 'finance.settlement.manage'),
  ('finance_operator', 'sponsorship.sponsor.read'),
  ('finance_operator', 'sponsorship.agreement.read'),
  ('finance_operator', 'isp_partner.read'),
  ('finance_approver', 'finance.summary.read'),
  ('finance_approver', 'finance.ledger.read'),
  ('finance_approver', 'finance.transaction.read'),
  ('finance_approver', 'finance.ledger_adjustment.approve'),
  ('finance_approver', 'finance.settlement.approve'),
  ('auditor', 'finance.summary.read'),
  ('auditor', 'finance.ledger.read'),
  ('auditor', 'finance.transaction.read')
) as m(role_key, permission_key)
join app.roles r on r.key = m.role_key
join app.permissions p on p.key = m.permission_key;

-- ---------------------------------------------------------------------------
-- 2. finance.ledger_accounts (DATABASE_SCHEMA §16.5)
-- ---------------------------------------------------------------------------
create table finance.ledger_accounts (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique check (code ~ '^[0-9]{3,10}$'),
  name          text not null check (char_length(name) between 3 and 120),
  account_type  text not null check (account_type in ('asset', 'liability', 'equity', 'revenue', 'expense')),
  currency      char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  status        text not null default 'active' check (status in ('active', 'inactive')),
  description   text check (description is null or char_length(description) <= 500),
  created_by    uuid references app.profiles (id),
  updated_by    uuid references app.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
select app.make_mutable('finance.ledger_accounts');

create or replace function finance.guard_account()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.code, new.account_type, new.currency) is distinct from (old.code, old.account_type, old.currency)
     and exists (select 1 from finance.ledger_entries e where e.account_id = old.id) then
    raise exception 'IMMUTABLE_FIELDS: an account with postings keeps its code, type and currency'
      using errcode = '42501';
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Journals and entries: append-only double entry (DATABASE_SCHEMA §16.6).
-- Rows are written only by finance.post_journal (SECURITY DEFINER).
-- ---------------------------------------------------------------------------
create table finance.journals (
  id                   uuid primary key default gen_random_uuid(),
  journal_number       text not null unique,
  posting_date         date not null,
  description          text not null check (char_length(description) between 3 and 300),
  source_type          text not null check (source_type in ('transaction', 'adjustment', 'reversal')),
  source_id            uuid not null,
  reverses_journal_id  uuid references finance.journals (id),
  posted_by            uuid not null references app.profiles (id),
  approved_by          uuid references app.profiles (id),
  posted_at            timestamptz not null default now(),
  request_id           text,
  check (approved_by is null or approved_by <> posted_by)
);
select app.make_append_only('finance.journals');
create index journals_source_idx on finance.journals (source_type, source_id);
create index journals_posting_idx on finance.journals (posting_date desc);
create unique index journals_single_reversal_uidx on finance.journals (reverses_journal_id)
  where reverses_journal_id is not null;

create table finance.ledger_entries (
  id           uuid primary key default gen_random_uuid(),
  journal_id   uuid not null references finance.journals (id),
  account_id   uuid not null references finance.ledger_accounts (id),
  debit        numeric(18,2) not null default 0 check (debit >= 0),
  credit       numeric(18,2) not null default 0 check (credit >= 0),
  currency     char(3) not null check (currency ~ '^[A-Z]{3}$'),
  description  text check (description is null or char_length(description) <= 300),
  created_at   timestamptz not null default now(),
  check ((debit > 0) <> (credit > 0))
);
select app.make_append_only('finance.ledger_entries');
create index ledger_entries_journal_idx on finance.ledger_entries (journal_id);
create index ledger_entries_account_idx on finance.ledger_entries (account_id, created_at desc);

create trigger a_guard_account before update on finance.ledger_accounts
  for each row execute function finance.guard_account();

-- Debits equal credits per journal and currency, checked at commit.
create or replace function finance.check_journal_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from finance.ledger_entries e where e.journal_id = new.journal_id
             group by e.currency having sum(e.debit) <> sum(e.credit)) then
    raise exception 'LEDGER_UNBALANCED: journal % does not balance', new.journal_id using errcode = '23514';
  end if;
  return null;
end
$$;
create constraint trigger check_journal_balance after insert on finance.ledger_entries
  deferrable initially deferred for each row execute function finance.check_journal_balance();

-- p_lines: [{"account_id": uuid, "debit": "0.00", "credit": "0.00", "description": text}]
create or replace function finance.post_journal(p_source_type text, p_source_id uuid, p_description text,
                                                p_posting_date date, p_currency char(3), p_lines jsonb,
                                                p_approved_by uuid default null,
                                                p_reverses uuid default null,
                                                p_initiator uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := app.current_profile_id();
  v_journal uuid;
  v_line    jsonb;
  v_debit   numeric(18,2) := 0;
  v_credit  numeric(18,2) := 0;
  v_account finance.ledger_accounts%rowtype;
begin
  if v_actor is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 2 or jsonb_array_length(p_lines) > 50 then
    raise exception 'VALIDATION_ERROR: a journal needs 2-50 lines' using errcode = '22023';
  end if;
  if p_posting_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'VALIDATION_ERROR: posting date cannot be in the future' using errcode = '22023';
  end if;
  insert into finance.journals (journal_number, posting_date, description, source_type, source_id,
                                reverses_journal_id, posted_by, approved_by, request_id)
  values (app.next_reference('JRN'), p_posting_date, p_description, p_source_type, p_source_id,
          p_reverses, coalesce(p_initiator, v_actor), p_approved_by, app.current_request_id())
  returning id into v_journal;

  for v_line in select * from jsonb_array_elements(p_lines) loop
    select * into v_account from finance.ledger_accounts where id = (v_line ->> 'account_id')::uuid;
    if v_account.id is null or v_account.status <> 'active' then
      raise exception 'VALIDATION_ERROR: ledger account is unknown or inactive' using errcode = '22023';
    end if;
    if v_account.currency <> p_currency then
      raise exception 'VALIDATION_ERROR: account currency does not match the journal' using errcode = '22023';
    end if;
    insert into finance.ledger_entries (journal_id, account_id, debit, credit, currency, description)
    values (v_journal, v_account.id, coalesce((v_line ->> 'debit')::numeric(18,2), 0),
            coalesce((v_line ->> 'credit')::numeric(18,2), 0), p_currency, v_line ->> 'description');
    v_debit := v_debit + coalesce((v_line ->> 'debit')::numeric(18,2), 0);
    v_credit := v_credit + coalesce((v_line ->> 'credit')::numeric(18,2), 0);
  end loop;
  if v_debit <> v_credit or v_debit = 0 then
    raise exception 'LEDGER_UNBALANCED: debit % credit %', v_debit, v_credit using errcode = '23514';
  end if;
  perform audit.record('finance.journal.post', 'journal', v_journal, 'success', null,
                       jsonb_build_object('source_type', p_source_type, 'source_id', p_source_id));
  return v_journal;
end
$$;
revoke all on function finance.post_journal(text, uuid, text, date, char, jsonb, uuid, uuid, uuid) from public;

-- Mirror of a journal with debits and credits swapped.
create or replace function finance.reversal_lines(p_journal uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('account_id', e.account_id, 'debit', e.credit,
                                               'credit', e.debit, 'description', 'Pembalikan')
                            order by e.created_at, e.id), '[]'::jsonb)
  from finance.ledger_entries e where e.journal_id = p_journal
$$;
revoke all on function finance.reversal_lines(uuid) from public;

-- ---------------------------------------------------------------------------
-- 4. finance.transactions (DATABASE_SCHEMA §16.7 payment records). Recording a
-- transaction posts its balanced journal in the same transaction. Content is
-- immutable; reconciliation fields are the only operator update; reversal is
-- an approved adjustment.
-- ---------------------------------------------------------------------------
create table finance.transactions (
  id                        uuid primary key default gen_random_uuid(),
  reference_number          text not null unique,
  direction                 text not null check (direction in ('inflow', 'outflow')),
  category                  text not null check (category in (
                              'sponsorship_payment', 'advertising_payment', 'partner_settlement',
                              'operational_expense', 'refund', 'other_income', 'other_expense')),
  counterparty_type         text not null check (counterparty_type in ('sponsor', 'advertiser', 'isp', 'vendor', 'other')),
  counterparty_name         text not null check (char_length(counterparty_name) between 2 and 200),
  sponsorship_id            uuid references sponsor.sponsorships (id),
  amount                    numeric(18,2) not null check (amount > 0),
  currency                  char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  occurred_on               date not null,
  payment_method            text not null check (payment_method in ('bank_transfer', 'virtual_account', 'cash', 'other')),
  external_reference        text check (external_reference is null or char_length(external_reference) between 3 and 120),
  description               text not null check (char_length(description) between 3 and 300),
  debit_account_id          uuid not null references finance.ledger_accounts (id),
  credit_account_id         uuid not null references finance.ledger_accounts (id),
  journal_id                uuid references finance.journals (id),
  status                    text not null default 'recorded' check (status in ('recorded', 'reconciled', 'reversed')),
  reconciled_by             uuid references app.profiles (id),
  reconciled_at             timestamptz,
  reconciliation_reference  text check (reconciliation_reference is null or char_length(reconciliation_reference) between 3 and 120),
  reconciliation_note       text check (reconciliation_note is null or char_length(reconciliation_note) <= 500),
  reversed_at               timestamptz,
  recorded_by               uuid not null references app.profiles (id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  check (debit_account_id <> credit_account_id),
  check (category <> 'sponsorship_payment' or (direction = 'inflow' and sponsorship_id is not null)),
  check (sponsorship_id is null or category = 'sponsorship_payment'),
  check (status <> 'reconciled' or (reconciled_by is not null and reconciled_at is not null
                                    and reconciliation_reference is not null)),
  check (status <> 'reversed' or reversed_at is not null)
);
select app.make_mutable('finance.transactions');
create index transactions_occurred_idx on finance.transactions (occurred_on desc, id);
create index transactions_status_idx on finance.transactions (status, occurred_on desc);
create index transactions_sponsorship_idx on finance.transactions (sponsorship_id) where sponsorship_id is not null;
create unique index transactions_external_ref_uidx on finance.transactions (payment_method, external_reference)
  where external_reference is not null;

create or replace function finance.prepare_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sp sponsor.sponsorships%rowtype;
begin
  if tg_op = 'INSERT' then
    if pg_trigger_depth() <= 1 then
      perform app.require_permission(app.has_permission('finance.transaction.record'), 'finance.transaction.record');
    end if;
    if new.category = 'sponsorship_payment' then
      select * into v_sp from sponsor.sponsorships where id = new.sponsorship_id for update;
      if v_sp.status is distinct from 'active' then
        raise exception 'SPONSORSHIP_NOT_ACTIVE' using errcode = '22023';
      end if;
      if v_sp.currency <> new.currency then
        raise exception 'VALIDATION_ERROR: payment currency must match the agreement' using errcode = '22023';
      end if;
    end if;
    new.reference_number := app.next_reference('TRX');
    new.recorded_by := app.current_profile_id();
    new.status := 'recorded';
    new.reconciled_by := null;
    new.reconciled_at := null;
    new.reversed_at := null;
    new.journal_id := finance.post_journal(
      'transaction', new.id, new.description, new.occurred_on, new.currency,
      jsonb_build_array(
        jsonb_build_object('account_id', new.debit_account_id, 'debit', new.amount, 'credit', 0,
                           'description', new.counterparty_name),
        jsonb_build_object('account_id', new.credit_account_id, 'debit', 0, 'credit', new.amount,
                           'description', new.counterparty_name)));
    return new;
  end if;

  if (new.reference_number, new.direction, new.category, new.counterparty_type, new.counterparty_name,
      new.sponsorship_id, new.amount, new.currency, new.occurred_on, new.payment_method, new.external_reference,
      new.description, new.debit_account_id, new.credit_account_id, new.journal_id, new.recorded_by, new.created_at)
     is distinct from
     (old.reference_number, old.direction, old.category, old.counterparty_type, old.counterparty_name,
      old.sponsorship_id, old.amount, old.currency, old.occurred_on, old.payment_method, old.external_reference,
      old.description, old.debit_account_id, old.credit_account_id, old.journal_id, old.recorded_by, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: posted transactions cannot change; request an adjustment' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) = ('recorded', 'reconciled') then
      if pg_trigger_depth() <= 1 then
        perform app.require_permission(app.has_permission('finance.transaction.reconcile'), 'finance.transaction.reconcile');
      end if;
      new.reconciled_by := app.current_profile_id();
      new.reconciled_at := now();
    elsif (old.status, new.status) in (('recorded', 'reversed'), ('reconciled', 'reversed')) then
      if pg_trigger_depth() <= 1 then
        raise exception 'DUAL_APPROVAL_REQUIRED: reversals are posted by an approved adjustment' using errcode = '42501';
      end if;
      new.reversed_at := now();
    else
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
    end if;
  elsif (new.reconciliation_reference, new.reconciliation_note) is distinct from
        (old.reconciliation_reference, old.reconciliation_note) then
    raise exception 'IMMUTABLE_FIELDS: reconciliation details are recorded once' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_prepare_transaction before insert or update on finance.transactions
  for each row execute function finance.prepare_transaction();

-- Sponsorship funding follows the ledger: payments add, reversals subtract.
create or replace function finance.sync_sponsorship_funding()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_funded    numeric(18,2);
  v_allocated numeric(18,2);
begin
  if new.category <> 'sponsorship_payment' then
    return null;
  end if;
  if tg_op = 'INSERT' then
    update sponsor.sponsorships set funded_amount = funded_amount + new.amount where id = new.sponsorship_id;
  elsif new.status = 'reversed' and old.status <> 'reversed' then
    select funded_amount - new.amount into v_funded from sponsor.sponsorships where id = new.sponsorship_id for update;
    select coalesce(sum(allocated_amount), 0) into v_allocated from sponsor.allocations
     where sponsorship_id = new.sponsorship_id and status = 'approved';
    if v_funded < v_allocated then
      raise exception 'ALLOCATION_EXCEEDS_FUNDS: release allocations before reversing this payment' using errcode = '23514';
    end if;
    update sponsor.sponsorships set funded_amount = v_funded where id = new.sponsorship_id;
  end if;
  return null;
end
$$;
create trigger sync_sponsorship_funding after insert or update of status on finance.transactions
  for each row execute function finance.sync_sponsorship_funding();

-- ---------------------------------------------------------------------------
-- 5. Ledger adjustments and reversals with dual approval (RBAC §7):
-- the requester can never approve; approval posts the journal atomically.
-- ---------------------------------------------------------------------------
create table finance.ledger_adjustments (
  id                  uuid primary key default gen_random_uuid(),
  adjustment_number   text not null unique,
  adjustment_type     text not null check (adjustment_type in ('correction', 'reversal')),
  transaction_id      uuid references finance.transactions (id),
  currency            char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  posting_date        date not null,
  reason              text not null check (char_length(reason) between 10 and 1000),
  evidence_reference  text not null check (char_length(evidence_reference) between 3 and 200),
  status              text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_by        uuid not null references app.profiles (id),
  decided_by          uuid references app.profiles (id),
  decided_at          timestamptz,
  decision_note       text check (decision_note is null or char_length(decision_note) <= 1000),
  journal_id          uuid references finance.journals (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check ((adjustment_type = 'reversal') = (transaction_id is not null)),
  check (decided_by is null or decided_by <> requested_by),
  check ((status in ('approved', 'rejected')) = (decided_by is not null and decided_at is not null)),
  check ((status = 'approved') = (journal_id is not null)),
  check (status <> 'rejected' or decision_note is not null)
);
select app.make_mutable('finance.ledger_adjustments');
create index ledger_adjustments_status_idx on finance.ledger_adjustments (status, created_at desc);
create unique index ledger_adjustments_open_reversal_uidx on finance.ledger_adjustments (transaction_id)
  where adjustment_type = 'reversal' and status in ('pending', 'approved');

create table finance.ledger_adjustment_lines (
  id             uuid primary key default gen_random_uuid(),
  adjustment_id  uuid not null references finance.ledger_adjustments (id) on delete restrict,
  account_id     uuid not null references finance.ledger_accounts (id),
  debit          numeric(18,2) not null default 0 check (debit >= 0),
  credit         numeric(18,2) not null default 0 check (credit >= 0),
  description    text check (description is null or char_length(description) <= 300),
  created_at     timestamptz not null default now(),
  check ((debit > 0) <> (credit > 0))
);
select app.make_append_only('finance.ledger_adjustment_lines');
create index ledger_adjustment_lines_adjustment_idx on finance.ledger_adjustment_lines (adjustment_id);

create or replace function finance.guard_adjustment_line()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_adj finance.ledger_adjustments%rowtype;
begin
  select * into v_adj from finance.ledger_adjustments where id = new.adjustment_id;
  if v_adj.status <> 'pending' or v_adj.adjustment_type <> 'correction' then
    raise exception 'IMMUTABLE_FIELDS: lines can only be added to a pending correction' using errcode = '42501';
  end if;
  if v_adj.requested_by is distinct from app.current_profile_id() then
    raise exception 'FORBIDDEN: only the requester adds lines' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_guard_adjustment_line before insert on finance.ledger_adjustment_lines
  for each row execute function finance.guard_adjustment_line();

create or replace function finance.prepare_adjustment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
  v_tx    finance.transactions%rowtype;
  v_lines jsonb;
begin
  if tg_op = 'INSERT' then
    if pg_trigger_depth() <= 1 then
      perform app.require_permission(app.has_permission('finance.ledger_adjustment.request'),
                                     'finance.ledger_adjustment.request');
    end if;
    if new.adjustment_type = 'reversal' then
      select * into v_tx from finance.transactions where id = new.transaction_id;
      if v_tx.id is null or v_tx.status = 'reversed' then
        raise exception 'INVALID_STATE_TRANSITION: transaction cannot be reversed' using errcode = '55000';
      end if;
      new.currency := v_tx.currency;
    end if;
    new.adjustment_number := app.next_reference('ADJ');
    new.requested_by := v_actor;
    new.status := 'pending';
    new.decided_by := null;
    new.decided_at := null;
    new.journal_id := null;
    return new;
  end if;

  if (new.adjustment_number, new.adjustment_type, new.transaction_id, new.currency, new.posting_date, new.reason,
      new.evidence_reference, new.requested_by, new.created_at)
     is distinct from
     (old.adjustment_number, old.adjustment_type, old.transaction_id, old.currency, old.posting_date, old.reason,
      old.evidence_reference, old.requested_by, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: adjustment content cannot change' using errcode = '42501';
  end if;
  if new.status is not distinct from old.status then
    raise exception 'INVALID_STATE_TRANSITION: no status change' using errcode = '55000';
  end if;
  if old.status <> 'pending' then
    raise exception 'INVALID_STATE_TRANSITION: adjustment already %', old.status using errcode = '55000';
  end if;

  if new.status = 'cancelled' then
    if old.requested_by <> v_actor then
      raise exception 'FORBIDDEN: only the requester can cancel' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status not in ('approved', 'rejected') then
    raise exception 'INVALID_STATE_TRANSITION: pending -> %', new.status using errcode = '55000';
  end if;
  perform app.require_permission(app.has_permission('finance.ledger_adjustment.approve'),
                                 'finance.ledger_adjustment.approve');
  if old.requested_by = v_actor then
    raise exception 'SELF_APPROVAL_FORBIDDEN: the requester cannot decide the adjustment' using errcode = '42501';
  end if;
  new.decided_by := v_actor;
  new.decided_at := now();
  if new.status = 'rejected' then
    return new;
  end if;

  if old.adjustment_type = 'reversal' then
    select * into v_tx from finance.transactions where id = old.transaction_id for update;
    if v_tx.status = 'reversed' then
      raise exception 'INVALID_STATE_TRANSITION: transaction already reversed' using errcode = '55000';
    end if;
    new.journal_id := finance.post_journal('reversal', old.id, 'Pembalikan ' || v_tx.reference_number,
                                           old.posting_date, old.currency, finance.reversal_lines(v_tx.journal_id),
                                           v_actor, v_tx.journal_id, old.requested_by);
    update finance.transactions set status = 'reversed' where id = v_tx.id;
  else
    select coalesce(jsonb_agg(jsonb_build_object('account_id', l.account_id, 'debit', l.debit, 'credit', l.credit,
                                                 'description', l.description) order by l.created_at, l.id), '[]'::jsonb)
      into v_lines
      from finance.ledger_adjustment_lines l where l.adjustment_id = old.id;
    new.journal_id := finance.post_journal('adjustment', old.id, 'Penyesuaian ' || old.adjustment_number,
                                           old.posting_date, old.currency, v_lines, v_actor, null, old.requested_by);
  end if;
  return new;
end
$$;
create trigger a_prepare_adjustment before insert or update on finance.ledger_adjustments
  for each row execute function finance.prepare_adjustment();

create or replace function finance.notify_adjustment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_permission_holders('finance.ledger_adjustment.approve', 'finance',
      'Penyesuaian ledger menunggu persetujuan',
      'Pengajuan ' || new.adjustment_number || ' (' || case new.adjustment_type when 'reversal' then 'pembalikan'
        else 'koreksi' end || ') perlu persetujuan independen.', '/finance/audit', 'ledger_adjustment', new.id);
  elsif new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    perform app.notify_profile(new.requested_by, 'finance', 'Keputusan penyesuaian ledger',
      'Pengajuan ' || new.adjustment_number || ' berstatus ' || new.status || '.', '/finance/audit',
      'ledger_adjustment', new.id);
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    perform audit.record('finance.ledger_adjustment.' || new.status, 'ledger_adjustment', new.id, 'success', null,
                         jsonb_build_object('type', new.adjustment_type));
  end if;
  return null;
end
$$;
create trigger notify_adjustment after insert or update on finance.ledger_adjustments
  for each row execute function finance.notify_adjustment();

-- ---------------------------------------------------------------------------
-- 6. finance.invoices (DATABASE_SCHEMA §16.3)
-- ---------------------------------------------------------------------------
create table finance.invoices (
  id                    uuid primary key default gen_random_uuid(),
  invoice_number        text not null unique,
  invoice_type          text not null check (invoice_type in ('sponsorship', 'advertising', 'service_fee', 'other')),
  party_type            text not null check (party_type in ('sponsor', 'advertiser', 'isp', 'other')),
  party_name            text not null check (char_length(party_name) between 2 and 200),
  sponsorship_id        uuid references sponsor.sponsorships (id),
  ad_campaign_id        uuid references ads.ad_campaigns (id),
  issue_date            date not null,
  due_date              date not null,
  subtotal              numeric(18,2) not null check (subtotal > 0),
  tax                   numeric(18,2) not null default 0 check (tax >= 0),
  total                 numeric(18,2) generated always as (subtotal + tax) stored,
  currency              char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  description           text not null check (char_length(description) between 3 and 500),
  status                text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void')),
  paid_transaction_id   uuid unique references finance.transactions (id),
  void_reason           text check (void_reason is null or char_length(void_reason) <= 500),
  issued_by             uuid references app.profiles (id),
  issued_at             timestamptz,
  created_by            uuid references app.profiles (id),
  updated_by            uuid references app.profiles (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  version               integer not null default 1,
  check (due_date >= issue_date),
  check (status <> 'paid' or paid_transaction_id is not null),
  check (status <> 'void' or void_reason is not null),
  check (status = 'draft' or status = 'void' or (issued_by is not null and issued_at is not null)),
  check (invoice_type <> 'sponsorship' or sponsorship_id is not null),
  check (invoice_type <> 'advertising' or ad_campaign_id is not null)
);
select app.make_mutable('finance.invoices');
create index invoices_status_idx on finance.invoices (status, due_date);

create or replace function finance.prepare_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tx finance.transactions%rowtype;
begin
  if pg_trigger_depth() <= 1 then
    perform app.require_permission(app.has_permission('finance.invoice.manage'), 'finance.invoice.manage');
  end if;
  if tg_op = 'INSERT' then
    new.invoice_number := app.next_reference('INV');
    new.status := 'draft';
    new.paid_transaction_id := null;
    new.issued_by := null;
    new.issued_at := null;
    return new;
  end if;
  if new.status is not distinct from old.status then
    if old.status <> 'draft' then
      raise exception 'IMMUTABLE_FIELDS: only draft invoices can be edited' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status <> 'draft' and (new.invoice_type, new.party_type, new.party_name, new.subtotal, new.tax, new.currency,
      new.issue_date, new.due_date, new.description, new.sponsorship_id, new.ad_campaign_id)
     is distinct from (old.invoice_type, old.party_type, old.party_name, old.subtotal, old.tax, old.currency,
      old.issue_date, old.due_date, old.description, old.sponsorship_id, old.ad_campaign_id) then
    raise exception 'IMMUTABLE_FIELDS: issued invoices cannot change' using errcode = '42501';
  end if;
  case
    when (old.status, new.status) = ('draft', 'issued') then
      new.issued_by := app.current_profile_id();
      new.issued_at := now();
    when (old.status, new.status) = ('issued', 'paid') then
      select * into v_tx from finance.transactions where id = new.paid_transaction_id;
      if v_tx.id is null or v_tx.direction <> 'inflow' or v_tx.status = 'reversed'
         or v_tx.currency <> old.currency or v_tx.amount <> old.total then
        raise exception 'VALIDATION_ERROR: payment must be an inflow of the exact invoice total' using errcode = '22023';
      end if;
    when (old.status, new.status) in (('draft', 'void'), ('issued', 'void')) then
      if new.void_reason is null then
        raise exception 'VALIDATION_ERROR: void reason required' using errcode = '22023';
      end if;
    else
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end case;
  perform audit.record('finance.invoice.' || new.status, 'invoice', new.id);
  return new;
end
$$;
create trigger a_prepare_invoice before insert or update on finance.invoices
  for each row execute function finance.prepare_invoice();

-- ---------------------------------------------------------------------------
-- 7. finance.settlements (DATABASE_SCHEMA §16.4): partner payouts under
-- dual control; paid only through a recorded outflow of the net amount.
-- ---------------------------------------------------------------------------
create table finance.settlements (
  id                      uuid primary key default gen_random_uuid(),
  settlement_number       text not null unique,
  isp_partner_id          uuid not null references partner.isp_partners (id),
  period_start            date not null,
  period_end              date not null,
  gross_amount            numeric(18,2) not null check (gross_amount > 0),
  adjustments_amount      numeric(18,2) not null default 0,
  net_amount              numeric(18,2) generated always as (gross_amount + adjustments_amount) stored,
  currency                char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  contract_reference      text not null check (char_length(contract_reference) between 3 and 120),
  note                    text check (note is null or char_length(note) <= 1000),
  status                  text not null default 'draft'
                          check (status in ('draft', 'submitted', 'approved', 'rejected', 'paid')),
  prepared_by             uuid not null references app.profiles (id),
  submitted_at            timestamptz,
  approved_by             uuid references app.profiles (id),
  approved_at             timestamptz,
  decision_note           text check (decision_note is null or char_length(decision_note) <= 1000),
  payment_transaction_id  uuid unique references finance.transactions (id),
  paid_at                 timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (period_end >= period_start),
  check (gross_amount + adjustments_amount > 0),
  check (approved_by is null or approved_by <> prepared_by),
  check (status not in ('approved', 'paid') or (approved_by is not null and approved_at is not null)),
  check (status <> 'paid' or (payment_transaction_id is not null and paid_at is not null)),
  check (status <> 'rejected' or decision_note is not null)
);
select app.make_mutable('finance.settlements');
create index settlements_status_idx on finance.settlements (status, period_end desc);
create index settlements_partner_idx on finance.settlements (isp_partner_id, period_start);

create or replace function finance.prepare_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
  v_tx    finance.transactions%rowtype;
begin
  if tg_op = 'INSERT' then
    if pg_trigger_depth() <= 1 then
      perform app.require_permission(app.has_permission('finance.settlement.manage'), 'finance.settlement.manage');
    end if;
    new.settlement_number := app.next_reference('STL');
    new.prepared_by := v_actor;
    new.status := 'draft';
    new.approved_by := null;
    new.approved_at := null;
    new.payment_transaction_id := null;
    new.paid_at := null;
    return new;
  end if;
  if (new.settlement_number, new.isp_partner_id, new.prepared_by, new.created_at)
     is distinct from (old.settlement_number, old.isp_partner_id, old.prepared_by, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: settlement identity cannot change' using errcode = '42501';
  end if;
  if new.status is not distinct from old.status then
    if old.status <> 'draft' then
      raise exception 'IMMUTABLE_FIELDS: only draft settlements can be edited' using errcode = '42501';
    end if;
    perform app.require_permission(app.has_permission('finance.settlement.manage'), 'finance.settlement.manage');
    return new;
  end if;
  if old.status <> 'draft' and (new.period_start, new.period_end, new.gross_amount, new.adjustments_amount,
      new.currency, new.contract_reference, new.note)
     is distinct from (old.period_start, old.period_end, old.gross_amount, old.adjustments_amount,
      old.currency, old.contract_reference, old.note) then
    raise exception 'IMMUTABLE_FIELDS: submitted settlements cannot change' using errcode = '42501';
  end if;
  case
    when (old.status, new.status) = ('draft', 'submitted') then
      perform app.require_permission(app.has_permission('finance.settlement.manage'), 'finance.settlement.manage');
      new.submitted_at := now();
    when (old.status, new.status) in (('submitted', 'approved'), ('submitted', 'rejected')) then
      perform app.require_permission(app.has_permission('finance.settlement.approve'), 'finance.settlement.approve');
      if old.prepared_by = v_actor then
        raise exception 'SELF_APPROVAL_FORBIDDEN: the preparer cannot decide the settlement' using errcode = '42501';
      end if;
      if new.status = 'rejected' and new.decision_note is null then
        raise exception 'VALIDATION_ERROR: decision note required' using errcode = '22023';
      end if;
      new.approved_by := case when new.status = 'approved' then v_actor end;
      new.approved_at := case when new.status = 'approved' then now() end;
    when (old.status, new.status) = ('rejected', 'draft') then
      perform app.require_permission(app.has_permission('finance.settlement.manage'), 'finance.settlement.manage');
      new.submitted_at := null;
      new.decision_note := null;
    when (old.status, new.status) = ('approved', 'paid') then
      perform app.require_permission(app.has_permission('finance.settlement.manage'), 'finance.settlement.manage');
      select * into v_tx from finance.transactions where id = new.payment_transaction_id;
      if v_tx.id is null or v_tx.direction <> 'outflow' or v_tx.category <> 'partner_settlement'
         or v_tx.status = 'reversed' or v_tx.currency <> old.currency or v_tx.amount <> old.net_amount then
        raise exception 'VALIDATION_ERROR: payment must be a partner settlement outflow of the net amount'
          using errcode = '22023';
      end if;
      new.paid_at := now();
    else
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end case;
  return new;
end
$$;
create trigger a_prepare_settlement before insert or update on finance.settlements
  for each row execute function finance.prepare_settlement();

create or replace function finance.notify_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'submitted' then
      perform app.notify_permission_holders('finance.settlement.approve', 'finance',
        'Settlement mitra menunggu persetujuan',
        'Settlement ' || new.settlement_number || ' diajukan dan perlu persetujuan independen.',
        '/finance/payouts', 'settlement', new.id);
    elsif new.status in ('approved', 'rejected') then
      perform app.notify_profile(new.prepared_by, 'finance', 'Keputusan settlement mitra',
        'Settlement ' || new.settlement_number || ' berstatus ' || new.status || '.', '/finance/payouts',
        'settlement', new.id);
    end if;
    perform audit.record('finance.settlement.' || new.status, 'settlement', new.id, 'success', null,
                         jsonb_build_object('from', old.status));
  end if;
  return null;
end
$$;
create trigger notify_settlement after update on finance.settlements
  for each row execute function finance.notify_settlement();

-- ---------------------------------------------------------------------------
-- 8. RLS and grants. Journals/entries are written only by post_journal.
-- ---------------------------------------------------------------------------
alter table finance.ledger_accounts enable row level security;
alter table finance.journals enable row level security;
alter table finance.ledger_entries enable row level security;
alter table finance.transactions enable row level security;
alter table finance.ledger_adjustments enable row level security;
alter table finance.ledger_adjustment_lines enable row level security;
alter table finance.invoices enable row level security;
alter table finance.settlements enable row level security;

grant select, insert on finance.ledger_accounts to api_runtime;
grant update (name, status, description) on finance.ledger_accounts to api_runtime;
create policy ledger_accounts_select on finance.ledger_accounts for select to api_runtime
  using (app.has_permission('finance.ledger.read') or app.has_permission('finance.transaction.record'));
create policy ledger_accounts_insert on finance.ledger_accounts for insert to api_runtime
  with check (app.has_permission('finance.account.manage'));
create policy ledger_accounts_update on finance.ledger_accounts for update to api_runtime
  using (app.has_permission('finance.account.manage')) with check (app.has_permission('finance.account.manage'));

grant select on finance.journals, finance.ledger_entries to api_runtime;
create policy journals_select on finance.journals for select to api_runtime
  using (app.has_permission('finance.ledger.read'));
create policy ledger_entries_select on finance.ledger_entries for select to api_runtime
  using (app.has_permission('finance.ledger.read'));

grant select, insert on finance.transactions to api_runtime;
grant update (status, reconciliation_reference, reconciliation_note) on finance.transactions to api_runtime;
create policy transactions_select on finance.transactions for select to api_runtime
  using (app.has_permission('finance.transaction.read'));
create policy transactions_insert on finance.transactions for insert to api_runtime
  with check (app.has_permission('finance.transaction.record'));
create policy transactions_update on finance.transactions for update to api_runtime
  using (app.has_permission('finance.transaction.reconcile'))
  with check (app.has_permission('finance.transaction.reconcile'));

grant select, insert on finance.ledger_adjustments to api_runtime;
grant update (status, decision_note) on finance.ledger_adjustments to api_runtime;
create policy ledger_adjustments_select on finance.ledger_adjustments for select to api_runtime
  using (app.has_permission('finance.ledger.read'));
create policy ledger_adjustments_insert on finance.ledger_adjustments for insert to api_runtime
  with check (app.has_permission('finance.ledger_adjustment.request'));
create policy ledger_adjustments_update on finance.ledger_adjustments for update to api_runtime
  using (requested_by = app.current_profile_id() or app.has_permission('finance.ledger_adjustment.approve'))
  with check ((status = 'cancelled' and requested_by = app.current_profile_id())
              or (status in ('approved', 'rejected') and app.has_permission('finance.ledger_adjustment.approve')));

grant select, insert on finance.ledger_adjustment_lines to api_runtime;
create policy adjustment_lines_select on finance.ledger_adjustment_lines for select to api_runtime
  using (app.has_permission('finance.ledger.read'));
create policy adjustment_lines_insert on finance.ledger_adjustment_lines for insert to api_runtime
  with check (app.has_permission('finance.ledger_adjustment.request'));

grant select, insert on finance.invoices to api_runtime;
grant update (invoice_type, party_type, party_name, sponsorship_id, ad_campaign_id, issue_date, due_date, subtotal,
              tax, currency, description, status, paid_transaction_id, void_reason) on finance.invoices to api_runtime;
create policy invoices_select on finance.invoices for select to api_runtime
  using (app.has_permission('finance.transaction.read'));
create policy invoices_insert on finance.invoices for insert to api_runtime
  with check (app.has_permission('finance.invoice.manage'));
create policy invoices_update on finance.invoices for update to api_runtime
  using (app.has_permission('finance.invoice.manage')) with check (app.has_permission('finance.invoice.manage'));

grant select, insert on finance.settlements to api_runtime;
grant update (period_start, period_end, gross_amount, adjustments_amount, currency, contract_reference, note,
              status, decision_note, payment_transaction_id) on finance.settlements to api_runtime;
create policy settlements_select on finance.settlements for select to api_runtime
  using (app.has_permission('finance.transaction.read'));
create policy settlements_insert on finance.settlements for insert to api_runtime
  with check (app.has_permission('finance.settlement.manage'));
create policy settlements_update on finance.settlements for update to api_runtime
  using (app.has_permission('finance.settlement.manage') or app.has_permission('finance.settlement.approve'))
  with check (app.has_permission('finance.settlement.manage') or app.has_permission('finance.settlement.approve'));

-- Display names of platform staff for maker-checker trails ("approved by").
-- Only staff (an active platform role) can read them, and only staff names
-- are returned; citizens and organization members stay invisible.
create or replace function app.staff_display_name(p_profile uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name
  from app.profiles p
  where p.id = p_profile
    and app.actor_is_active()
    and exists (select 1 from app.role_assignments ra
                where ra.profile_id = app.current_profile_id() and ra.revoked_at is null
                  and ra.valid_from <= now() and (ra.expires_at is null or ra.expires_at > now()))
    and exists (select 1 from app.role_assignments ra
                where ra.profile_id = p.id and ra.revoked_at is null)
$$;
revoke all on function app.staff_display_name(uuid) from public;
grant execute on function app.staff_display_name(uuid) to api_runtime;

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema finance from %I', r);
      execute format('revoke all on all functions in schema finance from %I', r);
    end if;
  end loop;
end
$$;
