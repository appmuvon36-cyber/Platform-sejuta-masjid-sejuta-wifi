-- 0023_privacy_requests
-- Data subject request (DSR) lifecycle for households that registered
-- without an account: verified submission by interest reference and phone,
-- public tracking by request reference, server-set deadlines and a guarded
-- state machine.
-- Source: API_CONTRACTS_v1.1 (POST /privacy/requests, GET
--         /privacy/requests/{id}); DATABASE_SCHEMA_v1.1 §10; UU No. 27 Tahun
--         2022 Pasal 30(1), 32(2), 41(1) (3 x 24 jam); privacy notice 2.0
--         section 9; ADR 0004.

-- ---------------------------------------------------------------------------
-- 1. Columns: public tracking reference (SHA-256 of a random reference the
--    API generates and shows once) and capture channel.
-- ---------------------------------------------------------------------------
alter table privacy.data_subject_requests
  add column public_reference_sha256 text unique
    check (public_reference_sha256 is null or public_reference_sha256 ~ '^[0-9a-f]{64}$'),
  add column capture_channel text not null default 'account'
    check (capture_channel in ('account', 'public_reference', 'assisted')),
  add constraint data_subject_requests_resolution_code_check
    check (resolution_code is null or resolution_code ~ '^[A-Z][A-Z_]{2,63}$');

-- ---------------------------------------------------------------------------
-- 2. Deadline and state machine. Every request type is due 72 hours after
--    receipt: statutory for access, correction and restriction (UU PDP Pasal
--    30, 32, 41), applied to the other types as the same internal limit.
-- ---------------------------------------------------------------------------
create or replace function privacy.enforce_dsr_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'received' then
      raise exception 'INVALID_STATE_TRANSITION: requests start as received' using errcode = '55000';
    end if;
    new.received_at := now();
    new.due_at := new.received_at + interval '72 hours';
    new.resolved_at := null;
    new.resolution_code := null;
    return new;
  end if;

  if (new.requestor_profile_id, new.household_id, new.request_type, new.received_at, new.due_at,
      new.public_reference_sha256, new.capture_channel)
     is distinct from
     (old.requestor_profile_id, old.household_id, old.request_type, old.received_at, old.due_at,
      old.public_reference_sha256, old.capture_channel) then
    raise exception 'IMMUTABLE_FIELDS: request identity cannot change' using errcode = '42501';
  end if;
  if new.status is not distinct from old.status then
    if new.resolution_code is distinct from old.resolution_code then
      raise exception 'IMMUTABLE_FIELDS: resolution is set with the final status' using errcode = '42501';
    end if;
    return new;
  end if;

  if (old.status, new.status) not in (
       ('received', 'in_review'), ('received', 'rejected'), ('received', 'cancelled'),
       ('in_review', 'awaiting_requestor'), ('in_review', 'resolved'), ('in_review', 'rejected'),
       ('awaiting_requestor', 'in_review'), ('awaiting_requestor', 'rejected'), ('awaiting_requestor', 'cancelled')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  if new.status in ('resolved', 'rejected') then
    if new.resolution_code is null then
      raise exception 'VALIDATION_ERROR: resolution code is required' using errcode = '22023';
    end if;
    new.resolved_at := now();
  else
    new.resolution_code := null;
  end if;

  -- A completed deletion request means the household really is anonymized.
  if new.status = 'resolved' and new.request_type = 'deletion' and new.household_id is not null
     and not exists (select 1 from household.households h
                     where h.id = new.household_id and h.anonymized_at is not null) then
    raise exception 'DELETION_NOT_COMPLETED: anonymize the household first' using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger enforce_dsr_state
  before insert or update on privacy.data_subject_requests
  for each row execute function privacy.enforce_dsr_state();

create or replace function privacy.after_dsr_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform audit.record('privacy.request.status_change', 'data_subject_request', new.id, 'success',
                         new.resolution_code, jsonb_build_object('from', old.status, 'to', new.status));
    perform integration.enqueue('data_subject_request', new.id, 'privacy.request.status_changed',
                                jsonb_build_object('request_id', new.id, 'status', new.status));
  end if;
  return null;
end
$$;
create trigger after_dsr_update
  after update on privacy.data_subject_requests
  for each row execute function privacy.after_dsr_update();

-- The resolution code is written with the status; due/received come from the
-- trigger, never from the client.
revoke update (resolved_at, audit_reference) on privacy.data_subject_requests from api_runtime;

-- Account holders submit through the policy path; the channel is fixed.
drop policy dsr_insert on privacy.data_subject_requests;
create policy dsr_insert on privacy.data_subject_requests for insert to api_runtime
  with check (requestor_profile_id = app.current_profile_id() and status = 'received'
              and capture_channel = 'account' and public_reference_sha256 is not null
              and (household_id is null or household.is_own_household(household_id)));

-- ---------------------------------------------------------------------------
-- 3. Public submission by a household without an account. The interest
--    reference and the phone (HMAC computed by the API) must belong to the
--    same live household; any mismatch returns the same generic error.
-- ---------------------------------------------------------------------------
create or replace function privacy.submit_household_request(
  p_interest_reference_sha256 text,
  p_phone_hmac                text,
  p_request_type              text,
  p_request_reference_sha256  text,
  p_details_redacted          text default null
)
returns table (request_id uuid, due_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid;
  v_id        uuid;
  v_due       timestamptz;
begin
  if p_request_reference_sha256 is null or p_request_reference_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'VALIDATION_ERROR: request reference hash is required' using errcode = '22023';
  end if;

  select f.household_id into v_household
  from household.interest_forms f
  join household.households h on h.id = f.household_id and h.anonymized_at is null
  join household.household_contacts c on c.household_id = h.id
  where f.public_reference_sha256 = p_interest_reference_sha256
    and c.phone_hmac = p_phone_hmac;
  if v_household is null then
    raise exception 'PRIVACY_REQUEST_NOT_VERIFIED' using errcode = '22023';
  end if;

  if exists (select 1 from privacy.data_subject_requests r
             where r.household_id = v_household and r.request_type = p_request_type
               and r.status in ('received', 'in_review', 'awaiting_requestor')) then
    raise exception 'PRIVACY_REQUEST_PENDING' using errcode = '55000';
  end if;

  insert into privacy.data_subject_requests (household_id, request_type, verification_status, status, due_at,
                                             details_redacted, public_reference_sha256, capture_channel)
  values (v_household, p_request_type, 'verified', 'received', now() + interval '72 hours',
          p_details_redacted, p_request_reference_sha256, 'public_reference')
  returning id, data_subject_requests.due_at into v_id, v_due;

  perform audit.record('privacy.request.submit', 'data_subject_request', v_id, 'success', null,
                       jsonb_build_object('request_type', p_request_type, 'capture_channel', 'public_reference'));
  return query select v_id, v_due;
end
$$;
revoke all on function privacy.submit_household_request(text, text, text, text, text) from public;
grant execute on function privacy.submit_household_request(text, text, text, text, text) to api_runtime;

-- Tracking by the request reference only; no identity is returned.
create or replace function privacy.request_receipt(p_request_reference_sha256 text)
returns table (request_type text, status text, received_at timestamptz, due_at timestamptz,
               resolved_at timestamptz, resolution_code text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.request_type, r.status, r.received_at, r.due_at, r.resolved_at, r.resolution_code
  from privacy.data_subject_requests r
  where r.public_reference_sha256 = p_request_reference_sha256
$$;
revoke all on function privacy.request_receipt(text) from public;
grant execute on function privacy.request_receipt(text) to api_runtime;
