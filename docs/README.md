# Dokumen baseline v1.1

| Dokumen | Isi |
|---|---|
| [MASTER_PRD_v1.1.md](MASTER_PRD_v1.1.md) | Kebutuhan produk, aturan bisnis, peran |
| [RBAC_PERMISSION_MATRIX_v1.1.md](RBAC_PERMISSION_MATRIX_v1.1.md) | Role, permission, scope, field-level access |
| [SYSTEM_ARCHITECTURE_v1.1.md](SYSTEM_ARCHITECTURE_v1.1.md) | Arsitektur, monorepo, keamanan, operasi |
| [DATABASE_SCHEMA_v1.1.md](DATABASE_SCHEMA_v1.1.md) | Model data logis Supabase/PostgreSQL |
| [API_CONTRACTS_v1.1.md](API_CONTRACTS_v1.1.md) | Kontrak REST FastAPI `/api/v1` |
| [IMPLEMENTATION_ROADMAP_v1.1.md](IMPLEMENTATION_ROADMAP_v1.1.md) | Fase 00–13, gerbang rilis, DoD |

## Urutan prioritas

Bila bertentangan, urutan menang: PRD → RBAC → Arsitektur → Database Schema →
API Contracts → Roadmap → ADR. Dokumen yang kalah direvisi lewat ADR sebelum
implementasi. Seluruh acuan produk dan teknis yang diperlukan untuk implementasi
berada dalam dokumen baseline repository ini; tidak ada dokumen eksternal yang
menjadi prasyarat.

## Lainnya

- `adr/` — Architecture Decision Records.
- `design-references/` — tangkapan layar dan mockup referensi visual dari ekspor
  Google AI Studio. Bukan aset aplikasi; tidak disajikan ke publik.
