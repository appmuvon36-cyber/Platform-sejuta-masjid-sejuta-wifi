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
    def from_env(cls) -> Settings:
        database_url = os.environ["SMSW_WORKER_DATABASE_URL"]
        supabase_url = os.environ["SMSW_SUPABASE_URL"].rstrip("/")
        secret = os.environ["SMSW_SUPABASE_SECRET_KEY"]
        clamav_host = os.environ["SMSW_CLAMAV_HOST"]
        parts = urlsplit(supabase_url)
        if (
            parts.scheme != "https"
            or not parts.hostname
            or parts.path
            or parts.query
            or parts.fragment
        ):
            raise ValueError("SMSW_SUPABASE_URL must be an HTTPS project origin")
        if not _HOST.fullmatch(clamav_host):
            raise ValueError("SMSW_CLAMAV_HOST must be a hostname or IP address")
        if not database_url or not secret:
            raise ValueError("worker database and Storage credentials are required")
        clamav_port = int(os.getenv("SMSW_CLAMAV_PORT", "3310"))
        poll_seconds = float(os.getenv("SMSW_WORKER_POLL_SECONDS", "3"))
        batch_size = int(os.getenv("SMSW_WORKER_BATCH_SIZE", "10"))
        lease_seconds = int(os.getenv("SMSW_WORKER_LEASE_SECONDS", "180"))
        max_document_bytes = int(os.getenv("SMSW_WORKER_MAX_DOCUMENT_BYTES", "20971520"))
        worker_id = os.getenv("SMSW_WORKER_ID", "smsw-isp-document-scanner")
        if not 1 <= clamav_port <= 65535:
            raise ValueError("SMSW_CLAMAV_PORT is out of range")
        if not 0.5 <= poll_seconds <= 60:
            raise ValueError("SMSW_WORKER_POLL_SECONDS is out of range")
        if not 1 <= batch_size <= 50:
            raise ValueError("SMSW_WORKER_BATCH_SIZE is out of range")
        if not 10 <= lease_seconds <= 1800:
            raise ValueError("SMSW_WORKER_LEASE_SECONDS is out of range")
        if not 1 <= max_document_bytes <= 20_971_520:
            raise ValueError("SMSW_WORKER_MAX_DOCUMENT_BYTES is out of range")
        if not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", worker_id):
            raise ValueError("SMSW_WORKER_ID is invalid")
        return cls(
            database_url=database_url,
            supabase_url=supabase_url,
            supabase_secret_key=secret,
            clamav_host=clamav_host,
            clamav_port=clamav_port,
            worker_id=worker_id,
            expected_login_role=os.getenv("SMSW_WORKER_LOGIN_ROLE", "smsw_worker_login"),
            poll_seconds=poll_seconds,
            batch_size=batch_size,
            lease_seconds=lease_seconds,
            max_document_bytes=max_document_bytes,
        )
