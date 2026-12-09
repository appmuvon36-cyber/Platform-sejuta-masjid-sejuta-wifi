# ADR 0005 — Target 20 rumah per masjid, pustaka artikel program, dan teks tim resmi

- Status: Accepted
- Tanggal: 2026-12-09
- Sumber: keputusan pemilik produk (Farhan, 2026-12-09)

## Konteks

PRD v1.1 §1/§8 menetapkan target default 25 minat rumah tangga valid per kampanye masjid. Artikel program
yang dulu ada di frontend dihapus saat konten dipindah ke database, sehingga situs publik kosong sampai
artikel diterbitkan lewat Admin > Konten. Teks UI masih menyebut "Super Admin" kepada warga, dan navbar
publik menautkan portal internal.

## Keputusan

1. **Target 20.** Target default kampanye menjadi 20 minat valid. Migrasi
   `20261209110000_household_target_20.sql` mengubah default kolom, menurunkan target kampanye yang belum
   mencapai target dari 25 ke 20, dan memindahkan kampanye `published`/`collecting` yang sudah punya ≥ 20
   minat valid ke `target_reached` lewat mesin status biasa (kode alasan `TARGET_POLICY_20`). PRD, arsitektur,
   skema, kontrak API, roadmap, UI dan test ikut diperbarui.
2. **Pustaka artikel program.** 20 artikel program dikirim bersama aplikasi
   (`apps/web/lib/content/programArticles.ts`) dan ditampilkan di `/artikel`, detail artikel, dan beranda
   bersama artikel dari database. Artikel database dengan slug yang sama menggantikan versi pustaka. Ini
   pengecualian tertulis dari larangan konten hardcode di AGENTS.md §2.
3. **Teks tim resmi.** Semua teks UI "Super Admin" menjadi "Team Official Sejuta Masjid Sejuta Wifi". Nama
   role di kode dan database (`super_admin`) tidak berubah.
4. **Navbar publik tanpa portal internal.** Navbar, footer, dan drawer publik hanya menautkan portal mitra
   (masjid, ISP, sponsor). Portal internal (Team Official, kampanye, keuangan, geo, dukungan) dibuka langsung
   lewat alamatnya oleh staf.

## Konsekuensi

- Live DB perlu menjalankan migrasi target 20 di Supabase SQL Editor.
- Isi pustaka artikel diubah lewat commit, bukan lewat CMS.
