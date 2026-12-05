"""Fail-closed environment configuration for the isolated worker process."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from urllib.parse import urlsplit

_HOST = re.compile(r"^[A-Za-z0-9.-]{1,253}$")


@dataclass(frozen=True, slots=True)
class Settings:
    database_url: str
    supabase_url: str
    supabase_secret_key: str
    clamav_host: str
    clamav_port: int
    worker_id: str
    expected_login_role: str
    poll_seconds: float
    batch_size: int
    lease_seconds: int
    max_document_bytes: int

    @classmethod
    def from_env(cls) -> "Settings":
        database_url = os.environ["SMSW_WORKER_DATABASE_URL"]
        supabase_url = os.environ["SMSW_SUPABASE_URL"].rstrip("/")
        secret = os.environ["SMSW_SUPABASE_SECRET_KEY"]
        clamav_host = os.environ["SMSW_CLAMAV_HOST"]
        parts = urlsplit(supabase_url)
        if parts.scheme != "https" or not parts.hostname or parts.path or parts.query or parts.fragment:
            raise ValueError("SMSW_SUPABASE_URL must be an HTTPS project origin")
        if not _HOST.fullmatch(clamav_host):
            raise ValueError("SMSW_CLAMAV_HOST must be a hostname or IP address")
        if not database_url or not secret:
            raise ValueError("worker database and Storage credentials are required")
        return cls(
            database_url=database_url,
            supabase_url=supabase_url,
            supabase_secret_key=secret,
            clamav_host=clamav_host,
            clamav_port=int(os.getenv("SMSW_CLAMAV_PORT", "3310")),
            worker_id=os.getenv("SMSW_WORKER_ID", "smsw-isp-document-scanner")[:64],
            expected_login_role=os.getenv("SMSW_WORKER_LOGIN_ROLE", "smsw_worker_login"),
            poll_seconds=float(os.getenv("SMSW_WORKER_POLL_SECONDS", "3")),
            batch_size=int(os.getenv("SMSW_WORKER_BATCH_SIZE", "10")),
            lease_seconds=int(os.getenv("SMSW_WORKER_LEASE_SECONDS", "180")),
            max_document_bytes=int(os.getenv("SMSW_WORKER_MAX_DOCUMENT_BYTES", "20971520")),
        )
