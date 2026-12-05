"""Private Supabase Storage operations used only by the worker."""

from __future__ import annotations

import httpx


class StorageNotFound(Exception):
    """The requested private object does not exist."""


class PrivateStorage:
    def __init__(self, base_url: str, secret: str, http: httpx.AsyncClient) -> None:
        self.base_url = f"{base_url.rstrip('/')}/storage/v1"
        self.headers = {"apikey": secret, "authorization": f"Bearer {secret}"}
        self.http = http

    async def download(self, bucket: str, path: str, max_bytes: int) -> bytes:
        response = await self.http.get(
            f"{self.base_url}/object/{bucket}/{path}",
            headers=self.headers,
            timeout=60,
        )
        if response.status_code == 404:
            raise StorageNotFound()
        response.raise_for_status()
        if len(response.content) > max_bytes:
            raise ValueError("OBJECT_SIZE_LIMIT")
        return response.content

    async def move(self, bucket: str, source: str, destination: str) -> None:
        response = await self.http.post(
            f"{self.base_url}/object/move",
            json={"bucketId": bucket, "sourceKey": source, "destinationKey": destination},
            headers=self.headers,
            timeout=30,
        )
        response.raise_for_status()

    async def copy(
        self, source_bucket: str, source: str, destination_bucket: str, destination: str
    ) -> None:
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
        response = await self.http.delete(
            f"{self.base_url}/object/{bucket}/{path}",
            headers=self.headers,
            timeout=30,
        )
        if response.status_code not in {200, 204, 404}:
            response.raise_for_status()

    async def promote(
        self, source_bucket: str, source: str, destination_bucket: str, destination: str,
        max_bytes: int, expected_sha256: str,
    ) -> None:
        # Recover safely when a previous attempt copied the destination but
        # failed before deleting the quarantine source.
        try:
            existing = await self.download(destination_bucket, destination, max_bytes)
        except StorageNotFound:
            await self.copy(source_bucket, source, destination_bucket, destination)
            existing = await self.download(destination_bucket, destination, max_bytes)
        import hashlib
        if hashlib.sha256(existing).hexdigest() != expected_sha256:
            raise ValueError("PROMOTED_OBJECT_CHECKSUM_MISMATCH")
        await self.delete(source_bucket, source)
