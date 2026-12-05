"""Server-side client for the Supabase Storage REST API.

Only the API talks to Storage; the browser uploads through the API, which
validates the file first. Every URL is the configured project URL plus a
constant path; bucket names come from constants and object paths are built by
the API from a fixed prefix and a random UUID (no caller-controlled segments).
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import httpx

from app.core.errors import ServiceUnavailable, UpstreamError

logger = logging.getLogger("smsw.storage")

DOCUMENTS_BUCKET = "mosque-documents"
ISP_DOCUMENTS_BUCKET = "isp-documents"
ISP_DOCUMENT_QUARANTINE_BUCKET = "isp-document-quarantine"
PUBLIC_MEDIA_BUCKET = "public-media"

_SAFE_PATH = re.compile(r"^[a-z0-9-]+(/[a-z0-9-]+)*/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$")
_SAFE_BUCKET = re.compile(r"^[a-z0-9-]{3,63}$")


@dataclass(frozen=True, slots=True)
class SignedUrl:
    url: str
    expires_at: datetime


def _check(bucket: str, path: str) -> None:
    if not _SAFE_BUCKET.fullmatch(bucket) or not _SAFE_PATH.fullmatch(path):
        raise ValueError("unsafe storage location")


class StorageClient:
    def __init__(self, project_url: str, secret_key: str | None, http: httpx.AsyncClient) -> None:
        self._base = f"{project_url.rstrip('/')}/storage/v1"
        self._key = secret_key
        self._http = http

    @property
    def enabled(self) -> bool:
        return bool(self._key)

    def _headers(self) -> dict[str, str]:
        if not self._key:
            raise ServiceUnavailable(message="File uploads are not configured.")
        return {"apikey": self._key, "authorization": f"Bearer {self._key}"}

    def public_url(self, bucket: str, path: str) -> str:
        _check(bucket, path)
        return f"{self._base}/object/public/{bucket}/{path}"

    async def upload(
        self, bucket: str, path: str, data: bytes, content_type: str, *,
        cache_control: str = "max-age=31536000",
    ) -> None:
        _check(bucket, path)
        headers = {
            **self._headers(),
            "content-type": content_type,
            "x-upsert": "false",
            "cache-control": cache_control,
        }
        try:
            response = await self._http.post(
                f"{self._base}/object/{bucket}/{path}", content=data, headers=headers, timeout=60
            )
        except httpx.HTTPError as exc:
            logger.warning("storage upload failed", extra={"error_type": type(exc).__name__})
            raise UpstreamError() from exc
        if response.status_code >= 300:
            logger.warning("storage upload rejected", extra={"status": response.status_code})
            raise UpstreamError()

    async def delete(self, bucket: str, path: str) -> None:
        _check(bucket, path)
        try:
            response = await self._http.delete(
                f"{self._base}/object/{bucket}/{path}", headers=self._headers(), timeout=30
            )
        except httpx.HTTPError as exc:
            logger.warning("storage delete failed", extra={"error_type": type(exc).__name__})
            raise UpstreamError() from exc
        if response.status_code >= 300 and response.status_code != 404:
            logger.warning("storage delete rejected", extra={"status": response.status_code})
            raise UpstreamError()

    async def download(self, bucket: str, path: str, *, max_bytes: int) -> bytes:
        _check(bucket, path)
        try:
            async with self._http.stream(
                "GET", f"{self._base}/object/{bucket}/{path}",
                headers=self._headers(), timeout=60,
            ) as response:
                if response.status_code >= 300:
                    raise UpstreamError()
                chunks: list[bytes] = []
                size = 0
                async for chunk in response.aiter_bytes():
                    size += len(chunk)
                    if size > max_bytes:
                        raise UpstreamError()
                    chunks.append(chunk)
                return b"".join(chunks)
        except httpx.HTTPError as exc:
            logger.warning("storage download failed", extra={"error_type": type(exc).__name__})
            raise UpstreamError() from exc

    async def move(self, bucket: str, source_path: str, destination_path: str) -> None:
        _check(bucket, source_path)
        _check(bucket, destination_path)
        try:
            response = await self._http.post(
                f"{self._base}/object/move",
                json={"bucketId": bucket, "sourceKey": source_path, "destinationKey": destination_path},
                headers=self._headers(),
                timeout=30,
            )
        except httpx.HTTPError as exc:
            logger.warning("storage move failed", extra={"error_type": type(exc).__name__})
            raise UpstreamError() from exc
        if response.status_code >= 300:
            logger.warning("storage move rejected", extra={"status": response.status_code})
            raise UpstreamError()

    async def signed_url(self, bucket: str, path: str, expires_in: int = 120) -> SignedUrl:
        _check(bucket, path)
        try:
            response = await self._http.post(
                f"{self._base}/object/sign/{bucket}/{path}",
                json={"expiresIn": expires_in},
                headers=self._headers(),
                timeout=15,
            )
        except httpx.HTTPError as exc:
            logger.warning("storage sign failed", extra={"error_type": type(exc).__name__})
            raise UpstreamError() from exc
        if response.status_code >= 300:
            logger.warning("storage sign rejected", extra={"status": response.status_code})
            raise UpstreamError()
        signed = response.json().get("signedURL")
        if not isinstance(signed, str) or not signed.startswith(
            f"/object/sign/{bucket}/{path}?token="
        ):
            raise UpstreamError()
        return SignedUrl(
            url=f"{self._base}{signed}",
            expires_at=datetime.now(UTC) + timedelta(seconds=expires_in),
        )
