-- Allow self-approval (owner decision 2026-12-11, ADR 0010).
-- The platform is run by one official team, and the owner holds every
-- operational role. Separation of duties blocked the owner from verifying a
-- mosque, approving a campaign, a document, an ISP, a sponsor, an ad, a field
-- job, a finance decision or a role request they started themselves. Every
-- such rule is removed: the permission each action needs is still checked,
-- the actor is still recorded on the row, and every action is still written
-- to audit.audit_events.

-- 1. Check constraints of the form "<x>_by <> <y>_by" (or IS DISTINCT FROM).
do $$
declare
  r record;
begin
  for r in
    select c.conrelid::regclass as table_name, c.conname
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'c'
      and n.nspname in ('app', 'mosque', 'campaign', 'partner', 'dispatch', 'service',
                        'sponsor', 'ads', 'finance')
      and c.conrelid <> 'app.role_assignments'::regclass
      and pg_get_constraintdef(c.oid)
          ~ '\m\w+_by (<>|IS DISTINCT FROM) (\w+_by|applicant_profile_id)\M'
  loop
    execute format('alter table %s drop constraint %I', r.table_name, r.conname);
  end loop;
end
$$;

-- 2. Role assignments: a workflow grant still needs a requester and an
--    approver on record, but they may be the same person or the grantee.
do $$
declare
  v_name text;
begin
  select c.conname into v_name
  from pg_constraint c
  where c.conrelid = 'app.role_assignments'::regclass and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%grant_channel = ''bootstrap''%';
  if v_name is null then
    raise exception 'ROLE_ASSIGNMENT_CHECK_MISSING: expected the bootstrap/workflow check';
  end if;
  execute format('alter table app.role_assignments drop constraint %I', v_name);
end
$$;
alter table app.role_assignments add constraint role_assignments_workflow_check
  check (grant_channel = 'bootstrap' or (granted_by is not null and approved_by is not null));

-- 3. Trigger functions: the permission checks stay; only the
--    "actor differs from creator" checks are gone. A field job is still
--    verified by the platform, never by a member of the ISP that did it:
--    that is tenant isolation, not self-approval.

CREATE OR REPLACE FUNCTION campaign.enforce_campaign_state()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_mosque_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'INVALID_STATE_TRANSITION: campaigns start as draft' using errcode = '55000';
    end if;
    if new.public_progress_count <> 0 then
      raise exception 'VALIDATION_ERROR: progress is derived, not supplied' using errcode = '22023';
    end if;
    return new;
  end if;

  -- Targets and ownership are frozen once the campaign leaves editing.
  if old.status not in ('draft', 'changes_required')
     and (new.mosque_id, new.target_interest_count, new.slug)
         is distinct from (old.mosque_id, old.target_interest_count, old.slug) then
    raise exception 'IMMUTABLE_FIELDS: mosque, target and slug are locked after review submission'
      using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if not campaign.allowed_transition(old.status, new.status) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  case new.status
    when 'under_review' then
      select m.verification_status into v_mosque_status
      from mosque.mosques m where m.id = new.mosque_id;
      if v_mosque_status <> 'verified' then
        raise exception 'MOSQUE_NOT_VERIFIED' using errcode = '55000';
      end if;
      new.submitted_at := now();
    when 'approved' then
      new.approved_by := app.current_profile_id();
      new.approved_at := now();
      if new.approved_by is null then
        raise exception 'FORBIDDEN' using errcode = '42501';
      end if;
    when 'published' then
      if new.collection_deadline is not null and new.collection_deadline <= now() then
        raise exception 'VALIDATION_ERROR: collection deadline must be in the future' using errcode = '22023';
      end if;
      new.published_at := now();
    when 'target_reached' then
      if new.public_progress_count < new.target_interest_count then
        raise exception 'TARGET_NOT_REACHED' using errcode = '55000';
      end if;
      new.target_reached_at := coalesce(new.target_reached_at, now());
    when 'cancelled', 'rejected', 'expired' then
      new.closed_at := now();
    else
      null;
  end case;

  return new;
end
$function$;

CREATE OR REPLACE FUNCTION dispatch.enforce_assignment_state()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_partner partner.isp_partners%rowtype;
  v_campaign_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'INVALID_STATE_TRANSITION: assignments start as draft' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.campaign_id, new.isp_partner_id, new.assignment_type, new.allocation_mode, new.purpose_code, new.assigned_by)
     is distinct from
     (old.campaign_id, old.isp_partner_id, old.assignment_type, old.allocation_mode, old.purpose_code, old.assigned_by) then
    raise exception 'IMMUTABLE_FIELDS: revoke and create a new assignment instead' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('draft', 'approved'), ('draft', 'revoked'),
       ('approved', 'active'), ('approved', 'revoked'),
       ('active', 'paused'), ('active', 'completed'), ('active', 'revoked'), ('active', 'expired'),
       ('paused', 'active'), ('paused', 'revoked'), ('paused', 'expired')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  if new.status = 'approved' then
    new.approved_by := app.current_profile_id();
    if new.approved_by is null then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
  end if;

  if new.status = 'active' then
    select * into v_partner from partner.isp_partners where id = new.isp_partner_id;
    if v_partner.application_status <> 'approved' or v_partner.operational_status <> 'active' then
      raise exception 'PARTNER_NOT_ELIGIBLE' using errcode = '55000';
    end if;
    select status into v_campaign_status from campaign.campaigns where id = new.campaign_id;
    if v_campaign_status not in ('target_reached', 'isp_validation', 'customer_confirmation', 'installation',
                                 'activation_pending', 'active', 'renewal_review', 'renewed') then
      raise exception 'CAMPAIGN_NOT_READY_FOR_ALLOCATION' using errcode = '55000';
    end if;
    if new.access_expires_at <= now() then
      raise exception 'JOB_ASSIGNMENT_EXPIRED' using errcode = '55000';
    end if;
    new.activated_at := coalesce(new.activated_at, now());
  end if;

  if new.status in ('completed', 'revoked', 'expired') then
    new.ended_at := now();
    new.end_reason_code := coalesce(new.end_reason_code,
                                    left(nullif(current_setting('app.reason_code', true), ''), 64),
                                    upper(new.status));
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION sponsor.guard_sponsor()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION sponsor.guard_sponsorship()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION sponsor.guard_allocation()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION sponsor.accept_application(p_application uuid, p_note text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION ads.guard_advertiser()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
    end if;
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION ads.guard_campaign()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION finance.prepare_adjustment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION finance.prepare_settlement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION service.enforce_service_state()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_assignment dispatch.isp_assignments%rowtype;
  v_package    partner.isp_packages%rowtype;
  v_partner    partner.isp_partners%rowtype;
  v_job        dispatch.service_jobs%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into v_assignment from dispatch.isp_assignments where id = new.assignment_id;
    if v_assignment.campaign_id <> new.campaign_id or v_assignment.isp_partner_id <> new.isp_partner_id
       or v_assignment.assignment_type <> 'mosque_service' then
      raise exception 'VALIDATION_ERROR: assignment does not match campaign/provider/type' using errcode = '22023';
    end if;
    if not exists (select 1 from campaign.campaigns c where c.id = new.campaign_id and c.mosque_id = new.mosque_id) then
      raise exception 'VALIDATION_ERROR: campaign does not belong to mosque' using errcode = '22023';
    end if;
    select * into v_package from partner.isp_packages where id = new.package_id;
    if v_package.isp_partner_id <> new.isp_partner_id or not v_package.verified_by_platform then
      raise exception 'VALIDATION_ERROR: package must be a verified package of the provider' using errcode = '22023';
    end if;
    -- Snapshot is taken by the database, not supplied by the client.
    new.package_snapshot := jsonb_build_object(
      'package_id', v_package.id, 'package_code', v_package.package_code, 'name', v_package.name,
      'download_speed_mbps', v_package.download_speed_mbps, 'upload_speed_mbps', v_package.upload_speed_mbps,
      'monthly_price', v_package.monthly_price, 'installation_fee', v_package.installation_fee,
      'currency', v_package.currency, 'contract_term_months', v_package.contract_term_months,
      'snapshot_at', now());
    if new.service_status <> 'pending_funding' then
      raise exception 'INVALID_STATE_TRANSITION: services start as pending_funding' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.mosque_id, new.campaign_id, new.isp_partner_id, new.assignment_id, new.package_id, new.package_snapshot)
     is distinct from
     (old.mosque_id, old.campaign_id, old.isp_partner_id, old.assignment_id, old.package_id, old.package_snapshot) then
    raise exception 'IMMUTABLE_FIELDS: service identity and package snapshot cannot change' using errcode = '42501';
  end if;
  if old.activated_at is not null
     and (new.activated_at, new.service_start_at, new.verified_at, new.verified_by, new.activated_by)
         is distinct from
         (old.activated_at, old.service_start_at, old.verified_at, old.verified_by, old.activated_by) then
    raise exception 'IMMUTABLE_FIELDS: activation record cannot change' using errcode = '42501';
  end if;

  if new.service_status is not distinct from old.service_status then
    return new;
  end if;

  if (old.service_status, new.service_status) not in (
       ('pending_funding', 'contracted'), ('contracted', 'scheduled'), ('scheduled', 'installed'),
       ('installed', 'activation_pending'), ('activation_pending', 'active'), ('activation_pending', 'installed'),
       ('active', 'renewal_due'), ('active', 'suspended'), ('active', 'expired'),
       ('renewal_due', 'renewed'), ('renewal_due', 'suspended'), ('renewal_due', 'expired'),
       ('renewed', 'renewal_due'), ('renewed', 'suspended'), ('renewed', 'expired'),
       ('suspended', 'active'), ('suspended', 'expired')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.service_status, new.service_status using errcode = '55000';
  end if;

  case new.service_status
    when 'contracted' then
      if new.contract_reference is null and new.sponsorship_allocation_id is null then
        raise exception 'AGREEMENT_OR_FUNDING_REQUIRED' using errcode = '55000';
      end if;
    when 'installed' then
      if old.service_status = 'scheduled' then
        new.installed_at := coalesce(new.installed_at, now());
      end if;
    when 'activation_pending' then
      -- Independent verification of a verified installation job with
      -- approved evidence (RBAC §8.7: completion != verification).
      select * into v_job from dispatch.service_jobs where id = new.installation_job_id;
      if v_job.id is null or v_job.assignment_id <> new.assignment_id or v_job.job_type <> 'mosque_installation'
         or v_job.status <> 'verified' then
        raise exception 'INSTALLATION_NOT_VERIFIED' using errcode = '55000';
      end if;
      if not exists (select 1 from dispatch.job_evidence e where e.job_id = v_job.id and e.review_status = 'approved') then
        raise exception 'EVIDENCE_REQUIRED' using errcode = '55000';
      end if;
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
      if new.verified_by is null or exists (
           select 1 from partner.isp_partners p where p.id = new.isp_partner_id and app.is_org_member(p.organization_id)) then
        raise exception 'INDEPENDENT_VERIFICATION_REQUIRED' using errcode = '42501';
      end if;
    when 'active' then
      if old.service_status = 'activation_pending' then
        select * into v_partner from partner.isp_partners where id = new.isp_partner_id;
        if v_partner.application_status <> 'approved' or v_partner.operational_status <> 'active' then
          raise exception 'PARTNER_NOT_ELIGIBLE' using errcode = '55000';
        end if;
        if new.contract_reference is null and new.sponsorship_allocation_id is null then
          raise exception 'AGREEMENT_OR_FUNDING_REQUIRED' using errcode = '55000';
        end if;
        new.activated_by := app.current_profile_id();
        if new.activated_by is null then
          raise exception 'FORBIDDEN' using errcode = '42501';
        end if;
        new.activated_at := now();
        new.service_start_at := new.activated_at;
        new.service_end_at := service.benefit_end(new.activated_at, new.benefit_term_months);
      end if;
      new.suspended_at := null;
    when 'renewed' then
      if new.service_end_at is null or new.service_end_at <= old.service_end_at then
        raise exception 'VALIDATION_ERROR: renewal must extend service_end_at' using errcode = '22023';
      end if;
    when 'suspended' then
      new.suspended_at := now();
    else null;
  end case;
  new.status_reason_code := left(nullif(current_setting('app.reason_code', true), ''), 64);
  return new;
end
$function$;

-- 4. Nothing of the old rule may remain.
do $$
begin
  if exists (
    select 1 from pg_constraint c join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'c'
      and n.nspname in ('app', 'mosque', 'campaign', 'partner', 'dispatch', 'service',
                        'sponsor', 'ads', 'finance')
      and pg_get_constraintdef(c.oid)
          ~ '\m\w+_by (<>|IS DISTINCT FROM) (\w+_by|applicant_profile_id|profile_id)\M'
  ) then
    raise exception 'SELF_APPROVAL_CHECK_REMAINS';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not in ('pg_catalog', 'information_schema')
      and (p.prosrc like '%SELF_APPROVAL_FORBIDDEN%' or p.prosrc like '%activator must differ%')
  ) then
    raise exception 'SELF_APPROVAL_FUNCTION_REMAINS';
  end if;
end
$$;
