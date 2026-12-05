-- 0013_integration_outbox (P0 part)
-- Outbox claiming/settlement for the worker, inbound webhook records and
-- provider request logs. The outbox table itself is created in 0004.
-- Support tickets and notification preferences (P1) are added later.
-- Source: DATABASE_SCHEMA_v1.1 §19; SYSTEM_ARCHITECTURE_v1.1 §11-§12.

create table integration.webhook_events (
  id                    uuid primary key default gen_random_uuid(),
  provider              text not null check (provider ~ '^[a-z0-9_]{2,40}$'),
  external_event_id     text not null check (char_length(external_event_id) between 1 and 200),
  signature_status      text not null check (signature_status in ('valid', 'invalid', 'missing')),
  received_at           timestamptz not null default now(),
  payload_sha256        text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  payload_redacted      jsonb not null default '{}'::jsonb check (jsonb_typeof(payload_redacted) = 'object'),
  processing_status     text not null default 'received' check (processing_status in (
                          'received', 'processing', 'processed', 'rejected', 'failed')),
  processed_at          timestamptz,
  last_error_code       text,
  unique (provider, external_event_id),
  check (signature_status = 'valid' or processing_status in ('received', 'rejected'))
);
create index webhook_events_status_idx on integration.webhook_events (processing_status, received_at);

create table integration.provider_requests (
  id              uuid primary key default gen_random_uuid(),
  correlation_id  text not null check (char_length(correlation_id) between 1 and 128),
  provider        text not null check (provider ~ '^[a-z0-9_]{2,40}$'),
  endpoint_key    text not null check (endpoint_key ~ '^[a-z0-9_.]{2,80}$'),
  outbox_event_id uuid references integration.outbox_events (id),
  request_status  text not null check (request_status in ('sent', 'succeeded', 'failed', 'timeout')),
  response_status smallint check (response_status between 100 and 599),
  latency_ms      integer check (latency_ms >= 0),
  retry_count     integer not null default 0 check (retry_count >= 0),
  metadata_redacted jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata_redacted) = 'object'),
  occurred_at     timestamptz not null default now()
);
select app.make_append_only('integration.provider_requests');
create index provider_requests_provider_idx on integration.provider_requests (provider, occurred_at desc);
create index provider_requests_outbox_idx on integration.provider_requests (outbox_event_id);

-- Claims up to p_limit ready events with a lease, skipping rows locked by
-- other workers (SYSTEM_ARCHITECTURE §11 step 2).
create or replace function integration.claim_outbox_events(p_worker text, p_limit integer default 50,
                                                          p_lease interval default interval '2 minutes')
returns setof integration.outbox_events
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_limit not between 1 and 500 or p_lease not between interval '10 seconds' and interval '30 minutes' then
    raise exception 'VALIDATION_ERROR: limit 1-500, lease 10s-30m' using errcode = '22023';
  end if;
  return query
  update integration.outbox_events e
     set status = 'processing', locked_until = now() + p_lease, locked_by = left(p_worker, 64),
         attempts = e.attempts + 1
   where e.id in (
     select o.id from integration.outbox_events o
     where (o.status in ('pending', 'failed') and o.available_at <= now())
        or (o.status = 'processing' and o.locked_until < now())
     order by o.available_at
     limit p_limit
     for update skip locked)
  returning e.*;
end
$$;

-- Settles a claimed event. Failures back off exponentially and move to
-- dead_letter after max_attempts.
create or replace function integration.settle_outbox_event(p_event uuid, p_worker text, p_success boolean,
                                                          p_error_code text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event integration.outbox_events%rowtype;
begin
  select * into v_event from integration.outbox_events where id = p_event for update;
  if v_event.id is null or v_event.status <> 'processing' or v_event.locked_by is distinct from left(p_worker, 64) then
    raise exception 'CONFLICT: event is not leased by this worker' using errcode = '55000';
  end if;
  if p_success then
    update integration.outbox_events
       set status = 'processed', processed_at = now(), locked_until = null, locked_by = null, last_error_code = null
     where id = p_event;
  else
    update integration.outbox_events
       set status = case when v_event.attempts >= v_event.max_attempts then 'dead_letter' else 'failed' end,
           available_at = now() + least(interval '1 hour', interval '10 seconds' * power(2, v_event.attempts)),
           locked_until = null, locked_by = null,
           last_error_code = left(coalesce(p_error_code, 'UNKNOWN'), 64)
     where id = p_event;
  end if;
end
$$;

-- Controlled replay of a dead-lettered event by an integration operator.
create or replace function integration.replay_outbox_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('integration.outbox.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update integration.outbox_events
     set status = 'pending', attempts = 0, available_at = now(), last_error_code = null
   where id = p_event and status = 'dead_letter';
  if not found then
    raise exception 'CONFLICT: only dead_letter events can be replayed' using errcode = '55000';
  end if;
  perform audit.record('integration.outbox.replay', 'outbox_event', p_event);
end
$$;

revoke all on function integration.claim_outbox_events(text, integer, interval),
  integration.settle_outbox_event(uuid, text, boolean, text),
  integration.replay_outbox_event(uuid) from public;
grant execute on function integration.claim_outbox_events(text, integer, interval),
  integration.settle_outbox_event(uuid, text, boolean, text) to worker_runtime;
grant execute on function integration.replay_outbox_event(uuid) to api_runtime;
