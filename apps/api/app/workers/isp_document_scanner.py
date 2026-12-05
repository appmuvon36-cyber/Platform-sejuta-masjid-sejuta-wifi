"""Dedicated, least-privilege ISP document malware scanner."""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import os
import re
import struct
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from datetime import timedelta
from typing import Any
from urllib.parse import quote

import httpx
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

logger = logging.getLogger("smsw.worker.isp_document_scanner")
QUARANTINE_BUCKET = "isp-document-quarantine"
FINAL_BUCKET = "isp-documents"
ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png"}
MAX_FILE_BYTES = 20_971_520
WORKER_ID_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
STORAGE_PATH_PATTERN = re.compile(r"^isp/[0-9a-f-]{36}/[0-9a-f-]{36}\\.(pdf|jpg|png)$")
DbRow = dict[str, Any]


class ScanTransientError(Exception):
    """A dependency may recover on retry."""


class ScanPermanentError(Exception):
    """The document cannot be safely promoted."""


class Worker:
    def __init__(self) -> None:
        self.worker_id = os.environ.get(
            "SMSW_WORKER_ID", f"isp-scan-{uuid.uuid4().hex[:12]}"
        )
        if not WORKER_ID_PATTERN.fullmatch(self.worker_id):
            raise RuntimeError("SMSW_WORKER_ID must contain 1-64 safe characters")

        self.database_url = self._required("SMSW_WORKER_DATABASE_URL")
        self.supabase_url = self._required("SMSW_SUPABASE_URL").rstrip("/")
        self.storage_key = self._required("SMSW_SUPABASE_SECRET_KEY")
        self.clamd_host = self._required("SMSW_CLAMD_HOST")
        self.clamd_port = int(os.environ.get("SMSW_CLAMD_PORT", "3310"))
        self.poll_seconds = max(
            1, min(60, int(os.environ.get("SMSW_WORKER_POLL_SECONDS", "3")))
        )
        self.batch_size = max(
            1, min(50, int(os.environ.get("SMSW_WORKER_BATCH_SIZE", "10")))
        )

        self.pool: AsyncConnectionPool[AsyncConnection[DbRow]] = AsyncConnectionPool(
            conninfo=self.database_url,
            min_size=1,
            max_size=3,
            open=False,
            kwargs={
                "row_factory": dict_row,
                "autocommit": False,
                "application_name": "smsw-isp-document-scanner",
                "prepare_threshold": None,
            },
        )
        self.http = httpx.AsyncClient(
            follow_redirects=False,
            timeout=httpx.Timeout(45.0, connect=10.0),
            limits=httpx.Limits(max_connections=5, max_keepalive_connections=2),
        )

    @staticmethod
    def _required(name: str) -> str:
        value = os.environ.get(name, "").strip()
        if not value:
            raise RuntimeError(f"Required worker setting is missing: {name}")
        return value

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[AsyncConnection[DbRow]]:
        async with self.pool.connection() as conn, conn.transaction():
            await conn.execute("SET LOCAL ROLE worker_runtime")
            await conn.execute(
                "select set_config('request.jwt.claims', '{}', true), "
                "set_config('request.id', %s, true)",
                (self.worker_id,),
            )
            cursor = await conn.execute(
                "select current_user as current_role, session_user as login_role, "
                "(select rolbypassrls from pg_catalog.pg_roles "
                "where rolname = current_user) as bypass_rls"
            )
            identity = await cursor.fetchone()
            if (
                identity is None
                or identity["current_role"] != "worker_runtime"
                or identity["login_role"] != "smsw_worker"
                or identity["bypass_rls"] is not False
            ):
                raise RuntimeError(
                    "Worker database identity is not least-privilege smsw_worker"
                )
            yield conn

    async def storage_request(
        self,
        method: str,
        bucket: str,
        path: str,
        *,
        content: bytes | None = None,
        mime_type: str | None = None,
        upsert: bool = False,
    ) -> bytes:
        if bucket not in {QUARANTINE_BUCKET, FINAL_BUCKET}:
            raise ScanPermanentError("INVALID_STORAGE_BUCKET")
        if not STORAGE_PATH_PATTERN.fullmatch(path):
            raise ScanPermanentError("INVALID_STORAGE_PATH")

        url = (
            f"{self.supabase_url}/storage/v1/object/{bucket}/"
            f"{quote(path, safe='/')}"
        )
        headers = {
            "apikey": self.storage_key,
            "authorization": f"Bearer {self.storage_key}",
        }
        if mime_type:
            headers["content-type"] = mime_type
        if upsert:
            headers["x-upsert"] = "true"

        try:
            async with self.http.stream(
                method, url, content=content, headers=headers
            ) as response:
                if method == "DELETE" and response.status_code == 404:
                    return b""
                if response.status_code >= 500 or response.status_code in {408, 425, 429}:
                    raise ScanTransientError("STORAGE_TEMPORARY_ERROR")
                if response.status_code >= 300:
                    logger.warning(
                        "storage operation rejected",
                        extra={"operation": method, "status": response.status_code},
                    )
                    raise ScanTransientError("STORAGE_OPERATION_REJECTED")
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(body) + len(chunk) > MAX_FILE_BYTES:
                        raise ScanPermanentError("FILE_TOO_LARGE")
                    body.extend(chunk)
                return bytes(body)
        except httpx.HTTPError as exc:
            raise ScanTransientError("STORAGE_UNAVAILABLE") from exc

    async def clamav_scan(self, data: bytes) -> bool:
        """Return True for clean, False for malware; raise for protocol failures."""
        writer: asyncio.StreamWriter | None = None
        try:
            reader, writer = await asyncio.wait_for(
                asyncio.open_connection(self.clamd_host, self.clamd_port),
                timeout=10,
            )
            writer.write(b"zINSTREAM\0")
            for offset in range(0, len(data), 64 * 1024):
                chunk = data[offset : offset + 64 * 1024]
                writer.write(struct.pack("!I", len(chunk)))
                writer.write(chunk)
            writer.write(struct.pack("!I", 0))
            await writer.drain()
            response = await asyncio.wait_for(reader.readuntil(b"\\0"), timeout=90)
        except (OSError, asyncio.TimeoutError, asyncio.IncompleteReadError) as exc:
            raise ScanTransientError("CLAMAV_UNAVAILABLE") from exc
        finally:
            if writer is not None:
                writer.close()
                with suppress(OSError, RuntimeError):
                    await writer.wait_closed()

        result = response.removesuffix(b"\\0").strip()
        if result.endswith(b" OK"):
            return True
        if result.endswith(b" FOUND"):
            return False
        raise ScanTransientError("CLAMAV_PROTOCOL_ERROR")

    async def mark_result(
        self,
        document_id: uuid.UUID,
        *,
        status: str,
        bucket: str,
        path: str,
        error_code: str | None,
    ) -> None:
        if status not in {"clean", "infected"}:
            raise ValueError("invalid scan result")

        async with self.transaction() as conn:
            cursor = await conn.execute(
                """
                update partner.isp_partner_documents
                   set scan_status = %s,
                       storage_bucket = %s,
                       storage_object_path = %s,
                       scan_completed_at = now(),
                       scan_engine = 'clamd',
                       scan_error_code = %s
                 where id = %s
                   and scan_status = 'pending'
                   and storage_bucket = %s
                   and storage_object_path = %s
                """,
                (
                    status,
                    bucket,
                    path,
                    error_code,
                    document_id,
                    QUARANTINE_BUCKET,
                    path,
                ),
            )
            if cursor.rowcount != 1:
                check = await conn.execute(
                    """
                    select scan_status, storage_bucket
                      from partner.isp_partner_documents
                     where id = %s
                    """,
                    (document_id,),
                )
                existing = await check.fetchone()
                if (
                    existing
                    and existing["scan_status"] == "clean"
                    and existing["storage_bucket"] == FINAL_BUCKET
                ):
                    return
                raise ScanTransientError("DOCUMENT_STATE_CHANGED")

            metadata = json.dumps(
                {
                    "scanner": "clamd",
                    "scan_status": status,
                    "error_code": error_code,
                },
                separators=(",", ":"),
            )
            await conn.execute(
                "select audit.record(%s, %s, %s, 'success', %s, %s::jsonb)",
                (
                    f"isp_partner.document.scan_{status}",
                    "isp_partner_document",
                    document_id,
                    error_code,
                    metadata,
                ),
            )

    async def mark_terminal_failure(
        self, document_id: uuid.UUID, error_code: str
    ) -> None:
        async with self.transaction() as conn:
            cursor = await conn.execute(
                """
                update partner.isp_partner_documents
                   set scan_status = 'failed',
                       scan_completed_at = now(),
                       scan_engine = 'clamd',
                       scan_error_code = %s
                 where id = %s
                   and scan_status = 'pending'
                   and storage_bucket = %s
                """,
                (error_code[:64], document_id, QUARANTINE_BUCKET),
            )
            if cursor.rowcount:
                await conn.execute(
                    "select audit.record('isp_partner.document.scan_failed', "
                    "'isp_partner_document', %s, 'failure', %s, '{}'::jsonb)",
                    (document_id, error_code[:64]),
                )

    async def scan_document(self, document_id: uuid.UUID) -> None:
        async with self.transaction() as conn:
            cursor = await conn.execute(
                """
                select id, storage_bucket, storage_object_path, mime_type,
                       file_size_bytes, checksum_sha256, scan_status
                  from partner.isp_partner_documents
                 where id = %s
                """,
                (document_id,),
            )
            document = await cursor.fetchone()

        if document is None:
            return
        path = document["storage_object_path"]
        if (
            document["scan_status"] == "clean"
            and document["storage_bucket"] == FINAL_BUCKET
        ):
            await self.storage_request("DELETE", QUARANTINE_BUCKET, path)
            return
        if (
            document["scan_status"] != "pending"
            or document["storage_bucket"] != QUARANTINE_BUCKET
        ):
            raise ScanPermanentError("DOCUMENT_NOT_IN_QUARANTINE")
        if document["mime_type"] not in ALLOWED_MIME_TYPES:
            raise ScanPermanentError("UNSUPPORTED_DOCUMENT_MIME")
        if not 1 <= document["file_size_bytes"] <= MAX_FILE_BYTES:
            raise ScanPermanentError("INVALID_DOCUMENT_SIZE")

        async with self.transaction() as conn:
            await conn.execute(
                """
                update partner.isp_partner_documents
                   set scan_started_at = coalesce(scan_started_at, now()),
                       scan_engine = 'clamd'
                 where id = %s
                   and scan_status = 'pending'
                   and storage_bucket = %s
                """,
                (document_id, QUARANTINE_BUCKET),
            )

        data = await self.storage_request("GET", QUARANTINE_BUCKET, path)
        if len(data) != document["file_size_bytes"]:
            raise ScanPermanentError("FILE_SIZE_MISMATCH")
        if hashlib.sha256(data).hexdigest() != document["checksum_sha256"]:
            raise ScanPermanentError("CHECKSUM_MISMATCH")
        if not await self.clamav_scan(data):
            await self.mark_result(
                document_id,
                status="infected",
                bucket=QUARANTINE_BUCKET,
                path=path,
                error_code="MALWARE_DETECTED",
            )
            return

        await self.storage_request(
            "POST",
            FINAL_BUCKET,
            path,
            content=data,
            mime_type=document["mime_type"],
            upsert=True,
        )
        await self.mark_result(
            document_id,
            status="clean",
            bucket=FINAL_BUCKET,
            path=path,
            error_code=None,
        )
        await self.storage_request("DELETE", QUARANTINE_BUCKET, path)

    async def claim(self) -> list[DbRow]:
        async with self.transaction() as conn:
            cursor = await conn.execute(
                "select * from integration.claim_isp_document_scan_events(%s, %s, %s)",
                (self.worker_id, self.batch_size, timedelta(minutes=2)),
            )
            return list(await cursor.fetchall())

    async def settle(
        self, event_id: uuid.UUID, success: bool, error_code: str | None
    ) -> None:
        async with self.transaction() as conn:
            await conn.execute(
                "select integration.settle_outbox_event(%s, %s, %s, %s)",
                (event_id, self.worker_id, success, error_code),
            )

    async def process_event(self, event: DbRow) -> None:
        event_id = event["id"]
        try:
            document_id = uuid.UUID(
                str(event["payload_minimized"]["document_id"])
            )
        except (KeyError, TypeError, ValueError):
            await self.settle(event_id, False, "INVALID_EVENT_PAYLOAD")
            return

        try:
            await self.scan_document(document_id)
            await self.settle(event_id, True, None)
            logger.info(
                "ISP document scan event processed",
                extra={"event_id": str(event_id)},
            )
        except ScanPermanentError as exc:
            code = str(exc)[:64]
            try:
                await self.mark_terminal_failure(document_id, code)
            except Exception:
                logger.exception(
                    "terminal scan result could not be persisted",
                    extra={"event_id": str(event_id)},
                )
                await self.settle(event_id, False, "SCAN_RESULT_PERSIST_FAILED")
                return
            await self.settle(event_id, True, code)
        except ScanTransientError as exc:
            code = str(exc)[:64]
            if event["attempts"] >= event["max_attempts"]:
                await self.mark_terminal_failure(document_id, code)
            await self.settle(event_id, False, code)
            logger.warning(
                "ISP document scan will retry",
                extra={"event_id": str(event_id), "error_code": code},
            )
        except Exception:
            logger.exception(
                "unexpected ISP document scanner failure",
                extra={"event_id": str(event_id)},
            )
            if event["attempts"] >= event["max_attempts"]:
                await self.mark_terminal_failure(
                    document_id, "SCANNER_INTERNAL_ERROR"
                )
            await self.settle(event_id, False, "SCANNER_INTERNAL_ERROR")

    async def run(self) -> None:
        await self.pool.open(wait=True)
        try:
            while True:
                events = await self.claim()
                if not events:
                    await asyncio.sleep(self.poll_seconds)
                    continue
                for event in events:
                    try:
                        await self.process_event(event)
                    except Exception:
                        logger.exception(
                            "outbox event processing failed",
                            extra={"event_id": str(event["id"])},
                        )
        finally:
            await self.pool.close()
            await self.http.aclose()


async def main() -> None:
    logging.basicConfig(
        level=os.environ.get("SMSW_LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    await Worker().run()


if __name__ == "__main__":
    asyncio.run(main())
