# Sejuta Masjid, Sejuta WiFi

Platform PWA ekosistem internet komunitas berbasis masjid: kampanye minat warga
(target 20 minat valid per masjid), registri dan penugasan ISP terbatas, aktivasi
WiFi gratis masjid 12 bulan setelah verifikasi, sponsor, iklan, dan keuangan.

> Status: **Fase 00 (fondasi repositori)**. Frontend masih memakai data seed dan
> login palsu yang akan diganti API nyata per fase; lihat [AGENTS.md](AGENTS.md) §9.

## Struktur

| Path | Isi |
|---|---|
| `apps/web` | Next.js 15 + React 19 + Tailwind 4 PWA (`@sejuta/web`) |
| `apps/api` | FastAPI `/api/v1` (Python, uv) |
| `packages/ui`, `design-tokens`, `schemas`, `auth` | Paket bersama `@sejuta/*` |
| `infra/supabase` | Migrasi, kebijakan RLS, dan test database Supabase |
| `docs/` | Enam dokumen baseline v1.1, ADR, referensi desain |

## Mulai

Prasyarat: Bun (versi di `package.json` → `packageManager`), Node.js 20+,
Python 3.12+ dan uv untuk `apps/api`.

```bash
bun install
cp apps/web/.env.example apps/web/.env.local   # isi nilainya sendiri
bun run dev        # http://localhost:3000
bun run lint
bun run typecheck
bun run build
```

## Aturan

- [AGENTS.md](AGENTS.md) — aturan implementasi wajib (tanpa data palsu/kode mati,
  semua data nyata lewat FastAPI + Supabase).
- [SECURITY.md](SECURITY.md) — baseline keamanan dan pelaporan kerentanan.
- [CONTRIBUTING.md](CONTRIBUTING.md) — alur kerja dan Definition of Done.
- [docs/README.md](docs/README.md) — dokumen baseline dan urutan prioritasnya.
