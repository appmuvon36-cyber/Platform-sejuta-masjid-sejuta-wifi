-- Workflow events become in-app notifications (ADR 0014, completing ADR 0013).
-- Interest, ISP partner, assignment, job, mosque WiFi service, privacy request
-- and consent-withdrawal triggers wrote events to integration.outbox_events
-- that no worker consumes (the platform has no e-mail or WhatsApp provider), so
-- every one of them would stay 'pending' forever. They now notify the people
-- who act on them, in the same transaction, like support, sponsorship, finance,
-- campaigns and mosques already do. The outbox keeps the document malware-scan
-- events, which the worker does consume. Notification bodies carry no
-- household personal data.

-- Whether a profile is an active member of an organization.
create or replace function app.is_org_member(p_org uuid, p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from app.organization_members om
                  where om.organization_id = p_org and om.profile_id = p_profile and om.status = 'active')
$$;
revoke all on function app.is_org_member(uuid, uuid) from public;

-- ---------------------------------------------------------------------------
-- Household interest: the official team follows up every new form.
-- ---------------------------------------------------------------------------
create or replace function household.after_interest_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign campaign.campaigns%rowtype;
  v_count    integer;
  v_mosque   text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into household.interest_status_events (interest_form_id, from_status, to_status, actor_profile_id,
                                                reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, app.current_profile_id(),
          coalesce(new.invalid_reason_code, left(nullif(current_setting('app.reason_code', true), ''), 64)),
          app.current_request_id());

  if tg_op = 'INSERT' then
    select left(c.title, 160), left(m.name, 160) into v_campaign.title, v_mosque
      from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id
     where c.id = new.campaign_id;
    perform app.notify_permission_holders('household_interest.contact', 'system', 'Minat warga baru',
      'Ada pendaftar baru untuk kampanye "' || coalesce(v_campaign.title, '-') || '" (' || coalesce(v_mosque, '-')
        || '). Tindak lanjuti dari Minat Warga.',
      '/admin/minat-warga', 'interest_form', new.id);
  end if;

  if household.is_eligible_status(new.status)
     is distinct from (tg_op = 'UPDATE' and household.is_eligible_status(old.status)) then
    select * into v_campaign from campaign.campaigns where id = new.campaign_id for update;
    select count(*) into v_count from household.interest_forms f
    where f.campaign_id = new.campaign_id and household.is_eligible_status(f.status);

    update campaign.campaigns set public_progress_count = v_count where id = new.campaign_id;

    if v_count >= v_campaign.target_interest_count and v_campaign.status in ('published', 'collecting') then
      update campaign.campaigns set status = 'target_reached' where id = new.campaign_id;
    end if;
  end if;
  return null;
end
$$;

-- ---------------------------------------------------------------------------
-- ISP partner status: the partner hears the platform's decision; the platform
-- hears the partner's own changes (application submitted).
-- ---------------------------------------------------------------------------
create or replace function partner.after_partner_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.application_status is distinct from old.application_status
     or new.operational_status is distinct from old.operational_status then
    if new.application_status in ('suspended', 'terminated') or new.operational_status in ('suspended', 'inactive') then
      update privacy.data_access_grants g
         set status = 'revoked', revoked_at = now(), revoked_by = app.current_profile_id(),
             revoke_reason_code = 'PARTNER_SUSPENDED'
       where g.recipient_organization_id = new.organization_id and g.status = 'active';
    end if;
    if app.is_org_member(new.organization_id, app.current_profile_id()) then
      perform app.notify_permission_holders('isp_partner.review', 'system', 'Pendaftaran ISP diperbarui',
        'ISP ' || coalesce(new.partner_code, 'baru') || ' kini berstatus ' || replace(new.application_status, '_', ' ') || '.',
        '/admin/isp', 'isp_partner', new.id);
    else
      perform app.notify_org_members(new.organization_id, 'system', 'Status kemitraan ISP diperbarui',
        'Status pendaftaran: ' || replace(new.application_status, '_', ' ') || '. Status operasional: '
          || replace(new.operational_status, '_', ' ') || '.',
        '/partner/verification', 'isp_partner', new.id);
    end if;
    perform audit.record('isp_partner.status_change', 'isp_partner', new.id, 'success',
                         left(nullif(current_setting('app.reason_code', true), ''), 64),
                         jsonb_build_object('from', old.application_status, 'to', new.application_status));
  end if;
  return null;
end
$$;

-- ---------------------------------------------------------------------------
-- ISP assignment: the partner hears about new and ended assignments.
-- ---------------------------------------------------------------------------
create or replace function dispatch.after_assignment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  if new.status in ('completed', 'revoked', 'expired') then
    -- Jobs awaiting verification keep their state; access already ends with
    -- the assignment (see dispatch.isp_can_access_job).
    update dispatch.service_jobs
       set status = case when new.status = 'expired' and status in ('assigned', 'accepted', 'scheduled')
                         then 'expired' else 'cancelled' end
     where assignment_id = new.id and dispatch.job_is_open(status) and status <> 'completion_submitted';
  end if;
  select p.organization_id into v_org from partner.isp_partners p where p.id = new.isp_partner_id;
  if new.status = 'active' and old.status = 'approved' then
    perform app.notify_org_members(v_org, 'system', 'Penugasan baru dari Team Official',
      'Masjid baru ditugaskan kepada ISP Anda. Lihat pekerjaannya di menu Pekerjaan.',
      '/partner/jobs', 'isp_assignment', new.id);
  elsif not app.is_org_member(v_org, app.current_profile_id()) then
    perform app.notify_org_members(v_org, 'system', 'Status penugasan diperbarui',
      'Penugasan ISP Anda kini berstatus ' || replace(new.status, '_', ' ') || '.',
      '/partner/jobs', 'isp_assignment', new.id);
  end if;
  perform audit.record('isp_assignment.status_change', 'isp_assignment', new.id, 'success', new.end_reason_code,
                       jsonb_build_object('from', old.status, 'to', new.status));
  return null;
end
$$;

-- ---------------------------------------------------------------------------
-- Service jobs: the partner hears about new jobs and platform decisions; the
-- platform hears when completion evidence is submitted.
-- ---------------------------------------------------------------------------
create or replace function dispatch.after_job_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org    uuid;
  v_mosque text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into dispatch.job_events (job_id, event_type, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, 'status_changed', case when tg_op = 'UPDATE' then old.status end, new.status,
          app.current_profile_id(), new.status_reason_code, app.current_request_id());

  select p.organization_id into v_org from partner.isp_partners p where p.id = new.isp_partner_id;
  select left(m.name, 160) into v_mosque from mosque.mosques m where m.id = new.mosque_id;
  if tg_op = 'INSERT' then
    perform app.notify_org_members(v_org, 'system', 'Pekerjaan baru',
      'Pekerjaan ' || replace(new.job_type, '_', ' ') || ' untuk ' || coalesce(v_mosque, 'masjid')
        || ' menunggu ISP Anda.',
      '/partner/jobs', 'service_job', new.id);
  elsif new.status = 'completion_submitted' then
    perform app.notify_permission_holders('job.evidence.review', 'system', 'Bukti pekerjaan menunggu pemeriksaan',
      'Pekerjaan ' || replace(new.job_type, '_', ' ') || ' untuk ' || coalesce(v_mosque, 'masjid')
        || ' sudah dilaporkan selesai oleh ISP.',
      '/admin/operations', 'service_job', new.id);
  elsif not app.is_org_member(v_org, app.current_profile_id()) then
    perform app.notify_org_members(v_org, 'system', 'Status pekerjaan diperbarui',
      'Pekerjaan ' || replace(new.job_type, '_', ' ') || ' untuk ' || coalesce(v_mosque, 'masjid')
        || ' kini berstatus ' || replace(new.status, '_', ' ') || '.',
      '/partner/jobs', 'service_job', new.id);
  end if;
  return null;
end
$$;

-- ---------------------------------------------------------------------------
-- Mosque WiFi service: the mosque hears every status; the platform hears
-- what it must act on (activation, renewal).
-- ---------------------------------------------------------------------------
create or replace function service.after_service_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org    uuid;
  v_mosque text;
begin
  if tg_op = 'UPDATE' and new.service_status is not distinct from old.service_status then
    return null;
  end if;
  insert into service.service_events (service_id, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.service_status end, new.service_status,
          app.current_profile_id(), new.status_reason_code, app.current_request_id());

  select m.organization_id, left(m.name, 160) into v_org, v_mosque from mosque.mosques m where m.id = new.mosque_id;
  if new.service_status = 'active' and tg_op = 'UPDATE' and old.service_status = 'activation_pending' then
    update campaign.campaigns set status = 'active' where id = new.campaign_id and status = 'activation_pending';
    perform app.notify_org_members(v_org, 'system', 'WiFi masjid sudah aktif',
      'Layanan Free WiFi ' || v_mosque || ' sudah aktif' ||
        coalesce(' sampai ' || to_char(new.service_end_at at time zone 'Asia/Jakarta', 'DD-MM-YYYY'), '') || '.',
      '/mosque/services', 'mosque_wifi_service', new.id);
  elsif new.service_status = 'activation_pending' then
    update campaign.campaigns set status = 'activation_pending' where id = new.campaign_id and status = 'installation';
    perform app.notify_org_members(v_org, 'system', 'Pemasangan WiFi terverifikasi',
      'Pemasangan WiFi ' || v_mosque || ' sudah diperiksa dan tinggal diaktifkan.',
      '/mosque/services', 'mosque_wifi_service', new.id);
    perform app.notify_permission_holders('service.activate', 'system', 'Layanan WiFi menunggu aktivasi',
      'Pemasangan WiFi ' || v_mosque || ' sudah terverifikasi dan menunggu aktivasi.',
      '/admin/operations', 'mosque_wifi_service', new.id);
  elsif new.service_status = 'renewal_due' then
    perform app.notify_org_members(v_org, 'system', 'Layanan WiFi segera berakhir',
      'Masa layanan Free WiFi ' || v_mosque || ' segera berakhir' ||
        coalesce(' pada ' || to_char(new.service_end_at at time zone 'Asia/Jakarta', 'DD-MM-YYYY'), '')
        || '. Team Official akan menghubungi Anda untuk perpanjangan.',
      '/mosque/services', 'mosque_wifi_service', new.id);
    perform app.notify_permission_holders('service.manage', 'system', 'Layanan WiFi perlu diperpanjang',
      'Masa layanan Free WiFi ' || v_mosque || ' segera berakhir.',
      '/admin/operations', 'mosque_wifi_service', new.id);
  else
    perform app.notify_org_members(v_org, 'system', 'Status layanan WiFi diperbarui',
      'Layanan WiFi ' || v_mosque || ' kini berstatus ' || replace(new.service_status, '_', ' ') || '.',
      '/mosque/services', 'mosque_wifi_service', new.id);
  end if;
  perform audit.record('mosque_wifi.status_change', 'mosque_wifi_service', new.id, 'success', new.status_reason_code,
                       jsonb_build_object('to', new.service_status));
  return null;
end
$$;

-- ---------------------------------------------------------------------------
-- Privacy: new data subject requests reach the privacy officers (72-hour
-- deadline); an account holder hears about their own request; a withdrawn
-- consent tells the team to stop the related processing.
-- ---------------------------------------------------------------------------
create or replace function privacy.after_dsr_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.notify_permission_holders('privacy.request.resolve', 'system', 'Permintaan privasi baru',
    'Permintaan ' || replace(new.request_type, '_', ' ') || ' diterima dan wajib diselesaikan sebelum '
      || to_char(new.due_at at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB.',
    null, 'data_subject_request', new.id);
  return null;
end
$$;

create or replace function privacy.after_dsr_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform audit.record('privacy.request.status_change', 'data_subject_request', new.id, 'success',
                         new.resolution_code, jsonb_build_object('from', old.status, 'to', new.status));
    if new.requestor_profile_id is not null and new.requestor_profile_id is distinct from app.current_profile_id() then
      perform app.notify_profile(new.requestor_profile_id, 'account', 'Status permintaan privasi',
        'Permintaan ' || replace(new.request_type, '_', ' ') || ' Anda kini berstatus '
          || replace(new.status, '_', ' ') || '.',
        null, 'data_subject_request', new.id);
    end if;
  end if;
  return null;
end
$$;

create or replace function privacy.check_consent_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'APPEND_ONLY: consent evidence cannot be deleted' using errcode = '42501';
  end if;
  if not (old.consent_status = 'granted' and new.consent_status = 'withdrawn'
          and (to_jsonb(new) - 'consent_status' - 'withdrawn_at')
              = (to_jsonb(old) - 'consent_status' - 'withdrawn_at')) then
    raise exception 'IMMUTABLE_CONSENT: only granted -> withdrawn is allowed' using errcode = '42501';
  end if;
  return new;
end
$$;

create or replace function privacy.notify_consent_withdrawn()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purpose text;
begin
  select left(p.name, 160) into v_purpose from privacy.processing_purposes p where p.id = new.purpose_id;
  perform app.notify_permission_holders('household_interest.contact', 'system', 'Persetujuan warga ditarik',
    'Seorang warga menarik persetujuan "' || coalesce(v_purpose, '-')
      || '". Hentikan pemrosesan untuk tujuan tersebut.',
    '/admin/minat-warga', 'consent_record', new.id);
  return null;
end
$$;
create trigger notify_consent_withdrawn after update of consent_status on privacy.consent_records
  for each row when (new.consent_status = 'withdrawn' and old.consent_status = 'granted')
  execute function privacy.notify_consent_withdrawn();

-- ---------------------------------------------------------------------------
-- Events these triggers already left in the outbox have no consumer: close
-- them as dead letters (audited) so the outbox shows only real work.
-- ---------------------------------------------------------------------------
insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'integration.outbox.settle', 'outbox_event', e.id, 'failure', 'NO_CONSUMER',
       jsonb_build_object('event_type', e.event_type, 'aggregate_id', e.aggregate_id,
                          'migration', '20261212020000')
  from integration.outbox_events e
 where e.event_type not like '%.scan_requested' and e.status in ('pending', 'failed', 'processing');

update integration.outbox_events
   set status = 'dead_letter', locked_until = null, locked_by = null, last_error_code = 'NO_CONSUMER'
 where event_type not like '%.scan_requested' and status in ('pending', 'failed', 'processing');

do $$
begin
  if exists (select 1 from pg_proc p
              where p.prosrc like '%integration.enqueue%'
                and p.oid not in ('mosque.request_document_scan()'::regprocedure)
                and p.proname <> 'enqueue') then
    raise exception 'UNCONSUMED_OUTBOX_PRODUCER_REMAINS';
  end if;
end
$$;
