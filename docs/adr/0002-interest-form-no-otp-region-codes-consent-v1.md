# ADR 0002 — Form minat tanpa OTP, pin lokasi rumah, kode wilayah resmi, notice privasi v1

- Status: Accepted
- Tanggal: 2026-12-05
- Fase: 03–04 (data household dan consent)
- Diputuskan oleh: Farhan (pemilik produk), 2026-12-05

## Konteks

Baseline mengasumsikan verifikasi nomor telepon dengan OTP (MASTER_PRD §6.4, §7.3 langkah 4,
acceptance "Unverified phone cannot count as valid"), pin lokasi opsional (API_CONTRACTS §3.1),
data wilayah dan teks consent sebagai keputusan terbuka (MASTER_PRD §19).

Pemilik produk memutuskan:

1. OTP WhatsApp tidak dipakai. Nomor telepon tidak divalidasi selain berisi angka saja.
2. Titik lokasi rumah dari peta wajib ada di form minat (sejak ADR 0007 peta OpenStreetMap, bukan Google Maps).
3. Kode wilayah diambil dari sumber resmi di internet dan divalidasi oleh platform.
4. Belum ada teks consent dari legal; tim platform diminta menyusunnya langsung.

## Keputusan

1. **Tanpa OTP.** Status `phone_verified` dan semua kolom `phone_verified_at` dihapus.
   `app.profiles.phone_e164` diganti `phone_number` dengan pola `^[0-9]{8,15}$`. Nomor household
   tetap dinormalisasi (angka saja), dienkripsi, dan di-HMAC oleh FastAPI untuk deduplikasi.
2. **Validasi server menggantikan OTP.** Minat yang lolos semua cek server dalam
   `household.submit_interest` (kampanye terbuka, notice dan consent wajib, kode wilayah,
   pin lokasi, kelayakan wilayah, deduplikasi) langsung berstatus `valid` dan dihitung ke target
   (MASTER_PRD §7.3 langkah 6–7). Riwayat mencatat alasan `SERVER_VALIDATED`. Operator dengan
   `household_interest.verify` tetap bisa menandai minat `invalid` sehingga keluar dari hitungan.
   Risiko: tanpa OTP, pendaftaran palsu lebih mudah. Mitigasinya rate limit dan anti-bot di API,
   deduplikasi HMAC nomor, dan peninjauan operator.
3. **Pin rumah terenkripsi.** `app.addresses.coordinates_ciphertext` menyimpan pin household hasil
   enkripsi FastAPI (kunci `key_version` yang sama dengan alamat). Latitude/longitude polos dilarang
   untuk alamat household dan pin wajib ada (`addresses_household_pin_required`). Alamat organisasi
   (masjid) tetap publik dan polos. Pin hanya dibuka untuk ISP yang ditugaskan pada pekerjaan
   `home_installation` (field policy `coordinates`, RBAC §6.1).
4. **Kode wilayah resmi.** Sumbernya Kepmendagri No. 300.2.2-2138 Tahun 2025 jo. No. 300.2.2-2430
   Tahun 2025, dalam edisi data terbuka `github.com/cahyadsn/wilayah` (lisensi MIT), dipin ke commit
   `c2eff08` dengan SHA-256 `c4c3396d…4031`. Isinya 38 provinsi, 514 kabupaten/kota, 7.285 kecamatan
   dan 83.762 desa/kelurahan. Impor lewat `infra/supabase/scripts/import_region_codes.py` →
   `app.import_region_codes()`, dengan provenance di `app.region_code_imports`. Validasi dilakukan
   `app.validate_region_codes()` (dipakai trigger `app.addresses` dan `submit_interest`). Alamat
   household wajib memiliki rantai lengkap sampai desa.
5. **Notice privasi v1.0.** Tiga tujuan pemrosesan: `platform_processing` (wajib),
   `provider_contact_if_assigned` (wajib, karena inti program adalah menghubungkan rumah dengan ISP)
   dan `program_updates` (opsional, tidak dibundel). Notice `household_interest_privacy` versi 1.0
   (id-ID) disusun tim platform berdasarkan UU No. 27/2022 dan **menunggu tinjauan hukum**. Retensi
   24 bulan setelah kampanye ditutup atau minat ditarik adalah usulan platform. Versi hasil review
   diterbitkan sebagai versi baru, lalu versi 1.0 di-retire.

## Konsekuensi

- `household.submit_interest` berubah signature: `p_latitude`/`p_longitude` diganti
  `p_coordinates_ciphertext`, dan hasilnya `valid` (bukan `submitted`).
- Contoh API_CONTRACTS §3.1 (`phone` E.164, koordinat opsional) dan acceptance OTP di MASTER_PRD
  tidak lagi berlaku untuk form minat dan perlu disesuaikan saat dokumen direvisi.
- Pembaruan kode wilayah berikutnya: ubah pin commit dan checksum di skrip lewat perubahan yang
  direview. Kode yang hilang tetapi masih dipakai alamat menggagalkan impor (fail closed).
