-- 0004_audit_security
-- Append-only audit events and dual-control approval records.
-- Source: DATABASE_SCHEMA_v1.1 §18; RBAC_PERMISSION_MATRIX_v1.1 §7, §9.

-- ---------------------------------------------------------------------------
-- audit.audit_events (append-only). Never store PII values or secrets in
-- metadata_redacted; store field names, ids and reason codes only.
-- ---------------------------------------------------------------------------
create table audit.audit_events (
  id                     uuid primary key default gen_random_uuid(),
  occurred_at            timestamptz not null default now(),
  actor_profile_id       uuid references app.profiles (id),
  actor_organization_id  uuid references app.organizations (id),
  actor_type             text not null default 'user' check (actor_type in ('user', 'system', 'worker', 'provider')),
  action                 text not null check (action ~ '^[a-z_]+(\.[a-z_]+){1,4}$'),
  resource_type          text not null check (char_length(resource_type) between 1 and 64),
  resource_id            uuid,
  outcome                text not null check (outcome in ('success', 'denied', 'failure')),
  reason_code            text check (reason_code is null or char_length(reason_code) <= 64),
  request_id             text check (request_id is null or char_length(request_id) <= 128),
  ip_risk_metadata       jsonb check (ip_risk_metadata is null or jsonb_typeof(ip_risk_metadata) = 'object'),
  user_agent_summary     text check (user_agent_summary is null or char_length(user_agent_summary) <= 200),
  before_hash            text check (before_hash is null or before_hash ~ '^[0-9a-f]{64}$'),
  after_hash             text check (after_hash is null or after_hash ~ '^[0-9a-f]{64}$'),
  metadata_redacted      jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata_redacted) = 'object')
);
select app.make_append_only('audit.audit_events');
create index audit_events_resource_idx on audit.audit_events (resource_type, resource_id, occurred_at desc);
create index audit_events_actor_idx on audit.audit_events (actor_profile_id, occurred_at desc);
create index audit_events_action_idx on audit.audit_events (action, occurred_at desc);

-- Used by database workflow functions so their state changes are audited in
-- the same transaction as the change itself.
create or replace function audit.record(
  p_action text,
  p_resource_type text,
  p_resource_id uuid,
  p_outcome text default 'success',
  p_reason_code text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into audit.audit_events (actor_profile_id, actor_type, action, resource_type, resource_id,
                                  outcome, reason_code, request_id, metadata_redacted)
  values (app.current_profile_id(),
          case when app.current_profile_id() is null then 'system' else 'user' end,
          p_action, p_resource_type, p_resource_id, p_outcome, p_reason_code,
          app.current_request_id(), coalesce(p_metadata, '{}'::jsonb))
$$;
revoke all on function audit.record(text, text, uuid, text, text, jsonb) from public;

-- ---------------------------------------------------------------------------
-- app.approval_requests: generic dual-control record for the sensitive
-- operations of RBAC §7. No user may approve their own request.
-- ---------------------------------------------------------------------------
create table app.approval_requests (
  id                 uuid primary key default gen_random_uuid(),
  operation_type     text not null check (operation_type in (
                       'role_elevation', 'isp_partner_suspension', 'isp_partner_reinstatement',
                       'allocation_override', 'household_disclosure_exception',
                       'personal_data_erasure', 'bulk_household_export', 'security_policy_change')),
  resource_type      text not null,
  resource_id        uuid not null,
  requested_by       uuid not null references app.profiles (id),
  reason             text not null check (char_length(reason) between 5 and 1000),
  evidence_reference text,
  status             text not null default 'pending'
                     check (status in ('pending', 'approved', 'rejected', 'cancelled', 'expired')),
  decided_by         uuid references app.profiles (id),
  decided_at         timestamptz,
  decision_reason    text,
  expires_at         timestamptz not null,
  request_id         text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (expires_at > created_at),
  check (decided_by is null or decided_by <> requested_by),
  check ((status in ('approved', 'rejected')) = (decided_by is not null and decided_at is not null))
);
select app.make_mutable('app.approval_requests');
create index approval_requests_resource_idx on app.approval_requests (resource_type, resource_id, status);
create index approval_requests_status_idx on app.approval_requests (status, expires_at);

create or replace function app.check_approval_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'pending' then
    raise exception 'INVALID_STATE_TRANSITION: approval request already %', old.status using errcode = '55000';
  end if;
  if (new.operation_type, new.resource_type, new.resource_id, new.requested_by, new.reason, new.expires_at)
     is distinct from
     (old.operation_type, old.resource_type, old.resource_id, old.requested_by, old.reason, old.expires_at) then
    raise exception 'IMMUTABLE_FIELDS: approval request content cannot change' using errcode = '42501';
  end if;
  if new.status = 'approved' and old.expires_at <= now() then
    raise exception 'APPROVAL_EXPIRED' using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger check_approval_transition
  before update on app.approval_requests
  for each row execute function app.check_approval_transition();

-- ---------------------------------------------------------------------------
-- integration.outbox_events: transactional outbox (DATABASE_SCHEMA §19.1,
-- SYSTEM_ARCHITECTURE §11). Created here, before the domain tables, because
-- domain workflow triggers enqueue events in the same transaction.
-- Payloads carry identifiers only, never household details.
-- ---------------------------------------------------------------------------
create table integration.outbox_events (
  id                 uuid primary key default gen_random_uuid(),
  aggregate_type     text not null check (aggregate_type ~ '^[a-z_]{2,64}$'),
  aggregate_id       uuid not null,
  event_type         text not null check (event_type ~ '^[a-z_]+(\.[a-z_]+){1,3}$'),
  payload_minimized  jsonb not null default '{}'::jsonb check (jsonb_typeof(payload_minimized) = 'object'),
  occurred_at        timestamptz not null default now(),
  available_at       timestamptz not null default now(),
  attempts           integer not null default 0 check (attempts >= 0),
  max_attempts       integer not null default 10 check (max_attempts between 1 and 100),
  locked_until       timestamptz,
  locked_by          text,
  processed_at       timestamptz,
  status             text not null default 'pending'
                     check (status in ('pending', 'processing', 'processed', 'failed', 'dead_letter')),
  last_error_code    text check (last_error_code is null or char_length(last_error_code) <= 64),
  request_id         text,
  check (status <> 'processed' or processed_at is not null),
  check (status <> 'processing' or locked_until is not null)
);
create index outbox_events_ready_idx on integration.outbox_events (available_at)
  where status in ('pending', 'failed');
create index outbox_events_aggregate_idx on integration.outbox_events (aggregate_type, aggregate_id, occurred_at);

-- Event content is immutable; only delivery bookkeeping may change.
create or replace function integration.check_outbox_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.aggregate_type, new.aggregate_id, new.event_type, new.payload_minimized, new.occurred_at)
     is distinct from
     (old.aggregate_type, old.aggregate_id, old.event_type, old.payload_minimized, old.occurred_at) then
    raise exception 'IMMUTABLE_FIELDS: outbox event content cannot change' using errcode = '42501';
  end if;
  if old.status = 'processed' then
    raise exception 'INVALID_STATE_TRANSITION: outbox event already processed' using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger check_outbox_update
  before update on integration.outbox_events
  for each row execute function integration.check_outbox_update();
create trigger outbox_no_delete
  before delete on integration.outbox_events
  for each row execute function app.reject_mutation();

create or replace function integration.enqueue(
  p_aggregate_type text,
  p_aggregate_id uuid,
  p_event_type text,
  p_payload jsonb default '{}'::jsonb
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into integration.outbox_events (aggregate_type, aggregate_id, event_type, payload_minimized, request_id)
  values (p_aggregate_type, p_aggregate_id, p_event_type, coalesce(p_payload, '{}'::jsonb), app.current_request_id())
  returning id
$$;
revoke all on function integration.enqueue(text, uuid, text, jsonb) from public;
grant execute on function integration.enqueue(text, uuid, text, jsonb) to api_runtime;
