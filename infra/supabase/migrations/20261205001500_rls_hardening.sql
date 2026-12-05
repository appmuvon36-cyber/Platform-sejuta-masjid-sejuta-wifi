-- 0015_rls_hardening
-- Row-level security, table grants and actor guards for every P0 table.
-- Source: DATABASE_SCHEMA_v1.1 §23; RBAC_PERMISSION_MATRIX_v1.1 §4-§10.
--
-- Runtime contract for FastAPI (one transaction per request):
--   set local role api_runtime;
--   select set_config('request.jwt.claims', '<verified claims>', true);
--   select set_config('request.id', '<request id>', true);
--   -- optional: select set_config('app.reason_code', '<REASON>', true);
-- The login role is created per environment as NOINHERIT and only granted
-- membership in api_runtime, so it holds no privileges until SET ROLE.
--
-- Policies deny by default: a table with RLS enabled and no matching policy
-- returns no rows. Workflow functions are SECURITY DEFINER and validate
-- their own inputs; actor guards below apply to direct statements issued as
-- api_runtime.

-- ---------------------------------------------------------------------------
-- 1. Enable RLS on every table in the business schemas.
-- ---------------------------------------------------------------------------
do $$
declare
  t record;
begin
  for t in
    select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r'
      and n.nspname in ('app', 'mosque', 'campaign', 'household', 'privacy', 'partner',
                        'dispatch', 'service', 'audit', 'integration')
  loop
    execute format('alter table %I.%I enable row level security', t.nspname, t.relname);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Helper predicates used by policies and guards.
-- ---------------------------------------------------------------------------
create or replace function app.is_direct_api_statement()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user = 'api_runtime' and pg_trigger_depth() <= 1
$$;

create or replace function app.require_permission(p_ok boolean, p_what text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'FORBIDDEN: %', p_what using errcode = '42501';
  end if;
end
$$;

-- An approved, unexpired approval request decided by p_approver exists.
create or replace function app.approved_request_exists(p_operation text, p_resource_type text,
                                                       p_resource_id uuid, p_approver uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from app.approval_requests ar
                 where ar.operation_type = p_operation and ar.resource_type = p_resource_type
                   and ar.resource_id = p_resource_id and ar.status = 'approved'
                   and ar.decided_by = p_approver and ar.expires_at > now())
$$;

-- Permission needed to decide each approval operation (RBAC §7).
create or replace function app.can_decide_approval(p_operation text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_operation
    when 'role_elevation' then app.has_permission('identity.role.approve')
    when 'security_policy_change' then app.has_permission('identity.role.approve')
    when 'isp_partner_suspension' then app.has_permission('isp_partner.approve')
    when 'isp_partner_reinstatement' then app.has_permission('isp_partner.approve')
    when 'allocation_override' then app.has_permission('job.assignment.approve')
    when 'household_disclosure_exception' then app.has_permission('privacy.request.resolve')
    when 'personal_data_erasure' then app.has_permission('privacy.request.resolve')
    when 'bulk_household_export' then app.has_permission('privacy.request.resolve')
    else false
  end
$$;

create or replace function household.is_own_household(p_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from household.households h
                 where h.id = p_household and h.primary_profile_id = app.current_profile_id()
                   and app.actor_is_active())
$$;

create or replace function campaign.region_of(p_campaign uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.region_id from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id where c.id = p_campaign
$$;

-- Actor may change a campaign's editable content.
create or replace function campaign.can_edit(p_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id
    where c.id = p_campaign
      and ((c.status in ('draft', 'changes_required')
            and (app.has_org_permission(m.organization_id, 'campaign.request.create')
                 or app.has_permission('campaign.create', m.region_id)))
           or app.has_permission('campaign.review', m.region_id)
           or app.has_permission('campaign.publish', m.region_id))
  )
$$;

create or replace function dispatch.isp_can_execute_job(p_job uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select dispatch.isp_can_access_job(p_job) and exists (
    select 1 from dispatch.service_jobs j join partner.isp_partners p on p.id = j.isp_partner_id
    where j.id = p_job and app.has_org_permission(p.organization_id, 'job.assigned.execute'))
$$;

create or replace function service.can_read(p_service uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from service.mosque_wifi_services s
    join mosque.mosques m on m.id = s.mosque_id
    where s.id = p_service
      and (app.has_permission('service.read')
           or app.has_org_permission(m.organization_id, 'service.status.read_own')
           or s.isp_partner_id in (select partner.actor_partner_ids(array['isp_admin', 'isp_operator']))))
$$;

revoke all on function campaign.region_of(uuid), app.approved_request_exists(text, text, uuid, uuid), app.can_decide_approval(text),
  household.is_own_household(uuid), campaign.can_edit(uuid), dispatch.isp_can_execute_job(uuid),
  service.can_read(uuid), app.is_direct_api_statement(), app.require_permission(boolean, text) from public;
grant execute on function campaign.region_of(uuid), app.approved_request_exists(text, text, uuid, uuid), app.can_decide_approval(text),
  household.is_own_household(uuid), campaign.can_edit(uuid), dispatch.isp_can_execute_job(uuid),
  service.can_read(uuid), app.is_direct_api_statement(), app.require_permission(boolean, text) to api_runtime;

-- ---------------------------------------------------------------------------
-- 3. Identity and organizations
-- ---------------------------------------------------------------------------
grant select on app.profiles to api_runtime;
grant update (display_name, phone_e164, phone_verified_at, preferred_locale, status) on app.profiles to api_runtime;
create policy profiles_select on app.profiles for select to api_runtime
  using (id = app.current_profile_id() or app.has_permission('identity.user.read'));
create policy profiles_update on app.profiles for update to api_runtime
  using (id = app.current_profile_id() or app.has_permission('identity.user.manage'))
  with check (id = app.current_profile_id() or app.has_permission('identity.user.manage'));

-- Role catalogue is non-sensitive, read-only governance metadata.
grant select on app.roles, app.permissions, app.role_permissions to api_runtime;
create policy roles_select on app.roles for select to api_runtime using (true);
create policy permissions_select on app.permissions for select to api_runtime using (true);
create policy role_permissions_select on app.role_permissions for select to api_runtime using (true);

grant select on app.organizations to api_runtime;
grant update (legal_name, display_name, registration_number, status, status_reason_code, approved_at, approved_by)
  on app.organizations to api_runtime;
create policy organizations_select on app.organizations for select to api_runtime
  using (app.is_org_member(id) or primary_contact_profile_id = app.current_profile_id()
         or app.has_permission('organization.read')
         or (organization_type = 'isp' and app.has_permission('isp_partner.read'))
         or (organization_type = 'mosque' and exists (
               select 1 from mosque.mosques m where m.organization_id = organizations.id and mosque.can_read(m.id))));
create policy organizations_update on app.organizations for update to api_runtime
  using (app.has_org_permission(id, 'mosque.profile.update') or app.has_org_permission(id, 'isp_profile.update_own')
         or app.has_org_permission(id, 'isp_application.manage_own') or app.has_permission('organization.approve'))
  with check (app.has_org_permission(id, 'mosque.profile.update') or app.has_org_permission(id, 'isp_profile.update_own')
              or app.has_org_permission(id, 'isp_application.manage_own') or app.has_permission('organization.approve'));

grant select, insert on app.organization_members to api_runtime;
grant update (role_id, status, activated_at, removed_at) on app.organization_members to api_runtime;
create policy organization_members_select on app.organization_members for select to api_runtime
  using (profile_id = app.current_profile_id()
         or app.has_org_permission(organization_id, 'mosque.member.manage')
         or app.has_org_permission(organization_id, 'isp_member.request')
         or app.has_permission('identity.membership.manage') or app.has_permission('audit_event.read'));
create policy organization_members_insert on app.organization_members for insert to api_runtime
  with check (app.has_permission('identity.membership.manage')
              or app.has_org_permission(organization_id, 'mosque.member.manage')
              or (app.has_org_permission(organization_id, 'isp_member.request') and status = 'invited'));
create policy organization_members_update on app.organization_members for update to api_runtime
  using (app.has_permission('identity.membership.manage')
         or app.has_org_permission(organization_id, 'mosque.member.manage'))
  with check (app.has_permission('identity.membership.manage')
              or app.has_org_permission(organization_id, 'mosque.member.manage'));

grant select, insert on app.organization_invitations to api_runtime;
grant update (status) on app.organization_invitations to api_runtime;
create policy organization_invitations_select on app.organization_invitations for select to api_runtime
  using (app.has_org_permission(organization_id, 'mosque.member.manage')
         or app.has_org_permission(organization_id, 'isp_member.request')
         or app.has_permission('identity.membership.manage'));
create policy organization_invitations_insert on app.organization_invitations for insert to api_runtime
  with check (created_by = app.current_profile_id()
              and (app.has_org_permission(organization_id, 'mosque.member.manage')
                   or app.has_org_permission(organization_id, 'isp_member.request')
                   or app.has_permission('identity.membership.manage')));
create policy organization_invitations_update on app.organization_invitations for update to api_runtime
  using (app.has_org_permission(organization_id, 'mosque.member.manage')
         or app.has_org_permission(organization_id, 'isp_member.request')
         or app.has_permission('identity.membership.manage'))
  with check (status in ('revoked', 'expired'));

grant select, insert on app.user_sessions to api_runtime;
grant update (last_seen_at, mfa_verified_at, revoked_at, revoked_reason) on app.user_sessions to api_runtime;
create policy user_sessions_select on app.user_sessions for select to api_runtime
  using (profile_id = app.current_profile_id() or app.has_permission('identity.session.revoke'));
create policy user_sessions_insert on app.user_sessions for insert to api_runtime
  with check (profile_id = app.current_profile_id());
create policy user_sessions_update on app.user_sessions for update to api_runtime
  using (profile_id = app.current_profile_id() or app.has_permission('identity.session.revoke'))
  with check (profile_id = app.current_profile_id() or app.has_permission('identity.session.revoke'));

grant select, insert, delete on app.idempotency_keys to api_runtime;
grant update (response_status, response_body) on app.idempotency_keys to api_runtime;
create policy idempotency_keys_select on app.idempotency_keys for select to api_runtime
  using (actor_id is not distinct from app.current_profile_id());
create policy idempotency_keys_insert on app.idempotency_keys for insert to api_runtime
  with check (actor_id is not distinct from app.current_profile_id());
create policy idempotency_keys_update on app.idempotency_keys for update to api_runtime
  using (actor_id is not distinct from app.current_profile_id())
  with check (actor_id is not distinct from app.current_profile_id());
create policy idempotency_keys_delete on app.idempotency_keys for delete to api_runtime
  using (expires_at < now());

-- Shared counters hold HMAC bucket keys only; every API request must be
-- able to count, including anonymous ones.
grant select, insert, update, delete on app.rate_limit_counters to api_runtime;
create policy rate_limit_counters_all on app.rate_limit_counters for all to api_runtime
  using (true) with check (true);

grant select, insert on app.role_assignments to api_runtime;
grant update (expires_at, revoked_at, revoked_by, revoke_reason) on app.role_assignments to api_runtime;
create policy role_assignments_select on app.role_assignments for select to api_runtime
  using (profile_id = app.current_profile_id() or app.has_permission('identity.role.assign')
         or app.has_permission('identity.role.approve') or app.has_permission('audit_event.read'));
create policy role_assignments_insert on app.role_assignments for insert to api_runtime
  with check (app.has_permission('identity.role.assign') and granted_by = app.current_profile_id()
              and grant_channel = 'workflow'
              and app.approved_request_exists('role_elevation', 'profile', profile_id, approved_by));
create policy role_assignments_update on app.role_assignments for update to api_runtime
  using (app.has_permission('identity.role.assign') or app.has_permission('identity.role.approve'))
  with check (revoked_by is null or revoked_by = app.current_profile_id());
-- grant_channel is excluded from the insert grant below so only the
-- migration owner can create bootstrap assignments.
revoke insert on app.role_assignments from api_runtime;
grant insert (profile_id, role_id, scope_type, scope_id, granted_by, approved_by, reason, valid_from, expires_at)
  on app.role_assignments to api_runtime;

grant select, insert on app.approval_requests to api_runtime;
grant update (status, decided_by, decided_at, decision_reason) on app.approval_requests to api_runtime;
create policy approval_requests_select on app.approval_requests for select to api_runtime
  using (requested_by = app.current_profile_id() or decided_by = app.current_profile_id()
         or app.can_decide_approval(operation_type) or app.has_permission('audit_event.read'));
create policy approval_requests_insert on app.approval_requests for insert to api_runtime
  with check (requested_by = app.current_profile_id() and status = 'pending' and app.actor_is_active());
create policy approval_requests_update on app.approval_requests for update to api_runtime
  using (requested_by = app.current_profile_id() or app.can_decide_approval(operation_type))
  with check ((status = 'cancelled' and requested_by = app.current_profile_id())
              or (status in ('approved', 'rejected') and decided_by = app.current_profile_id()
                  and app.can_decide_approval(operation_type)));

grant select, insert on audit.audit_events to api_runtime;
create policy audit_events_select on audit.audit_events for select to api_runtime
  using (app.has_permission('audit_event.read'));
-- The API may record denials for anonymous callers but never forge an actor.
create policy audit_events_insert on audit.audit_events for insert to api_runtime
  with check (actor_profile_id is not distinct from app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 4. Geography, regions, addresses
-- ---------------------------------------------------------------------------
grant select on app.provinces, app.cities, app.districts, app.villages to api_runtime;
create policy provinces_select on app.provinces for select to api_runtime using (true);
create policy cities_select on app.cities for select to api_runtime using (true);
create policy districts_select on app.districts for select to api_runtime using (true);
create policy villages_select on app.villages for select to api_runtime using (true);

grant select, insert, update on app.regions to api_runtime;
create policy regions_select on app.regions for select to api_runtime
  using (status = 'published' or app.has_permission('region.manage'));
create policy regions_write on app.regions for insert to api_runtime
  with check (app.has_permission('region.manage'));
create policy regions_update on app.regions for update to api_runtime
  using (app.has_permission('region.manage')) with check (app.has_permission('region.manage'));

grant select, insert, delete on app.region_areas to api_runtime;
create policy region_areas_select on app.region_areas for select to api_runtime
  using (exists (select 1 from app.regions r where r.id = region_id and r.status = 'published')
         or app.has_permission('region.manage'));
create policy region_areas_insert on app.region_areas for insert to api_runtime
  with check (app.has_permission('region.manage'));
create policy region_areas_delete on app.region_areas for delete to api_runtime
  using (app.has_permission('region.manage'));

grant select, insert on app.addresses to api_runtime;
grant update (province_code, city_code, district_code, village_code, postal_code, address_line,
              address_line_ciphertext, key_version, latitude, longitude, location_precision)
  on app.addresses to api_runtime;
create policy addresses_select on app.addresses for select to api_runtime
  using (
    (subject_type = 'organization' and (
       created_by = app.current_profile_id()
       or exists (select 1 from mosque.mosques m where m.address_id = addresses.id
                  and (m.public_visibility or mosque.can_read(m.id)))))
    or (subject_type = 'household' and exists (
       select 1 from household.households h where h.address_id = addresses.id
       and (household.is_own_household(h.id) or privacy.isp_can_read_household(h.id)
            or app.has_permission('household_interest.read_scoped')))));
create policy addresses_insert on app.addresses for insert to api_runtime
  with check (subject_type = 'organization' and created_by = app.current_profile_id() and app.actor_is_active());
create policy addresses_update on app.addresses for update to api_runtime
  using (
    (subject_type = 'organization' and exists (
       select 1 from mosque.mosques m where m.address_id = addresses.id
       and (app.has_org_permission(m.organization_id, 'mosque.profile.update')
            or app.has_permission('mosque.update_scoped', m.region_id))))
    or (subject_type = 'household' and exists (
       select 1 from household.households h where h.address_id = addresses.id
       and (household.is_own_household(h.id) or app.has_permission('privacy.request.resolve')))))
  with check (true);

-- ---------------------------------------------------------------------------
-- 5. Mosques
-- ---------------------------------------------------------------------------
grant select, insert on mosque.mosques to api_runtime;
grant update (region_id, slug, name, description, address_id, mosque_type, capacity_estimate, verification_status,
              verification_note, public_visibility, submitted_at, verified_at, verified_by) on mosque.mosques to api_runtime;
-- Self-table policies use row columns, not lookups of the same row, so the
-- row being inserted is visible to INSERT ... RETURNING.
create policy mosques_select on mosque.mosques for select to api_runtime
  using (public_visibility or app.is_org_member(organization_id) or app.has_permission('mosque.read_scoped', region_id));
create policy mosques_insert on mosque.mosques for insert to api_runtime
  with check (app.has_org_permission(organization_id, 'mosque.profile.update') and verification_status = 'draft'
              and not public_visibility);
create policy mosques_update on mosque.mosques for update to api_runtime
  using (app.has_org_permission(organization_id, 'mosque.profile.update')
         or app.has_permission('mosque.update_scoped', region_id) or app.has_permission('mosque.verify', region_id))
  with check (app.has_org_permission(organization_id, 'mosque.profile.update')
              or app.has_permission('mosque.update_scoped', region_id) or app.has_permission('mosque.verify', region_id));

grant select, insert, update, delete on mosque.mosque_members to api_runtime;
create policy mosque_members_select on mosque.mosque_members for select to api_runtime
  using (mosque.can_read(mosque_id)
         or (public_visible and status = 'active'
             and exists (select 1 from mosque.mosques m where m.id = mosque_id and m.public_visibility)));
create policy mosque_members_write on mosque.mosque_members for all to api_runtime
  using (exists (select 1 from mosque.mosques m where m.id = mosque_id
                 and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
                      or app.has_permission('mosque.update_scoped', m.region_id))))
  with check (exists (select 1 from mosque.mosques m where m.id = mosque_id
                      and (app.has_org_permission(m.organization_id, 'mosque.member.manage')
                           or app.has_permission('mosque.update_scoped', m.region_id))));

grant select, insert on mosque.mosque_documents to api_runtime;
grant update (review_status, review_note, reviewed_by, reviewed_at) on mosque.mosque_documents to api_runtime;
create policy mosque_documents_select on mosque.mosque_documents for select to api_runtime
  using (exists (select 1 from mosque.mosques m where m.id = mosque_id
                 and (app.has_org_permission(m.organization_id, 'mosque.document.upload')
                      or app.has_permission('mosque.document.review', m.region_id))));
create policy mosque_documents_insert on mosque.mosque_documents for insert to api_runtime
  with check (uploaded_by = app.current_profile_id() and review_status = 'pending' and scan_status = 'pending'
              and exists (select 1 from mosque.mosques m where m.id = mosque_id
                          and app.has_org_permission(m.organization_id, 'mosque.document.upload')));
create policy mosque_documents_update on mosque.mosque_documents for update to api_runtime
  using (exists (select 1 from mosque.mosques m where m.id = mosque_id
                 and app.has_permission('mosque.document.review', m.region_id)))
  with check (reviewed_by = app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 6. Campaigns
-- ---------------------------------------------------------------------------
grant select, insert on campaign.campaigns to api_runtime;
grant update (slug, title, summary, description, target_interest_count, status, collection_deadline)
  on campaign.campaigns to api_runtime;
create policy campaigns_select on campaign.campaigns for select to api_runtime
  using (exists (select 1 from mosque.mosques m where m.id = mosque_id
                 and (app.has_org_permission(m.organization_id, 'campaign.read_own')
                      or app.has_permission('campaign.read_scoped', m.region_id))));
create policy campaigns_insert on campaign.campaigns for insert to api_runtime
  with check (created_by = app.current_profile_id() and exists (
    select 1 from mosque.mosques m where m.id = mosque_id
    and (app.has_org_permission(m.organization_id, 'campaign.request.create')
         or app.has_permission('campaign.create', m.region_id))));
create policy campaigns_update on campaign.campaigns for update to api_runtime
  using (campaign.can_read(id))
  with check (true);

grant select, insert, delete on campaign.campaign_eligibility_areas to api_runtime;
create policy eligibility_select on campaign.campaign_eligibility_areas for select to api_runtime
  using (campaign.can_read(campaign_id)
         or exists (select 1 from analytics.v_campaign_progress_public v where v.campaign_id = campaign_eligibility_areas.campaign_id));
create policy eligibility_insert on campaign.campaign_eligibility_areas for insert to api_runtime
  with check (campaign.can_edit(campaign_id) and exists (
    select 1 from campaign.campaigns c where c.id = campaign_id
    and c.status in ('draft', 'changes_required', 'under_review', 'approved')));
create policy eligibility_delete on campaign.campaign_eligibility_areas for delete to api_runtime
  using (campaign.can_edit(campaign_id) and exists (
    select 1 from campaign.campaigns c where c.id = campaign_id
    and c.status in ('draft', 'changes_required', 'under_review', 'approved')));

grant select, insert on campaign.campaign_media to api_runtime;
grant update (alt_text, display_order, visibility, moderation_status, moderated_by, moderated_at)
  on campaign.campaign_media to api_runtime;
create policy campaign_media_select on campaign.campaign_media for select to api_runtime
  using (visibility = 'public' or campaign.can_read(campaign_id));
create policy campaign_media_insert on campaign.campaign_media for insert to api_runtime
  with check (campaign.can_edit(campaign_id) and moderation_status = 'pending' and visibility = 'private');
create policy campaign_media_update on campaign.campaign_media for update to api_runtime
  using (campaign.can_edit(campaign_id))
  with check (moderation_status = 'pending'
              or exists (select 1 from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id
                         where c.id = campaign_id and app.has_permission('campaign.review', m.region_id)
                           and moderated_by = app.current_profile_id()));

grant select on campaign.campaign_events to api_runtime;
create policy campaign_events_select on campaign.campaign_events for select to api_runtime
  using (campaign.can_read(campaign_id));

-- ---------------------------------------------------------------------------
-- 7. Households, consent and privacy
-- No role can enumerate household PII by default (DATABASE_SCHEMA §23.2).
-- ---------------------------------------------------------------------------
grant select on household.households to api_runtime;
grant update (verification_status, anonymized_at) on household.households to api_runtime;
create policy households_select on household.households for select to api_runtime
  using (household.is_own_household(id) or privacy.isp_can_read_household(id)
         or app.has_permission('household_interest.read_scoped'));
create policy households_update on household.households for update to api_runtime
  using (app.has_permission('household_interest.verify') or app.has_permission('privacy.request.resolve'))
  with check (app.has_permission('household_interest.verify') or app.has_permission('privacy.request.resolve'));

grant select on household.household_contacts to api_runtime;
grant update (name_ciphertext, phone_ciphertext, phone_hmac, key_version, preferred_contact_channel, phone_verified_at)
  on household.household_contacts to api_runtime;
create policy household_contacts_select on household.household_contacts for select to api_runtime
  using (household.is_own_household(household_id) or privacy.isp_can_read_household(household_id)
         or app.has_permission('privacy.request.resolve'));
create policy household_contacts_update on household.household_contacts for update to api_runtime
  using (household.is_own_household(household_id) or app.has_permission('privacy.request.resolve'))
  with check (household.is_own_household(household_id) or app.has_permission('privacy.request.resolve'));

grant select on household.interest_forms to api_runtime;
grant update (status, invalid_reason_code, phone_verified_at) on household.interest_forms to api_runtime;
create policy interest_forms_select on household.interest_forms for select to api_runtime
  using (submitted_by_profile_id = app.current_profile_id() or household.is_own_household(household_id)
         or app.has_permission('household_interest.read_scoped')
         or app.has_permission('household_interest.verify', campaign.region_of(campaign_id))
         or privacy.isp_can_read_household(household_id));
create policy interest_forms_update on household.interest_forms for update to api_runtime
  using (household.is_own_household(household_id) or submitted_by_profile_id = app.current_profile_id()
         or app.has_permission('household_interest.verify', campaign.region_of(campaign_id))
         or app.has_permission('privacy.request.resolve')
         -- Public OTP confirmation runs without an authenticated actor.
         or (app.current_profile_id() is null and status = 'submitted'))
  with check (true);

grant select on household.interest_status_events to api_runtime;
create policy interest_status_events_select on household.interest_status_events for select to api_runtime
  using (exists (select 1 from household.interest_forms f where f.id = interest_form_id));

grant select on privacy.processing_purposes, privacy.consent_notices to api_runtime;
grant insert, update on privacy.processing_purposes to api_runtime;
grant insert, update (retired_at) on privacy.consent_notices to api_runtime;
-- Purposes and notices are shown to the public on the consent form.
create policy processing_purposes_select on privacy.processing_purposes for select to api_runtime
  using (active or app.has_permission('privacy.notice.manage'));
create policy processing_purposes_insert on privacy.processing_purposes for insert to api_runtime
  with check (app.has_permission('privacy.notice.manage'));
create policy processing_purposes_update on privacy.processing_purposes for update to api_runtime
  using (app.has_permission('privacy.notice.manage')) with check (app.has_permission('privacy.notice.manage'));
create policy consent_notices_select on privacy.consent_notices for select to api_runtime
  using (effective_at <= now() or app.has_permission('privacy.notice.manage'));
create policy consent_notices_insert on privacy.consent_notices for insert to api_runtime
  with check (app.has_permission('privacy.notice.manage'));
create policy consent_notices_update on privacy.consent_notices for update to api_runtime
  using (app.has_permission('privacy.notice.manage')) with check (app.has_permission('privacy.notice.manage'));

grant select, insert on privacy.consent_records to api_runtime;
grant update (consent_status, withdrawn_at) on privacy.consent_records to api_runtime;
create policy consent_records_select on privacy.consent_records for select to api_runtime
  using (profile_id = app.current_profile_id()
         or (household_id is not null and household.is_own_household(household_id))
         or app.has_permission('privacy.consent.read'));
create policy consent_records_insert on privacy.consent_records for insert to api_runtime
  with check (profile_id = app.current_profile_id() and capture_channel = 'account_settings'
              and (household_id is null or household.is_own_household(household_id)));
create policy consent_records_update on privacy.consent_records for update to api_runtime
  using (profile_id = app.current_profile_id()
         or (household_id is not null and household.is_own_household(household_id))
         or app.has_permission('privacy.request.resolve'))
  with check (consent_status = 'withdrawn');

grant select, insert on privacy.data_access_grants to api_runtime;
grant update (status, revoked_at, revoked_by, revoke_reason_code) on privacy.data_access_grants to api_runtime;
create policy data_access_grants_select on privacy.data_access_grants for select to api_runtime
  using (app.is_org_member(recipient_organization_id, array['isp_admin', 'isp_operator'])
         or app.has_permission('privacy.grant.manage') or app.has_permission('privacy.consent.read'));
create policy data_access_grants_insert on privacy.data_access_grants for insert to api_runtime
  with check (app.has_permission('privacy.grant.manage') and approved_by = app.current_profile_id());
create policy data_access_grants_update on privacy.data_access_grants for update to api_runtime
  using (app.has_permission('privacy.grant.manage'))
  with check (revoked_by is null or revoked_by = app.current_profile_id());

grant select, insert on privacy.data_access_events to api_runtime;
create policy data_access_events_select on privacy.data_access_events for select to api_runtime
  using (app.has_permission('privacy.consent.read') or app.has_permission('audit_event.read'));
create policy data_access_events_insert on privacy.data_access_events for insert to api_runtime
  with check (actor_profile_id is not distinct from app.current_profile_id());

grant select, insert on privacy.data_subject_requests to api_runtime;
grant update (verification_status, status, resolved_at, resolution_code, assigned_to, audit_reference)
  on privacy.data_subject_requests to api_runtime;
create policy dsr_select on privacy.data_subject_requests for select to api_runtime
  using (requestor_profile_id = app.current_profile_id() or app.has_permission('privacy.request.resolve'));
create policy dsr_insert on privacy.data_subject_requests for insert to api_runtime
  with check (requestor_profile_id = app.current_profile_id() and status = 'received'
              and (household_id is null or household.is_own_household(household_id)));
create policy dsr_update on privacy.data_subject_requests for update to api_runtime
  using (app.has_permission('privacy.request.resolve')) with check (app.has_permission('privacy.request.resolve'));

-- ---------------------------------------------------------------------------
-- 8. ISP registry
-- ---------------------------------------------------------------------------
grant select, insert on partner.isp_partners to api_runtime;
grant update (partner_code, application_status, operational_status, license_reference, primary_contact,
              support_contact, review_note, status_reason_code, risk_tier) on partner.isp_partners to api_runtime;
create policy isp_partners_select on partner.isp_partners for select to api_runtime
  using (app.is_org_member(organization_id) or app.has_permission('isp_partner.read'));
create policy isp_partners_insert on partner.isp_partners for insert to api_runtime
  with check (app.has_org_permission(organization_id, 'isp_application.manage_own'));
create policy isp_partners_update on partner.isp_partners for update to api_runtime
  using (app.has_org_permission(organization_id, 'isp_application.manage_own')
         or app.has_permission('isp_partner.review') or app.has_permission('isp_partner.approve'))
  with check (app.has_org_permission(organization_id, 'isp_application.manage_own')
              or app.has_permission('isp_partner.review') or app.has_permission('isp_partner.approve'));

grant select, insert on partner.isp_partner_documents to api_runtime;
grant update (review_status, review_note, reviewed_by, reviewed_at, valid_until) on partner.isp_partner_documents to api_runtime;
create policy isp_documents_select on partner.isp_partner_documents for select to api_runtime
  using (exists (select 1 from partner.isp_partners p where p.id = isp_partner_id
                 and app.has_org_permission(p.organization_id, 'isp_application.manage_own'))
         or app.has_permission('isp_partner.document.review'));
create policy isp_documents_insert on partner.isp_partner_documents for insert to api_runtime
  with check (uploaded_by = app.current_profile_id() and review_status = 'pending' and scan_status = 'pending'
              and exists (select 1 from partner.isp_partners p where p.id = isp_partner_id
                          and app.has_org_permission(p.organization_id, 'isp_application.manage_own')));
create policy isp_documents_update on partner.isp_partner_documents for update to api_runtime
  using (app.has_permission('isp_partner.document.review'))
  with check (reviewed_by = app.current_profile_id());

grant select, insert on partner.isp_coverage_zones to api_runtime;
grant update (coverage_type, province_code, city_code, district_code, village_code, verification_status,
              verified_at, verified_by, source, valid_until, capacity_notes) on partner.isp_coverage_zones to api_runtime;
create policy coverage_select on partner.isp_coverage_zones for select to api_runtime
  using (isp_partner_id in (select partner.actor_partner_ids()) or app.has_permission('isp_partner.read'));
create policy coverage_insert on partner.isp_coverage_zones for insert to api_runtime
  with check (verification_status = 'proposed' and exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
    and (app.has_org_permission(p.organization_id, 'isp_profile.update_own')
         or app.has_org_permission(p.organization_id, 'isp_application.manage_own'))));
create policy coverage_update on partner.isp_coverage_zones for update to api_runtime
  using (app.has_permission('isp_coverage.verify') or exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
    and (app.has_org_permission(p.organization_id, 'isp_profile.update_own')
         or app.has_org_permission(p.organization_id, 'isp_application.manage_own'))))
  with check (app.has_permission('isp_coverage.verify') or verification_status = 'proposed');

grant select, insert on partner.isp_packages to api_runtime;
grant update (name, download_speed_mbps, upload_speed_mbps, monthly_price, installation_fee, currency,
              contract_term_months, fair_usage_policy, availability_status, valid_from, valid_until,
              verified_by_platform, verified_by, verified_at) on partner.isp_packages to api_runtime;
create policy packages_select on partner.isp_packages for select to api_runtime
  using (availability_status = 'available' or isp_partner_id in (select partner.actor_partner_ids())
         or app.has_permission('isp_partner.read'));
create policy packages_insert on partner.isp_packages for insert to api_runtime
  with check (not verified_by_platform and availability_status = 'draft' and exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
    and (app.has_org_permission(p.organization_id, 'isp_profile.update_own')
         or app.has_org_permission(p.organization_id, 'isp_application.manage_own'))));
create policy packages_update on partner.isp_packages for update to api_runtime
  using (app.has_permission('isp_package.verify') or exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
    and app.has_org_permission(p.organization_id, 'isp_profile.update_own')))
  with check (app.has_permission('isp_package.verify') or not verified_by_platform);

grant select, insert on partner.isp_contracts to api_runtime;
grant update (scope, start_date, end_date, commercial_terms_reference, sla_reference, data_processing_agreement_ref,
              status, signed_document_bucket, signed_document_path, approved_by, approved_at)
  on partner.isp_contracts to api_runtime;
create policy contracts_select on partner.isp_contracts for select to api_runtime
  using (isp_partner_id in (select partner.actor_partner_ids(array['isp_admin'])) or app.has_permission('isp_partner.read'));
create policy contracts_insert on partner.isp_contracts for insert to api_runtime
  with check (app.has_permission('isp_partner.approve'));
create policy contracts_update on partner.isp_contracts for update to api_runtime
  using (app.has_permission('isp_partner.approve'))
  with check (approved_by is null or approved_by = app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 9. Allocation and jobs (ISP isolation, RBAC §8)
-- ---------------------------------------------------------------------------
grant select, insert on dispatch.isp_assignments to api_runtime;
grant update (status, due_at, access_expires_at, end_reason_code) on dispatch.isp_assignments to api_runtime;
create policy assignments_select on dispatch.isp_assignments for select to api_runtime
  using (app.has_permission('job.read_scoped') or app.has_permission('job.assignment.create')
         or app.has_permission('job.assignment.approve')
         or (status = 'active' and access_expires_at > now()
             and isp_partner_id in (select partner.actor_operational_partner_ids())));
create policy assignments_insert on dispatch.isp_assignments for insert to api_runtime
  with check (app.has_permission('job.assignment.create') and assigned_by = app.current_profile_id()
              and (override_approval_id is null or exists (
                     select 1 from app.approval_requests ar where ar.id = override_approval_id
                     and ar.operation_type = 'allocation_override' and ar.status = 'approved'
                     and ar.expires_at > now())));
create policy assignments_update on dispatch.isp_assignments for update to api_runtime
  using (app.has_permission('job.assignment.create') or app.has_permission('job.assignment.approve'))
  with check (app.has_permission('job.assignment.create') or app.has_permission('job.assignment.approve'));

grant select on dispatch.assignment_field_policies to api_runtime;
grant update (allowed_fields, description) on dispatch.assignment_field_policies to api_runtime;
create policy field_policies_select on dispatch.assignment_field_policies for select to api_runtime
  using (app.actor_is_active());
create policy field_policies_update on dispatch.assignment_field_policies for update to api_runtime
  using (app.has_permission('privacy.grant.manage')) with check (app.has_permission('privacy.grant.manage'));

grant select, insert on dispatch.assignment_leads to api_runtime;
grant update (scope_status, released_at, release_reason) on dispatch.assignment_leads to api_runtime;
create policy leads_select on dispatch.assignment_leads for select to api_runtime
  using (app.has_permission('job.read_scoped') or app.has_permission('job.assignment.create')
         or (scope_status = 'active' and exists (
               select 1 from dispatch.service_jobs j where j.assignment_lead_id = assignment_leads.id
               and dispatch.isp_can_access_job(j.id))));
create policy leads_insert on dispatch.assignment_leads for insert to api_runtime
  with check (app.has_permission('job.assignment.create'));
create policy leads_update on dispatch.assignment_leads for update to api_runtime
  using (app.has_permission('job.assignment.create')) with check (app.has_permission('job.assignment.create'));

grant select, insert on dispatch.service_jobs to api_runtime;
grant update (status, priority, scheduled_at, due_at, access_expires_at) on dispatch.service_jobs to api_runtime;
create policy jobs_select on dispatch.service_jobs for select to api_runtime
  using (app.has_permission('job.read_scoped') or dispatch.isp_can_access_job(id));
create policy jobs_insert on dispatch.service_jobs for insert to api_runtime
  with check (app.has_permission('job.assignment.create') and created_by = app.current_profile_id());
create policy jobs_update on dispatch.service_jobs for update to api_runtime
  using (app.has_permission('job.assignment.create') or app.has_permission('job.evidence.review')
         or dispatch.isp_can_execute_job(id))
  with check (true);

grant select on dispatch.job_events to api_runtime;
create policy job_events_select on dispatch.job_events for select to api_runtime
  using (app.has_permission('job.read_scoped') or app.has_permission('audit_event.read')
         or dispatch.isp_can_access_job(job_id));

grant select, insert on dispatch.job_evidence to api_runtime;
grant update (review_status, review_note, reviewed_by, reviewed_at) on dispatch.job_evidence to api_runtime;
create policy evidence_select on dispatch.job_evidence for select to api_runtime
  using (app.has_permission('job.read_scoped') or dispatch.isp_can_access_job(job_id));
create policy evidence_insert on dispatch.job_evidence for insert to api_runtime
  with check (uploaded_by = app.current_profile_id() and scan_status = 'pending' and review_status = 'pending'
              and dispatch.isp_can_execute_job(job_id));
create policy evidence_update on dispatch.job_evidence for update to api_runtime
  using (app.has_permission('job.evidence.review'))
  with check (reviewed_by = app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 10. Mosque WiFi service lifecycle
-- ---------------------------------------------------------------------------
grant select, insert on service.mosque_wifi_services to api_runtime;
grant update (installation_job_id, sponsorship_allocation_id, service_status, contract_reference,
              benefit_term_months, installed_at, service_end_at) on service.mosque_wifi_services to api_runtime;
create policy services_select on service.mosque_wifi_services for select to api_runtime
  using (app.has_permission('service.read')
         or exists (select 1 from mosque.mosques m where m.id = mosque_id
                    and app.has_org_permission(m.organization_id, 'service.status.read_own'))
         or isp_partner_id in (select partner.actor_partner_ids(array['isp_admin', 'isp_operator'])));
create policy services_insert on service.mosque_wifi_services for insert to api_runtime
  with check (app.has_permission('service.manage') and created_by = app.current_profile_id());
create policy services_update on service.mosque_wifi_services for update to api_runtime
  using (app.has_permission('service.manage') or app.has_permission('service.verify')
         or app.has_permission('service.activate'))
  with check (true);

grant select on service.service_events to api_runtime;
create policy service_events_select on service.service_events for select to api_runtime
  using (service.can_read(service_id));

grant select, insert on service.outages to api_runtime;
grant update (closed_at, severity, resolution, sla_breached, evidence_reference) on service.outages to api_runtime;
create policy outages_select on service.outages for select to api_runtime
  using (service.can_read(service_id));
create policy outages_insert on service.outages for insert to api_runtime
  with check (created_by = app.current_profile_id() and service.can_read(service_id));
create policy outages_update on service.outages for update to api_runtime
  using (app.has_permission('service.manage')) with check (app.has_permission('service.manage'));

grant select on service.renewal_cases to api_runtime;
grant update (funding_option, isp_continuation, status, decision, decided_by, decided_at) on service.renewal_cases to api_runtime;
create policy renewal_cases_select on service.renewal_cases for select to api_runtime
  using (service.can_read(service_id));
create policy renewal_cases_update on service.renewal_cases for update to api_runtime
  using (app.has_permission('service.manage'))
  with check (decided_by is null or decided_by = app.current_profile_id());

-- ---------------------------------------------------------------------------
-- 11. Integration
-- ---------------------------------------------------------------------------
grant select on integration.outbox_events to api_runtime;
create policy outbox_select on integration.outbox_events for select to api_runtime
  using (app.has_permission('integration.outbox.manage'));

grant select, insert on integration.webhook_events to api_runtime;
create policy webhook_events_select on integration.webhook_events for select to api_runtime
  using (app.has_permission('integration.outbox.manage'));
-- Inbound provider webhooks arrive without a user; signature status is
-- recorded and invalid ones are stored as rejected.
create policy webhook_events_insert on integration.webhook_events for insert to api_runtime
  with check (processing_status in ('received', 'rejected'));

grant select, update (processing_status, processed_at, last_error_code) on integration.webhook_events to worker_runtime;
create policy webhook_events_worker_select on integration.webhook_events for select to worker_runtime
  using (signature_status = 'valid');
create policy webhook_events_worker_update on integration.webhook_events for update to worker_runtime
  using (signature_status = 'valid') with check (signature_status = 'valid');

grant select on integration.provider_requests to api_runtime;
create policy provider_requests_select on integration.provider_requests for select to api_runtime
  using (app.has_permission('integration.outbox.manage'));
grant insert on integration.provider_requests to worker_runtime;
create policy provider_requests_worker_insert on integration.provider_requests for insert to worker_runtime
  with check (true);

-- ---------------------------------------------------------------------------
-- 12. Actor guards: column-level workflow permissions that a row policy
-- cannot express. Only direct API statements are checked; cascades from
-- workflow triggers and SECURITY DEFINER functions validate themselves.
-- ---------------------------------------------------------------------------
create or replace function app.guard_profiles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_direct_api_statement() and new.status is distinct from old.status then
    perform app.require_permission(app.has_permission('identity.user.manage'), 'identity.user.manage');
    if old.id = app.current_profile_id() then
      raise exception 'FORBIDDEN: cannot change own account status' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger a_guard_profiles before update on app.profiles
  for each row execute function app.guard_profiles();

create or replace function app.guard_organizations()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_direct_api_statement()
     and (new.status, new.approved_at, new.approved_by, new.status_reason_code)
         is distinct from (old.status, old.approved_at, old.approved_by, old.status_reason_code) then
    perform app.require_permission(app.has_permission('organization.approve'), 'organization.approve');
    if new.status = 'approved' then
      new.approved_by := app.current_profile_id();
      new.approved_at := now();
    end if;
  end if;
  if app.is_direct_api_statement() and old.status = 'approved'
     and (new.legal_name, new.registration_number) is distinct from (old.legal_name, old.registration_number) then
    perform app.require_permission(app.has_permission('organization.approve'), 'organization.approve (legal identity)');
  end if;
  return new;
end
$$;
create trigger a_guard_organizations before update on app.organizations
  for each row execute function app.guard_organizations();

create or replace function app.guard_organization_members()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not app.is_direct_api_statement() or app.has_permission('identity.membership.manage') then
    return new;
  end if;
  if new.profile_id = app.current_profile_id() then
    raise exception 'FORBIDDEN: cannot change own membership' using errcode = '42501';
  end if;
  -- Organization admins may only grant non-admin roles of their own type.
  if exists (select 1 from app.roles r where r.id = new.role_id and r.key in ('mosque_admin', 'isp_admin')) then
    raise exception 'FORBIDDEN: admin roles are assigned by identity admins' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_guard_organization_members before insert or update on app.organization_members
  for each row execute function app.guard_organization_members();

create or replace function mosque.guard_mosques()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_platform boolean;
begin
  if new.verification_status is distinct from old.verification_status then
    if (old.verification_status, new.verification_status) not in (
         ('draft', 'submitted'), ('rejected', 'submitted'), ('submitted', 'under_review'),
         ('under_review', 'verified'), ('under_review', 'rejected'), ('verified', 'suspended'),
         ('suspended', 'verified')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.verification_status, new.verification_status
        using errcode = '55000';
    end if;
    if new.verification_status = 'submitted' then new.submitted_at := now(); end if;
    if new.verification_status = 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
    if new.verification_status in ('rejected', 'suspended') then new.public_visibility := false; end if;
  end if;

  if not app.is_direct_api_statement() then
    return new;
  end if;
  v_platform := app.has_permission('mosque.verify', coalesce(new.region_id, old.region_id));
  if new.verification_status is distinct from old.verification_status
     and new.verification_status not in ('submitted') then
    perform app.require_permission(v_platform, 'mosque.verify');
  end if;
  if new.verification_status = 'submitted' and old.verification_status is distinct from 'submitted' then
    perform app.require_permission(app.has_org_permission(new.organization_id, 'mosque.profile.update'),
                                   'mosque.profile.update');
  end if;
  if new.public_visibility is distinct from old.public_visibility then
    perform app.require_permission(v_platform or app.has_org_permission(new.organization_id, 'mosque.profile.update'),
                                   'mosque visibility');
  end if;
  if new.region_id is distinct from old.region_id then
    perform app.require_permission(app.has_permission('mosque.update_scoped', new.region_id)
                                   and (old.region_id is null or app.has_permission('mosque.update_scoped', old.region_id)),
                                   'mosque.update_scoped (region)');
  end if;
  if old.verification_status = 'verified' and new.verification_status = 'verified'
     and (new.name, new.slug) is distinct from (old.name, old.slug) and not v_platform then
    raise exception 'FORBIDDEN: verified mosque identity changes need re-verification' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger a_guard_mosques before update on mosque.mosques
  for each row execute function mosque.guard_mosques();

create or replace function campaign.guard_campaigns()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_org    uuid;
  v_region uuid;
begin
  if not app.is_direct_api_statement() then
    return new;
  end if;
  select m.organization_id, m.region_id into v_org, v_region from mosque.mosques m where m.id = new.mosque_id;

  if new.status is not distinct from old.status then
    perform app.require_permission(campaign.can_edit(new.id), 'campaign edit');
    return new;
  end if;

  case new.status
    when 'under_review' then
      perform app.require_permission(app.has_org_permission(v_org, 'campaign.request.create')
                                     or app.has_permission('campaign.create', v_region), 'campaign submit');
    when 'approved', 'changes_required', 'rejected' then
      perform app.require_permission(app.has_permission('campaign.review', v_region), 'campaign.review');
    when 'published', 'collecting', 'paused', 'expired' then
      perform app.require_permission(app.has_permission('campaign.publish', v_region), 'campaign.publish');
    when 'cancelled' then
      perform app.require_permission(app.has_permission('campaign.publish', v_region)
                                     or (old.status in ('draft', 'changes_required')
                                         and app.has_org_permission(v_org, 'campaign.request.create')),
                                     'campaign cancel');
    when 'isp_validation', 'customer_confirmation', 'installation' then
      perform app.require_permission(app.has_permission('job.assignment.create', v_region), 'job.assignment.create');
    when 'activation_pending', 'active', 'renewal_review', 'renewed' then
      perform app.require_permission(app.has_permission('service.manage', v_region), 'service.manage');
    when 'target_reached' then
      raise exception 'FORBIDDEN: target_reached is derived from valid interests' using errcode = '42501';
    else
      raise exception 'FORBIDDEN: unsupported transition' using errcode = '42501';
  end case;
  return new;
end
$$;
create trigger a_guard_campaigns before update on campaign.campaigns
  for each row execute function campaign.guard_campaigns();

create or replace function household.guard_interest_forms()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_region uuid;
  v_own    boolean;
begin
  if not app.is_direct_api_statement() or new.status is not distinct from old.status then
    return new;
  end if;
  v_region := campaign.region_of(new.campaign_id);
  v_own := household.is_own_household(new.household_id) or new.submitted_by_profile_id = app.current_profile_id();
  case new.status
    when 'phone_verified' then
      -- Confirmed by the API after OTP for the subject or an anonymous submitter.
      perform app.require_permission(v_own or app.current_profile_id() is null
                                     or app.has_permission('household_interest.verify', v_region), 'phone verification');
    when 'valid', 'invalid' then
      perform app.require_permission(app.has_permission('household_interest.verify', v_region), 'household_interest.verify');
    when 'withdrawn' then
      perform app.require_permission(v_own or app.has_permission('privacy.request.resolve'), 'interest withdrawal');
    when 'closed', 'converted' then
      perform app.require_permission(app.has_permission('service.manage') or app.has_permission('job.assignment.create'),
                                     'interest closure');
    else
      raise exception 'FORBIDDEN: % is set by the allocation workflow', new.status using errcode = '42501';
  end case;
  return new;
end
$$;
create trigger a_guard_interest_forms before update on household.interest_forms
  for each row execute function household.guard_interest_forms();

create or replace function partner.guard_isp_partners()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_own boolean;
begin
  if not app.is_direct_api_statement() then
    return new;
  end if;
  v_own := app.has_org_permission(new.organization_id, 'isp_application.manage_own');
  if new.application_status is distinct from old.application_status then
    case
      when new.application_status = 'submitted' then
        perform app.require_permission(v_own, 'isp_application.manage_own');
      when new.application_status in ('under_review', 'changes_required') then
        perform app.require_permission(app.has_permission('isp_partner.review'), 'isp_partner.review');
      when new.application_status in ('approved', 'rejected', 'terminated') then
        perform app.require_permission(app.has_permission('isp_partner.approve'), 'isp_partner.approve');
      when new.application_status = 'suspended' then
        perform app.require_permission(app.has_permission('isp_partner.approve'), 'isp_partner.approve');
      else null;
    end case;
    -- High-impact reinstatement needs a second operator (RBAC §7).
    if old.application_status = 'suspended' and new.application_status = 'approved' then
      perform app.require_permission(exists (
        select 1 from app.approval_requests ar
        where ar.operation_type = 'isp_partner_reinstatement' and ar.resource_type = 'isp_partner'
          and ar.resource_id = new.id and ar.status = 'approved' and ar.expires_at > now()
          and ar.decided_by is distinct from app.current_profile_id()), 'reinstatement approval');
    end if;
    if v_own and not app.has_permission('isp_partner.review') and new.application_status <> 'submitted' then
      raise exception 'FORBIDDEN: ISP cannot change its own eligibility' using errcode = '42501';
    end if;
  end if;
  if (new.operational_status, new.partner_code, new.risk_tier, new.review_note)
     is distinct from (old.operational_status, old.partner_code, old.risk_tier, old.review_note) then
    perform app.require_permission(app.has_permission('isp_partner.approve') or app.has_permission('isp_partner.review'),
                                   'isp partner platform fields');
  end if;
  return new;
end
$$;
create trigger a_guard_isp_partners before update on partner.isp_partners
  for each row execute function partner.guard_isp_partners();

create or replace function partner.guard_coverage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_direct_api_statement() and new.verification_status is distinct from old.verification_status then
    perform app.require_permission(app.has_permission('isp_coverage.verify'), 'isp_coverage.verify');
    if new.verification_status = 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
  end if;
  return new;
end
$$;
create trigger a_guard_coverage before update on partner.isp_coverage_zones
  for each row execute function partner.guard_coverage();

create or replace function partner.guard_packages()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_direct_api_statement() and new.verified_by_platform is distinct from old.verified_by_platform then
    perform app.require_permission(app.has_permission('isp_package.verify'), 'isp_package.verify');
    if new.verified_by_platform then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
  end if;
  return new;
end
$$;
create trigger a_guard_packages before update on partner.isp_packages
  for each row execute function partner.guard_packages();

create or replace function service.guard_services()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not app.is_direct_api_statement() or new.service_status is not distinct from old.service_status then
    return new;
  end if;
  case new.service_status
    when 'activation_pending' then
      perform app.require_permission(app.has_permission('service.verify'), 'service.verify');
    when 'active' then
      perform app.require_permission(app.has_permission('service.activate'), 'service.activate');
    else
      perform app.require_permission(app.has_permission('service.manage'), 'service.manage');
  end case;
  return new;
end
$$;
create trigger a_guard_services before update on service.mosque_wifi_services
  for each row execute function service.guard_services();

-- ---------------------------------------------------------------------------
-- 13. Status propagation to organizations.
-- ---------------------------------------------------------------------------
create or replace function app.sync_org_status_from_mosque()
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
                                                 when 'suspended' then 'suspended' end,
           approved_at = case when new.verification_status = 'verified' then new.verified_at else approved_at end,
           approved_by = case when new.verification_status = 'verified' then new.verified_by else approved_by end
     where id = new.organization_id and new.verification_status in ('verified', 'rejected', 'suspended');
  end if;
  return null;
end
$$;
create trigger sync_org_status_from_mosque after update on mosque.mosques
  for each row execute function app.sync_org_status_from_mosque();

create or replace function app.sync_org_status_from_partner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.application_status is distinct from old.application_status
     and new.application_status in ('approved', 'rejected', 'suspended', 'terminated') then
    update app.organizations
       set status = case new.application_status when 'approved' then 'approved'
                                                when 'rejected' then 'rejected'
                                                else 'suspended' end,
           approved_at = case when new.application_status = 'approved' then coalesce(new.approval_at, now()) else approved_at end,
           approved_by = case when new.application_status = 'approved' then coalesce(new.approved_by, approved_by) else approved_by end
     where id = new.organization_id;
    -- Applicants become ISP admins once approved.
    if new.application_status = 'approved' then
      update app.organization_members om
         set role_id = (select id from app.roles where key = 'isp_admin')
       where om.organization_id = new.organization_id
         and om.role_id = (select id from app.roles where key = 'isp_applicant');
    end if;
  end if;
  return null;
end
$$;
create trigger sync_org_status_from_partner after update on partner.isp_partners
  for each row execute function app.sync_org_status_from_partner();

-- ---------------------------------------------------------------------------
-- 14. Invitation acceptance (the invitee is not yet a member, so this runs
-- as a checked SECURITY DEFINER command).
-- ---------------------------------------------------------------------------
create or replace function app.accept_invitation(p_token_sha256 text, p_invitee_hmac text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_profile_id();
  v_inv   app.organization_invitations%rowtype;
  v_member uuid;
begin
  if v_actor is null or not app.actor_is_active() then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  select * into v_inv from app.organization_invitations where token_sha256 = p_token_sha256 for update;
  if v_inv.id is null or v_inv.status <> 'pending' or v_inv.expires_at <= now()
     or v_inv.invitee_hmac <> p_invitee_hmac then
    raise exception 'INVITATION_INVALID' using errcode = '22023';
  end if;
  insert into app.organization_members (organization_id, profile_id, role_id, status, activated_at, created_by)
  values (v_inv.organization_id, v_actor, v_inv.role_id, 'active', now(), v_inv.created_by)
  on conflict (organization_id, profile_id) do update
     set role_id = excluded.role_id, status = 'active', activated_at = now(), removed_at = null
  returning id into v_member;
  update app.organization_invitations set status = 'accepted', accepted_by = v_actor, accepted_at = now()
   where id = v_inv.id;
  perform audit.record('organization.invitation.accept', 'organization', v_inv.organization_id);
  return v_member;
end
$$;
revoke all on function app.accept_invitation(text, text) from public;
grant execute on function app.accept_invitation(text, text) to api_runtime;

-- ---------------------------------------------------------------------------
-- 15. Final sweep: nothing in the business schemas is granted to the
-- Supabase client roles, and every table has RLS enabled.
-- ---------------------------------------------------------------------------
do $$
declare
  t record;
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      for t in select n.nspname from pg_namespace n
               where n.nspname in ('app', 'mosque', 'campaign', 'household', 'privacy', 'partner',
                                   'dispatch', 'service', 'audit', 'integration', 'analytics') loop
        execute format('revoke all on all tables in schema %I from %I', t.nspname, r);
        execute format('revoke all on all functions in schema %I from %I', t.nspname, r);
        execute format('revoke all on all sequences in schema %I from %I', t.nspname, r);
      end loop;
    end if;
  end loop;

  if exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where c.relkind = 'r' and not c.relrowsecurity
               and n.nspname in ('app', 'mosque', 'campaign', 'household', 'privacy', 'partner',
                                 'dispatch', 'service', 'audit', 'integration')) then
    raise exception 'RLS_NOT_ENABLED on a business table';
  end if;
end
$$;
