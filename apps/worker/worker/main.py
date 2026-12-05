"""Durable outbox consumer and ISP document malware-scanning workflow."""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import signal
import uuid
from contextlib import suppress
from typing import Any

import httpx
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from worker.config import Settings
from worker.scanner import MalwareFound, ScanUnavailable, scan_with_clamav
from worker.storage import PrivateStorage, StorageNotFound

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("smsw.worker")

QUARANTINE_BUCKET = "isp-document-quarantine"
VERIFIED_BUCKET = "isp-documents"
ALLOWED_MIME = {"application/pdf", "image/jpeg", "image/png"}


def sniff(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    return None


class WorkerDatabase:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.pool: AsyncConnectionPool[AsyncConnection[dict[str, Any]]] = AsyncConnectionPool(
            conninfo=settings.database_url,
            min_size=1,
            max_size=4,
            open=False,
            kwargs={"row_factory": dict_row, "autocommit": False, "prepare_threshold": None},
        )

    async def open(self) -> None:
        await self.pool.open(wait=True)
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)

    async def close(self) -> None:
        await self.pool.close()

    async def activate(self, conn: AsyncConnection[dict[str, Any]]) -> None:
        await conn.execute("SET LOCAL ROLE worker_runtime")
        cur = await conn.execute(
            "select current_user as current_role, session_user as login_role, "
            "(select rolbypassrls from pg_catalog.pg_roles where rolname = current_user) as bypass_rls"
        )
        row = await cur.fetchone()
        if (
            row is None
            or row["current_role"] != "worker_runtime"
            or row["login_role"] != self.settings.expected_login_role
            or row["bypass_rls"] is not False
        ):
            raise RuntimeError("WORKER_DATABASE_ROLE_INVALID")

    async def claim(self, worker_id: str, limit: int, lease_seconds: int) -> list[dict[str, Any]]:
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)
            cur = await conn.execute(
                "select * from integration.claim_isp_document_scan_events(%s, %s, (%s || ' seconds')::interval)",
                (worker_id, limit, lease_seconds),
            )
            return list(await cur.fetchall())

    async def document(self, document_id: uuid.UUID) -> dict[str, Any] | None:
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)
            cur = await conn.execute(
                """
                select id, storage_bucket, storage_object_path, mime_type,
                       file_size_bytes, checksum_sha256, scan_status
                  from partner.isp_partner_documents
                 where id = %s
                """,
                (document_id,),
            )
            return await cur.fetchone()

    async def mark_scan_started(self, document_id: uuid.UUID) -> None:
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)
            await conn.execute(
                """
                update partner.isp_partner_documents
                   set scan_started_at = coalesce(scan_started_at, now()),
                       scan_engine = 'clamd'
                 where id = %s and scan_status = 'pending'
                   and storage_bucket = 'isp-document-quarantine'
                """,
                (document_id,),
            )

    async def settle(
        self,
        worker_id: str,
        event_id: uuid.UUID,
        *,
        success: bool,
        error_code: str | None = None,
        scan_result: tuple[uuid.UUID, str, str | None] | None = None,
    ) -> None:
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)
            if scan_result is not None:
                document_id, status, destination = scan_result
                if destination is None:
                    await conn.execute(
                        """
                        update partner.isp_partner_documents
                           set scan_status = %s,
                               scan_completed_at = now(),
                               scan_engine = 'clamd',
                               scan_error_code = %s
                         where id = %s and scan_status = 'pending'
                        """,
                        (status, "MALWARE_DETECTED" if status == "infected" else None, document_id),
                    )
                else:
                    await conn.execute(
                        """
                        update partner.isp_partner_documents
                           set scan_status = 'clean',
                               storage_bucket = %s,
                               storage_object_path = %s,
                               scan_completed_at = now(),
                               scan_engine = 'clamd',
                               scan_error_code = null
                         where id = %s and scan_status = 'pending'
                        """,
                        (VERIFIED_BUCKET, destination, document_id),
                    )
                await conn.execute(
                    "select audit.record(%s, %s, %s, %s, %s, %s::jsonb)",
                    (
                        "isp_partner.document.scan",
                        "isp_partner_document",
                        document_id,
                        "success",
                        status.upper(),
                        json.dumps({"scanner": "clamav", "scan_status": status}),
                    ),
                )
            await conn.execute(
                "select integration.settle_outbox_event(%s, %s, %s, %s)",
                (event_id, worker_id, success, error_code),
            )

    async def settle_error(
        self, worker_id: str, event_id: uuid.UUID, code: str, *,
        document_id: uuid.UUID | None = None, terminal: bool = False,
    ) -> None:
        async with self.pool.connection() as conn, conn.transaction():
            await self.activate(conn)
            if terminal and document_id is not None:
                cur = await conn.execute(
                    """
                    update partner.isp_partner_documents
                       set scan_status = 'failed',
                           scan_completed_at = now(),
                           scan_engine = 'clamd',
                           scan_error_code = %s
                     where id = %s and scan_status = 'pending'
                       and storage_bucket = 'isp-document-quarantine'
                    """,
                    (code[:64], document_id),
                )
                if cur.rowcount:
                    await conn.execute(
                        "select audit.record('isp_partner.document.scan_failed', "
                        "'isp_partner_document', %s, 'failure', %s, '{}'::jsonb)",
                        (document_id, code[:64]),
                    )
            await conn.execute(
                "select integration.settle_outbox_event(%s, %s, false, %s)",
                (event_id, worker_id, code[:64]),
            )


class DocumentProcessor:
    def __init__(
        self, settings: Settings, db: WorkerDatabase, storage: PrivateStorage, worker_id: str
    ) -> None:
        self.settings = settings
        self.db = db
        self.storage = storage
        self.worker_id = worker_id

    async def _settle_failure(
        self, event: dict[str, Any], event_id: uuid.UUID, code: str,
        document_id: uuid.UUID | None = None,
    ) -> None:
        terminal = event["attempts"] >= event["max_attempts"]
        await self.db.settle_error(
            self.worker_id, event_id, code,
            document_id=document_id, terminal=terminal,
        )

    async def process(self, event: dict[str, Any]) -> None:
        event_id = event["id"]
        payload = event["payload_minimized"]
        if isinstance(payload, str):
            payload = json.loads(payload)
        if event["event_type"] != "isp.document.scan_requested":
            await self._settle_failure(event, event_id, "UNSUPPORTED_EVENT_TYPE")
            return
        try:
            document_id = uuid.UUID(str(payload["document_id"]))
        except (KeyError, ValueError, TypeError):
            await self._settle_failure(event, event_id, "INVALID_DOCUMENT_EVENT")
            return

        document = await self.db.document(document_id)
        if document is None or document["scan_status"] in {"clean", "infected", "failed"}:
            await self.db.settle(
                self.worker_id, event_id, success=True
            )
            return
        if document["mime_type"] not in ALLOWED_MIME:
            await self._settle_failure(event, event_id, "UNSUPPORTED_DOCUMENT_MIME", document_id)
            return
        if document["storage_bucket"] != QUARANTINE_BUCKET:
            await self._settle_failure(event, event_id, "DOCUMENT_NOT_IN_QUARANTINE", document_id)
            return

        source = document["storage_object_path"]
        destination = source.replace("quarantine/", "verified/", 1)
        await self.db.mark_scan_started(document_id)
        try:
            try:
                data = await self.storage.download(
                    QUARANTINE_BUCKET, source, self.settings.max_document_bytes
                )
                already_promoted = False
            except StorageNotFound:
                data = await self.storage.download(
                    VERIFIED_BUCKET, destination, self.settings.max_document_bytes
                )
                already_promoted = True

            if len(data) != document["file_size_bytes"]:
                raise ValueError("DOCUMENT_SIZE_MISMATCH")
            if hashlib.sha256(data).hexdigest() != document["checksum_sha256"]:
                raise ValueError("DOCUMENT_CHECKSUM_MISMATCH")
            if sniff(data) != document["mime_type"]:
                raise ValueError("DOCUMENT_MIME_MISMATCH")

            await scan_with_clamav(
                self.settings.clamav_host, self.settings.clamav_port, data
            )
            if not already_promoted:
                await self.storage.promote(
                    QUARANTINE_BUCKET,
                    source,
                    VERIFIED_BUCKET,
                    destination,
                    self.settings.max_document_bytes,
                    document["checksum_sha256"],
                )
            await self.db.settle(
                self.worker_id,
                event_id,
                success=True,
                scan_result=(document_id, "clean", destination),
            )
        except MalwareFound:
            await self.db.settle(
                self.worker_id,
                event_id,
                success=True,
                scan_result=(document_id, "infected", None),
            )
        except ScanUnavailable:
            await self._settle_failure(event, event_id, "MALWARE_SCANNER_UNAVAILABLE", document_id)
        except (httpx.HTTPError, StorageNotFound):
            await self._settle_failure(event, event_id, "PRIVATE_STORAGE_UNAVAILABLE", document_id)
        except ValueError as exc:
            code = str(exc) if str(exc).startswith("DOCUMENT_") else "DOCUMENT_VALIDATION_FAILED"
            await self._settle_failure(event, event_id, code, document_id)
        except Exception:
            logger.exception("document scan processing failed", extra={"event_id": str(event_id)})
            await self._settle_failure(event, event_id, "DOCUMENT_SCAN_PROCESSING_FAILED", document_id)


async def run() -> None:
    settings = Settings.from_env()
    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        with suppress(NotImplementedError):
            loop.add_signal_handler(sig, stop.set)

    db = WorkerDatabase(settings)
    async with httpx.AsyncClient(
        follow_redirects=False,
        timeout=httpx.Timeout(60, connect=10),
        limits=httpx.Limits(max_connections=10, max_keepalive_connections=5),
    ) as http:
        storage = PrivateStorage(
            settings.supabase_url, settings.supabase_secret_key, http
        )
        worker_id = f"{settings.worker_id[:50]}-{uuid.uuid4().hex[:12]}"
        processor = DocumentProcessor(settings, db, storage, worker_id)
        await db.open()
        logger.info("worker started", extra={"worker_id": worker_id})
        try:
            while not stop.is_set():
                events = await db.claim(
                    worker_id, settings.batch_size, settings.lease_seconds
                )
                if not events:
                    try:
                        await asyncio.wait_for(stop.wait(), timeout=settings.poll_seconds)
                    except asyncio.TimeoutError:
                        pass
                    continue
                if stop.is_set():
                    break
                results = await asyncio.gather(
                    *(processor.process(event) for event in events),
                    return_exceptions=True,
                )
                failures = sum(isinstance(result, BaseException) for result in results)
                logger.info(
                    "outbox batch settled",
                    extra={"claimed": len(events), "uncaught_failures": failures},
                )
        finally:
            await db.close()
            logger.info("worker stopped", extra={"worker_id": worker_id})


if __name__ == "__main__":
    asyncio.run(run())
