# Runbook: login role runtime dan administrator pertama

Dijalankan **sekali per environment** (preview, production) oleh pemilik project Supabase, setelah migrasi
P0 diterapkan. Role `api_runtime` dan `worker_runtime` dibuat oleh migrasi sebagai `NOLOGIN`; runbook ini
membuat login role yang hanya boleh berpindah ke role tersebut (`set local role api_runtime`), sesuai kontrak
runtime di [`../README.md`](../README.md).

Jangan menyimpan kata sandi di repo, chat, atau tiket. Simpan hanya di secret manager / env deploy.

## 1. Buat kata sandi

Di komputer Anda (huruf dan angka saja, agar tidak perlu URL-encoding di connection string):

```bash
openssl rand -hex 32   # untuk smsw_api
openssl rand -hex 32   # untuk smsw_worker
```

## 2. Buat login role (Supabase Dashboard → SQL Editor)

Ganti dua placeholder `GANTI_...` dengan kata sandi dari langkah 1, lalu jalankan:

```sql
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'smsw_api') then
    create role smsw_api login noinherit nobypassrls nocreatedb nocreaterole
      connection limit 40 password 'GANTI_PASSWORD_API';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'smsw_worker') then
    create role smsw_worker login noinherit nobypassrls nocreatedb nocreaterole
      connection limit 10 password 'GANTI_PASSWORD_WORKER';
  end if;
end $$;

grant api_runtime to smsw_api;
grant worker_runtime to smsw_worker;

-- Batas aman per koneksi.
alter role smsw_api set statement_timeout = '15s';
alter role smsw_api set idle_in_transaction_session_timeout = '30s';
alter role smsw_worker set statement_timeout = '60s';
alter role smsw_worker set idle_in_transaction_session_timeout = '60s';
```

Setelah dijalankan, bersihkan teks kata sandi dari tab SQL Editor (jangan simpan sebagai snippet).

Verifikasi (harus mengembalikan `smsw_api | api_runtime` dan `smsw_worker | worker_runtime`, keduanya
`rolinherit = false`, `rolbypassrls = false`):

```sql
select r.rolname, g.rolname as member_of, r.rolinherit, r.rolbypassrls
  from pg_auth_members m
  join pg_roles r on r.oid = m.member
  join pg_roles g on g.oid = m.roleid
 where r.rolname in ('smsw_api', 'smsw_worker');
```

## 3. Isi `SMSW_DATABASE_URL`

Ambil host pooler dari Dashboard → **Connect** → *Transaction pooler*. Nama pengguna di pooler Supabase
adalah `<role>.<project-ref>`:

```
SMSW_DATABASE_URL=postgresql://smsw_api.sanjpvhosguvctdktjdr:<PASSWORD_API>@<host-pooler>:6543/postgres?sslmode=require
```

Port `6543` (transaction mode) aman karena API tidak memakai prepared statement dan semua `set_config`
bersifat lokal transaksi. Simpan nilai ini sebagai secret di platform deploy API, bukan di file yang di-commit.
Worker memakai pola yang sama dengan `smsw_worker`.

## 4. Administrator pertama (bootstrap)

`api_runtime` sengaja tidak bisa membuat penugasan `bootstrap`; ini dilakukan pemilik project di SQL Editor.

1. Buat akun di Dashboard → Authentication → Users (email + kata sandi kuat). Trigger
   `on_auth_user_created_profile` otomatis membuat baris `app.profiles`.
2. Jalankan (ganti email; peran `security_admin` memberi `audit_event.read` dan `role.catalogue.read`, dan
   mewajibkan MFA TOTP saat login pertama):

```sql
insert into app.role_assignments (profile_id, role_id, scope_type, grant_channel, reason)
select u.id, r.id, 'platform', 'bootstrap', 'Bootstrap administrator pertama environment ini'
  from auth.users u
  join app.roles r on r.key = 'security_admin'
 where u.email = 'GANTI_EMAIL_ADMIN'
   and not exists (
     select 1 from app.role_assignments a
      where a.profile_id = u.id and a.role_id = r.id and a.revoked_at is null);
```

3. Login di `/admin/login`; aplikasi meminta pendaftaran authenticator (QR) sebelum izin aktif.

Penugasan berikutnya wajib lewat alur persetujuan (`grant_channel = 'workflow'`, pemberi ≠ penyetuju ≠
penerima), bukan bootstrap.

## Rotasi dan pencabutan

```sql
alter role smsw_api password 'PASSWORD_BARU';   -- lalu perbarui secret deploy dan restart API
alter role smsw_api nologin;                     -- mematikan akses API seketika
```
