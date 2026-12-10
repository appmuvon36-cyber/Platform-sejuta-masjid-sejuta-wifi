"""Private Supabase Storage operations used only by the worker."""

from __future__ import annotations

import hashlib
import re

import httpx


class StorageNotFound(Exception):
    """The requested private object does not exist."""


_ISP_PATH = re.compile(r"^(quarantine|verified)/isp/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$")
_MOSQUE_PATH = re.compile(r"^mosque/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$")
_SAFE_LOCATIONS = {
    "isp-document-quarantine": _ISP_PATH,
    "isp-documents": _ISP_PATH,
    "mosque-documents": _MOSQUE_PATH,
}


def _validate_location(bucket: str, path: str) -> None:
    pattern = _SAFE_LOCATIONS.get(bucket)
    if pattern is None or not pattern.fullmatch(path):
        raise ValueError("UNSAFE_PRIVATE_STORAGE_LOCATION")


class PrivateStorage:
    def __init__(self, base_url: str, secret: str, http: httpx.AsyncClient) -> None:
        self.base_url = f"{base_url.rstrip('/')}/storage/v1"
        self.headers = {"apikey": secret, "authorization": f"Bearer {secret}"}
        self.http = http

    async def download(self, bucket: str, path: str, max_bytes: int) -> bytes:
        _validate_location(bucket, path)
        try:
            async with self.http.stream(
                "GET",
                f"{self.base_url}/object/{bucket}/{path}",
                headers=self.headers,
                timeout=60,
            ) as response:
                if response.status_code == 404:
                    raise StorageNotFound()
                response.raise_for_status()
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(body) + len(chunk) > max_bytes:
                        raise ValueError("OBJECT_SIZE_LIMIT")
                    body.extend(chunk)
                return bytes(body)
        except httpx.HTTPError:
            raise

    async def copy(
        self, source_bucket: str, source: str, destination_bucket: str, destination: str
    ) -> None:
        _validate_location(source_bucket, source)
        _validate_location(destination_bucket, destination)
        response = await self.http.post(
            f"{self.base_url}/object/copy",
            json={
                "bucketId": source_bucket,
                "sourceKey": source,
                "destinationBucket": destination_bucket,
                "destinationKey": destination,
            },
            headers=self.headers,
            timeout=30,
        )
        response.raise_for_status()

    async def delete(self, bucket: str, path: str) -> None:
        _validate_location(bucket, path)
        response = await self.http.delete(
            f"{self.base_url}/object/{bucket}/{path}",
            headers=self.headers,
            timeout=30,
        )
        if response.status_code not in {200, 204, 404}:
            response.raise_for_status()

    async def promote(
        self,
        source_bucket: str,
        source: str,
        destination_bucket: str,
        destination: str,
        max_bytes: int,
        expected_sha256: str,
    ) -> None:
        # Recover safely when a previous attempt copied the destination but
        # failed before deleting the quarantine source.
        try:
            existing = await self.download(destination_bucket, destination, max_bytes)
        except StorageNotFound:
            await self.copy(source_bucket, source, destination_bucket, destination)
            existing = await self.download(destination_bucket, destination, max_bytes)
        if hashlib.sha256(existing).hexdigest() != expected_sha256:
            raise ValueError("PROMOTED_OBJECT_CHECKSUM_MISMATCH")
        await self.delete(source_bucket, source)
