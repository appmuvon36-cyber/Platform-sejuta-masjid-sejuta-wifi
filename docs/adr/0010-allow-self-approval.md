# ADR 0010 — Persetujuan oleh pembuat diizinkan

- Status: Accepted
- Tanggal: 2026-12-11
- Sumber: keputusan pemilik produk (Farhan, 2026-12-11: "Untuk ini di hapus saja ... Karena peran super
  admin, adalah full control, jadi bebas melakukan apa saja di sistem", lalu memilih "Semuanya tanpa
  kecuali"). Mengubah RBAC_PERMISSION_MATRIX v1.1 §7 ("No user may approve their own request") dan aturan
  pemisahan tugas terkait di PRD/DATABASE_SCHEMA v1.1.

## Konteks

Platform dijalankan oleh satu tim resmi, dan akun pemilik memegang semua role operasional platform. Aturan
"tidak boleh menyetujui pekerjaan sendiri" membuat pemilik tidak bisa memverifikasi masjid yang ia daftarkan,
menyetujui kampanye yang ia buat, memeriksa dokumen yang ia unggah, atau menyetujui permintaan role yang ia
ajukan, karena belum ada akun kedua.

## Keputusan

1. Migrasi `20261211120000_allow_self_approval` menghapus semua check constraint "pemutus berbeda dari
   pembuat" (organisasi, masjid, dokumen masjid, kampanye, ISP dan dokumen/coverage/kapasitas/SLA/konflik
   kepentingannya, penugasan dan bukti pekerjaan, layanan WiFi, aplikasi/sponsor/perjanjian/alokasi sponsor,
   pengiklan dan kampanye iklan, jurnal, koreksi ledger, settlement, permintaan persetujuan) dan semua
   pemeriksaan `SELF_APPROVAL_FORBIDDEN` / "activator must differ from verifier" di trigger.
2. Pemberian role: permintaan, persetujuan dan penyelesaian boleh dilakukan satu orang, termasuk untuk dirinya
   sendiri. Jalurnya tetap sama (permintaan → persetujuan → penyelesaian, step-up MFA, kedaluwarsa 7 hari);
   constraint `role_assignments_workflow_check` hanya mewajibkan pemberi dan penyetuju tercatat.
3. API tidak lagi menolak keputusan atas pekerjaan sendiri (dokumen masjid, aplikasi dan dokumen ISP,
   permintaan role). Kode error `SELF_APPROVAL_FORBIDDEN` dan `DUAL_CONTROL_REQUIRED` dihapus.
4. Yang tetap berlaku: setiap tindakan tetap butuh permission-nya (mis. pengurus masjid tetap tidak bisa
   memverifikasi masjidnya sendiri karena tidak punya `mosque.verify`), pelaku tetap tercatat di baris data, dan
   setiap tindakan tetap masuk `audit.audit_events`. Pekerjaan lapangan ISP tetap diverifikasi tim platform,
   bukan anggota ISP itu sendiri (isolasi tenant, bukan persetujuan diri). Akun tidak bisa menangguhkan akunnya
   sendiri.

## Konsekuensi

- Satu akun dengan semua role dapat menjalankan seluruh alur tanpa orang kedua. Akun seperti itu wajib MFA dan
  sebaiknya sedikit jumlahnya; pengawasan bergeser ke peninjauan log audit.
- Bila kelak tim bertambah dan kontrol empat mata dibutuhkan lagi, itu harus lewat ADR baru.
