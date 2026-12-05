-- Structured ISP capacity, SLA evidence and campaign conflict-of-interest governance.
-- Additive only: existing partner/coverage/package/contract records are preserved.

insert into app.permissions (key, description) values
  ('isp_capacity.manage_own', 'Submit and maintain own ISP installation capacity evidence'),
  ('isp_capacity.verify', 'Verify ISP installation capacity evidence'),
  ('isp_sla.manage_own', 'Submit own ISP SLA performance evidence'),
  ('isp_sla.verify', 'Verify ISP SLA performance evidence'),
  ('isp_conflict.disclose_own', 'Disclose conflicts of interest for own ISP organization'),
  ('isp_conflict.review', 'Review ISP campaign conflict-of-interest disclosures')
on conflict (key) do nothing;

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
  from (values
    ('isp_admin', 'isp_capacity.manage_own'),
    ('isp_admin', 'isp_sla.manage_own'),
    ('isp_admin', 'isp_conflict.disclose_own'),
    ('partner_operator', 'isp_capacity.verify'),
    ('partner_operator', 'isp_sla.verify'),
    ('partner_operator', 'isp_conflict.review')
  ) as grants(role_key, permission_key)
  join app.roles r on r.key = grants.role_key
  join app.permissions p on p.key = grants.permission_key
on conflict do nothing;

create table partner.isp_capacity_records (
  id                              uuid primary key default gen_random_uuid(),
  isp_partner_id                  uuid not null references partner.isp_partners(id) on delete restrict,
  coverage_zone_id                uuid not null references partner.isp_coverage_zones(id) on delete restrict,
  period_start                    date not null,
  period_end                      date not null,
  max_concurrent_installations    integer not null check (max_concurrent_installations between 1 and 10000),
  committed_installations         integer not null default 0 check (committed_installations >= 0),
  available_installations         integer generated always as
                                    (max_concurrent_installations - committed_installations) stored,
  average_installation_lead_days  integer not null check (average_installation_lead_days between 0 and 365),
  evidence_document_id            uuid references partner.isp_partner_documents(id) on delete restrict,
  status                          text not null default 'proposed'
                                    check (status in ('proposed', 'verified', 'rejected', 'expired')),
  verified_by                     uuid references app.profiles(id),
  verified_at                     timestamptz,
  created_by                      uuid references app.profiles(id),
  updated_by                      uuid references app.profiles(id),
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now(),
  check (period_end >= period_start),
  check (committed_installations <= max_concurrent_installations),
  check ((status = 'verified') = (verified_by is not null and verified_at is not null)),
  check (verified_by is null or verified_by is distinct from created_by),
  unique (isp_partner_id, coverage_zone_id, period_start, period_end)
);
select app.make_mutable('partner.isp_capacity_records');
create index isp_capacity_eligibility_idx
  on partner.isp_capacity_records (isp_partner_id, coverage_zone_id, status, period_end);

alter table partner.isp_contracts
  add column minimum_uptime_percentage numeric(5,2)
    check (minimum_uptime_percentage is null or minimum_uptime_percentage between 0 and 100),
  add column max_response_time_p95_minutes integer
    check (max_response_time_p95_minutes is null or max_response_time_p95_minutes >= 0),
  add column max_restoration_time_p95_minutes integer
    check (max_restoration_time_p95_minutes is null or max_restoration_time_p95_minutes >= 0),
  add column minimum_jobs_within_sla_percentage numeric(5,2)
    check (minimum_jobs_within_sla_percentage is null or minimum_jobs_within_sla_percentage between 0 and 100);

create table partner.isp_sla_metrics (
  id                              uuid primary key default gen_random_uuid(),
  isp_partner_id                  uuid not null references partner.isp_partners(id) on delete restrict,
  contract_id                     uuid not null references partner.isp_contracts(id) on delete restrict,
  period_start                    date not null,
  period_end                      date not null,
  valid_until                     date not null,
  uptime_percentage               numeric(5,2) not null check (uptime_percentage between 0 and 100),
  response_time_p95_minutes       integer not null check (response_time_p95_minutes >= 0),
  restoration_time_p95_minutes    integer not null check (restoration_time_p95_minutes >= 0),
  jobs_total                      integer not null check (jobs_total >= 0),
  jobs_within_sla                 integer not null check (jobs_within_sla between 0 and jobs_total),
  evidence_document_id            uuid references partner.isp_partner_documents(id) on delete restrict,
  status                          text not null default 'proposed'
                                    check (status in ('proposed', 'verified', 'rejected', 'expired')),
  verified_by                     uuid references app.profiles(id),
  verified_at                     timestamptz,
  created_by                      uuid references app.profiles(id),
  updated_by                      uuid references app.profiles(id),
  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now(),
  check (period_end >= period_start),
  check (valid_until >= period_end),
  check ((status = 'verified') = (verified_by is not null and verified_at is not null)),
  check (verified_by is null or verified_by is distinct from created_by),
  unique (isp_partner_id, contract_id, period_start, period_end)
);
select app.make_mutable('partner.isp_sla_metrics');
create index isp_sla_eligibility_idx
  on partner.isp_sla_metrics (isp_partner_id, contract_id, status, period_end desc);

create table partner.isp_conflict_disclosures (
  id                          uuid primary key default gen_random_uuid(),
  isp_partner_id              uuid not null references partner.isp_partners(id) on delete restrict,
  campaign_id                 uuid not null references campaign.campaigns(id) on delete restrict,
  conflict_types              text[] not null check (cardinality(conflict_types) > 0
    and conflict_types <@ array['ownership', 'family', 'financial', 'employment', 'political_exposure', 'other']::text[]),
  related_party_reference     text check (related_party_reference is null or char_length(related_party_reference) <= 200),
  disclosure_note             text not null check (char_length(disclosure_note) between 10 and 2000),
  evidence_document_id        uuid references partner.isp_partner_documents(id) on delete restrict,
  status                      text not null default 'pending'
                                check (status in ('pending', 'cleared', 'conflict_found', 'recused')),
  disclosed_by                uuid not null references app.profiles(id),
  reviewed_by                 uuid references app.profiles(id),
  reviewed_at                 timestamptz,
  valid_until                 date,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  check ((status = 'pending') = (reviewed_by is null and reviewed_at is null)),
  check (reviewed_by is null or reviewed_by <> disclosed_by),
  unique (isp_partner_id, campaign_id)
);
select app.make_mutable('partner.isp_conflict_disclosures');
create index isp_conflict_campaign_idx
  on partner.isp_conflict_disclosures (campaign_id, status, valid_until);

alter table partner.isp_capacity_records enable row level security;
alter table partner.isp_sla_metrics enable row level security;
alter table partner.isp_conflict_disclosures enable row level security;

create policy isp_documents_select_registry_evidence
  on partner.isp_partner_documents for select to api_runtime
  using (app.has_permission('isp_partner.read'));

grant select on partner.isp_capacity_records to api_runtime;
grant insert (isp_partner_id, coverage_zone_id, period_start, period_end,
              max_concurrent_installations, average_installation_lead_days,
              evidence_document_id, status, created_by)
  on partner.isp_capacity_records to api_runtime;
grant update (max_concurrent_installations, average_installation_lead_days,
              evidence_document_id, period_start, period_end)
  on partner.isp_capacity_records to api_runtime;
grant update (status, verified_by, verified_at)
  on partner.isp_capacity_records to api_runtime;
create policy isp_capacity_select on partner.isp_capacity_records for select to api_runtime
  using (isp_partner_id in (select partner.actor_partner_ids()) or app.has_permission('isp_partner.read'));
create policy isp_capacity_insert on partner.isp_capacity_records for insert to api_runtime
  with check (status = 'proposed' and exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
      and app.has_org_permission(p.organization_id, 'isp_capacity.manage_own')
  ));
create policy isp_capacity_update on partner.isp_capacity_records for update to api_runtime
  using (app.has_permission('isp_capacity.verify') or exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
      and app.has_org_permission(p.organization_id, 'isp_capacity.manage_own')
  ))
  with check (
    (status = 'proposed' and exists (
      select 1 from partner.isp_partners p where p.id = isp_partner_id
        and app.has_org_permission(p.organization_id, 'isp_capacity.manage_own')
    ))
    or (app.has_permission('isp_capacity.verify')
        and verified_by = app.current_profile_id())
  );

grant select on partner.isp_sla_metrics to api_runtime;
grant insert (isp_partner_id, contract_id, period_start, period_end, valid_until,
              uptime_percentage, response_time_p95_minutes, restoration_time_p95_minutes,
              jobs_total, jobs_within_sla, evidence_document_id, status, created_by)
  on partner.isp_sla_metrics to api_runtime;
grant update (uptime_percentage, response_time_p95_minutes, restoration_time_p95_minutes,
              jobs_total, jobs_within_sla, evidence_document_id, period_start, period_end)
  on partner.isp_sla_metrics to api_runtime;
grant update (status, verified_by, verified_at)
  on partner.isp_sla_metrics to api_runtime;
create policy isp_sla_select on partner.isp_sla_metrics for select to api_runtime
  using (isp_partner_id in (select partner.actor_partner_ids()) or app.has_permission('isp_partner.read'));
create policy isp_sla_insert on partner.isp_sla_metrics for insert to api_runtime
  with check (status = 'proposed' and exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
      and app.has_org_permission(p.organization_id, 'isp_sla.manage_own')
  ));
create policy isp_sla_update on partner.isp_sla_metrics for update to api_runtime
  using (app.has_permission('isp_sla.verify') or exists (
    select 1 from partner.isp_partners p where p.id = isp_partner_id
      and app.has_org_permission(p.organization_id, 'isp_sla.manage_own')
  ))
  with check (
    (status = 'proposed' and exists (
      select 1 from partner.isp_partners p where p.id = isp_partner_id
        and app.has_org_permission(p.organization_id, 'isp_sla.manage_own')
    ))
    or (app.has_permission('isp_sla.verify')
        and verified_by = app.current_profile_id())
  );

grant select on partner.isp_conflict_disclosures to api_runtime;
grant insert (isp_partner_id, campaign_id, conflict_types, related_party_reference,
              disclosure_note, evidence_document_id, status, disclosed_by)
  on partner.isp_conflict_disclosures to api_runtime;
grant update (status, reviewed_by, reviewed_at, valid_until)
  on partner.isp_conflict_disclosures to api_runtime;
create policy isp_conflict_select on partner.isp_conflict_disclosures for select to api_runtime
  using (isp_partner_id in (select partner.actor_partner_ids())
         or app.has_permission('isp_conflict.review')
         or app.has_permission('job.assignment.create'));
create policy isp_conflict_insert on partner.isp_conflict_disclosures for insert to api_runtime
  with check (status = 'pending' and disclosed_by = app.current_profile_id()
    and exists (
      select 1 from partner.isp_partners p where p.id = isp_partner_id
        and app.has_org_permission(p.organization_id, 'isp_conflict.disclose_own')
    ));
create policy isp_conflict_update on partner.isp_conflict_disclosures for update to api_runtime
  using (app.has_permission('isp_conflict.review'))
  with check (app.has_permission('isp_conflict.review')
              and reviewed_by = app.current_profile_id());



create or replace function partner.guard_conflict_disclosure()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status <> 'pending' then
      raise exception 'INVALID_STATE_TRANSITION: disclosure already reviewed' using errcode = '55000';
    end if;
    if (new.isp_partner_id, new.campaign_id, new.conflict_types, new.related_party_reference,
        new.disclosure_note, new.evidence_document_id, new.disclosed_by, new.created_at)
       is distinct from
       (old.isp_partner_id, old.campaign_id, old.conflict_types, old.related_party_reference,
        old.disclosure_note, old.evidence_document_id, old.disclosed_by, old.created_at) then
      raise exception 'IMMUTABLE_FIELDS: conflict disclosure content cannot change' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger guard_conflict_disclosure
  before update on partner.isp_conflict_disclosures
  for each row execute function partner.guard_conflict_disclosure();


-- Return only an aggregate capacity counter to allocation operators; do not
-- grant them row-level visibility into ISP execution jobs.
create or replace function dispatch.count_active_mosque_installation_jobs(p_partner uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('job.assignment.create') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return (
    select count(*)::integer
      from dispatch.service_jobs j
     where j.isp_partner_id = p_partner
       and j.job_type = 'mosque_installation'
       and j.status in ('assigned', 'accepted', 'scheduled', 'in_progress',
                        'completion_submitted', 'returned')
       and j.access_expires_at > now()
  );
end
$$;
revoke all on function dispatch.count_active_mosque_installation_jobs(uuid) from public;
grant execute on function dispatch.count_active_mosque_installation_jobs(uuid) to api_runtime;
