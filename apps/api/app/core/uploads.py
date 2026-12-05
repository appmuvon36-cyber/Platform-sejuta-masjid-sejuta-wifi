"""Binary upload intake: bounded body reading and content sniffing.

Upload routes take the raw file as the request body (no multipart parsing).
The declared Content-Type must match the file's magic bytes, so a renamed
executable or HTML page is rejected before anything reaches Storage.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass

from fastapi import Request

from app.core.errors import PayloadTooLarge, UnsupportedMediaType, ValidationFailed

DOCUMENT_TYPES = frozenset({"application/pdf", "image/jpeg", "image/png", "image/webp"})
IMAGE_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})
EXTENSIONS = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
IMAGE_MAX_BYTES = 5_242_880

# Upload endpoints accept these media types as the raw body; the request guard
# lets them through only on paths matching UPLOAD_PATH.
UPLOAD_MEDIA_TYPES = DOCUMENT_TYPES
UPLOAD_PATH = re.compile(
    r"^/api/v1/(mosques/[0-9a-f-]{36}/(documents|gallery)|admin/isp/partners/[0-9a-f-]{36}/documents|admin/content/(media|gallery))$"
)

_FILENAME_UNSAFE = re.compile(r"[^\w .()-]", re.UNICODE)


@dataclass(frozen=True, slots=True)
class UploadedFile:
    data: bytes
    mime_type: str
    extension: str
    sha256: str

    @property
    def size(self) -> int:
        return len(self.data)


def sniff(data: bytes) -> str | None:
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def clean_filename(value: str) -> str:
    """Display-only original filename: strip paths and unsafe characters."""
    name = value.replace("\\", "/").rsplit("/", 1)[-1]
    name = _FILENAME_UNSAFE.sub("_", name).strip(" .")
    if not name:
        raise ValidationFailed(details=[{"field": "filename", "issue": "invalid"}])
    return name[:255]


async def read_upload(request: Request, allowed: frozenset[str], max_bytes: int) -> UploadedFile:
    declared = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if declared not in allowed:
        raise UnsupportedMediaType()
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > max_bytes:
            raise PayloadTooLarge()
        chunks.append(chunk)
    data = b"".join(chunks)
    if not data:
        raise ValidationFailed(details=[{"field": "file", "issue": "empty"}])
    if sniff(data) != declared:
        raise UnsupportedMediaType(message="The file content does not match its type.")
    return UploadedFile(
        data=data,
        mime_type=declared,
        extension=EXTENSIONS[declared],
        sha256=hashlib.sha256(data).hexdigest(),
    )
