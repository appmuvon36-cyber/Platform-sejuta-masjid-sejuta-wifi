"""Application-layer protection for household PII (DATABASE_SCHEMA §4.4).

* ``*_ciphertext`` columns hold AES-256-GCM output: ``nonce || ciphertext||tag``.
  The key never reaches the database; its version is stored next to the data
  (``key_version``) so keys can be rotated without re-encrypting at once.
  The associated data binds each value to its column, so a ciphertext copied
  into another column fails to decrypt.
* ``*_hmac`` / ``deduplication_key`` columns hold keyed HMAC-SHA256 digests so
  duplicates can be detected without storing or comparing raw phone numbers.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_NONCE_BYTES = 12
_REFERENCE_PREFIX = "HIF-"


class PiiProtector:
    def __init__(self, encryption_key: bytes, key_version: int, hmac_secret: bytes) -> None:
        if len(encryption_key) != 32:
            raise ValueError("AES-256-GCM requires a 32 byte key")
        self._aead = AESGCM(encryption_key)
        self._hmac_secret = hmac_secret
        self.key_version = key_version

    def encrypt(self, plaintext: str, *, purpose: str) -> bytes:
        nonce = secrets.token_bytes(_NONCE_BYTES)
        sealed = self._aead.encrypt(nonce, plaintext.encode(), self._aad(purpose))
        return nonce + sealed

    def decrypt(self, blob: bytes, *, purpose: str) -> str:
        nonce, sealed = blob[:_NONCE_BYTES], blob[_NONCE_BYTES:]
        return self._aead.decrypt(nonce, sealed, self._aad(purpose)).decode()

    def digest(self, purpose: str, value: str) -> str:
        message = f"{purpose}:{value}".encode()
        return hmac.new(self._hmac_secret, message, hashlib.sha256).hexdigest()

    def _aad(self, purpose: str) -> bytes:
        return f"smsw:{purpose}:v{self.key_version}".encode()


def canonical_phone(digits: str) -> str:
    """Canonical Indonesian form used only for digests: 0812… / 812… / 62812… → 62812…."""
    if digits.startswith("62"):
        return digits
    if digits.startswith("0"):
        return "62" + digits[1:]
    if digits.startswith("8"):
        return "62" + digits
    return digits


def new_public_reference() -> str:
    """Opaque, unguessable receipt reference (≈144 bits) shown once to the household."""
    return _REFERENCE_PREFIX + secrets.token_urlsafe(18)


def reference_digest(reference: str) -> str:
    """Only the SHA-256 of the reference is stored; lookups hash the presented value."""
    return hashlib.sha256(reference.encode()).hexdigest()
