# ADR 0014 — Semua event alur kerja menjadi notifikasi in-app

- Status: Accepted
- Tanggal: 2026-12-12
- Sumber: arahan pemilik produk (Farhan, 2026-12-12) melanjutkan "implementasi selanjutnya" ADR 0013.
- Melanjutkan: ADR 0013 (event kampanye); menyesuaikan SYSTEM_ARCHITECTURE v1.1 §11 dan Master PRD v1.1 §6.14.

## Konteks

Setelah ADR 0013, trigger berikut masih menulis event ke `integration.outbox_events` tanpa ada worker yang
memprosesnya (platform belum punya penyedia email/WhatsApp), sehingga event akan tertunda selamanya begitu
fitur terkait dipakai: `interest.submitted`/`interest.status_changed`, `isp.partner.status_changed`,
`isp.assignment.*`, `isp.job.*`, `installation.verified`/`mosque_wifi.*`, `privacy.request.*`,
`privacy.consent_withdrawn`. Di database live belum ada satu pun event tersebut (0 minat, 0 ISP, 0 layanan,
0 permintaan privasi per 12 Desember 2026).

## Keputusan

Setiap trigger itu kini menulis notifikasi in-app (pola yang sudah dipakai tiket bantuan, sponsor, keuangan,
kampanye dan masjid). Penerima:

| Peristiwa | Penerima | Tautan |
|---|---|---|
| Formulir minat baru | pemegang `household_interest.contact` (Team Official) | `/admin/minat-warga` |
| Persetujuan warga ditarik | pemegang `household_interest.contact` | `/admin/minat-warga` |
| Status ISP diubah platform | anggota organisasi ISP | `/partner/verification` |
| Status ISP diubah ISP sendiri (mis. diajukan) | pemegang `isp_partner.review` | `/admin/isp` |
| Penugasan ISP baru / diubah platform | anggota organisasi ISP | `/partner/jobs` |
| Pekerjaan baru / diubah platform | anggota organisasi ISP | `/partner/jobs` |
| Bukti pekerjaan dikirim ISP | pemegang `job.evidence.review` | `/admin/operations` |
| Layanan WiFi: semua status | anggota organisasi masjid | `/mosque/services` |
| Pemasangan terverifikasi | + pemegang `service.activate` | `/admin/operations` |
| Masa layanan segera berakhir | + pemegang `service.manage` | `/admin/operations` |
| Permintaan privasi baru (tenggat 3×24 jam) | pemegang `privacy.request.resolve` | — |
| Status permintaan privasi (pemohon berakun) | pemohon | — |

Isi notifikasi tidak memuat data pribadi warga (hanya judul kampanye, nama masjid, jenis/status). Perubahan
yang dilakukan ISP sendiri tidak dikirim balik ke ISP. Outbox hanya dipakai untuk event yang benar-benar
diproses worker (pemindaian malware dokumen ISP dan masjid); migrasi memeriksa tidak ada produsen lain yang
tersisa. Event lama tanpa konsumen (bila ada) ditutup sebagai `dead_letter` / `NO_CONSUMER` dengan audit
`integration.outbox.settle`. `privacy.check_consent_update` tetap penjaga (security invoker); notifikasi
penarikan persetujuan ditulis trigger terpisah `privacy.notify_consent_withdrawn`.

## Konsekuensi

- Saat penyedia email/WhatsApp diaktifkan kelak, event outbox ditambahkan kembali bersama worker yang
  mengirimnya.
- Permintaan privasi warga (DSR) sudah ada di database (ADR 0004) tetapi belum punya API dan halaman admin;
  notifikasinya belum bertautan sampai halaman itu dibuat.
- Diterapkan ke Supabase lewat `/mnt/project-files/db/apply_0033_outbox_events_in_app.sql`.
