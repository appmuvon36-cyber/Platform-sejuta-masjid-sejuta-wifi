#!/usr/bin/env python3
"""Import the official Kemendagri administrative region codes.

Downloads the pinned dataset, verifies its SHA-256, and loads it through
app.import_region_codes() in one transaction with psql. Connection settings
come from the standard libpq environment (PGHOST, PGPORT, PGUSER, PGDATABASE,
PGPASSWORD or DATABASE_URL via --dsn). Run it with the migration (owner)
role; the runtime roles cannot import.

Source: Keputusan Menteri Dalam Negeri No. 300.2.2-2138 Tahun 2025 as amended
by No. 300.2.2-2430 Tahun 2025 (Pemberian dan Pemutakhiran Kode, Data
Wilayah Administrasi Pemerintahan, dan Pulau), machine-readable edition
maintained at github.com/cahyadsn/wilayah (MIT License). The file is pinned
by commit so every import is reproducible; to move to a newer decree, update
SOURCE_* below to the new commit and checksum in a reviewed change.

Usage:
  python3 -I infra/supabase/scripts/import_region_codes.py [--dsn URL] [--dry-run]
"""

import argparse
import hashlib
import subprocess
import sys
import urllib.request

SOURCE_NAME = (
    "Kepmendagri No. 300.2.2-2138 Tahun 2025 jo. No. 300.2.2-2430 Tahun 2025 "
    "(edisi data cahyadsn/wilayah, lisensi MIT)"
)
SOURCE_VERSION = "300.2.2-2430/2025@c2eff08"
SOURCE_URL = (
    "https://raw.githubusercontent.com/cahyadsn/wilayah/"
    "c2eff0881e3c75b8822f8c84ea9d23affc11aadb/db/wilayah.sql"
)
SOURCE_SHA256 = "c4c3396d9380d4edee072af1d9dff83573b574d7cd00a6562cf82e200e954031"
MAX_BYTES = 20 * 1024 * 1024
QUOTE_TAG = "$wilayah_dump$"


def fetch() -> str:
    with urllib.request.urlopen(SOURCE_URL, timeout=60) as response:
        body = response.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        sys.exit("source file exceeds the size limit")
    digest = hashlib.sha256(body).hexdigest()
    if digest != SOURCE_SHA256:
        sys.exit(f"checksum mismatch: expected {SOURCE_SHA256}, got {digest}")
    text = body.decode("utf-8")
    if QUOTE_TAG in text:
        sys.exit("source file contains the SQL quote tag; refusing to import")
    return text


def literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def build_sql(dump: str) -> str:
    return (
        "\\set ON_ERROR_STOP 1\n"
        "select province_count, city_count, district_count, village_count, removed_count\n"
        f"from app.import_region_codes({QUOTE_TAG}{dump}{QUOTE_TAG}, {literal(SOURCE_NAME)}, "
        f"{literal(SOURCE_VERSION)}, {literal(SOURCE_URL)}, {literal(SOURCE_SHA256)});\n"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dsn", help="libpq connection string; defaults to the PG* environment")
    parser.add_argument("--dry-run", action="store_true", help="download and verify only")
    args = parser.parse_args()

    dump = fetch()
    print(f"verified {SOURCE_URL} ({len(dump)} characters)")
    if args.dry_run:
        return
    command = ["psql", "-X", "-q", "--single-transaction", "-v", "ON_ERROR_STOP=1"]
    if args.dsn:
        command += ["-d", args.dsn]
    subprocess.run(command, input=build_sql(dump), text=True, check=True)


if __name__ == "__main__":
    main()
