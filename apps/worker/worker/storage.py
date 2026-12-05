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
