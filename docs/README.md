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


## Audit and integration evidence (2026-12-05)

- [Repository audit](audit/REPOSITORY_AUDIT.md)
- [Supabase audit](audit/SUPABASE_AUDIT.md)
- [Feature implementation matrix](audit/FEATURE_IMPLEMENTATION_MATRIX.md)
- [Frontend/backend mapping](integration/FRONTEND_BACKEND_MAPPING.md)
- [Database/API mapping](integration/DATABASE_API_MAPPING.md)
- [Workflow integration matrix](integration/WORKFLOW_INTEGRATION_MATRIX.md)
- [Implementation progress](implementation/IMPLEMENTATION_PROGRESS.md)
- [Integration test report](testing/INTEGRATION_TEST_REPORT.md)
- [Security verification report](security/SECURITY_VERIFICATION_REPORT.md)
- [Production readiness report](release/PRODUCTION_READINESS_REPORT.md)


## Latest implementation audit (2026-12-07)

- [Existing project completion audit](audit/IMPLEMENTATION_AUDIT_2026-12-07.md) — current repository, Supabase and Railway snapshot; corrected feature statuses and integration gaps.
