# ADR 0004 — Permintaan hak subjek data untuk warga tanpa akun

- Status: Accepted
- Tanggal: 2026-12-09
- Fase: 03–04 (privasi), melanjutkan ADR 0002 dan ADR 0003

## Konteks

Warga mendaftar minat tanpa akun dan tanpa OTP (ADR 0002). Notice privasi 2.0 bagian 9 meminta warga
mengajukan hak UU PDP "melalui halaman Privasi atau Bantuan dengan menyebutkan nomor referensi pendaftaran".
Skema awal `privacy.data_subject_requests` hanya bisa diisi pemilik akun (`requestor_profile_id`), tenggat
`due_at` dikirim klien, dan tidak ada mesin status.

## Keputusan

Migrasi `20261209000100_privacy_requests.sql`:

1. **Pengajuan publik terverifikasi.** `privacy.submit_household_request(interest_reference_sha256,
   phone_hmac, request_type, request_reference_sha256, details_redacted)` hanya berhasil bila nomor referensi
   minat dan HMAC nomor telepon (dihitung API) milik rumah tangga yang sama dan belum dianonimkan. Semua
   ketidakcocokan memberi galat yang sama, `PRIVACY_REQUEST_NOT_VERIFIED`, agar tidak bisa dipakai menebak
   data. Satu permintaan terbuka per jenis per rumah tangga (`PRIVACY_REQUEST_PENDING`).
2. **Pelacakan dengan referensi permintaan.** API membuat referensi acak, menampilkannya sekali, dan hanya
   menyimpan SHA-256-nya. `privacy.request_receipt(request_reference_sha256)` mengembalikan jenis, status,
   tenggat dan hasil, tanpa identitas.
3. **Tenggat dari server: 72 jam** sejak diterima untuk semua jenis. Untuk akses, perbaikan, dan
   penundaan/pembatasan ini adalah batas UU No. 27/2022 Pasal 32(2), 30(1), 41(1) (3 x 24 jam); untuk jenis
   lain dipakai batas internal yang sama. Klien tidak bisa mengisi atau menggeser tenggat.
4. **Mesin status** `received → in_review → (awaiting_requestor ↔ in_review) → resolved/rejected`, dan
   `cancelled` dari status terbuka. Hasil akhir wajib membawa `resolution_code`. Permintaan penghapusan hanya
   bisa `resolved` setelah `household.anonymize_household()` dijalankan. Setiap perubahan status diaudit dan
   dikirim ke outbox (`privacy.request.status_changed`).
5. Pemilik akun tetap bisa mengajukan lewat policy RLS (`capture_channel = 'account'`), juga dengan
   referensi pelacakan.

## Konsekuensi

- API perlu endpoint `POST /privacy/requests` (publik, dengan rate limit dan anti-bot) dan
  `GET /privacy/requests/{reference}`, serta antrean penanganan untuk `privacy.request.resolve`.
- Penanganan permintaan butuh pengguna dengan role `privacy_officer`.
