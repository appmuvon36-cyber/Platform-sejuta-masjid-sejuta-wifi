# Contributing

1. Baca [AGENTS.md](AGENTS.md), [SECURITY.md](SECURITY.md), dan dokumen baseline
   yang relevan di [docs/](docs/README.md) sebelum mulai.
2. Ambil pekerjaan sesuai urutan fase di `docs/IMPLEMENTATION_ROADMAP_v1.1.md`.
3. Buat branch dari `main`. Satu PR untuk satu modul/fase yang bisa direview.
4. Commit memakai Conventional Commits (`feat(campaigns): …`, `fix(web): …`,
   `docs: …`, `chore(ci): …`).
5. Sebelum membuka PR jalankan:
   - `bun run lint && bun run typecheck && bun run build`
   - di `apps/api`: `uv run ruff check . && uv run pytest`
6. Deskripsi PR memuat: fase & requirement yang dipenuhi, migrasi (ID dan
   environment), test yang dijalankan beserta hasil, dampak otorisasi/privasi,
   mock/seed yang dihapus, dan celah yang tersisa.
7. Keputusan teknis yang menyimpang dari baseline dicatat di `docs/adr/`
   (format: `NNNN-judul-singkat.md`, status Proposed/Accepted/Superseded).

## Definition of Done

Lihat [AGENTS.md §8](AGENTS.md#8-definition-of-done). CI hijau atau PR merged
**bukan** bukti selesai.

## Environment & rahasia

- Environment: local, shared development, staging, production.
- Nama variabel didokumentasikan di `.env.example` tiap app; nilai disimpan di
  secret manager/hosting, tidak pernah di repositori.
- Migrasi database diterapkan hanya setelah review dan persetujuan pemilik
  produk; tidak ada migrasi otomatis ke production.
