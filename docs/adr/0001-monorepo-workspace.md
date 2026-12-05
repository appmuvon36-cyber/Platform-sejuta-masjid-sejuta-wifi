# ADR 0001 — Monorepo, workspace, dan penempatan frontend

- Status: Accepted
- Tanggal: 2026-12-05
- Fase: 00

## Konteks

Repositori awal adalah ekspor Google AI Studio: satu app Next.js di root,
`packages/*` diimpor lewat alias `@/packages/...`, dokumen PRD dan arsitektur di
`public/assets/aistudio/` (ikut tersaji publik), dan konfigurasi Firebase
ter-commit. Roadmap Fase 00 meminta monorepo, enam dokumen baseline, pipeline CI,
dan `.env.example` tanpa rahasia.

## Keputusan

1. **Bun workspaces** (`apps/*`, `packages/*`) dengan linker `hoisted`
   (`bunfig.toml`), karena `bun.lock` sudah dipakai. Versi Bun dipin di
   `packageManager`.
2. Frontend dipindah utuh ke `apps/web` (`@sejuta/web`). Semua portal tetap satu
   app Next.js dengan route group, sesuai Arsitektur §5.3. Pemisahan `apps/admin`
   ke origin terpisah (CSP dan sesi lebih ketat) ditunda ke Fase 10 dan akan
   dicatat di ADR tersendiri. Usulan Roadmap §1.1 untuk `apps/mosque` dan
   `apps/isp` terpisah **tidak** diambil sekarang; batas akses ditegakkan di API.
3. `packages/*` menjadi paket workspace `@sejuta/ui`, `@sejuta/schemas`,
   `@sejuta/design-tokens`, `@sejuta/auth`, ditranspilasi oleh Next
   (`transpilePackages`). Hook `useOnlineStatus` dan `usePWAInstall` dipindah ke
   `@sejuta/ui` agar paket tidak mengimpor dari app. Tailwind memindai
   `packages/ui` lewat `@source`.
4. Enam dokumen baseline di `docs/`; gambar referensi AI Studio di
   `docs/design-references/`; duplikat gambar tak terpakai di `src/assets` dihapus.
5. Konfigurasi Firebase dibaca dari environment server
   (`FIREBASE_*`), file `firebase-applet-config.json` dihapus.
6. `apps/api` (FastAPI, uv) dan `infra/supabase` dikerjakan di thread/PR
   tersendiri; `apps/worker` dibuat pada Fase 11 saat outbox ada, agar tidak ada
   kerangka kosong.
7. CI GitHub Actions: lint, typecheck, build, `bun audit --prod
   --audit-level=high`, ruff + pytest untuk `apps/api` bila ada, gitleaks.
   `overrides` mem-pin `postcss` 8.5.34 (Next membawa 8.4.31) dan
   `@grpc/grpc-js` 1.14.7 (dibawa Firebase) untuk menutup advisori high.

## Konsekuensi

- Perintah dijalankan dari root: `bun run dev|lint|typecheck|build`.
- Proteksi branch `main` (wajib review dan CI lulus) harus diaktifkan pemilik
  repositori di pengaturan GitHub; tidak bisa diatur dari kode.
- API key Firebase lama tetap ada di riwayat git; perlu dibatasi atau di-rotate
  di Google Cloud Console.
- Lint masih memberi 64 warning bawaan (mis. `<img>`), tanpa error.
