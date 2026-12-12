-- Follow-ups to ADR 0012 (ADR 0013):
-- 1. Campaign and mosque status changes notify people in-app, in the same
--    transaction (the pattern support, sponsorship and finance already use).
--    campaign.published and campaign.target_reached were written to the
--    integration outbox, but no worker consumes them (the platform has no
--    email or WhatsApp provider), so they stayed 'pending' forever. They are
--    no longer enqueued; events already waiting are delivered in-app here and
--    settled.
-- 2. Privacy notice for mosque managers (mosque_manager_privacy 1.0): why the
--    manager's phone number and e-mail are collected and who sees them. The
--    household notice 2.1 already names OpenStreetMap, not Google Maps.
-- 3. A mosque with the same name within 150 m of an existing mosque cannot be
--    registered twice (MOSQUE_ALREADY_REGISTERED).

-- ---------------------------------------------------------------------------
-- 1. In-app notifications for campaign and mosque status
-- ---------------------------------------------------------------------------
create or replace function campaign.record_campaign_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_mosque text;
  v_title text := '"' || left(new.title, 160) || '"';
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;

  insert into campaign.campaign_events (campaign_id, from_status, to_status, actor_profile_id, reason_code, request_id)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, app.current_profile_id(),
          left(nullif(current_setting('app.reason_code', true), ''), 64), app.current_request_id());

  select m.organization_id, left(m.name, 160) into v_org, v_mosque
    from mosque.mosques m where m.id = new.mosque_id;

  case new.status
    when 'under_review' then
      perform app.notify_permission_holders('campaign.review', 'system', 'Kampanye menunggu persetujuan',
        v_title || ' dari ' || v_mosque || ' siap disetujui.', '/admin/campaigns', 'campaign', new.id);
    when 'published' then
      perform app.notify_org_members(v_org, 'system', 'Kampanye Anda sudah terbit',
        v_title || ' sudah tampil di halaman publik dan bisa didukung warga.', '/mosque/campaigns',
        'campaign', new.id);
    when 'changes_required' then
      perform app.notify_org_members(v_org, 'system', 'Kampanye perlu diperbaiki',
        v_title || ' perlu diperbaiki. Buka kampanye untuk melihat catatan tim, lalu ajukan ulang.',
        '/mosque/campaigns', 'campaign', new.id);
    when 'rejected' then
      perform app.notify_org_members(v_org, 'system', 'Kampanye tidak disetujui',
        v_title || ' tidak disetujui. Buka kampanye untuk melihat alasannya.', '/mosque/campaigns',
        'campaign', new.id);
    when 'target_reached' then
      perform app.notify_org_members(v_org, 'system', 'Target dukungan tercapai',
        v_title || ' sudah mencapai target dukungan warga. Tim resmi akan menghubungi Anda untuk pemasangan.',
        '/mosque/campaigns', 'campaign', new.id);
      perform app.notify_permission_holders('campaign.review', 'system', 'Target kampanye tercapai',
        v_title || ' dari ' || v_mosque || ' sudah mencapai target dukungan.', '/admin/campaigns',
        'campaign', new.id);
    else
      null;
  end case;
  return null;
end
$$;

create or replace function mosque.notify_mosque_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := left(new.name, 160);
begin
  if new.verification_status is not distinct from old.verification_status then
    return null;
  end if;
  case new.verification_status
    when 'submitted' then
      perform app.notify_permission_holders('mosque.verify', 'system', 'Masjid baru terdaftar',
        v_name || ' baru mendaftar. Hubungi pengurusnya dari Kontak Pengurus Masjid.',
        '/admin/kontak-pengurus', 'mosque', new.id);
    when 'verified' then
      perform app.notify_org_members(new.organization_id, 'system', 'Masjid Anda terverifikasi',
        v_name || ' sudah terverifikasi dan tampil di halaman publik.', '/mosque/profile', 'mosque', new.id);
    when 'rejected' then
      perform app.notify_org_members(new.organization_id, 'system', 'Data masjid perlu diperbaiki',
        'Pendaftaran ' || v_name || ' belum disetujui. Perbaiki profil masjid; perubahan otomatis diajukan ulang.',
        '/mosque/profile', 'mosque', new.id);
    else
      null;
  end case;
  return null;
end
$$;
create trigger notify_mosque_status after update of verification_status on mosque.mosques
  for each row execute function mosque.notify_mosque_status();

-- Events that waited in the outbox: deliver the notification they stood for,
-- then settle them so the outbox no longer shows them as pending.
select app.notify_org_members(m.organization_id, 'system', 'Kampanye Anda sudah terbit',
         '"' || left(c.title, 160) || '" sudah tampil di halaman publik dan bisa didukung warga.',
         '/mosque/campaigns', 'campaign', c.id)
  from integration.outbox_events e
  join campaign.campaigns c on c.id = e.aggregate_id
  join mosque.mosques m on m.id = c.mosque_id
 where e.event_type = 'campaign.published' and e.status in ('pending', 'failed');

select app.notify_org_members(m.organization_id, 'system', 'Target dukungan tercapai',
         '"' || left(c.title, 160) || '" sudah mencapai target dukungan warga. Tim resmi akan menghubungi Anda untuk pemasangan.',
         '/mosque/campaigns', 'campaign', c.id)
  from integration.outbox_events e
  join campaign.campaigns c on c.id = e.aggregate_id
  join mosque.mosques m on m.id = c.mosque_id
 where e.event_type = 'campaign.target_reached' and e.status in ('pending', 'failed');

insert into audit.audit_events (actor_type, action, resource_type, resource_id, outcome, reason_code,
                                metadata_redacted)
select 'system', 'integration.outbox.settle', 'outbox_event', e.id, 'success', 'DELIVERED_IN_APP',
       jsonb_build_object('event_type', e.event_type, 'aggregate_id', e.aggregate_id,
                          'migration', '20261212010000')
  from integration.outbox_events e
 where e.event_type in ('campaign.published', 'campaign.target_reached') and e.status in ('pending', 'failed');

update integration.outbox_events
   set status = 'processed', processed_at = clock_timestamp(), locked_by = 'in_app_notification',
       locked_until = null, last_error_code = null
 where event_type in ('campaign.published', 'campaign.target_reached') and status in ('pending', 'failed');

-- ---------------------------------------------------------------------------
-- 2. Privacy notice for mosque managers
-- ---------------------------------------------------------------------------
with notice(body) as (
  select $notice$PEMBERITAHUAN PRIVASI PENGURUS MASJID
Program Sejuta Masjid, Sejuta WiFi - Versi 1.0

1. Siapa kami
Pengelola Platform Sejuta Masjid, Sejuta WiFi ("Platform") adalah pengendali data pribadi untuk akun pengurus masjid, sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).

2. Data pengurus yang kami kumpulkan
- Nama dan alamat email akun yang Anda pakai untuk masuk.
- Nomor telepon pengurus (hanya angka). Kami tidak mengirim kode OTP dan tidak memverifikasi nomor secara otomatis, jadi pastikan nomor yang Anda isi benar dan aktif.
- Data masjid dan lembaga yang Anda daftarkan, susunan pengurus yang Anda tampilkan, foto, dan dokumen pendukung.
- Catatan aktivitas akun (misalnya waktu pendaftaran dan pengajuan kampanye) untuk keamanan dan audit.

3. Untuk apa data Anda dipakai
Tim resmi Platform (Team Official Sejuta Masjid Sejuta Wifi) memakai nomor telepon dan email Anda untuk menindaklanjuti pendaftaran masjid, persetujuan dan perkembangan kampanye, serta proses pemasangan WiFi masjid. Dasar pemrosesannya adalah keikutsertaan masjid Anda dalam program. Nomor telepon wajib diisi karena tanpa nomor tersebut tim tidak dapat menindaklanjuti kampanye masjid.

4. Bagaimana kami menghubungi Anda
Tim resmi menghubungi Anda melalui WhatsApp, telepon, atau email. Percakapan WhatsApp berlangsung di aplikasi WhatsApp, di luar Platform, dan tunduk pada kebijakan privasi WhatsApp. Kami tidak akan pernah meminta kata sandi, kode OTP, atau pembayaran.

5. Siapa yang dapat melihat data Anda
- Nomor telepon dan email pengurus hanya dapat dilihat tim resmi Platform yang berwenang; setiap kali kontak dibuka, aksesnya dicatat.
- Halaman publik hanya menampilkan profil masjid, alamat masjid, dan susunan pengurus yang Anda pilih untuk ditampilkan, bukan nomor telepon atau email Anda.
- Data pribadi Anda tidak dibagikan kepada ISP, vendor, atau pihak lain. Bila di kemudian hari diperlukan, kami akan meminta persetujuan Anda terlebih dahulu.
Kami tidak menjual data pribadi Anda.

6. Keamanan
Data dikirim melalui koneksi terenkripsi, akses dibatasi berdasarkan peran, dan dicatat dalam log audit.

7. Lama penyimpanan
Data pengurus disimpan selama akun dan keikutsertaan masjid dalam program masih berjalan, lalu paling lama 24 bulan setelah akun ditutup atau program masjid berakhir, kemudian dihapus atau dianonimkan, kecuali diwajibkan oleh hukum. Catatan audit disimpan sesuai ketentuan hukum.

8. Hak Anda
Sesuai UU PDP, Anda berhak mendapatkan informasi, mengakses dan memperoleh salinan data, memperbaiki data, meminta penghapusan, mengajukan keberatan, dan mengajukan pengaduan. Nomor telepon dapat Anda ubah kapan saja di menu Pengaturan portal masjid. Ajukan permintaan lain melalui halaman Privasi atau Bantuan di Platform.

9. Perubahan pemberitahuan
Bila pemberitahuan ini berubah, kami menerbitkan versi baru. Versi yang berlaku saat Anda menyimpan nomor telepon tetap tercatat.$notice$
)
insert into privacy.consent_notices (notice_code, version, locale, content_snapshot, content_sha256, effective_at)
select 'mosque_manager_privacy', '1.0', 'id-ID', body, encode(sha256(convert_to(body, 'UTF8')), 'hex'), now()
  from notice;

-- ---------------------------------------------------------------------------
-- 3. Same-name mosque within 150 m
-- ---------------------------------------------------------------------------
create or replace function mosque.name_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]', '', 'g')
$$;

create or replace function mosque.reject_nearby_duplicate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lat double precision;
  v_lon double precision;
begin
  if tg_op = 'UPDATE' and new.name is not distinct from old.name
     and new.address_id is not distinct from old.address_id then
    return new;
  end if;
  select a.latitude::double precision, a.longitude::double precision into v_lat, v_lon
    from app.addresses a where a.id = new.address_id;
  if v_lat is null or v_lon is null then
    return new;
  end if;
  if exists (
    select 1
      from mosque.mosques m
      join app.addresses a on a.id = m.address_id
     where m.id <> new.id
       and mosque.name_key(m.name) = mosque.name_key(new.name)
       and a.latitude is not null and a.longitude is not null
       -- Haversine distance in metres.
       and 2 * 6371000 * asin(sqrt(
             power(sin(radians(a.latitude::double precision - v_lat) / 2), 2)
             + cos(radians(v_lat)) * cos(radians(a.latitude::double precision))
               * power(sin(radians(a.longitude::double precision - v_lon) / 2), 2))) < 150
  ) then
    raise exception 'MOSQUE_ALREADY_REGISTERED' using errcode = '23505';
  end if;
  return new;
end
$$;
create trigger b_reject_nearby_duplicate before insert or update of name, address_id on mosque.mosques
  for each row execute function mosque.reject_nearby_duplicate();

do $$
begin
  if exists (select 1 from integration.outbox_events
              where event_type in ('campaign.published', 'campaign.target_reached')
                and status in ('pending', 'failed')) then
    raise exception 'OUTBOX_EVENTS_REMAIN';
  end if;
  if not exists (select 1 from privacy.consent_notices
                  where notice_code = 'mosque_manager_privacy' and version = '1.0' and retired_at is null) then
    raise exception 'MANAGER_NOTICE_MISSING';
  end if;
end
$$;
