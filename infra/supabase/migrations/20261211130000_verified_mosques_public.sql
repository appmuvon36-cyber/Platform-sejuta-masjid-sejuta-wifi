-- Verified mosques are public (owner decision 2026-12-11).
-- public_visibility defaulted to false and nothing set it on verification, so
-- a verified mosque, and every campaign it published, stayed out of the public
-- catalogue, the public figures and the Super Admin home figures until the
-- mosque's own managers switched "Tampil di Direktori Publik" on. Verification
-- now makes the mosque public; its managers (or the platform) can still hide
-- it afterwards. Verified mosques that are still hidden are made public once,
-- each change written to the append-only audit log.

-- 1. Verification lists the mosque publicly.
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
      -- A verified mosque is listed publicly (owner decision 2026-12-11);
      -- its managers can still hide it from the directory afterwards.
      new.public_visibility := true;
    end if;
    if new.verification_status in ('rejected', 'suspended') then new.public_visibility := false; end if;
  end if;

  if not app.is_direct_api_statement() then
    return new;
  end if;
  v_platform := app.has_permission('mosque.verify');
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
  if old.verification_status = 'verified' and new.verification_status = 'verified'
     and (new.name, new.slug) is distinct from (old.name, old.slug) and not v_platform then
    raise exception 'FORBIDDEN: verified mosque identity changes need re-verification' using errcode = '42501';
  end if;
  return new;
end
$$;



-- 2. Verified mosques that are still hidden become public, audited first.
insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'mosque.profile.update', 'mosque', m.id, 'success', 'VERIFIED_MOSQUE_PUBLIC',
       jsonb_build_object('public_visibility', true, 'migration', '20261211130000')
  from mosque.mosques m
 where m.verification_status = 'verified' and not m.public_visibility;

update mosque.mosques
   set public_visibility = true
 where verification_status = 'verified' and not public_visibility;

-- 3. Nothing verified may remain hidden.
do $$
begin
  if exists (select 1 from mosque.mosques where verification_status = 'verified' and not public_visibility) then
    raise exception 'VERIFIED_MOSQUE_STILL_HIDDEN';
  end if;
end
$$;
