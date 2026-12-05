"""Integration fixtures: a disposable local Postgres with the real migrations.

Set SMSW_TEST_ADMIN_DSN to a superuser DSN of a throwaway local server, e.g.
``postgresql://postgres:postgres@127.0.0.1:5432/postgres``. Never point it at
Supabase. Without it these tests are skipped.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import AsyncIterator
from pathlib import Path

import httpx
import psycopg
import pytest
import pytest_asyncio
from psycopg import sql

from app.core.config import Settings
from app.main import build_services, create_app
from tests.conftest import make_settings
from tests.integration.fake_supabase import FakeSupabaseAuth

ADMIN_DSN = os.environ.get("SMSW_TEST_ADMIN_DSN")
ROOT = Path(__file__).resolve().parents[4]
SUPABASE_DIR = ROOT / "infra" / "supabase"
TEST_DB = "smsw_api_integration"
LOGIN_ROLE = "smsw_api_it"
LOGIN_PASSWORD = "integration-only-password"

pytestmark = pytest.mark.skipif(ADMIN_DSN is None, reason="SMSW_TEST_ADMIN_DSN not set")


def _dsn_for(dbname: str, user: str | None = None, password: str | None = None) -> str:
    params = psycopg.conninfo.conninfo_to_dict(ADMIN_DSN or "")
    params["dbname"] = dbname
    if user:
        params["user"] = user
        params["password"] = password
    return psycopg.conninfo.make_conninfo(**params)


def _url_for_login_role() -> str:
    params = psycopg.conninfo.conninfo_to_dict(ADMIN_DSN or "")
    host = params.get("host", "127.0.0.1")
    port = params.get("port", "5432")
    return f"postgresql://{LOGIN_ROLE}:{LOGIN_PASSWORD}@{host}:{port}/{TEST_DB}"


@pytest.fixture(scope="session")
def database() -> str:
    with psycopg.connect(ADMIN_DSN or "", autocommit=True) as admin:
        admin.execute(sql.SQL("drop database if exists {}").format(sql.Identifier(TEST_DB)))
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(TEST_DB)))
    owner_dsn = _dsn_for(TEST_DB)
    with psycopg.connect(owner_dsn, autocommit=True) as owner:
        files = [SUPABASE_DIR / "tests" / "00_supabase_local_stub.sql"]
        files += sorted((SUPABASE_DIR / "migrations").glob("*.sql"))
        for path in files:
            with owner.transaction():
                owner.execute(path.read_text())  # trusted repository migrations
        owner.execute(
            sql.SQL(
                "do $$ begin if not exists (select 1 from pg_roles where rolname = {r}) then "
                "create role {i} login noinherit password {p}; end if; end $$"
            ).format(
                r=sql.Literal(LOGIN_ROLE),
                i=sql.Identifier(LOGIN_ROLE),
                p=sql.Literal(LOGIN_PASSWORD),
            )
        )
        owner.execute(sql.SQL("grant api_runtime to {}").format(sql.Identifier(LOGIN_ROLE)))
    return owner_dsn


class World:
    """Owner-level helpers to create real rows for a scenario."""

    def __init__(self, owner_dsn: str, idp: FakeSupabaseAuth) -> None:
        self.owner_dsn = owner_dsn
        self.idp = idp

    def user(
        self,
        *,
        email: str | None = None,
        password: str = "correct horse battery",
        display_name: str = "Pengguna Uji",
        status: str = "active",
        provisioned: bool = True,
    ) -> tuple[str, str, uuid.UUID]:
        email = email or f"user-{uuid.uuid4().hex[:8]}@example.org"
        user_id = uuid.uuid4()
        with psycopg.connect(self.owner_dsn, autocommit=True) as conn:
            conn.execute("insert into auth.users (id, email) values (%s, %s)", (user_id, email))
            if provisioned:
                conn.execute(
                    "update app.profiles set display_name = %s, status = %s where id = %s",
                    (display_name, status, user_id),
                )
            else:
                conn.execute("delete from app.profiles where id = %s", (user_id,))
        self.idp.add_user(email, password, user_id)
        return email, password, user_id

    def grant_platform_role(self, profile_id: uuid.UUID, role_key: str) -> None:
        with psycopg.connect(self.owner_dsn, autocommit=True) as conn:
            conn.execute(
                "insert into app.role_assignments"
                " (profile_id, role_id, scope_type, grant_channel, reason)"
                " select %s, id, 'platform', 'bootstrap', 'integration test grant'"
                " from app.roles where key = %s",
                (profile_id, role_key),
            )

    def execute(self, query: str, params: tuple[object, ...] | dict[str, object] = ()) -> None:
        with psycopg.connect(self.owner_dsn, autocommit=True) as conn:
            conn.execute(query, params)  # type: ignore[arg-type]

    def geography(self) -> None:
        """Minimal official-code fixture (test database only): one village chain."""
        self.execute(
            "insert into app.provinces (code, name, source, source_version)"
            " values ('32', 'JAWA BARAT', 'integration-test', 't1') on conflict do nothing;"
            "insert into app.cities (code, province_code, name, source, source_version)"
            " values ('32.73', '32', 'KOTA BANDUNG', 'integration-test', 't1'),"
            "        ('32.04', '32', 'KAB. BANDUNG', 'integration-test', 't1')"
            " on conflict do nothing;"
            "insert into app.districts (code, city_code, name, source, source_version)"
            " values ('32.73.01', '32.73', 'SUKASARI', 'integration-test', 't1'),"
            "        ('32.04.01', '32.04', 'CIWIDEY', 'integration-test', 't1')"
            " on conflict do nothing;"
            "insert into app.villages (code, district_code, name, source, source_version)"
            " values ('32.73.01.1001', '32.73.01', 'SARIJADI', 'integration-test', 't1'),"
            "        ('32.04.01.2001', '32.04.01', 'PANUNDAAN', 'integration-test', 't1')"
            " on conflict do nothing"
        )

    def privacy_notice(self) -> str:
        """Notice + purposes as a privacy officer would publish them (test database only)."""
        self.execute(
            "insert into privacy.processing_purposes"
            " (purpose_code, name, description, lawful_basis, required_for_interest)"
            " values ('platform_processing', 'Pemrosesan minat',"
            "         'Mencatat minat rumah tangga untuk kampanye.', 'consent', true),"
            "        ('program_updates', 'Kabar program',"
            "         'Mengirim kabar program kepada rumah tangga.', 'consent', false)"
            " on conflict (purpose_code) do nothing;"
            "insert into privacy.consent_notices"
            " (notice_code, version, content_snapshot, content_sha256, effective_at)"
            " values ('household_interest', '2026-12', repeat('Isi pemberitahuan privasi. ', 4),"
            "         encode(sha256(convert_to(repeat('Isi pemberitahuan privasi. ', 4),"
            " 'UTF8')), 'hex'),"
            "         now() - interval '1 day')"
            " on conflict do nothing"
        )
        return "2026-12"

    def public_campaign(self, *, owner: uuid.UUID, verifier: uuid.UUID) -> dict[str, object]:
        """A verified, public mosque with a published campaign covering Sukasari."""
        suffix = uuid.uuid4().hex[:6]
        with psycopg.connect(self.owner_dsn, autocommit=True) as conn:
            region = conn.execute(
                "insert into app.regions (code, name, status, published_at)"
                " values (%s, 'Bandung Raya', 'published', now()) returning id",
                (f"bandung-{suffix}",),
            ).fetchone()
            org = conn.execute(
                "insert into app.organizations (organization_type, legal_name, display_name,"
                " created_by) values ('mosque', 'DKM Uji', 'DKM Uji', %s) returning id",
                (owner,),
            ).fetchone()
            address = conn.execute(
                "insert into app.addresses (subject_type, province_code, city_code,"
                " district_code, village_code, address_line, latitude, longitude,"
                " location_precision) values ('organization', '32', '32.73', '32.73.01',"
                " '32.73.01.1001', 'Jl. Sarijadi No. 1', -6.88, 107.58, 'exact') returning id"
            ).fetchone()
            assert region
            assert org
            assert address
            mosque = conn.execute(
                "insert into mosque.mosques (organization_id, region_id, slug, name,"
                " address_id, verification_status, public_visibility, verified_at,"
                " verified_by, created_by) values (%s, %s, %s, %s, %s, 'verified', true, now(),"
                " %s, %s) returning id",
                (
                    org[0],
                    region[0],
                    f"masjid-uji-{suffix}",
                    f"Masjid Uji {suffix}",
                    address[0],
                    verifier,
                    owner,
                ),
            ).fetchone()
            assert mosque
            campaign = conn.execute(
                "insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)"
                " values (%s, %s, 'Internet untuk Sarijadi', 'Kumpulkan minat warga sekitar.',"
                " %s) returning id",
                (mosque[0], f"kampanye-uji-{suffix}", owner),
            ).fetchone()
            assert campaign
            conn.execute(
                "insert into campaign.campaign_eligibility_areas (campaign_id, province_code,"
                " city_code, district_code) values (%s, '32', '32.73', '32.73.01')",
                (campaign[0],),
            )
            conn.execute(
                "update campaign.campaigns set status = 'under_review' where id = %s",
                (campaign[0],),
            )
            conn.execute(
                "select set_config('request.jwt.claims', %s, false)",
                (f'{{"sub": "{verifier}"}}',),
            )
            conn.execute(
                "update campaign.campaigns set status = 'approved' where id = %s", (campaign[0],)
            )
            conn.execute(
                "update campaign.campaigns set status = 'published' where id = %s", (campaign[0],)
            )
        return {
            "mosque_id": mosque[0],
            "mosque_slug": f"masjid-uji-{suffix}",
            "campaign_id": campaign[0],
            "campaign_slug": f"kampanye-uji-{suffix}",
            "region_id": region[0],
            "organization_id": org[0],
        }

    def fetch(self, query: str, params: tuple[object, ...] = ()) -> list[tuple[object, ...]]:
        with psycopg.connect(self.owner_dsn) as conn:
            return conn.execute(query, params).fetchall()  # type: ignore[arg-type]


@pytest.fixture
def idp() -> FakeSupabaseAuth:
    return FakeSupabaseAuth()


@pytest.fixture
def world(database: str, idp: FakeSupabaseAuth) -> World:
    with psycopg.connect(database, autocommit=True) as conn:
        conn.execute("truncate app.rate_limit_counters")
    return World(database, idp)


@pytest_asyncio.fixture
async def api(database: str, idp: FakeSupabaseAuth) -> AsyncIterator[httpx.AsyncClient]:
    settings: Settings = make_settings(
        database_url=_url_for_login_role(),
        allowed_hosts="api.example.org",
    )
    upstream = httpx.AsyncClient(transport=httpx.MockTransport(idp.handler))
    services = build_services(settings, upstream)
    await services.db.open()
    app = create_app(settings, services=services)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url="https://api.example.org",
        headers={"origin": "https://app.example.org", "user-agent": "integration-test"},
    ) as client:
        yield client
    await services.db.close()
    await upstream.aclose()
