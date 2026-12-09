-- 0003_roles_permissions
-- Role catalogue (RBAC §2), permission catalogue (RBAC §3-§4), platform role
-- assignments with separation of duties (RBAC §7) and authorization helpers.
--
-- The catalogue rows below are governance configuration taken verbatim from
-- RBAC_PERMISSION_MATRIX_v1.1. They are not seed, demo or mock data.
-- Only permissions used by P0 modules are listed; P1 domains (sponsorship,
-- advertising, finance, support) add theirs in their own migrations.

-- ---------------------------------------------------------------------------
-- Roles (RBAC §2). There is deliberately no super_admin role.
-- ---------------------------------------------------------------------------
insert into app.roles (key, name, description, scope_type, requires_mfa) values
  ('public_visitor',       'Public visitor',       'Browse public information and submit household interest. Implicit; not assignable.', 'self', false),
  ('household_user',       'Household user',       'Manage own profile and privacy requests. Implicit for authenticated subjects; not assignable.', 'self', false),
  ('mosque_admin',         'Mosque admin',         'Manage mosque profile, members and campaign participation. Own mosque only.', 'mosque', false),
  ('mosque_operator',      'Mosque operator',      'Assist campaign operations and view permitted aggregates. Own mosque, restricted actions.', 'mosque', false),
  ('isp_applicant',        'ISP applicant',        'Submit and track partner application. Own application only.', 'isp', false),
  ('isp_admin',            'ISP admin',            'Manage approved ISP organization profile and staff. Own ISP organization.', 'isp', true),
  ('isp_operator',         'ISP operator',         'Execute jobs assigned to own ISP. Explicitly assigned, active jobs only.', 'isp', false),
  ('regional_operator',    'Regional operator',    'Coordinate regional operations. Assigned region; no default global PII access.', 'platform', true),
  ('campaign_operator',    'Campaign operator',    'Review, approve, publish and manage campaigns. Assigned campaigns/regions.', 'platform', true),
  ('partner_operator',     'Partner operator',     'Review ISP applications and partner eligibility. ISP registry; no household-wide access.', 'platform', true),
  ('allocation_operator',  'Allocation operator',  'Select provider and create/reassign assignments. Eligible campaigns/areas; minimum data.', 'platform', true),
  ('service_operator',     'Service operator',     'Manage service lifecycle after assignment. Authorized service records.', 'platform', true),
  ('privacy_officer',      'Privacy officer',      'Handle privacy requests, access reviews and disclosures. Privacy case scope; controlled PII.', 'platform', true),
  ('support_operator',     'Support operator',     'Resolve support tickets. Assigned tickets and minimum context.', 'platform', true),
  ('advertising_operator', 'Advertising operator', 'Manage advertising inventory and campaigns. Advertising domain.', 'platform', true),
  ('sponsorship_operator', 'Sponsorship operator', 'Manage sponsorship opportunities and agreements. Sponsorship domain.', 'platform', true),
  ('finance_operator',     'Finance operator',     'Reconcile transactions and prepare financial reports. Finance domain.', 'platform', true),
  ('finance_approver',     'Finance approver',     'Independently approve sensitive financial changes. Approval queue only.', 'platform', true),
  ('security_admin',       'Security admin',       'Security configuration, sessions and incident response. Security domain.', 'platform', true),
  ('identity_admin',       'Identity admin',       'Manage users, memberships and role assignment requests. Identity domain.', 'platform', true),
  ('auditor',              'Auditor',              'Read audit evidence and compliance reports. Read-only audit scope.', 'platform', true),
  ('platform_admin',       'Platform admin',       'Cross-domain operational administration only through explicit grants. No implicit bypass.', 'platform', true);

-- ---------------------------------------------------------------------------
-- Permissions (RBAC §3 naming: <domain>.<resource>.<action>)
-- ---------------------------------------------------------------------------
insert into app.permissions (key, description) values
  ('identity.user.read',               'Read user profiles and account status'),
  ('identity.user.manage',             'Suspend or reactivate user accounts'),
  ('identity.membership.manage',       'Manage organization memberships'),
  ('identity.role.assign',             'Request platform role assignments'),
  ('identity.role.approve',            'Approve platform role assignments requested by another admin'),
  ('identity.session.revoke',          'Revoke user sessions'),
  ('role.catalogue.read',              'Read the role and permission catalogue'),
  ('organization.read',                'Read organizations across tenants'),
  ('organization.approve',             'Approve, reject or suspend organizations'),
  ('region.manage',                    'Create and update operational regions'),
  ('mosque.profile.update',            'Update own mosque profile'),
  ('mosque.member.manage',             'Manage own mosque members and pengurus'),
  ('mosque.document.upload',           'Upload own mosque verification documents'),
  ('mosque.read_scoped',               'Read mosques in assigned region scope'),
  ('mosque.update_scoped',             'Update mosques in assigned region scope'),
  ('mosque.verify',                    'Verify or reject mosque registrations'),
  ('mosque.document.review',           'Review mosque verification documents'),
  ('campaign.request.create',          'Request a campaign for own mosque'),
  ('campaign.read_own',                'Read campaigns of own mosque'),
  ('campaign.create',                  'Create campaigns in assigned region scope'),
  ('campaign.read_scoped',             'Read campaigns in assigned region scope'),
  ('campaign.review',                  'Review and approve campaigns'),
  ('campaign.publish',                 'Publish, pause and close campaigns'),
  ('household_interest.aggregate.read','Read aggregate household interest metrics'),
  ('household_interest.read_scoped',   'Read household interest records for an authorized purpose'),
  ('household_interest.verify',        'Verify or invalidate household interest submissions'),
  ('privacy.consent.read',             'Read consent records'),
  ('privacy.notice.manage',            'Publish consent notices and processing purposes'),
  ('privacy.grant.manage',             'Create and revoke data access grants'),
  ('privacy.request.resolve',          'Resolve data subject requests'),
  ('isp_application.manage_own',       'Create and update own ISP application'),
  ('isp_profile.update_own',           'Update own ISP profile, coverage proposals and packages'),
  ('isp_member.request',               'Request ISP staff membership changes'),
  ('isp_partner.read',                 'Read ISP registry'),
  ('isp_partner.review',               'Review ISP applications'),
  ('isp_partner.approve',              'Approve, reject, suspend or reinstate ISP partners'),
  ('isp_partner.document.review',      'Review ISP partner documents'),
  ('isp_coverage.verify',              'Verify ISP coverage zones'),
  ('isp_package.verify',               'Verify ISP packages'),
  ('job.assignment.create',            'Create and reassign ISP assignments'),
  ('job.assignment.approve',           'Approve ISP assignments or allocation overrides'),
  ('job.read_scoped',                  'Read ISP jobs in platform scope'),
  ('job.assigned.read',                'Read jobs assigned to own ISP'),
  ('job.assigned.execute',             'Execute status transitions and submit evidence on own assigned jobs'),
  ('job.evidence.review',              'Review installation evidence'),
  ('service.read',                     'Read mosque WiFi service records'),
  ('service.status.read_own',          'Read service status of own mosque'),
  ('service.manage',                   'Manage mosque WiFi service lifecycle'),
  ('service.verify',                   'Independently verify installation and activation'),
  ('service.activate',                 'Activate a verified mosque WiFi service'),
  ('audit_event.read',                 'Read audit events'),
  ('integration.outbox.manage',        'Inspect and replay outbox and webhook events');

-- ---------------------------------------------------------------------------
-- Role -> permission mapping (RBAC §4, §6, §7)
-- ---------------------------------------------------------------------------
insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('mosque_admin', 'mosque.profile.update'),
  ('mosque_admin', 'mosque.member.manage'),
  ('mosque_admin', 'mosque.document.upload'),
  ('mosque_admin', 'campaign.request.create'),
  ('mosque_admin', 'campaign.read_own'),
  ('mosque_admin', 'household_interest.aggregate.read'),
  ('mosque_admin', 'service.status.read_own'),
  ('mosque_operator', 'campaign.read_own'),
  ('mosque_operator', 'household_interest.aggregate.read'),
  ('mosque_operator', 'service.status.read_own'),
  ('isp_applicant', 'isp_application.manage_own'),
  ('isp_admin', 'isp_application.manage_own'),
  ('isp_admin', 'isp_profile.update_own'),
  ('isp_admin', 'isp_member.request'),
  ('isp_admin', 'job.assigned.read'),
  ('isp_operator', 'job.assigned.read'),
  ('isp_operator', 'job.assigned.execute'),
  ('regional_operator', 'mosque.read_scoped'),
  ('regional_operator', 'mosque.update_scoped'),
  ('regional_operator', 'campaign.create'),
  ('regional_operator', 'campaign.read_scoped'),
  ('regional_operator', 'household_interest.aggregate.read'),
  ('campaign_operator', 'mosque.read_scoped'),
  ('campaign_operator', 'mosque.update_scoped'),
  ('campaign_operator', 'mosque.verify'),
  ('campaign_operator', 'mosque.document.review'),
  ('campaign_operator', 'campaign.create'),
  ('campaign_operator', 'campaign.read_scoped'),
  ('campaign_operator', 'campaign.review'),
  ('campaign_operator', 'campaign.publish'),
  ('campaign_operator', 'household_interest.aggregate.read'),
  ('campaign_operator', 'household_interest.verify'),
  ('campaign_operator', 'job.assignment.approve'),
  ('partner_operator', 'isp_partner.read'),
  ('partner_operator', 'isp_partner.review'),
  ('partner_operator', 'isp_partner.approve'),
  ('partner_operator', 'isp_partner.document.review'),
  ('partner_operator', 'isp_coverage.verify'),
  ('partner_operator', 'isp_package.verify'),
  ('allocation_operator', 'mosque.read_scoped'),
  ('allocation_operator', 'campaign.read_scoped'),
  ('allocation_operator', 'household_interest.aggregate.read'),
  ('allocation_operator', 'household_interest.read_scoped'),
  ('allocation_operator', 'isp_partner.read'),
  ('allocation_operator', 'job.assignment.create'),
  ('allocation_operator', 'job.read_scoped'),
  ('service_operator', 'job.read_scoped'),
  ('service_operator', 'job.evidence.review'),
  ('service_operator', 'service.read'),
  ('service_operator', 'service.manage'),
  ('service_operator', 'service.verify'),
  ('service_operator', 'service.activate'),
  ('privacy_officer', 'household_interest.aggregate.read'),
  ('privacy_officer', 'household_interest.read_scoped'),
  ('privacy_officer', 'privacy.consent.read'),
  ('privacy_officer', 'privacy.notice.manage'),
  ('privacy_officer', 'privacy.grant.manage'),
  ('privacy_officer', 'privacy.request.resolve'),
  ('privacy_officer', 'audit_event.read'),
  ('identity_admin', 'identity.user.read'),
  ('identity_admin', 'identity.user.manage'),
  ('identity_admin', 'identity.membership.manage'),
  ('identity_admin', 'identity.role.assign'),
  ('identity_admin', 'role.catalogue.read'),
  ('identity_admin', 'organization.read'),
  ('identity_admin', 'organization.approve'),
  ('security_admin', 'identity.user.read'),
  ('security_admin', 'identity.role.approve'),
  ('security_admin', 'identity.session.revoke'),
  ('security_admin', 'role.catalogue.read'),
  ('security_admin', 'audit_event.read'),
  ('auditor', 'audit_event.read'),
  ('auditor', 'role.catalogue.read'),
  ('auditor', 'organization.read'),
  ('auditor', 'mosque.read_scoped'),
  ('auditor', 'campaign.read_scoped'),
  ('auditor', 'household_interest.aggregate.read'),
  ('auditor', 'isp_partner.read'),
  ('auditor', 'job.read_scoped'),
  ('auditor', 'service.read'),
  ('platform_admin', 'region.manage'),
  ('platform_admin', 'organization.read'),
  ('platform_admin', 'integration.outbox.manage')
) as m(role_key, permission_key)
join app.roles r on r.key = m.role_key
join app.permissions p on p.key = m.permission_key;

-- ---------------------------------------------------------------------------
-- app.role_assignments: platform roles held outside an organization.
-- scope_type 'region' limits the grant to one operational region; the FK to
-- app.regions is added in 0005.
-- grant_channel 'bootstrap' is reserved for the migration owner creating the
-- first administrators; api_runtime has no column privilege to set it.
-- ---------------------------------------------------------------------------
create table app.role_assignments (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references app.profiles (id) on delete restrict,
  role_id        uuid not null references app.roles (id),
  scope_type     text not null check (scope_type in ('platform', 'region')),
  scope_id       uuid,
  grant_channel  text not null default 'workflow' check (grant_channel in ('workflow', 'bootstrap')),
  granted_by     uuid references app.profiles (id),
  approved_by    uuid references app.profiles (id),
  reason         text not null check (char_length(reason) between 5 and 500),
  valid_from     timestamptz not null default now(),
  expires_at     timestamptz,
  revoked_at     timestamptz,
  revoked_by     uuid references app.profiles (id),
  revoke_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((scope_type = 'platform' and scope_id is null) or (scope_type = 'region' and scope_id is not null)),
  check (expires_at is null or expires_at > valid_from),
  check (revoked_at is null or (revoked_by is not null and revoke_reason is not null)),
  -- RBAC §7: no self-grant, no self-approval, initiator and approver differ.
  check (grant_channel = 'bootstrap' or (
           granted_by is not null and approved_by is not null
           and granted_by <> profile_id and approved_by <> profile_id
           and approved_by <> granted_by))
);
select app.make_mutable('app.role_assignments');
create index role_assignments_profile_idx on app.role_assignments (profile_id) where revoked_at is null;
create index role_assignments_role_idx on app.role_assignments (role_id);

create or replace function app.check_role_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_scope text;
begin
  select scope_type into v_scope from app.roles where id = new.role_id;
  if v_scope <> 'platform' then
    raise exception 'ROLE_SCOPE_MISMATCH: only platform roles can be assigned here' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and (new.profile_id, new.role_id, new.scope_type, new.scope_id,
                           new.grant_channel, new.granted_by, new.approved_by, new.valid_from)
                          is distinct from
                          (old.profile_id, old.role_id, old.scope_type, old.scope_id,
                           old.grant_channel, old.granted_by, old.approved_by, old.valid_from) then
    raise exception 'IMMUTABLE_GRANT: revoke and create a new assignment instead' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.revoked_at is not null then
    raise exception 'IMMUTABLE_GRANT: assignment already revoked' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_role_assignment
  before insert or update on app.role_assignments
  for each row execute function app.check_role_assignment();

-- ---------------------------------------------------------------------------
-- Authorization helpers. SECURITY DEFINER so they can read the role tables
-- under RLS; each one only answers about the current actor.
-- ---------------------------------------------------------------------------
create or replace function app.actor_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from app.profiles p
                 where p.id = app.current_profile_id() and p.status = 'active')
$$;

-- Platform permission, optionally checked against a region.
create or replace function app.has_permission(p_key text, p_region uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.actor_is_active() and exists (
    select 1
    from app.role_assignments ra
    join app.role_permissions rp on rp.role_id = ra.role_id
    join app.permissions pm on pm.id = rp.permission_id
    where ra.profile_id = app.current_profile_id()
      and pm.key = p_key
      and ra.revoked_at is null
      and ra.valid_from <= now()
      and (ra.expires_at is null or ra.expires_at > now())
      and (ra.scope_type = 'platform' or (p_region is not null and ra.scope_id = p_region))
  )
$$;

-- Permission held through an active membership of a non-suspended organization.
create or replace function app.has_org_permission(p_org uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.actor_is_active() and exists (
    select 1
    from app.organization_members om
    join app.organizations o on o.id = om.organization_id
    join app.role_permissions rp on rp.role_id = om.role_id
    join app.permissions pm on pm.id = rp.permission_id
    where om.organization_id = p_org
      and om.profile_id = app.current_profile_id()
      and om.status = 'active'
      and o.status in ('pending', 'approved')
      and pm.key = p_key
  )
$$;

create or replace function app.is_org_member(p_org uuid, p_role_keys text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.actor_is_active() and exists (
    select 1
    from app.organization_members om
    join app.organizations o on o.id = om.organization_id
    join app.roles r on r.id = om.role_id
    where om.organization_id = p_org
      and om.profile_id = app.current_profile_id()
      and om.status = 'active'
      and o.status in ('pending', 'approved')
      and (p_role_keys is null or r.key = any (p_role_keys))
  )
$$;

-- ---------------------------------------------------------------------------
-- Profile provisioning from Supabase Auth.
-- ---------------------------------------------------------------------------
create or replace function app.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into app.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end
$$;
revoke all on function app.handle_new_auth_user() from public;

create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function app.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Organization self-registration (mosque or ISP applicant). Creates a pending
-- organization and makes the actor its first active admin/applicant member.
-- Approval is a separate platform action.
-- ---------------------------------------------------------------------------
create or replace function app.register_organization(
  p_type text,
  p_legal_name text,
  p_display_name text,
  p_registration_number text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
  v_role  text;
  v_org   uuid;
begin
  if v_actor is null or not app.actor_is_active() then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  v_role := case p_type when 'mosque' then 'mosque_admin' when 'isp' then 'isp_applicant' end;
  if v_role is null then
    raise exception 'VALIDATION_ERROR: organization type % cannot self-register', p_type using errcode = '22023';
  end if;

  insert into app.organizations (organization_type, legal_name, display_name, registration_number,
                                 primary_contact_profile_id, created_by)
  values (p_type, btrim(p_legal_name), btrim(p_display_name), nullif(btrim(p_registration_number), ''),
          v_actor, v_actor)
  returning id into v_org;

  insert into app.organization_members (organization_id, profile_id, role_id, status, activated_at, created_by)
  select v_org, v_actor, r.id, 'active', now(), v_actor from app.roles r where r.key = v_role;

  return v_org;
end
$$;

revoke all on function app.actor_is_active(), app.has_permission(text, uuid),
  app.has_org_permission(uuid, text), app.is_org_member(uuid, text[]),
  app.register_organization(text, text, text, text) from public;
grant execute on function app.actor_is_active(), app.has_permission(text, uuid),
  app.has_org_permission(uuid, text), app.is_org_member(uuid, text[])
  to api_runtime, worker_runtime;
grant execute on function app.register_organization(text, text, text, text) to api_runtime;
