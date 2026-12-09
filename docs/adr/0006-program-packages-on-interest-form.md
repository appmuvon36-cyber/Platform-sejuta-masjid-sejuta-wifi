# ADR 0006 — Paket internet berbayar dipilih di formulir minat

- Status: Accepted
- Tanggal: 2026-12-09
- Sumber: keputusan pemilik produk (Farhan, 2026-12-09); melanjutkan ADR 0003 (tanpa pembayaran di platform)

## Konteks

Warga menyatakan minat berlangganan internet rumah berbayar agar masjid mendapat Free WiFi. Formulir belum
menanyakan paket, sehingga Team Official harus menanyakannya lagi saat menghubungi warga. Paket ISP di
`partner.isp_packages` terikat pada satu mitra ISP, sedangkan data warga tidak boleh diteruskan ke ISP (ADR 0003).

## Keputusan

1. Katalog paket tingkat program `household.program_packages` (migrasi `20261209120000_program_packages.sql`),
   diisi empat paket dari pemilik produk:

   | Kode | Kecepatan | Harga per bulan |
   |---|---|---|
   | HOME-100 | 100 Mbps | Rp219.000 |
   | HOME-250 | 250 Mbps | Rp229.000 |
   | HOME-300 | 300 Mbps | Rp239.000 |
   | HOME-400 | 400 Mbps | Rp299.000 |

   Paket dipensiunkan dengan `active = false`, tidak dihapus selama ada minat yang menunjuknya.
2. Paket wajib dipilih: `household.interest_forms.program_package_id`, diisi oleh
   `household.submit_interest_with_package` yang memvalidasi paket lalu memanggil `household.submit_interest`
   dalam transaksi yang sama (`PACKAGE_NOT_AVAILABLE` bila paket tidak dikenal atau nonaktif).
3. API: `GET /api/v1/public/program-packages`; `program_package_code` wajib di formulir publik dan input
   terbantu Team Official; master data minat menampilkan nama dan harga paket.
4. Tetap tanpa transaksi di platform: harga hanya informasi, pembayaran dan pemasangan diproses Team Official
   di luar platform.

## Konsekuensi

- Live DB perlu menjalankan migrasi paket di Supabase SQL Editor sebelum web dan API versi ini menerima minat.
- Perubahan harga atau paket baru dilakukan lewat migrasi/konfigurasi yang diaudit, bukan di kode halaman.
