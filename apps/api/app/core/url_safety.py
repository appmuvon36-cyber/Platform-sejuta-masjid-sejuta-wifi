"""Validation of user-supplied redirect targets (open redirect / URL injection).

Only same-application relative paths are accepted. Absolute URLs,
protocol-relative URLs (``//evil``), backslash tricks (``/\\evil``), encoded
separators, control characters and ``javascript:``-style schemes are rejected.
"""

from __future__ import annotations

import re
from urllib.parse import unquote, urlsplit

_ALLOWED_PATH = re.compile(r"^/[A-Za-z0-9\-._~/%?=&+]*$")
MAX_REDIRECT_LENGTH = 512


def is_safe_redirect_path(value: str) -> bool:
    if not value or len(value) > MAX_REDIRECT_LENGTH:
        return False
    if not _ALLOWED_PATH.fullmatch(value):
        return False
    decoded = value
    # Decode repeatedly to catch double-encoded separators such as %252F%252F.
    for _ in range(3):
        decoded = unquote(decoded)
    if decoded.startswith(("//", "/\\")) or "\\" in decoded:
        return False
    if any(ord(ch) < 0x20 or ord(ch) == 0x7F for ch in decoded):
        return False
    parts = urlsplit(decoded)
    if parts.scheme or parts.netloc:
        return False
    return not any(segment == ".." for segment in parts.path.split("/"))
