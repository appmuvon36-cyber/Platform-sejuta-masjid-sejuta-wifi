-- 0002_identity_organizations
-- Profiles, organizations, role tables, memberships, invitations, sessions,
-- idempotency keys and shared rate-limit counters.
-- Source: DATABASE_SCHEMA_v1.1 §5; RBAC_PERMISSION_MATRIX_v1.1 §1-§3;
--         API_CONTRACTS_v1.1 §1 (Idempotency-Key).

-- ---------------------------------------------------------------------------
-- app.profiles: maps Supabase Auth users to the application profile.
-- Deleting an auth user is RESTRICTED: personal-data erasure must go through
-- the privacy request workflow (DATABASE_SCHEMA §2.11).
-- ---------------------------------------------------------------------------
create table app.profiles (
  id                 uuid primary key references auth.users (id) on delete restrict,
  display_name       text check (display_name is null or char_length(display_name) between 1 and 120),
  phone_e164         text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at  timestamptz,
  status             text not null default 'active'
                     check (status in ('active', 'suspended', 'closed')),
  preferred_locale   text not null default 'id-ID' check (preferred_locale ~ '^[a-z]{2}-[A-Z]{2}$'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (phone_verified_at is null or phone_e164 is not null)
);
select app.make_mutable('app.profiles');

-- ---------------------------------------------------------------------------
-- Role and permission catalogue tables (rows are inserted in 0003).
-- ---------------------------------------------------------------------------
create table app.roles (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique check (key ~ '^[a-z][a-z_]{2,62}$'),
  name          text not null,
  description   text not null,
  scope_type    text not null check (scope_type in ('platform', 'mosque', 'isp', 'self')),
  requires_mfa  boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
select app.make_mutable('app.roles');

create table app.permissions (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique check (key ~ '^[a-z_]+(\.[a-z_]+){1,3}$'),
  description  text not null,
  created_at   timestamptz not null default now()
);

create table app.role_permissions (
  role_id        uuid not null references app.roles (id) on delete cascade,
  permission_id  uuid not null references app.permissions (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (role_id, permission_id)
);
create index role_permissions_permission_idx on app.role_permissions (permission_id);

-- ---------------------------------------------------------------------------
-- app.organizations
-- ---------------------------------------------------------------------------
create table app.organizations (
  id                          uuid primary key default gen_random_uuid(),
  organization_type           text not null
                              check (organization_type in ('mosque', 'isp', 'sponsor', 'platform_region')),
  legal_name                  text not null check (char_length(legal_name) between 2 and 200),
  display_name                text not null check (char_length(display_name) between 2 and 200),
  registration_number         text check (registration_number is null or char_length(registration_number) <= 100),
  status                      text not null default 'pending'
                              check (status in ('pending', 'approved', 'suspended', 'rejected')),
  primary_contact_profile_id  uuid references app.profiles (id),
  status_reason_code          text,
  approved_at                 timestamptz,
  approved_by                 uuid references app.profiles (id),
  created_by                  uuid references app.profiles (id),
  updated_by                  uuid references app.profiles (id),
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  version                     integer not null default 1,
  check (status <> 'approved' or (approved_at is not null and approved_by is not null)),
  check (approved_by is null or approved_by is distinct from created_by)
);
select app.make_mutable('app.organizations');
create index organizations_type_status_idx on app.organizations (organization_type, status);
create index organizations_primary_contact_idx on app.organizations (primary_contact_profile_id);

-- ---------------------------------------------------------------------------
-- app.organization_members
-- ---------------------------------------------------------------------------
create table app.organization_members (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references app.organizations (id) on delete restrict,
  profile_id       uuid not null references app.profiles (id) on delete restrict,
  role_id          uuid not null references app.roles (id),
  status           text not null default 'invited'
                   check (status in ('invited', 'active', 'suspended', 'removed')),
  activated_at     timestamptz,
  removed_at       timestamptz,
  created_by       uuid references app.profiles (id),
  updated_by       uuid references app.profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, profile_id),
  check (status <> 'active' or activated_at is not null),
  check (status <> 'removed' or removed_at is not null)
);
select app.make_mutable('app.organization_members');
create index organization_members_profile_idx on app.organization_members (profile_id, status);
create index organization_members_role_idx on app.organization_members (role_id);

-- A member's role must belong to the organization's type.
create or replace function app.check_member_role_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_org_type text;
  v_scope    text;
  v_key      text;
begin
  select organization_type into v_org_type from app.organizations where id = new.organization_id;
  select scope_type, key into v_scope, v_key from app.roles where id = new.role_id;
  if v_scope is distinct from v_org_type then
    raise exception 'ROLE_SCOPE_MISMATCH: role % cannot be held in a % organization', v_key, v_org_type
      using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger check_member_role_scope
  before insert or update of role_id, organization_id on app.organization_members
  for each row execute function app.check_member_role_scope();

-- ---------------------------------------------------------------------------
-- app.organization_invitations: the invite token itself is never stored,
-- only its SHA-256 digest computed by the API.
-- ---------------------------------------------------------------------------
create table app.organization_invitations (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references app.organizations (id) on delete cascade,
  role_id            uuid not null references app.roles (id),
  invitee_hmac       text not null check (char_length(invitee_hmac) between 32 and 128),
  token_sha256       text not null unique check (token_sha256 ~ '^[0-9a-f]{64}$'),
  status             text not null default 'pending'
                     check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at         timestamptz not null,
  accepted_by        uuid references app.profiles (id),
  accepted_at        timestamptz,
  created_by         uuid not null references app.profiles (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (expires_at > created_at),
  check (status <> 'accepted' or (accepted_by is not null and accepted_at is not null))
);
select app.make_mutable('app.organization_invitations');
create index organization_invitations_org_idx on app.organization_invitations (organization_id, status);

-- ---------------------------------------------------------------------------
-- app.user_sessions: session metadata for revocation and privileged-session
-- control. No tokens are stored (DATABASE_SCHEMA §5.5).
-- ---------------------------------------------------------------------------
create table app.user_sessions (
  session_id          uuid primary key,
  profile_id          uuid not null references app.profiles (id) on delete restrict,
  created_at          timestamptz not null default now(),
  last_seen_at        timestamptz not null default now(),
  user_agent_summary  text check (user_agent_summary is null or char_length(user_agent_summary) <= 200),
  ip_hash             text check (ip_hash is null or char_length(ip_hash) between 32 and 128),
  mfa_verified_at     timestamptz,
  revoked_at          timestamptz,
  revoked_reason      text check (revoked_reason is null or char_length(revoked_reason) <= 64),
  check (revoked_at is null or revoked_reason is not null)
);
create index user_sessions_profile_idx on app.user_sessions (profile_id, revoked_at);

-- ---------------------------------------------------------------------------
-- app.idempotency_keys (API_CONTRACTS §1). actor_id is null for anonymous
-- public commands, where the key is scoped by endpoint only.
-- ---------------------------------------------------------------------------
create table app.idempotency_keys (
  id               uuid primary key default gen_random_uuid(),
  actor_id         uuid references app.profiles (id) on delete cascade,
  endpoint         text not null check (char_length(endpoint) between 1 and 200),
  key              text not null check (char_length(key) between 8 and 128),
  request_hash     text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  response_status  smallint check (response_status between 100 and 599),
  response_body    jsonb,
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '24 hours',
  check (expires_at > created_at)
);
create unique index idempotency_keys_scope_uidx
  on app.idempotency_keys (coalesce(actor_id, '00000000-0000-0000-0000-000000000000'::uuid), endpoint, key);
create index idempotency_keys_expires_idx on app.idempotency_keys (expires_at);

-- ---------------------------------------------------------------------------
-- app.rate_limit_counters: shared fixed-window counters across API
-- instances. bucket_key is an HMAC, never a raw IP, phone or email.
-- ---------------------------------------------------------------------------
create table app.rate_limit_counters (
  bucket_key    text not null check (char_length(bucket_key) between 16 and 200),
  window_start  timestamptz not null,
  hits          integer not null default 0 check (hits >= 0),
  expires_at    timestamptz not null,
  primary key (bucket_key, window_start),
  check (expires_at > window_start)
);
create index rate_limit_counters_expires_idx on app.rate_limit_counters (expires_at);
