-- 0021_households_platform_only
-- Household data stays with the official platform team. ISPs and other
-- vendors receive no household data: no leads, no household jobs, no data
-- access grants on households or interests, no household RLS path.
-- Source: product owner decision (Farhan, 2026-12-05: "tidak ada data yang
--         langsung ke ISP atau vendor lainnya, semua harus ada di Super admin
--         official platform"); ADR 0003. Supersedes the ISP lead-sharing parts
--         of 0009 and the provider-contact purpose of 0016c.
--
-- The platform team contacts households outside the platform (WhatsApp or
-- phone) and records the outcome as the interest status 'contacted'.

-- ---------------------------------------------------------------------------
-- 1. Interest lifecycle: 'referred' (lead handed to an ISP) becomes
--    'contacted' (reached by the platform team).
-- ---------------------------------------------------------------------------
alter table household.interest_forms drop constraint interest_forms_status_check;
alter table household.interest_forms add constraint interest_forms_status_check
  check (status in ('submitted', 'valid', 'invalid', 'withdrawn', 'contacted', 'converted', 'closed'));

create or replace function household.is_eligible_status(p_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_status in ('valid', 'contacted', 'converted')
$$;

create or replace function household.enforce_interest_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'submitted' then
      raise exception 'INVALID_STATE_TRANSITION: interest forms start as submitted' using errcode = '55000';
    end if;
    return new;
  end if;

  if (new.campaign_id, new.household_id, new.deduplication_key, new.public_reference_sha256, new.submitted_at)
     is distinct from
     (old.campaign_id, old.household_id, old.deduplication_key, old.public_reference_sha256, old.submitted_at) then
    raise exception 'IMMUTABLE_FIELDS: submission identity cannot change' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('submitted', 'valid'), ('submitted', 'invalid'), ('submitted', 'withdrawn'),
       ('valid', 'contacted'), ('valid', 'invalid'), ('valid', 'withdrawn'), ('valid', 'closed'),
       ('contacted', 'converted'), ('contacted', 'invalid'), ('contacted', 'withdrawn'), ('contacted', 'closed'),
       ('converted', 'closed')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  case new.status
    when 'valid' then
      new.validated_at := now();
      new.validated_by := app.current_profile_id();
    when 'withdrawn' then new.withdrawn_at := now();
    else null;
  end case;
  return new;
end
$$;

-- Every follow-up status is set by the platform team (household_interest.verify
-- in the campaign region); the household may only withdraw.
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
    when 'valid', 'invalid', 'contacted', 'converted', 'closed' then
      perform app.require_permission(app.has_permission('household_interest.verify', v_region), 'household_interest.verify');
    when 'withdrawn' then
      perform app.require_permission(v_own or app.has_permission('privacy.request.resolve'), 'interest withdrawal');
    else
      raise exception 'FORBIDDEN: status % cannot be set directly', new.status using errcode = '42501';
  end case;
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Household RLS without any ISP path.
-- ---------------------------------------------------------------------------
drop policy households_select on household.households;
create policy households_select on household.households for select to api_runtime
  using (household.is_own_household(id) or app.has_permission('household_interest.read_scoped'));

drop policy household_contacts_select on household.household_contacts;
create policy household_contacts_select on household.household_contacts for select to api_runtime
  using (household.is_own_household(household_id) or app.has_permission('privacy.request.resolve'));

drop policy interest_forms_select on household.interest_forms;
create policy interest_forms_select on household.interest_forms for select to api_runtime
  using (submitted_by_profile_id = app.current_profile_id() or household.is_own_household(household_id)
         or app.has_permission('household_interest.read_scoped')
         or app.has_permission('household_interest.verify', campaign.region_of(campaign_id)));

drop policy addresses_select on app.addresses;
create policy addresses_select on app.addresses for select to api_runtime
  using (
    (subject_type = 'organization' and (
       created_by = app.current_profile_id()
       or exists (select 1 from mosque.mosques m where m.address_id = addresses.id
                  and (m.public_visibility or mosque.can_read(m.id)))))
    or (subject_type = 'household' and exists (
       select 1 from household.households h where h.address_id = addresses.id
       and (household.is_own_household(h.id) or app.has_permission('household_interest.read_scoped')))));

drop function privacy.isp_can_read_household(uuid);

-- Defense in depth: ISP-scoped roles can never hold household or privacy
-- permissions, whatever the catalogue says later.
create or replace function app.check_role_permission_scope()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from app.roles r, app.permissions p
             where r.id = new.role_id and p.id = new.permission_id and r.scope_type = 'isp'
               and (p.key like 'household\_interest.%' or p.key like 'privacy.%')) then
    raise exception 'FORBIDDEN: ISP roles cannot hold household or privacy permissions' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger check_role_permission_scope
  before insert or update on app.role_permissions
  for each row execute function app.check_role_permission_scope();

-- ---------------------------------------------------------------------------
-- 3. Allocation carries mosque work only: no household leads or jobs.
-- ---------------------------------------------------------------------------
alter table dispatch.isp_assignments drop constraint isp_assignments_assignment_type_check;
alter table dispatch.isp_assignments add constraint isp_assignments_assignment_type_check
  check (assignment_type = 'mosque_service');

create or replace function dispatch.enforce_job_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment dispatch.isp_assignments%rowtype;
  v_is_isp     boolean;
begin
  if tg_op = 'INSERT' then
    select * into v_assignment from dispatch.isp_assignments where id = new.assignment_id;
    if v_assignment.status <> 'active' then
      raise exception 'INVALID_STATE_TRANSITION: assignment is %', v_assignment.status using errcode = '55000';
    end if;
    new.isp_partner_id := v_assignment.isp_partner_id;
    new.access_expires_at := least(new.access_expires_at, v_assignment.access_expires_at);
    if new.status <> 'assigned' then
      raise exception 'INVALID_STATE_TRANSITION: jobs start as assigned' using errcode = '55000';
    end if;
    if not exists (
         select 1 from campaign.campaigns c where c.id = v_assignment.campaign_id and c.mosque_id = new.mosque_id) then
      raise exception 'VALIDATION_ERROR: mosque does not own the assignment campaign' using errcode = '22023';
    end if;
    return new;
  end if;

  if (new.assignment_id, new.isp_partner_id, new.job_type, new.mosque_id, new.created_by)
     is distinct from
     (old.assignment_id, old.isp_partner_id, old.job_type, old.mosque_id, old.created_by) then
    raise exception 'IMMUTABLE_FIELDS: job identity cannot change' using errcode = '42501';
  end if;
  if new.access_expires_at > old.access_expires_at and not app.has_permission('job.assignment.create') then
    raise exception 'FORBIDDEN: only allocation operators may extend access' using errcode = '42501';
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  if (old.status, new.status) not in (
       ('assigned', 'accepted'), ('assigned', 'declined'), ('assigned', 'cancelled'), ('assigned', 'expired'),
       ('accepted', 'scheduled'), ('accepted', 'in_progress'), ('accepted', 'cancelled'), ('accepted', 'expired'),
       ('scheduled', 'in_progress'), ('scheduled', 'cancelled'), ('scheduled', 'expired'),
       ('in_progress', 'completion_submitted'), ('in_progress', 'cancelled'),
       ('completion_submitted', 'verified'), ('completion_submitted', 'returned'),
       ('returned', 'in_progress'), ('returned', 'cancelled')) then
    raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
  end if;

  -- An ISP actor may only drive its own execution steps (RBAC §8.6-§8.7).
  v_is_isp := new.isp_partner_id in (select partner.actor_operational_partner_ids())
              and not app.has_permission('job.read_scoped');
  if v_is_isp and new.status not in ('accepted', 'declined', 'scheduled', 'in_progress', 'completion_submitted') then
    raise exception 'FORBIDDEN: ISP cannot set job status %', new.status using errcode = '42501';
  end if;

  case new.status
    when 'scheduled' then
      if new.scheduled_at is null or new.scheduled_at <= now() then
        raise exception 'VALIDATION_ERROR: scheduled_at must be in the future' using errcode = '22023';
      end if;
    when 'completion_submitted' then
      if not exists (select 1 from dispatch.job_evidence e where e.job_id = new.id and e.scan_status = 'clean') then
        raise exception 'EVIDENCE_REQUIRED' using errcode = '55000';
      end if;
      new.completed_at := now();
    when 'verified' then
      new.verified_by := app.current_profile_id();
      new.verified_at := now();
      if new.verified_by is null or exists (
           select 1 from partner.isp_partners p
           where p.id = new.isp_partner_id and app.is_org_member(p.organization_id)) then
        raise exception 'INDEPENDENT_VERIFICATION_REQUIRED' using errcode = '42501';
      end if;
    else null;
  end case;
  new.status_reason_code := left(nullif(current_setting('app.reason_code', true), ''), 64);
  return new;
end
$$;

-- Job history and outbox; jobs no longer issue household data grants.
create or replace function dispatch.after_job_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into dispatch.job_events (job_id, event_type, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, 'status_changed', case when tg_op = 'UPDATE' then old.status end, new.status,
          app.current_profile_id(), new.status_reason_code, app.current_request_id());

  if tg_op = 'INSERT' then
    perform integration.enqueue('service_job', new.id, 'isp.job.created',
                                jsonb_build_object('job_id', new.id, 'isp_partner_id', new.isp_partner_id,
                                                   'job_type', new.job_type));
  else
    perform integration.enqueue('service_job', new.id, 'isp.job.status_changed',
                                jsonb_build_object('job_id', new.id, 'status', new.status));
  end if;
  return null;
end
$$;
drop function dispatch.issue_job_grant(dispatch.service_jobs);

-- Ending an assignment cancels its open jobs (RBAC §8.8).
create or replace function dispatch.after_assignment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
  perform integration.enqueue('isp_assignment', new.id,
                              case when new.status = 'active' and old.status = 'approved' then 'isp.assignment.created'
                                   else 'isp.assignment.status_changed' end,
                              jsonb_build_object('assignment_id', new.id, 'isp_partner_id', new.isp_partner_id,
                                                 'status', new.status));
  perform audit.record('isp_assignment.status_change', 'isp_assignment', new.id, 'success', new.end_reason_code,
                       jsonb_build_object('from', old.status, 'to', new.status));
  return null;
end
$$;

-- Service jobs are mosque installations; the household field allowlist and
-- the lead table go away with the household job types.
alter table dispatch.service_jobs drop constraint service_jobs_assignment_lead_id_fkey;
drop table dispatch.assignment_leads;
drop function dispatch.check_assignment_lead();
drop function dispatch.after_lead_insert();
alter table dispatch.service_jobs drop column assignment_lead_id;
alter table dispatch.service_jobs drop constraint service_jobs_job_type_fkey;
alter table dispatch.service_jobs add constraint service_jobs_job_type_check
  check (job_type = 'mosque_installation');
drop table dispatch.assignment_field_policies;

create or replace function service.enforce_service_state()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
        if new.activated_by is null or new.activated_by = new.verified_by then
          raise exception 'INDEPENDENT_VERIFICATION_REQUIRED: activator must differ from verifier' using errcode = '42501';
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
$$;

-- ---------------------------------------------------------------------------
-- 4. Data access grants cover documents only; no household or interest
--    grants and therefore no consent-backed grants.
-- ---------------------------------------------------------------------------
alter table privacy.data_access_grants drop constraint data_access_grants_resource_type_check;
alter table privacy.data_access_grants add constraint data_access_grants_resource_type_check
  check (resource_type in ('mosque_document', 'isp_document'));
drop trigger after_consent_withdrawn on privacy.consent_records;
drop function privacy.after_consent_withdrawn();
alter table privacy.data_access_grants drop column consent_record_id;

-- ---------------------------------------------------------------------------
-- 5. Privacy notice 2.0: no sharing with ISPs or vendors. The provider
--    contact purpose and notice 1.0 are retired (kept for consent history).
-- ---------------------------------------------------------------------------
update privacy.processing_purposes
   set active = false, required_for_interest = false
 where purpose_code = 'provider_contact_if_assigned';

update privacy.consent_notices set retired_at = clock_timestamp()
 where notice_code = 'household_interest_privacy' and version = '1.0' and locale = 'id-ID' and retired_at is null;

with notice(body) as (
  select $notice$KEBIJAKAN PRIVASI PENDAFTARAN MINAT WIFI WARGA
Program Sejuta Masjid, Sejuta WiFi - Versi 2.0

1. Siapa kami
Pengelola Platform Sejuta Masjid, Sejuta WiFi ("Platform") adalah pengendali data pribadi untuk pendaftaran minat ini, sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).

2. Data yang kami kumpulkan
- Nama lengkap.
- Nomor telepon (hanya angka). Kami tidak mengirim kode OTP dan tidak memverifikasi nomor secara otomatis, jadi pastikan nomor yang Anda isi benar dan milik Anda atau Anda berwenang memakainya.
- Alamat: provinsi, kabupaten/kota, kecamatan, desa/kelurahan (kode wilayah resmi Kemendagri), kode pos, dan detail alamat.
- Titik lokasi rumah yang Anda tandai di peta Google Maps.
- Kebutuhan koneksi, kanal kontak pilihan, serta preferensi paket atau ISP bila Anda memilihnya.
- Catatan persetujuan Anda: versi kebijakan, waktu, dan kanal pengisian.
Kami tidak meminta KTP, kartu keluarga, agama, suku, atau data sensitif lainnya.

3. Untuk apa data Anda dipakai
a. Administrasi program (wajib). Mencatat minat Anda pada kampanye masjid, memeriksa duplikasi dan kelayakan wilayah, menghitung progres kampanye secara agregat tanpa menampilkan identitas Anda, dan menindaklanjuti pendaftaran Anda.
b. Kabar program (opsional). Informasi kampanye dan program Sejuta Masjid, Sejuta WiFi lainnya. Anda boleh tidak menyetujuinya; pilihan ini tidak memengaruhi pendaftaran Anda.

4. Siapa yang menghubungi Anda
Pendaftaran minat tidak melibatkan transaksi atau pembayaran di Platform. Tim resmi Platform akan menghubungi Anda melalui WhatsApp atau telepon, sesuai kanal kontak pilihan Anda, untuk menindaklanjuti pendaftaran. Kami tidak akan pernah meminta kata sandi, kode OTP, atau pembayaran melalui Platform.

5. Siapa yang dapat melihat data Anda
- Hanya tim resmi Platform yang berwenang sesuai perannya; setiap akses dicatat.
- Pengurus masjid hanya melihat jumlah pendaftar, bukan data pribadi Anda.
- Data pribadi Anda tidak dibagikan kepada ISP, vendor, atau pihak lain. Bila di kemudian hari diperlukan keterlibatan pihak lain, kami akan meminta persetujuan Anda terlebih dahulu secara terpisah.
Kami tidak menjual data pribadi Anda.

6. Titik lokasi Google Maps
Titik lokasi dipakai untuk memastikan kelayakan wilayah dan jangkauan program. Titik lokasi dan detail alamat disimpan terenkripsi dan hanya dapat dibuka oleh tim resmi Platform yang berwenang. Peta disediakan oleh Google; penggunaan peta juga tunduk pada kebijakan privasi Google.

7. Keamanan
Data dikirim melalui koneksi terenkripsi. Nama, nomor telepon, detail alamat, dan titik lokasi disimpan terenkripsi. Akses dibatasi berdasarkan peran dan dicatat dalam log audit.

8. Lama penyimpanan
Data pendaftaran disimpan selama kampanye berjalan dan paling lama 24 bulan setelah kampanye ditutup atau setelah Anda menarik minat, lalu dihapus atau dianonimkan, kecuali masih diperlukan untuk layanan yang sudah aktif atau diwajibkan oleh hukum. Catatan persetujuan disimpan sebagai bukti kepatuhan sesuai ketentuan hukum.

9. Hak Anda
Sesuai UU PDP, Anda berhak mendapatkan informasi, mengakses dan memperoleh salinan data, memperbaiki data, menarik persetujuan, meminta penghapusan, mengajukan keberatan, dan mengajukan pengaduan. Menarik persetujuan wajib (poin 3a) berarti pendaftaran minat Anda dihentikan. Penarikan tidak memengaruhi pemrosesan yang sah sebelum penarikan. Ajukan permintaan melalui halaman Privasi atau Bantuan di Platform dengan menyebutkan nomor referensi pendaftaran Anda.

10. Bukan langganan
Pendaftaran minat gratis, tidak menimbulkan kewajiban membeli, dan bukan jaminan pemasangan internet.

11. Perubahan kebijakan
Bila kebijakan ini berubah, kami menerbitkan versi baru dan meminta persetujuan ulang bila diperlukan. Versi yang Anda setujui tetap tercatat.$notice$
)
insert into privacy.consent_notices (notice_code, version, locale, content_snapshot, content_sha256, effective_at)
select 'household_interest_privacy', '2.0', 'id-ID', body, encode(sha256(convert_to(body, 'UTF8')), 'hex'), now()
from notice;
