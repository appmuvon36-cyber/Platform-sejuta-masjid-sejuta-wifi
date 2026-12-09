-- 0011_sponsorship_ads (logical group 0011, timestamped after 0015/0016 because
-- it relies on the RLS helpers of 0015 and must apply after the live P0 set).
-- In-app notification inbox (P1 part of group 0013, created first because P1
-- workflows notify in the same transaction), sponsor org role, sponsorship
-- inquiries, sponsors, agreements, allocations, impact reports and the
-- advertising domain.
-- Source: DATABASE_SCHEMA_v1.1 §14-§15, §23; RBAC_PERMISSION_MATRIX_v1.1 §2-§7;
--         API_CONTRACTS_v1.1 §9.1-§9.2, §11; MASTER_PRD_v1.1 (sponsor/ads separate
--         from household consent).
--
-- Catalogue rows below are governance configuration from RBAC_PERMISSION_MATRIX
-- (sponsorship_operator, advertising_operator, auditor) plus the sponsor
-- organization role required by DATABASE_SCHEMA §23.2 ("sponsor user can read its
-- own sponsorship and aggregate impact reports only"). They are not seed data.

create schema if not exists sponsor;
create schema if not exists ads;

do $$
declare
  s text;
  r text;
begin
  foreach s in array array['sponsor', 'ads'] loop
    execute format('revoke all on schema %I from public', s);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then
        execute format('revoke all on schema %I from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on tables from %I', s, r);
        execute format('alter default privileges in schema %I revoke all on functions from %I', s, r);
      end if;
    end loop;
    execute format('alter default privileges in schema %I revoke execute on functions from public', s);
  end loop;
end
$$;
grant usage on schema sponsor, ads to api_runtime;

-- ---------------------------------------------------------------------------
-- 1. Role catalogue additions
-- ---------------------------------------------------------------------------
alter table app.roles drop constraint roles_scope_type_check;
alter table app.roles add constraint roles_scope_type_check
  check (scope_type in ('platform', 'mosque', 'isp', 'sponsor', 'self'));

insert into app.roles (key, name, description, scope_type, requires_mfa) values
  ('sponsor_admin', 'Sponsor admin',
   'Read own sponsorship agreements, allocations and published impact reports. Own sponsor organization only.',
   'sponsor', false);

insert into app.permissions (key, description) values
  ('sponsorship.application.review',     'Review sponsor inquiries and onboard sponsors'),
  ('sponsorship.sponsor.read',           'Read sponsor organizations'),
  ('sponsorship.sponsor.verify',         'Verify or suspend sponsor organizations (independent of the onboarder)'),
  ('sponsorship.agreement.read',         'Read sponsorship agreements'),
  ('sponsorship.agreement.manage',       'Create and update draft sponsorship agreements'),
  ('sponsorship.agreement.activate',     'Activate or close sponsorship agreements (independent of the creator)'),
  ('sponsorship.allocation.create',      'Propose allocations of sponsorship funds'),
  ('sponsorship.allocation.approve',     'Approve allocations proposed by another operator'),
  ('sponsorship.impact.publish',         'Generate and publish sponsor impact reports'),
  ('sponsorship.own.read',               'Read own sponsor organization agreements, allocations and impact'),
  ('sponsorship.own.manage',             'Update own sponsor organization public acknowledgement'),
  ('advertising.campaign.read',          'Read advertising campaigns, creatives and delivery metrics'),
  ('advertising.campaign.manage',        'Create advertisers, campaigns and creatives; submit for review'),
  ('advertising.campaign.review',        'Approve or reject advertising campaigns submitted by another operator'),
  ('advertising.campaign.publish',       'Publish, pause and complete approved advertising campaigns'),
  ('advertising.placement.manage',       'Manage advertising placement inventory');

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('sponsorship_operator', 'sponsorship.application.review'),
  ('sponsorship_operator', 'sponsorship.sponsor.read'),
  ('sponsorship_operator', 'sponsorship.sponsor.verify'),
  ('sponsorship_operator', 'sponsorship.agreement.read'),
  ('sponsorship_operator', 'sponsorship.agreement.manage'),
  ('sponsorship_operator', 'sponsorship.agreement.activate'),
  ('sponsorship_operator', 'sponsorship.allocation.create'),
  ('sponsorship_operator', 'sponsorship.allocation.approve'),
  ('sponsorship_operator', 'sponsorship.impact.publish'),
  ('sponsorship_operator', 'campaign.read_scoped'),
  ('sponsorship_operator', 'mosque.read_scoped'),
  ('sponsorship_operator', 'service.read'),
  ('sponsor_admin', 'sponsorship.own.read'),
  ('sponsor_admin', 'sponsorship.own.manage'),
  ('advertising_operator', 'advertising.campaign.read'),
  ('advertising_operator', 'advertising.campaign.manage'),
  ('advertising_operator', 'advertising.campaign.review'),
  ('advertising_operator', 'advertising.campaign.publish'),
  ('advertising_operator', 'advertising.placement.manage'),
  ('auditor', 'sponsorship.sponsor.read'),
  ('auditor', 'sponsorship.agreement.read'),
  ('auditor', 'advertising.campaign.read')
) as m(role_key, permission_key)
join app.roles r on r.key = m.role_key
join app.permissions p on p.key = m.permission_key;

-- ---------------------------------------------------------------------------
-- 2. In-app notification inbox (API_CONTRACTS §11). Rows are produced by
-- workflow triggers in the same transaction as the change they describe.
-- Bodies carry no household PII.
-- ---------------------------------------------------------------------------
create table app.notifications (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references app.profiles (id) on delete cascade,
  category      text not null check (category in (
                  'sponsorship', 'advertising', 'finance', 'support', 'account', 'system')),
  title         text not null check (char_length(title) between 3 and 140),
  body          text not null check (char_length(body) between 3 and 600),
  link_path     text check (link_path is null or (link_path ~ '^/[A-Za-z0-9/_\-]*$' and char_length(link_path) <= 200)),
  source_type   text not null check (source_type ~ '^[a-z_]{2,64}$'),
  source_id     uuid,
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index notifications_profile_idx on app.notifications (profile_id, created_at desc);
create index notifications_unread_idx on app.notifications (profile_id) where read_at is null;

-- Only read_at may change after delivery.
create or replace function app.check_notification_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.profile_id, new.category, new.title, new.body, new.link_path, new.source_type, new.source_id, new.created_at)
     is distinct from
     (old.profile_id, old.category, old.title, old.body, old.link_path, old.source_type, old.source_id, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: notification content cannot change' using errcode = '42501';
  end if;
  if old.read_at is not null and new.read_at is distinct from old.read_at then
    raise exception 'IMMUTABLE_FIELDS: notification already read' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_notification_update before update on app.notifications
  for each row execute function app.check_notification_update();

create or replace function app.notify_profile(p_profile uuid, p_category text, p_title text, p_body text,
                                              p_link text, p_source_type text, p_source_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into app.notifications (profile_id, category, title, body, link_path, source_type, source_id)
  select p.id, p_category, p_title, p_body, p_link, p_source_type, p_source_id
  from app.profiles p
  where p.id = p_profile and p.status = 'active'
$$;

-- Fan out to every active holder of a platform permission except the actor.
create or replace function app.notify_permission_holders(p_permission text, p_category text, p_title text,
                                                         p_body text, p_link text, p_source_type text,
                                                         p_source_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into app.notifications (profile_id, category, title, body, link_path, source_type, source_id)
  select distinct ra.profile_id, p_category, p_title, p_body, p_link, p_source_type, p_source_id
  from app.role_assignments ra
  join app.role_permissions rp on rp.role_id = ra.role_id
  join app.permissions pm on pm.id = rp.permission_id
  join app.profiles pr on pr.id = ra.profile_id
  where pm.key = p_permission and ra.revoked_at is null and ra.valid_from <= now()
    and (ra.expires_at is null or ra.expires_at > now()) and pr.status = 'active'
    and ra.profile_id is distinct from app.current_profile_id()
$$;

create or replace function app.notify_org_members(p_org uuid, p_category text, p_title text, p_body text,
                                                  p_link text, p_source_type text, p_source_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into app.notifications (profile_id, category, title, body, link_path, source_type, source_id)
  select om.profile_id, p_category, p_title, p_body, p_link, p_source_type, p_source_id
  from app.organization_members om
  join app.profiles pr on pr.id = om.profile_id
  where om.organization_id = p_org and om.status = 'active' and pr.status = 'active'
$$;
revoke all on function app.notify_profile(uuid, text, text, text, text, text, uuid),
  app.notify_permission_holders(text, text, text, text, text, text, uuid),
  app.notify_org_members(uuid, text, text, text, text, text, uuid) from public;

alter table app.notifications enable row level security;
grant select on app.notifications to api_runtime;
grant update (read_at) on app.notifications to api_runtime;
create policy notifications_select on app.notifications for select to api_runtime
  using (profile_id = app.current_profile_id() and app.actor_is_active());
create policy notifications_update on app.notifications for update to api_runtime
  using (profile_id = app.current_profile_id() and app.actor_is_active())
  with check (profile_id = app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 3. Human-readable reference numbers, generated server-side only.
-- ---------------------------------------------------------------------------
create table app.reference_counters (
  prefix      text not null check (prefix ~ '^[A-Z]{2,5}$'),
  period      text not null check (period ~ '^[0-9]{6}$'),
  last_value  integer not null check (last_value > 0),
  primary key (prefix, period)
);
alter table app.reference_counters enable row level security;

create or replace function app.next_reference(p_prefix text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := to_char(now() at time zone 'Asia/Jakarta', 'YYYYMM');
  v_value  integer;
begin
  insert into app.reference_counters (prefix, period, last_value) values (p_prefix, v_period, 1)
  on conflict (prefix, period) do update set last_value = app.reference_counters.last_value + 1
  returning last_value into v_value;
  return p_prefix || '-' || v_period || '-' || lpad(v_value::text, 5, '0');
end
$$;
revoke all on function app.next_reference(text) from public;

-- ---------------------------------------------------------------------------
-- 4. sponsor.applications: sponsor inquiries submitted by signed-in users.
-- Contact fields are business contacts (not household data); phone is digits
-- only, without verification (decision 2026-12-05).
-- ---------------------------------------------------------------------------
create table sponsor.applications (
  id                    uuid primary key default gen_random_uuid(),
  reference_number      text not null unique,
  applicant_profile_id  uuid not null references app.profiles (id),
  organization_name     text not null check (char_length(organization_name) between 2 and 200),
  organization_kind     text not null check (organization_kind in (
                          'company', 'foundation', 'government', 'community', 'individual')),
  registration_number   text check (registration_number is null or char_length(registration_number) <= 100),
  contact_name          text not null check (char_length(contact_name) between 2 and 120),
  contact_email         text not null check (char_length(contact_email) <= 254
                          and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone         text not null check (contact_phone ~ '^[0-9]{8,15}$'),
  program_interest      text not null check (program_interest in (
                          'mosque_wifi', 'service_renewal', 'regional_program', 'general_support')),
  intended_amount       numeric(18,2) check (intended_amount is null or intended_amount > 0),
  currency              char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  message               text check (message is null or char_length(message) <= 2000),
  status                text not null default 'submitted'
                        check (status in ('submitted', 'under_review', 'accepted', 'rejected', 'withdrawn')),
  reviewed_by           uuid references app.profiles (id),
  reviewed_at           timestamptz,
  review_note           text check (review_note is null or char_length(review_note) <= 1000),
  sponsor_id            uuid,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check ((status in ('accepted', 'rejected')) = (reviewed_by is not null and reviewed_at is not null)),
  check (status <> 'accepted' or sponsor_id is not null),
  check (reviewed_by is null or reviewed_by <> applicant_profile_id)
);
select app.make_mutable('sponsor.applications');
create index sponsor_applications_status_idx on sponsor.applications (status, created_at desc);
create index sponsor_applications_applicant_idx on sponsor.applications (applicant_profile_id);
-- One open inquiry per applicant at a time.
create unique index sponsor_applications_open_uidx on sponsor.applications (applicant_profile_id)
  where status in ('submitted', 'under_review');

create or replace function sponsor.prepare_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.reference_number := app.next_reference('SPA');
    new.status := 'submitted';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.sponsor_id := null;
    return new;
  end if;
  if old.status in ('accepted', 'rejected', 'withdrawn') then
    raise exception 'INVALID_STATE_TRANSITION: application already %', old.status using errcode = '55000';
  end if;
  if (new.reference_number, new.applicant_profile_id, new.organization_name, new.organization_kind,
      new.contact_name, new.contact_email, new.contact_phone, new.program_interest, new.intended_amount,
      new.currency, new.message, new.registration_number)
     is distinct from
     (old.reference_number, old.applicant_profile_id, old.organization_name, old.organization_kind,
      old.contact_name, old.contact_email, old.contact_phone, old.program_interest, old.intended_amount,
      old.currency, old.message, old.registration_number) then
    raise exception 'IMMUTABLE_FIELDS: submitted applications cannot be edited' using errcode = '42501';
  end if;
  if not (old.status, new.status) in (('submitted', 'under_review'), ('submitted', 'rejected'),
                                       ('under_review', 'rejected'), ('submitted', 'withdrawn'),
                                       ('under_review', 'withdrawn'), ('submitted', 'accepted'),
                                       ('under_review', 'accepted'), ('submitted', 'submitted'),
                                       ('under_review', 'under_review')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;
  return new;
end
$$;
create trigger a_prepare_application before insert or update on sponsor.applications
  for each row execute function sponsor.prepare_application();

create or replace function sponsor.notify_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_permission_holders('sponsorship.application.review', 'sponsorship',
      'Pengajuan sponsor baru', 'Pengajuan ' || new.reference_number || ' dari ' || new.organization_name
      || ' menunggu peninjauan.', '/admin/sponsors', 'sponsor_application', new.id);
  elsif new.status is distinct from old.status and new.status in ('accepted', 'rejected') then
    perform app.notify_profile(new.applicant_profile_id, 'sponsorship',
      case new.status when 'accepted' then 'Pengajuan sponsor diterima' else 'Pengajuan sponsor ditolak' end,
      'Pengajuan ' || new.reference_number || case new.status
        when 'accepted' then ' diterima. Organisasi Anda sedang diverifikasi oleh tim kemitraan.'
        else ' tidak dapat kami proses saat ini.' end,
      case new.status when 'accepted' then '/sponsor/dashboard' else '/sponsor/register' end,
      'sponsor_application', new.id);
  end if;
  return null;
end
$$;
create trigger notify_application after insert or update on sponsor.applications
  for each row execute function sponsor.notify_application();

-- ---------------------------------------------------------------------------
-- 5. sponsor.sponsors (DATABASE_SCHEMA §14.1)
-- ---------------------------------------------------------------------------
create table sponsor.sponsors (
  id                        uuid primary key default gen_random_uuid(),
  organization_id           uuid not null unique references app.organizations (id) on delete restrict,
  application_id            uuid unique references sponsor.applications (id),
  display_name              text not null check (char_length(display_name) between 2 and 200),
  organization_kind         text not null check (organization_kind in (
                              'company', 'foundation', 'government', 'community', 'individual')),
  contact_email             text not null check (char_length(contact_email) <= 254
                              and contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone             text not null check (contact_phone ~ '^[0-9]{8,15}$'),
  contract_owner_profile_id uuid references app.profiles (id),
  verification_status       text not null default 'pending'
                            check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  risk_status               text not null default 'unassessed'
                            check (risk_status in ('unassessed', 'low', 'medium', 'high')),
  verified_by               uuid references app.profiles (id),
  verified_at               timestamptz,
  status_reason             text check (status_reason is null or char_length(status_reason) <= 500),
  -- Consent of the sponsor organization to be acknowledged publicly.
  public_acknowledgement    boolean not null default false,
  public_name               text check (public_name is null or char_length(public_name) between 2 and 120),
  created_by                uuid references app.profiles (id),
  updated_by                uuid references app.profiles (id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  version                   integer not null default 1,
  check (verification_status <> 'verified' or (verified_by is not null and verified_at is not null)),
  check (verified_by is null or verified_by is distinct from created_by),
  check (not public_acknowledgement or public_name is not null)
);
select app.make_mutable('sponsor.sponsors');
create index sponsors_status_idx on sponsor.sponsors (verification_status);
alter table sponsor.applications add constraint applications_sponsor_fk
  foreign key (sponsor_id) references sponsor.sponsors (id);

create or replace function sponsor.organization_of(p_sponsor uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.organization_id from sponsor.sponsors s where s.id = p_sponsor
$$;

create or replace function sponsor.is_own_sponsor(p_sponsor uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.has_org_permission(sponsor.organization_of(p_sponsor), 'sponsorship.own.read')
$$;

-- Accepting an inquiry creates the sponsor organization (pending), the sponsor
-- record and makes the applicant its sponsor_admin. Verification is a separate
-- action by a different operator (sponsor.sponsors.verified_by <> created_by).
create or replace function sponsor.accept_application(p_application uuid, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
  v_app   sponsor.applications%rowtype;
  v_org   uuid;
  v_spon  uuid;
begin
  perform app.require_permission(app.has_permission('sponsorship.application.review'), 'sponsorship.application.review');
  select * into v_app from sponsor.applications where id = p_application for update;
  if v_app.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_app.status not in ('submitted', 'under_review') then
    raise exception 'INVALID_STATE_TRANSITION: application already %', v_app.status using errcode = '55000';
  end if;
  if v_app.applicant_profile_id = v_actor then
    raise exception 'SELF_APPROVAL_FORBIDDEN: cannot review own application' using errcode = '42501';
  end if;

  insert into app.organizations (organization_type, legal_name, display_name, registration_number,
                                 primary_contact_profile_id, created_by)
  values ('sponsor', v_app.organization_name, v_app.organization_name, v_app.registration_number,
          v_app.applicant_profile_id, v_actor)
  returning id into v_org;

  insert into sponsor.sponsors (organization_id, application_id, display_name, organization_kind,
                                contact_email, contact_phone, contract_owner_profile_id, created_by)
  values (v_org, v_app.id, v_app.organization_name, v_app.organization_kind, v_app.contact_email,
          v_app.contact_phone, v_actor, v_actor)
  returning id into v_spon;

  insert into app.organization_members (organization_id, profile_id, role_id, status, activated_at, created_by)
  select v_org, v_app.applicant_profile_id, r.id, 'active', now(), v_actor
  from app.roles r where r.key = 'sponsor_admin';

  update sponsor.applications
     set status = 'accepted', reviewed_by = v_actor, reviewed_at = now(),
         review_note = nullif(btrim(p_note), ''), sponsor_id = v_spon
   where id = v_app.id;

  perform audit.record('sponsorship.application.accept', 'sponsor_application', v_app.id, 'success', null,
                       jsonb_build_object('sponsor_id', v_spon, 'organization_id', v_org));
  return v_spon;
end
$$;
revoke all on function sponsor.accept_application(uuid, text) from public;

create or replace function sponsor.guard_sponsor()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not app.is_direct_api_statement() then
    return new;
  end if;
  if (new.verification_status, new.risk_status, new.status_reason)
     is distinct from (old.verification_status, old.risk_status, old.status_reason) then
    perform app.require_permission(app.has_permission('sponsorship.sponsor.verify'), 'sponsorship.sponsor.verify');
    if new.verification_status is distinct from old.verification_status then
      if not (old.verification_status, new.verification_status) in
             (('pending', 'verified'), ('pending', 'rejected'), ('verified', 'suspended'), ('suspended', 'verified')) then
        raise exception 'INVALID_STATE_TRANSITION: % -> %', old.verification_status, new.verification_status
          using errcode = '55000';
      end if;
      if new.verification_status = 'verified' then
        if old.created_by = app.current_profile_id() then
          raise exception 'SELF_APPROVAL_FORBIDDEN: the onboarding operator cannot verify the sponsor'
            using errcode = '42501';
        end if;
        new.verified_by := app.current_profile_id();
        new.verified_at := now();
      end if;
    end if;
  end if;
  if (new.public_acknowledgement, new.public_name, new.contact_email, new.contact_phone)
     is distinct from (old.public_acknowledgement, old.public_name, old.contact_email, old.contact_phone) then
    perform app.require_permission(
      app.has_org_permission(old.organization_id, 'sponsorship.own.manage')
      or app.has_permission('sponsorship.sponsor.verify'), 'sponsorship.own.manage');
  end if;
  return new;
end
$$;
create trigger a_guard_sponsor before update on sponsor.sponsors
  for each row execute function sponsor.guard_sponsor();

-- Sponsor verification drives the organization status (approved_by <> created_by).
create or replace function sponsor.sync_sponsor_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status is distinct from old.verification_status then
    update app.organizations
       set status = case new.verification_status when 'verified' then 'approved'
                                                 when 'rejected' then 'rejected'
                                                 when 'suspended' then 'suspended' else status end,
           approved_by = case when new.verification_status = 'verified' then new.verified_by else approved_by end,
           approved_at = case when new.verification_status = 'verified' then new.verified_at else approved_at end,
           status_reason_code = case when new.verification_status in ('rejected', 'suspended')
                                     then 'SPONSOR_' || upper(new.verification_status) else null end
     where id = new.organization_id;
    perform app.notify_org_members(new.organization_id, 'sponsorship',
      case new.verification_status when 'verified' then 'Organisasi sponsor terverifikasi'
                                   when 'rejected' then 'Verifikasi sponsor ditolak'
                                   else 'Status organisasi sponsor diperbarui' end,
      'Status verifikasi ' || new.display_name || ' sekarang: ' || new.verification_status || '.',
      '/sponsor/account', 'sponsor', new.id);
    perform audit.record('sponsorship.sponsor.' || new.verification_status, 'sponsor', new.id, 'success',
                         null, jsonb_build_object('from', old.verification_status));
  end if;
  return null;
end
$$;
create trigger sync_sponsor_organization after update on sponsor.sponsors
  for each row execute function sponsor.sync_sponsor_organization();

-- ---------------------------------------------------------------------------
-- 6. sponsor.sponsorships: agreements (DATABASE_SCHEMA §14.2).
-- funded_amount is maintained only by finance transactions (0012).
-- ---------------------------------------------------------------------------
create table sponsor.sponsorships (
  id                            uuid primary key default gen_random_uuid(),
  sponsor_id                    uuid not null references sponsor.sponsors (id) on delete restrict,
  program_type                  text not null check (program_type in (
                                  'mosque_wifi', 'service_renewal', 'regional_program', 'general_support')),
  title                         text not null check (char_length(title) between 3 and 160),
  agreement_number              text not null unique check (agreement_number ~ '^[A-Za-z0-9][A-Za-z0-9/._-]{2,63}$'),
  committed_amount              numeric(18,2) not null check (committed_amount > 0),
  funded_amount                 numeric(18,2) not null default 0 check (funded_amount >= 0),
  currency                      char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  start_date                    date not null,
  end_date                      date not null,
  restrictions                  text check (restrictions is null or char_length(restrictions) <= 2000),
  agreement_document_reference  text check (agreement_document_reference is null
                                  or char_length(agreement_document_reference) <= 200),
  region_id                     uuid references app.regions (id),
  status                        text not null default 'draft'
                                check (status in ('draft', 'active', 'completed', 'terminated')),
  activated_by                  uuid references app.profiles (id),
  activated_at                  timestamptz,
  closed_by                     uuid references app.profiles (id),
  closed_at                     timestamptz,
  close_reason                  text check (close_reason is null or char_length(close_reason) <= 500),
  created_by                    uuid references app.profiles (id),
  updated_by                    uuid references app.profiles (id),
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  version                       integer not null default 1,
  check (end_date > start_date),
  check (status not in ('active', 'completed') or (activated_by is not null and activated_at is not null)),
  check (activated_by is null or activated_by is distinct from created_by),
  check (status not in ('completed', 'terminated') or (closed_by is not null and closed_at is not null))
);
select app.make_mutable('sponsor.sponsorships');
create index sponsorships_sponsor_idx on sponsor.sponsorships (sponsor_id, status);
create index sponsorships_status_idx on sponsor.sponsorships (status, end_date);

create or replace function sponsor.payment_status(p_committed numeric, p_funded numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_funded <= 0 then 'unpaid' when p_funded < p_committed then 'partial' else 'paid' end
$$;

create or replace function sponsor.guard_sponsorship()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
begin
  if tg_op = 'INSERT' then
    if app.is_direct_api_statement() then
      perform app.require_permission(app.has_permission('sponsorship.agreement.manage'), 'sponsorship.agreement.manage');
      select verification_status into v_status from sponsor.sponsors where id = new.sponsor_id;
      if v_status is distinct from 'verified' then
        raise exception 'SPONSOR_NOT_VERIFIED' using errcode = '22023';
      end if;
    end if;
    new.status := 'draft';
    new.funded_amount := 0;
    new.activated_by := null;
    new.activated_at := null;
    return new;
  end if;

  if not app.is_direct_api_statement() then
    return new;
  end if;
  if new.funded_amount is distinct from old.funded_amount then
    raise exception 'FORBIDDEN: funded amount is maintained by finance transactions' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) = ('draft', 'active') then
      perform app.require_permission(app.has_permission('sponsorship.agreement.activate'), 'sponsorship.agreement.activate');
      if old.created_by = app.current_profile_id() then
        raise exception 'SELF_APPROVAL_FORBIDDEN: the creator cannot activate the agreement' using errcode = '42501';
      end if;
      select verification_status into v_status from sponsor.sponsors where id = old.sponsor_id;
      if v_status is distinct from 'verified' then
        raise exception 'SPONSOR_NOT_VERIFIED' using errcode = '22023';
      end if;
      if new.end_date <= current_date then
        raise exception 'VALIDATION_ERROR: agreement period already ended' using errcode = '22023';
      end if;
      new.activated_by := app.current_profile_id();
      new.activated_at := now();
    elsif (old.status, new.status) in (('active', 'completed'), ('active', 'terminated'), ('draft', 'terminated')) then
      perform app.require_permission(app.has_permission('sponsorship.agreement.activate'), 'sponsorship.agreement.activate');
      if new.close_reason is null then
        raise exception 'VALIDATION_ERROR: close reason required' using errcode = '22023';
      end if;
      new.closed_by := app.current_profile_id();
      new.closed_at := now();
    else
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
    end if;
    return new;
  end if;
  if old.status <> 'draft' then
    raise exception 'IMMUTABLE_FIELDS: only draft agreements can be edited' using errcode = '42501';
  end if;
  perform app.require_permission(app.has_permission('sponsorship.agreement.manage'), 'sponsorship.agreement.manage');
  if new.sponsor_id is distinct from old.sponsor_id or new.created_by is distinct from old.created_by then
    raise exception 'IMMUTABLE_FIELDS: sponsor and creator cannot change' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_guard_sponsorship before insert or update on sponsor.sponsorships
  for each row execute function sponsor.guard_sponsorship();

create or replace function sponsor.notify_sponsorship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_permission_holders('sponsorship.agreement.activate', 'sponsorship',
      'Perjanjian sponsor menunggu aktivasi',
      'Perjanjian ' || new.agreement_number || ' dibuat dan perlu diaktifkan oleh operator lain.',
      '/admin/sponsors', 'sponsorship', new.id);
  elsif new.status is distinct from old.status then
    perform app.notify_org_members(sponsor.organization_of(new.sponsor_id), 'sponsorship',
      'Status perjanjian ' || new.agreement_number,
      'Perjanjian "' || new.title || '" sekarang berstatus ' || new.status || '.',
      '/sponsor/programs/' || new.id::text, 'sponsorship', new.id);
    perform audit.record('sponsorship.agreement.' || new.status, 'sponsorship', new.id, 'success', null,
                         jsonb_build_object('from', old.status));
  end if;
  return null;
end
$$;
create trigger notify_sponsorship after insert or update on sponsor.sponsorships
  for each row execute function sponsor.notify_sponsorship();

-- ---------------------------------------------------------------------------
-- 7. sponsor.allocations (DATABASE_SCHEMA §14.3). Approved allocations of a
-- sponsorship never exceed its funded amount; the sponsorship row is locked
-- while the total is checked so concurrent approvals serialize.
-- ---------------------------------------------------------------------------
create table sponsor.allocations (
  id                uuid primary key default gen_random_uuid(),
  sponsorship_id    uuid not null references sponsor.sponsorships (id) on delete restrict,
  campaign_id       uuid references campaign.campaigns (id),
  service_id        uuid references service.mosque_wifi_services (id),
  allocated_amount  numeric(18,2) not null check (allocated_amount > 0),
  currency          char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  purpose           text not null check (purpose in (
                      'installation', 'service_period', 'renewal', 'equipment', 'program_operations')),
  note              text check (note is null or char_length(note) <= 1000),
  status            text not null default 'proposed'
                    check (status in ('proposed', 'approved', 'rejected', 'released')),
  allocated_by      uuid not null references app.profiles (id),
  approved_by       uuid references app.profiles (id),
  approved_at       timestamptz,
  rejected_by       uuid references app.profiles (id),
  rejected_at       timestamptz,
  decision_note     text check (decision_note is null or char_length(decision_note) <= 1000),
  released_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (num_nonnulls(campaign_id, service_id) = 1),
  check ((status in ('approved', 'released')) = (approved_by is not null and approved_at is not null)),
  check ((status = 'rejected') = (rejected_by is not null and rejected_at is not null)),
  check (approved_by is null or approved_by <> allocated_by),
  check (rejected_by is null or rejected_by <> allocated_by),
  check (status <> 'released' or released_at is not null)
);
select app.make_mutable('sponsor.allocations');
create index allocations_sponsorship_idx on sponsor.allocations (sponsorship_id, status);
create index allocations_campaign_idx on sponsor.allocations (campaign_id) where campaign_id is not null;
create index allocations_service_idx on sponsor.allocations (service_id) where service_id is not null;

alter table service.mosque_wifi_services add constraint mosque_wifi_services_allocation_fk
  foreign key (sponsorship_allocation_id) references sponsor.allocations (id);

create or replace function sponsor.guard_allocation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_sp        sponsor.sponsorships%rowtype;
  v_committed numeric(18,2);
begin
  if tg_op = 'INSERT' then
    if app.is_direct_api_statement() then
      perform app.require_permission(app.has_permission('sponsorship.allocation.create'), 'sponsorship.allocation.create');
    end if;
    select * into v_sp from sponsor.sponsorships where id = new.sponsorship_id;
    if v_sp.status is distinct from 'active' then
      raise exception 'SPONSORSHIP_NOT_ACTIVE' using errcode = '22023';
    end if;
    if new.currency <> v_sp.currency then
      raise exception 'VALIDATION_ERROR: allocation currency must match the agreement' using errcode = '22023';
    end if;
    new.allocated_by := app.current_profile_id();
    new.status := 'proposed';
    new.approved_by := null;
    new.approved_at := null;
    new.rejected_by := null;
    new.rejected_at := null;
    return new;
  end if;

  if (new.sponsorship_id, new.campaign_id, new.service_id, new.allocated_amount, new.currency, new.purpose,
      new.allocated_by, new.created_at)
     is distinct from
     (old.sponsorship_id, old.campaign_id, old.service_id, old.allocated_amount, old.currency, old.purpose,
      old.allocated_by, old.created_at) then
    raise exception 'IMMUTABLE_FIELDS: allocation content cannot change' using errcode = '42501';
  end if;
  if new.status is not distinct from old.status then
    return new;
  end if;
  if (old.status, new.status) not in (('proposed', 'approved'), ('proposed', 'rejected'), ('approved', 'released')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;
  if app.is_direct_api_statement() then
    perform app.require_permission(app.has_permission('sponsorship.allocation.approve'), 'sponsorship.allocation.approve');
  end if;
  if new.status in ('approved', 'rejected') then
    if old.allocated_by = app.current_profile_id() then
      raise exception 'SELF_APPROVAL_FORBIDDEN: the proposer cannot decide the allocation' using errcode = '42501';
    end if;
    if new.status = 'approved' then
      new.approved_by := app.current_profile_id();
      new.approved_at := now();
      select * into v_sp from sponsor.sponsorships where id = old.sponsorship_id for update;
      if v_sp.status <> 'active' then
        raise exception 'SPONSORSHIP_NOT_ACTIVE' using errcode = '22023';
      end if;
      select coalesce(sum(a.allocated_amount), 0) into v_committed
        from sponsor.allocations a
       where a.sponsorship_id = old.sponsorship_id and a.status = 'approved' and a.id <> old.id;
      if v_committed + old.allocated_amount > v_sp.funded_amount then
        raise exception 'ALLOCATION_EXCEEDS_FUNDS: approved % + % exceeds funded %',
          v_committed, old.allocated_amount, v_sp.funded_amount using errcode = '23514';
      end if;
    else
      new.rejected_by := app.current_profile_id();
      new.rejected_at := now();
    end if;
  else
    new.released_at := now();
  end if;
  return new;
end
$$;
create trigger a_guard_allocation before insert or update on sponsor.allocations
  for each row execute function sponsor.guard_allocation();

create or replace function sponsor.notify_allocation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_permission_holders('sponsorship.allocation.approve', 'sponsorship',
      'Alokasi dana sponsor menunggu persetujuan',
      'Alokasi baru sebesar ' || new.currency || ' ' || to_char(new.allocated_amount, 'FM999G999G999G990D00')
      || ' perlu disetujui operator lain.', '/admin/sponsors', 'sponsor_allocation', new.id);
  elsif new.status is distinct from old.status then
    perform app.notify_profile(new.allocated_by, 'sponsorship', 'Keputusan alokasi dana sponsor',
      'Alokasi yang Anda ajukan berstatus ' || new.status || '.', '/admin/sponsors', 'sponsor_allocation', new.id);
    if new.status = 'approved' then
      perform app.notify_org_members(sponsor.organization_of(
        (select s.sponsor_id from sponsor.sponsorships s where s.id = new.sponsorship_id)), 'sponsorship',
        'Dana Anda telah dialokasikan',
        'Sebagian dana program Anda dialokasikan untuk ' || replace(new.purpose, '_', ' ') || '.',
        '/sponsor/programs/' || new.sponsorship_id::text, 'sponsor_allocation', new.id);
    end if;
    perform audit.record('sponsorship.allocation.' || new.status, 'sponsor_allocation', new.id, 'success', null,
                         jsonb_build_object('sponsorship_id', new.sponsorship_id));
  end if;
  return null;
end
$$;
create trigger notify_allocation after insert or update on sponsor.allocations
  for each row execute function sponsor.notify_allocation();

-- A service may reference only an approved allocation made for it or its campaign.
create or replace function service.check_service_allocation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sponsorship_allocation_id is not null
     and new.sponsorship_allocation_id is distinct from (case when tg_op = 'UPDATE' then old.sponsorship_allocation_id end)
     and not exists (select 1 from sponsor.allocations a
                     where a.id = new.sponsorship_allocation_id and a.status = 'approved'
                       and (a.service_id = new.id or a.campaign_id = new.campaign_id)) then
    raise exception 'VALIDATION_ERROR: allocation is not approved for this service' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger check_service_allocation before insert or update of sponsorship_allocation_id
  on service.mosque_wifi_services for each row execute function service.check_service_allocation();

-- Sponsor-facing projection of its own approved allocations: campaign title,
-- public mosque name and service status only (no operational or household data).
create or replace function sponsor.own_allocation_details(p_sponsorship uuid)
returns table (id uuid, campaign_title text, mosque_name text, service_status text, allocated_amount numeric,
               currency char(3), purpose text, status text, approved_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, c.title, m.name, s.service_status, a.allocated_amount, a.currency, a.purpose, a.status, a.approved_at
  from sponsor.allocations a
  join sponsor.sponsorships sp on sp.id = a.sponsorship_id
  left join service.mosque_wifi_services s on s.id = a.service_id
  left join campaign.campaigns c on c.id = coalesce(a.campaign_id, s.campaign_id)
  left join mosque.mosques m on m.id = c.mosque_id
  where a.sponsorship_id = p_sponsorship and a.status in ('approved', 'released')
    and sponsor.is_own_sponsor(sp.sponsor_id)
  order by a.approved_at desc
$$;
revoke all on function sponsor.own_allocation_details(uuid) from public;

-- ---------------------------------------------------------------------------
-- 8. sponsor.impact_reports (DATABASE_SCHEMA §14.4): metric snapshots computed
-- from real allocations and service records; no household identities.
-- ---------------------------------------------------------------------------
create table sponsor.impact_reports (
  id              uuid primary key default gen_random_uuid(),
  sponsorship_id  uuid not null references sponsor.sponsorships (id) on delete restrict,
  period_start    date not null,
  period_end      date not null,
  title           text not null check (char_length(title) between 3 and 160),
  narrative       text check (narrative is null or char_length(narrative) <= 4000),
  metrics         jsonb not null check (jsonb_typeof(metrics) = 'object'),
  status          text not null default 'draft' check (status in ('draft', 'published', 'withdrawn')),
  published_by    uuid references app.profiles (id),
  published_at    timestamptz,
  created_by      uuid references app.profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (period_end >= period_start),
  check (status = 'draft' or (published_by is not null and published_at is not null))
);
select app.make_mutable('sponsor.impact_reports');
create index impact_reports_sponsorship_idx on sponsor.impact_reports (sponsorship_id, status, period_end desc);

create or replace function sponsor.compute_impact_metrics(p_sponsorship uuid, p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with alloc as (
    select a.* from sponsor.allocations a
    where a.sponsorship_id = p_sponsorship and a.status in ('approved', 'released')
      and a.approved_at::date between p_from and p_to
  ), svc as (
    select distinct s.id, s.service_status, s.mosque_id
    from service.mosque_wifi_services s
    where s.id in (select service_id from alloc where service_id is not null)
       or s.sponsorship_allocation_id in (select id from alloc)
       or s.campaign_id in (select campaign_id from alloc where campaign_id is not null)
  )
  select jsonb_build_object(
    'allocation_count', (select count(*) from alloc),
    'allocated_amount', (select coalesce(sum(allocated_amount), 0) from alloc),
    'campaigns_supported', (select count(distinct campaign_id) from alloc where campaign_id is not null),
    'services_funded', (select count(*) from svc),
    'services_active', (select count(*) from svc where service_status in ('active', 'renewal_due', 'renewed')),
    'mosques_reached', (select count(distinct mosque_id) from svc),
    'funded_amount', (select funded_amount from sponsor.sponsorships where id = p_sponsorship),
    'committed_amount', (select committed_amount from sponsor.sponsorships where id = p_sponsorship)
  )
$$;
revoke all on function sponsor.compute_impact_metrics(uuid, date, date) from public;

create or replace function sponsor.prepare_impact_report()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_direct_api_statement() then
    perform app.require_permission(app.has_permission('sponsorship.impact.publish'), 'sponsorship.impact.publish');
  end if;
  if tg_op = 'INSERT' then
    new.metrics := sponsor.compute_impact_metrics(new.sponsorship_id, new.period_start, new.period_end);
    new.status := 'draft';
    return new;
  end if;
  if (new.sponsorship_id, new.period_start, new.period_end, new.metrics, new.created_by)
     is distinct from (old.sponsorship_id, old.period_start, old.period_end, old.metrics, old.created_by) then
    raise exception 'IMMUTABLE_FIELDS: report scope and metrics cannot change' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) not in (('draft', 'published'), ('published', 'withdrawn')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
    end if;
    if new.status = 'published' then
      new.published_by := app.current_profile_id();
      new.published_at := now();
    end if;
  elsif old.status <> 'draft' then
    raise exception 'IMMUTABLE_FIELDS: published reports cannot be edited' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_prepare_impact_report before insert or update on sponsor.impact_reports
  for each row execute function sponsor.prepare_impact_report();

create or replace function sponsor.notify_impact_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and old.status = 'draft' then
    perform app.notify_org_members(sponsor.organization_of(
      (select s.sponsor_id from sponsor.sponsorships s where s.id = new.sponsorship_id)), 'sponsorship',
      'Laporan dampak baru', 'Laporan "' || new.title || '" telah dipublikasikan.',
      '/sponsor/impact', 'impact_report', new.id);
  end if;
  if new.status is distinct from old.status then
    perform audit.record('sponsorship.impact_report.' || new.status, 'impact_report', new.id);
  end if;
  return null;
end
$$;
create trigger notify_impact_report after update on sponsor.impact_reports
  for each row execute function sponsor.notify_impact_report();

-- ---------------------------------------------------------------------------
-- 9. Advertising (DATABASE_SCHEMA §15). Targeting is contextual (placement)
-- and aggregate (region) only; no household personal data (API_CONTRACTS §9.2).
-- ---------------------------------------------------------------------------
create table ads.advertisers (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null check (char_length(name) between 2 and 200),
  organization_id        uuid references app.organizations (id),
  billing_email          text not null check (char_length(billing_email) <= 254
                           and billing_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  billing_phone          text check (billing_phone is null or billing_phone ~ '^[0-9]{8,15}$'),
  verification_status    text not null default 'pending'
                         check (verification_status in ('pending', 'verified', 'suspended')),
  verified_by            uuid references app.profiles (id),
  verified_at            timestamptz,
  created_by             uuid references app.profiles (id),
  updated_by             uuid references app.profiles (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (verification_status <> 'verified' or (verified_by is not null and verified_at is not null)),
  check (verified_by is null or verified_by is distinct from created_by)
);
select app.make_mutable('ads.advertisers');

create table ads.placements (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique check (key ~ '^[a-z][a-z0-9_.]{2,63}$'),
  name          text not null check (char_length(name) between 3 and 120),
  page_context  text not null check (page_context in (
                  'public_home', 'public_campaign_list', 'public_campaign_detail', 'public_mosque_detail',
                  'public_articles')),
  format        text not null check (format in ('banner', 'card', 'native')),
  width         smallint check (width is null or width between 50 and 4000),
  height        smallint check (height is null or height between 50 and 4000),
  status        text not null default 'available' check (status in ('available', 'disabled')),
  policy        text check (policy is null or char_length(policy) <= 1000),
  created_by    uuid references app.profiles (id),
  updated_by    uuid references app.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
select app.make_mutable('ads.placements');

create table ads.ad_campaigns (
  id               uuid primary key default gen_random_uuid(),
  advertiser_id    uuid not null references ads.advertisers (id) on delete restrict,
  name             text not null check (char_length(name) between 3 and 160),
  objective        text not null check (objective in ('awareness', 'traffic', 'announcement')),
  status           text not null default 'draft' check (status in (
                     'draft', 'in_review', 'changes_required', 'approved', 'published', 'paused',
                     'completed', 'rejected')),
  start_at         timestamptz not null,
  end_at           timestamptz not null,
  budget           numeric(18,2) not null check (budget > 0),
  currency         char(3) not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  sponsored_label  text not null default 'Bersponsor' check (char_length(sponsored_label) between 3 and 40),
  submitted_by     uuid references app.profiles (id),
  submitted_at     timestamptz,
  approved_by      uuid references app.profiles (id),
  approved_at      timestamptz,
  review_note      text check (review_note is null or char_length(review_note) <= 1000),
  published_by     uuid references app.profiles (id),
  published_at     timestamptz,
  created_by       uuid references app.profiles (id),
  updated_by       uuid references app.profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  version          integer not null default 1,
  check (end_at > start_at),
  check (status not in ('approved', 'published', 'paused', 'completed') or (approved_by is not null and approved_at is not null)),
  check (approved_by is null or (approved_by is distinct from submitted_by and approved_by is distinct from created_by)),
  check (published_at is null or published_by is not null)
);
select app.make_mutable('ads.ad_campaigns');
create index ad_campaigns_status_idx on ads.ad_campaigns (status, start_at, end_at);
create index ad_campaigns_advertiser_idx on ads.ad_campaigns (advertiser_id);

create table ads.creatives (
  id                uuid primary key default gen_random_uuid(),
  ad_campaign_id    uuid not null references ads.ad_campaigns (id) on delete restrict,
  headline          text not null check (char_length(headline) between 3 and 90),
  body              text check (body is null or char_length(body) <= 280),
  call_to_action    text check (call_to_action is null or char_length(call_to_action) between 2 and 30),
  -- https only, host validated against the API allow-list (no open redirect).
  landing_url       text not null check (landing_url ~ '^https://[A-Za-z0-9.-]+(:[0-9]{2,5})?(/[^\s]*)?$'
                                        and char_length(landing_url) <= 500),
  moderation_state  text not null default 'pending' check (moderation_state in ('pending', 'approved', 'rejected')),
  created_by        uuid references app.profiles (id),
  updated_by        uuid references app.profiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
select app.make_mutable('ads.creatives');
create index creatives_campaign_idx on ads.creatives (ad_campaign_id);

create table ads.ad_campaign_placements (
  id                    uuid primary key default gen_random_uuid(),
  ad_campaign_id        uuid not null references ads.ad_campaigns (id) on delete restrict,
  placement_id          uuid not null references ads.placements (id),
  region_id             uuid references app.regions (id),
  created_at            timestamptz not null default now()
);
create unique index ad_campaign_placements_uidx
  on ads.ad_campaign_placements (ad_campaign_id, placement_id, coalesce(region_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index ad_campaign_placements_placement_idx on ads.ad_campaign_placements (placement_id);

-- Impression/click events. dedup_key is an HMAC computed by the API from a
-- daily visitor fingerprint; no IP address or identity is stored.
create table ads.ad_events (
  id              uuid primary key default gen_random_uuid(),
  ad_campaign_id  uuid not null references ads.ad_campaigns (id),
  placement_id    uuid not null references ads.placements (id),
  event_type      text not null check (event_type in ('impression', 'click')),
  dedup_key       text not null check (dedup_key ~ '^[0-9a-f]{64}$'),
  is_bot          boolean not null default false,
  occurred_at     timestamptz not null default now(),
  unique (dedup_key)
);
select app.make_append_only('ads.ad_events');
create index ad_events_campaign_idx on ads.ad_events (ad_campaign_id, event_type, occurred_at);

create or replace function ads.guard_campaign()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
begin
  if tg_op = 'INSERT' then
    if app.is_direct_api_statement() then
      perform app.require_permission(app.has_permission('advertising.campaign.manage'), 'advertising.campaign.manage');
    end if;
    new.status := 'draft';
    return new;
  end if;
  if new.status is not distinct from old.status then
    if old.status not in ('draft', 'changes_required') then
      raise exception 'IMMUTABLE_FIELDS: only draft campaigns can be edited' using errcode = '42501';
    end if;
    perform app.require_permission(app.has_permission('advertising.campaign.manage'), 'advertising.campaign.manage');
    if new.advertiser_id is distinct from old.advertiser_id then
      raise exception 'IMMUTABLE_FIELDS: advertiser cannot change' using errcode = '42501';
    end if;
    return new;
  end if;

  case
    when (old.status, new.status) in (('draft', 'in_review'), ('changes_required', 'in_review')) then
      perform app.require_permission(app.has_permission('advertising.campaign.manage'), 'advertising.campaign.manage');
      if not exists (select 1 from ads.creatives c where c.ad_campaign_id = old.id)
         or not exists (select 1 from ads.ad_campaign_placements p where p.ad_campaign_id = old.id) then
        raise exception 'VALIDATION_ERROR: campaign needs at least one creative and one placement' using errcode = '22023';
      end if;
      new.submitted_by := v_actor;
      new.submitted_at := now();
      new.approved_by := null;
      new.approved_at := null;
    when (old.status, new.status) in (('in_review', 'approved'), ('in_review', 'changes_required'), ('in_review', 'rejected')) then
      perform app.require_permission(app.has_permission('advertising.campaign.review'), 'advertising.campaign.review');
      if v_actor = old.submitted_by or v_actor = old.created_by then
        raise exception 'SELF_APPROVAL_FORBIDDEN: reviewer must differ from the creator and submitter' using errcode = '42501';
      end if;
      if new.status <> 'approved' and new.review_note is null then
        raise exception 'VALIDATION_ERROR: review note required' using errcode = '22023';
      end if;
      if new.status = 'approved' then
        new.approved_by := v_actor;
        new.approved_at := now();
      end if;
    when (old.status, new.status) in (('approved', 'published'), ('paused', 'published')) then
      perform app.require_permission(app.has_permission('advertising.campaign.publish'), 'advertising.campaign.publish');
      if old.end_at <= now() then
        raise exception 'VALIDATION_ERROR: campaign period already ended' using errcode = '22023';
      end if;
      if exists (select 1 from ads.advertisers a where a.id = old.advertiser_id and a.verification_status <> 'verified') then
        raise exception 'ADVERTISER_NOT_VERIFIED' using errcode = '22023';
      end if;
      new.published_by := v_actor;
      new.published_at := coalesce(old.published_at, now());
    when (old.status, new.status) in (('published', 'paused'), ('published', 'completed'), ('paused', 'completed')) then
      perform app.require_permission(app.has_permission('advertising.campaign.publish'), 'advertising.campaign.publish');
    else
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end case;
  return new;
end
$$;
create trigger a_guard_campaign before insert or update on ads.ad_campaigns
  for each row execute function ads.guard_campaign();

create or replace function ads.notify_campaign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'in_review' then
      perform app.notify_permission_holders('advertising.campaign.review', 'advertising',
        'Iklan menunggu peninjauan', 'Kampanye iklan "' || new.name || '" diajukan untuk ditinjau.',
        '/admin/sponsors', 'ad_campaign', new.id);
    elsif new.status in ('approved', 'changes_required', 'rejected') and new.submitted_by is not null then
      perform app.notify_profile(new.submitted_by, 'advertising', 'Hasil peninjauan iklan',
        'Kampanye iklan "' || new.name || '" berstatus ' || new.status || '.', '/admin/sponsors', 'ad_campaign', new.id);
    end if;
    perform audit.record('advertising.campaign.' || new.status, 'ad_campaign', new.id, 'success', null,
                         jsonb_build_object('from', old.status));
  end if;
  return null;
end
$$;
create trigger notify_campaign after update on ads.ad_campaigns
  for each row execute function ads.notify_campaign();

-- Creatives and placements of a campaign change only while it is editable.
create or replace function ads.guard_campaign_children()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status text;
  v_campaign uuid := case when tg_op = 'DELETE' then old.ad_campaign_id else new.ad_campaign_id end;
begin
  if not app.is_direct_api_statement() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  select status into v_status from ads.ad_campaigns where id = v_campaign;
  if v_status not in ('draft', 'changes_required') then
    raise exception 'IMMUTABLE_FIELDS: campaign is not editable in status %', v_status using errcode = '42501';
  end if;
  if tg_table_name = 'creatives' and tg_op <> 'DELETE' then
    new.moderation_state := 'pending';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;
create trigger a_guard_creatives before insert or update or delete on ads.creatives
  for each row execute function ads.guard_campaign_children();
create trigger a_guard_campaign_placements before insert or update or delete on ads.ad_campaign_placements
  for each row execute function ads.guard_campaign_children();

-- Approval moderates every creative of the campaign in the same transaction.
create or replace function ads.moderate_creatives()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('approved', 'rejected') and old.status = 'in_review' then
    update ads.creatives set moderation_state = case new.status when 'approved' then 'approved' else 'rejected' end
     where ad_campaign_id = new.id;
  end if;
  return null;
end
$$;
create trigger moderate_creatives after update of status on ads.ad_campaigns
  for each row execute function ads.moderate_creatives();

create or replace function ads.guard_advertiser()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not app.is_direct_api_statement() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    perform app.require_permission(app.has_permission('advertising.campaign.manage'), 'advertising.campaign.manage');
    new.verification_status := 'pending';
    new.verified_by := null;
    new.verified_at := null;
    return new;
  end if;
  if (new.name, new.billing_email, new.billing_phone) is distinct from (old.name, old.billing_email, old.billing_phone) then
    perform app.require_permission(app.has_permission('advertising.campaign.manage'), 'advertising.campaign.manage');
  end if;
  if new.verification_status is distinct from old.verification_status then
    perform app.require_permission(app.has_permission('advertising.campaign.review'), 'advertising.campaign.review');
    if new.verification_status = 'verified' then
      if old.created_by = app.current_profile_id() then
        raise exception 'SELF_APPROVAL_FORBIDDEN: the creator cannot verify the advertiser' using errcode = '42501';
      end if;
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
  end if;
  return new;
end
$$;
create trigger a_guard_advertiser before insert or update on ads.advertisers
  for each row execute function ads.guard_advertiser();

-- Delivery: published, in-period campaigns with approved creatives for a placement.
create or replace function ads.eligible_ads(p_placement_key text, p_region uuid default null)
returns table (ad_campaign_id uuid, placement_id uuid, creative_id uuid, headline text, body text,
               call_to_action text, landing_url text, sponsored_label text, advertiser_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, p.id, cr.id, cr.headline, cr.body, cr.call_to_action, cr.landing_url, c.sponsored_label, a.name
  from ads.placements p
  join ads.ad_campaign_placements cp on cp.placement_id = p.id
  join ads.ad_campaigns c on c.id = cp.ad_campaign_id
  join ads.advertisers a on a.id = c.advertiser_id
  join ads.creatives cr on cr.ad_campaign_id = c.id and cr.moderation_state = 'approved'
  where p.key = p_placement_key and p.status = 'available'
    and c.status = 'published' and c.start_at <= now() and c.end_at > now()
    and a.verification_status = 'verified'
    and (cp.region_id is null or cp.region_id = p_region)
  order by c.published_at, cr.created_at
  limit 10
$$;

-- Records an impression/click only for an ad currently eligible on that placement.
create or replace function ads.record_event(p_campaign uuid, p_placement uuid, p_event text, p_dedup text,
                                            p_is_bot boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  if p_event not in ('impression', 'click') then
    raise exception 'VALIDATION_ERROR: unknown event type' using errcode = '22023';
  end if;
  if not exists (select 1 from ads.ad_campaigns c
                 join ads.ad_campaign_placements cp on cp.ad_campaign_id = c.id and cp.placement_id = p_placement
                 where c.id = p_campaign and c.status = 'published' and c.start_at <= now() and c.end_at > now()) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into ads.ad_events (ad_campaign_id, placement_id, event_type, dedup_key, is_bot)
  values (p_campaign, p_placement, p_event, p_dedup, coalesce(p_is_bot, false))
  on conflict (dedup_key) do nothing;
  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end
$$;
revoke all on function ads.eligible_ads(text, uuid), ads.record_event(uuid, uuid, text, text, boolean) from public;

-- ---------------------------------------------------------------------------
-- 10. RLS and grants
-- ---------------------------------------------------------------------------
alter table sponsor.applications enable row level security;
alter table sponsor.sponsors enable row level security;
alter table sponsor.sponsorships enable row level security;
alter table sponsor.allocations enable row level security;
alter table sponsor.impact_reports enable row level security;
alter table ads.advertisers enable row level security;
alter table ads.placements enable row level security;
alter table ads.ad_campaigns enable row level security;
alter table ads.creatives enable row level security;
alter table ads.ad_campaign_placements enable row level security;
alter table ads.ad_events enable row level security;

grant execute on function sponsor.organization_of(uuid), sponsor.is_own_sponsor(uuid),
  sponsor.accept_application(uuid, text), sponsor.payment_status(numeric, numeric),
  sponsor.compute_impact_metrics(uuid, date, date), sponsor.own_allocation_details(uuid), ads.eligible_ads(text, uuid),
  ads.record_event(uuid, uuid, text, text, boolean), app.next_reference(text) to api_runtime;

grant select, insert on sponsor.applications to api_runtime;
grant update (status, reviewed_by, reviewed_at, review_note) on sponsor.applications to api_runtime;
create policy applications_select on sponsor.applications for select to api_runtime
  using (applicant_profile_id = app.current_profile_id() or app.has_permission('sponsorship.application.review')
         or app.has_permission('sponsorship.sponsor.read'));
create policy applications_insert on sponsor.applications for insert to api_runtime
  with check (applicant_profile_id = app.current_profile_id() and app.actor_is_active());
create policy applications_update on sponsor.applications for update to api_runtime
  using ((applicant_profile_id = app.current_profile_id()) or app.has_permission('sponsorship.application.review'))
  with check ((applicant_profile_id = app.current_profile_id() and status = 'withdrawn')
              or (app.has_permission('sponsorship.application.review') and status in ('under_review', 'rejected')
                  and (status = 'under_review' or reviewed_by = app.current_profile_id())));

grant select on sponsor.sponsors to api_runtime;
grant update (verification_status, risk_status, status_reason, public_acknowledgement, public_name,
              contact_email, contact_phone) on sponsor.sponsors to api_runtime;
create policy sponsors_select on sponsor.sponsors for select to api_runtime
  using (app.has_permission('sponsorship.sponsor.read') or sponsor.is_own_sponsor(id));
create policy sponsors_update on sponsor.sponsors for update to api_runtime
  using (app.has_permission('sponsorship.sponsor.verify')
         or app.has_org_permission(organization_id, 'sponsorship.own.manage'))
  with check (app.has_permission('sponsorship.sponsor.verify')
              or app.has_org_permission(organization_id, 'sponsorship.own.manage'));

grant select, insert on sponsor.sponsorships to api_runtime;
grant update (program_type, title, agreement_number, committed_amount, currency, start_date, end_date,
              restrictions, agreement_document_reference, region_id, status, close_reason)
  on sponsor.sponsorships to api_runtime;
create policy sponsorships_select on sponsor.sponsorships for select to api_runtime
  using (app.has_permission('sponsorship.agreement.read') or sponsor.is_own_sponsor(sponsor_id));
create policy sponsorships_insert on sponsor.sponsorships for insert to api_runtime
  with check (app.has_permission('sponsorship.agreement.manage'));
create policy sponsorships_update on sponsor.sponsorships for update to api_runtime
  using (app.has_permission('sponsorship.agreement.manage') or app.has_permission('sponsorship.agreement.activate'))
  with check (app.has_permission('sponsorship.agreement.manage') or app.has_permission('sponsorship.agreement.activate'));

grant select, insert on sponsor.allocations to api_runtime;
grant update (status, decision_note) on sponsor.allocations to api_runtime;
create policy allocations_select on sponsor.allocations for select to api_runtime
  using (app.has_permission('sponsorship.agreement.read')
         or (status in ('approved', 'released') and exists (
               select 1 from sponsor.sponsorships s where s.id = allocations.sponsorship_id
                 and sponsor.is_own_sponsor(s.sponsor_id))));
create policy allocations_insert on sponsor.allocations for insert to api_runtime
  with check (app.has_permission('sponsorship.allocation.create'));
create policy allocations_update on sponsor.allocations for update to api_runtime
  using (app.has_permission('sponsorship.allocation.approve'))
  with check (app.has_permission('sponsorship.allocation.approve'));

grant select, insert on sponsor.impact_reports to api_runtime;
grant update (title, narrative, status) on sponsor.impact_reports to api_runtime;
create policy impact_reports_select on sponsor.impact_reports for select to api_runtime
  using (app.has_permission('sponsorship.agreement.read')
         or (status = 'published' and exists (
               select 1 from sponsor.sponsorships s where s.id = impact_reports.sponsorship_id
                 and sponsor.is_own_sponsor(s.sponsor_id))));
create policy impact_reports_insert on sponsor.impact_reports for insert to api_runtime
  with check (app.has_permission('sponsorship.impact.publish'));
create policy impact_reports_update on sponsor.impact_reports for update to api_runtime
  using (app.has_permission('sponsorship.impact.publish'))
  with check (app.has_permission('sponsorship.impact.publish'));

grant select, insert on ads.advertisers to api_runtime;
grant update (name, billing_email, billing_phone, verification_status) on ads.advertisers to api_runtime;
create policy advertisers_select on ads.advertisers for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));
create policy advertisers_insert on ads.advertisers for insert to api_runtime
  with check (app.has_permission('advertising.campaign.manage'));
create policy advertisers_update on ads.advertisers for update to api_runtime
  using (app.has_permission('advertising.campaign.manage') or app.has_permission('advertising.campaign.review'))
  with check (app.has_permission('advertising.campaign.manage') or app.has_permission('advertising.campaign.review'));

grant select, insert on ads.placements to api_runtime;
grant update (name, page_context, format, width, height, status, policy) on ads.placements to api_runtime;
create policy placements_select on ads.placements for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));
create policy placements_insert on ads.placements for insert to api_runtime
  with check (app.has_permission('advertising.placement.manage'));
create policy placements_update on ads.placements for update to api_runtime
  using (app.has_permission('advertising.placement.manage'))
  with check (app.has_permission('advertising.placement.manage'));

grant select, insert on ads.ad_campaigns to api_runtime;
grant update (name, objective, status, start_at, end_at, budget, currency, sponsored_label, review_note)
  on ads.ad_campaigns to api_runtime;
create policy ad_campaigns_select on ads.ad_campaigns for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));
create policy ad_campaigns_insert on ads.ad_campaigns for insert to api_runtime
  with check (app.has_permission('advertising.campaign.manage'));
create policy ad_campaigns_update on ads.ad_campaigns for update to api_runtime
  using (app.has_permission('advertising.campaign.manage') or app.has_permission('advertising.campaign.review')
         or app.has_permission('advertising.campaign.publish'))
  with check (app.has_permission('advertising.campaign.manage') or app.has_permission('advertising.campaign.review')
              or app.has_permission('advertising.campaign.publish'));

grant select, insert, delete on ads.creatives to api_runtime;
grant update (headline, body, call_to_action, landing_url) on ads.creatives to api_runtime;
create policy creatives_select on ads.creatives for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));
create policy creatives_write on ads.creatives for insert to api_runtime
  with check (app.has_permission('advertising.campaign.manage'));
create policy creatives_update on ads.creatives for update to api_runtime
  using (app.has_permission('advertising.campaign.manage'))
  with check (app.has_permission('advertising.campaign.manage'));
create policy creatives_delete on ads.creatives for delete to api_runtime
  using (app.has_permission('advertising.campaign.manage'));

grant select, insert, delete on ads.ad_campaign_placements to api_runtime;
create policy campaign_placements_select on ads.ad_campaign_placements for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));
create policy campaign_placements_insert on ads.ad_campaign_placements for insert to api_runtime
  with check (app.has_permission('advertising.campaign.manage'));
create policy campaign_placements_delete on ads.ad_campaign_placements for delete to api_runtime
  using (app.has_permission('advertising.campaign.manage'));

grant select on ads.ad_events to api_runtime;
create policy ad_events_select on ads.ad_events for select to api_runtime
  using (app.has_permission('advertising.campaign.read'));

-- Public sponsor acknowledgements (consented, verified sponsors only).
create or replace view analytics.v_public_sponsors
with (security_barrier = true) as
select s.id, s.public_name, s.organization_kind, s.verified_at
from sponsor.sponsors s
where s.public_acknowledgement and s.verification_status = 'verified';
revoke all on analytics.v_public_sponsors from public;
grant select on analytics.v_public_sponsors to api_runtime;

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema sponsor from %I', r);
      execute format('revoke all on all tables in schema ads from %I', r);
      execute format('revoke all on all functions in schema sponsor from %I', r);
      execute format('revoke all on all functions in schema ads from %I', r);
      execute format('revoke all on app.notifications, app.reference_counters from %I', r);
    end if;
  end loop;
end
$$;
