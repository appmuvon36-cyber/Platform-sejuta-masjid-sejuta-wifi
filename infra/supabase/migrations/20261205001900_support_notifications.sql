-- 0013_support_notifications (P1 part of logical group 0013; the outbox part is
-- in 20261205001300 and the in-app notification inbox in 20261205001700).
-- Support tickets with append-only events and editorial help content
-- (FAQ, guides, announcements) managed in the database instead of hardcoded
-- pages (AGENTS.md §2).
-- Source: DATABASE_SCHEMA_v1.1 §17; API_CONTRACTS_v1.1 §11; RBAC_PERMISSION_MATRIX_v1.1 §2
--         (support_operator: assigned tickets and minimum context);
--         IMPLEMENTATION_ROADMAP_v1.1 Phase 11.

create schema if not exists support;
do $$
declare
  r text;
begin
  execute 'revoke all on schema support from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema support from %I', r);
      execute format('alter default privileges in schema support revoke all on tables from %I', r);
      execute format('alter default privileges in schema support revoke all on functions from %I', r);
    end if;
  end loop;
  execute 'alter default privileges in schema support revoke execute on functions from public';
end
$$;
grant usage on schema support to api_runtime;

insert into app.permissions (key, description) values
  ('support.ticket.read_scoped', 'Read support tickets in the support queue'),
  ('support.ticket.manage',      'Assign, answer, resolve and close support tickets'),
  ('support.article.manage',     'Publish and retire help articles, FAQ and announcements');

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('support_operator', 'support.ticket.read_scoped'),
  ('support_operator', 'support.ticket.manage'),
  ('support_operator', 'support.article.manage'),
  ('auditor', 'support.ticket.read_scoped')
) as m(role_key, permission_key)
join app.roles r on r.key = m.role_key
join app.permissions p on p.key = m.permission_key;

-- ---------------------------------------------------------------------------
-- support.tickets (DATABASE_SCHEMA §17.1)
-- ---------------------------------------------------------------------------
create table support.tickets (
  id                    uuid primary key default gen_random_uuid(),
  ticket_number         text not null unique,
  requester_profile_id  uuid not null references app.profiles (id),
  organization_id       uuid references app.organizations (id),
  subject               text not null check (char_length(subject) between 5 and 160),
  category              text not null check (category in (
                          'account', 'campaign', 'household_interest', 'isp_job', 'service', 'sponsorship',
                          'finance', 'privacy', 'technical', 'feedback', 'other')),
  priority              text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status                text not null default 'open' check (status in (
                          'open', 'in_progress', 'waiting_requester', 'resolved', 'closed')),
  assigned_to           uuid references app.profiles (id),
  assigned_at           timestamptz,
  related_campaign_id   uuid references campaign.campaigns (id),
  related_service_id    uuid references service.mosque_wifi_services (id),
  first_response_at     timestamptz,
  resolved_at           timestamptz,
  resolved_by           uuid references app.profiles (id),
  resolution_summary    text check (resolution_summary is null or char_length(resolution_summary) <= 1000),
  satisfaction_rating   smallint check (satisfaction_rating is null or satisfaction_rating between 1 and 5),
  closed_at             timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  version               integer not null default 1,
  check ((assigned_to is null) = (assigned_at is null)),
  check (status not in ('resolved', 'closed') or resolved_at is not null),
  check (status <> 'closed' or closed_at is not null),
  check (satisfaction_rating is null or status in ('resolved', 'closed'))
);
select app.make_mutable('support.tickets');
create index tickets_requester_idx on support.tickets (requester_profile_id, created_at desc);
create index tickets_queue_idx on support.tickets (status, priority, created_at);
create index tickets_assignee_idx on support.tickets (assigned_to, status) where assigned_to is not null;

-- support.ticket_events (DATABASE_SCHEMA §17.2): append-only. Internal notes
-- are never shown to the requester.
create table support.ticket_events (
  id                 uuid primary key default gen_random_uuid(),
  ticket_id          uuid not null references support.tickets (id) on delete restrict,
  event_type         text not null check (event_type in ('message', 'internal_note', 'status_change', 'assignment')),
  author_profile_id  uuid references app.profiles (id),
  visibility         text not null check (visibility in ('public', 'internal')),
  body               text check (body is null or char_length(body) between 1 and 4000),
  from_status        text,
  to_status          text,
  created_at         timestamptz not null default now(),
  check (event_type not in ('message', 'internal_note') or body is not null),
  check (event_type <> 'internal_note' or visibility = 'internal'),
  check (event_type <> 'status_change' or to_status is not null)
);
select app.make_append_only('support.ticket_events');
create index ticket_events_ticket_idx on support.ticket_events (ticket_id, created_at);

create or replace function support.is_participant(p_ticket uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.actor_is_active() and exists (
    select 1 from support.tickets t where t.id = p_ticket and t.requester_profile_id = app.current_profile_id())
$$;

create or replace function support.prepare_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := app.current_profile_id();
  v_manager boolean := app.has_permission('support.ticket.manage');
begin
  if tg_op = 'INSERT' then
    new.ticket_number := app.next_reference('TKT');
    new.requester_profile_id := v_actor;
    new.status := 'open';
    new.assigned_to := null;
    new.assigned_at := null;
    new.first_response_at := null;
    new.resolved_at := null;
    new.resolved_by := null;
    new.closed_at := null;
    new.satisfaction_rating := null;
    if new.organization_id is not null and not app.is_org_member(new.organization_id) then
      raise exception 'FORBIDDEN: not a member of the organization' using errcode = '42501';
    end if;
    return new;
  end if;

  if (new.ticket_number, new.requester_profile_id, new.organization_id, new.subject, new.category,
      new.related_campaign_id, new.related_service_id, new.created_at)
     is distinct from
     (old.ticket_number, old.requester_profile_id, old.organization_id, old.subject, old.category,
      old.related_campaign_id, old.related_service_id, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: ticket identity cannot change' using errcode = '42501';
  end if;
  if old.status = 'closed' then
    raise exception 'INVALID_STATE_TRANSITION: ticket is closed' using errcode = '55000';
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    perform app.require_permission(v_manager, 'support.ticket.manage');
    if new.assigned_to is not null and not exists (
         select 1 from app.role_assignments ra
         join app.role_permissions rp on rp.role_id = ra.role_id
         join app.permissions pm on pm.id = rp.permission_id
         where ra.profile_id = new.assigned_to and pm.key = 'support.ticket.manage' and ra.revoked_at is null
           and (ra.expires_at is null or ra.expires_at > now())) then
      raise exception 'VALIDATION_ERROR: assignee is not a support operator' using errcode = '22023';
    end if;
    new.assigned_at := case when new.assigned_to is null then null else now() end;
  end if;
  if new.priority is distinct from old.priority then
    perform app.require_permission(v_manager, 'support.ticket.manage');
  end if;
  if new.satisfaction_rating is distinct from old.satisfaction_rating then
    if old.requester_profile_id <> v_actor or old.satisfaction_rating is not null then
      raise exception 'FORBIDDEN: only the requester rates a resolved ticket once' using errcode = '42501';
    end if;
  end if;

  if new.status is distinct from old.status then
    if v_manager and old.requester_profile_id <> v_actor then
      if (old.status, new.status) not in (
           ('open', 'in_progress'), ('open', 'waiting_requester'), ('open', 'resolved'),
           ('in_progress', 'waiting_requester'), ('in_progress', 'resolved'),
           ('waiting_requester', 'in_progress'), ('waiting_requester', 'resolved'),
           ('resolved', 'closed'), ('resolved', 'in_progress')) then
        raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
      end if;
    elsif old.requester_profile_id = v_actor then
      -- Requesters reopen a resolved ticket, confirm resolution, or reply.
      if (old.status, new.status) not in (('resolved', 'open'), ('resolved', 'closed'), ('waiting_requester', 'open')) then
        raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
      end if;
    else
      raise exception 'FORBIDDEN: not a participant' using errcode = '42501';
    end if;
    if new.status = 'resolved' then
      if new.resolution_summary is null then
        raise exception 'VALIDATION_ERROR: resolution summary required' using errcode = '22023';
      end if;
      new.resolved_at := now();
      new.resolved_by := v_actor;
    elsif new.status in ('open', 'in_progress', 'waiting_requester') then
      new.resolved_at := null;
      new.resolved_by := null;
    end if;
    if new.status = 'closed' then
      new.closed_at := now();
    end if;
    insert into support.ticket_events (ticket_id, event_type, author_profile_id, visibility, from_status, to_status)
    values (old.id, 'status_change', v_actor, 'public', old.status, new.status);
  end if;
  return new;
end
$$;
create trigger a_prepare_ticket before insert or update on support.tickets
  for each row execute function support.prepare_ticket();

-- Messages: requester (public only) or a support operator. First operator
-- reply stamps first_response_at; a requester reply reopens a waiting ticket.
create or replace function support.prepare_ticket_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket support.tickets%rowtype;
  v_actor  uuid := app.current_profile_id();
begin
  if pg_trigger_depth() > 1 then
    return new;  -- status events written by support.prepare_ticket
  end if;
  if new.event_type not in ('message', 'internal_note') then
    raise exception 'VALIDATION_ERROR: only messages and notes can be added directly' using errcode = '22023';
  end if;
  select * into v_ticket from support.tickets where id = new.ticket_id for update;
  if v_ticket.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_ticket.status = 'closed' then
    raise exception 'INVALID_STATE_TRANSITION: ticket is closed' using errcode = '55000';
  end if;
  new.author_profile_id := v_actor;
  if v_ticket.requester_profile_id = v_actor then
    if new.event_type = 'internal_note' then
      raise exception 'FORBIDDEN: requesters cannot add internal notes' using errcode = '42501';
    end if;
    new.visibility := 'public';
    if v_ticket.status = 'waiting_requester' then
      update support.tickets set status = 'open' where id = v_ticket.id;
    end if;
  elsif app.has_permission('support.ticket.manage') then
    new.visibility := case new.event_type when 'internal_note' then 'internal' else 'public' end;
    if new.event_type = 'message' and v_ticket.first_response_at is null then
      update support.tickets set first_response_at = now() where id = v_ticket.id;
    end if;
  else
    raise exception 'FORBIDDEN: not a participant' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_prepare_ticket_event before insert on support.ticket_events
  for each row execute function support.prepare_ticket_event();

create or replace function support.notify_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_permission_holders('support.ticket.manage', 'support', 'Tiket bantuan baru',
      new.ticket_number || ': ' || new.subject, '/admin/support', 'ticket', new.id);
    return null;
  end if;
  if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null
     and new.assigned_to is distinct from app.current_profile_id() then
    perform app.notify_profile(new.assigned_to, 'support', 'Tiket ditugaskan kepada Anda',
      new.ticket_number || ': ' || new.subject, '/admin/support', 'ticket', new.id);
  end if;
  if new.status is distinct from old.status and new.requester_profile_id is distinct from app.current_profile_id() then
    perform app.notify_profile(new.requester_profile_id, 'support', 'Status tiket ' || new.ticket_number,
      'Tiket "' || new.subject || '" sekarang berstatus ' || replace(new.status, '_', ' ') || '.',
      '/support/tickets/' || new.id::text, 'ticket', new.id);
  end if;
  return null;
end
$$;
create trigger notify_ticket after insert or update on support.tickets
  for each row execute function support.notify_ticket();

create or replace function support.notify_ticket_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket support.tickets%rowtype;
begin
  if new.event_type <> 'message' then
    return null;
  end if;
  select * into v_ticket from support.tickets where id = new.ticket_id;
  if new.author_profile_id = v_ticket.requester_profile_id then
    if v_ticket.assigned_to is not null then
      perform app.notify_profile(v_ticket.assigned_to, 'support', 'Balasan baru dari pemohon',
        v_ticket.ticket_number || ': ' || v_ticket.subject, '/admin/support', 'ticket', v_ticket.id);
    end if;
  else
    perform app.notify_profile(v_ticket.requester_profile_id, 'support', 'Balasan baru dari tim dukungan',
      v_ticket.ticket_number || ': ' || v_ticket.subject, '/support/tickets/' || v_ticket.id::text, 'ticket', v_ticket.id);
  end if;
  return null;
end
$$;
create trigger notify_ticket_event after insert on support.ticket_events
  for each row execute function support.notify_ticket_event();

-- ---------------------------------------------------------------------------
-- support.articles: FAQ, help guides and announcements (editorial content in
-- the database, published by support operators).
-- ---------------------------------------------------------------------------
create table support.articles (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('faq', 'guide', 'announcement')),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  title         text not null check (char_length(title) between 5 and 160),
  summary       text check (summary is null or char_length(summary) <= 300),
  body          text not null check (char_length(body) between 10 and 20000),
  topic         text not null check (topic in ('program', 'household', 'mosque', 'isp', 'sponsor', 'account',
                                               'privacy', 'technical', 'maintenance')),
  audience      text not null default 'public' check (audience in ('public', 'mosque', 'isp', 'sponsor')),
  status        text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at  timestamptz,
  published_by  uuid references app.profiles (id),
  created_by    uuid references app.profiles (id),
  updated_by    uuid references app.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (status = 'draft' or (published_at is not null and published_by is not null))
);
select app.make_mutable('support.articles');
create index articles_published_idx on support.articles (kind, status, published_at desc);

create or replace function support.prepare_article()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'draft';
    new.published_at := null;
    new.published_by := null;
    return new;
  end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) not in (('draft', 'published'), ('published', 'archived'), ('archived', 'published')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
    end if;
    if new.status = 'published' then
      new.published_at := now();
      new.published_by := app.current_profile_id();
    end if;
    perform audit.record('support.article.' || new.status, 'article', new.id);
  end if;
  return new;
end
$$;
create trigger a_prepare_article before insert or update on support.articles
  for each row execute function support.prepare_article();

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table support.tickets enable row level security;
alter table support.ticket_events enable row level security;
alter table support.articles enable row level security;

-- Minimum requester context for support operators (display name only).
create or replace function support.requester_display_name(p_ticket uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name
  from support.tickets t
  join app.profiles p on p.id = t.requester_profile_id
  where t.id = p_ticket
    and (t.requester_profile_id = app.current_profile_id()
         or app.has_permission('support.ticket.read_scoped'))
$$;
revoke all on function support.requester_display_name(uuid) from public;

grant execute on function support.is_participant(uuid), support.requester_display_name(uuid)
  to api_runtime;

grant select, insert on support.tickets to api_runtime;
grant update (priority, status, assigned_to, resolution_summary, satisfaction_rating) on support.tickets to api_runtime;
create policy tickets_select on support.tickets for select to api_runtime
  using (requester_profile_id = app.current_profile_id() or app.has_permission('support.ticket.read_scoped'));
create policy tickets_insert on support.tickets for insert to api_runtime
  with check (requester_profile_id = app.current_profile_id() and app.actor_is_active());
create policy tickets_update on support.tickets for update to api_runtime
  using (requester_profile_id = app.current_profile_id() or app.has_permission('support.ticket.manage'))
  with check (requester_profile_id = app.current_profile_id() or app.has_permission('support.ticket.manage'));

grant select, insert on support.ticket_events to api_runtime;
create policy ticket_events_select on support.ticket_events for select to api_runtime
  using (app.has_permission('support.ticket.read_scoped')
         or (visibility = 'public' and support.is_participant(ticket_id)));
create policy ticket_events_insert on support.ticket_events for insert to api_runtime
  with check (support.is_participant(ticket_id) or app.has_permission('support.ticket.manage'));

grant select, insert on support.articles to api_runtime;
grant update (kind, slug, title, summary, body, topic, audience, status) on support.articles to api_runtime;
create policy articles_select on support.articles for select to api_runtime
  using (status = 'published' or app.has_permission('support.article.manage'));
create policy articles_insert on support.articles for insert to api_runtime
  with check (app.has_permission('support.article.manage'));
create policy articles_update on support.articles for update to api_runtime
  using (app.has_permission('support.article.manage')) with check (app.has_permission('support.article.manage'));

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema support from %I', r);
      execute format('revoke all on all functions in schema support from %I', r);
    end if;
  end loop;
end
$$;
