from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from cryptography.exceptions import InvalidTag

from app.core.errors import ValidationFailed
from app.core.pagination import as_datetime, as_uuid, decode_cursor, encode_cursor, next_cursor
from app.core.pii import PiiProtector, canonical_phone, new_public_reference, reference_digest
from app.modules.mosque.service import make_slug
from app.modules.public_catalog.repository import like_pattern

KEY = bytes(range(32))


def test_encryption_round_trip_is_bound_to_purpose() -> None:
    pii = PiiProtector(KEY, 1, b"h" * 32)
    blob = pii.encrypt("Jl. Sarijadi 10", purpose="address_line")
    assert b"Sarijadi" not in blob
    assert pii.decrypt(blob, purpose="address_line") == "Jl. Sarijadi 10"
    assert pii.encrypt("x", purpose="phone") != pii.encrypt("x", purpose="phone")  # random nonce
    with pytest.raises(InvalidTag):
        pii.decrypt(blob, purpose="household_name")


def test_phone_digest_is_notation_independent() -> None:
    pii = PiiProtector(KEY, 1, b"h" * 32)
    digests = {pii.digest("phone", canonical_phone(p)) for p in ("081234", "6281234", "81234")}
    assert len(digests) == 1


def test_public_reference_is_opaque_and_only_hashed() -> None:
    reference = new_public_reference()
    assert reference.startswith("HIF-")
    assert len(reference) == 28
    assert reference_digest(reference) != reference
    assert len(reference_digest(reference)) == 64


def test_cursor_round_trip_and_tamper_rejection() -> None:
    at, row_id = datetime(2026, 12, 5, tzinfo=UTC), uuid.uuid4()
    cursor = encode_cursor([at, row_id])
    assert decode_cursor(cursor, (as_datetime, as_uuid)) == [at, row_id]
    for bad in ("not-base64!", encode_cursor(["x"]), encode_cursor([1, 2])):
        with pytest.raises(ValidationFailed):
            decode_cursor(bad, (as_datetime, as_uuid))


def test_next_cursor_only_when_more_rows_exist() -> None:
    rows = [{"name": "a", "id": 1}, {"name": "b", "id": 2}]
    assert next_cursor(rows, 2, ("name", "id")) is None
    assert next_cursor(rows, 1, ("name", "id")) == encode_cursor(["a", 1])


def test_like_pattern_escapes_wildcards() -> None:
    assert like_pattern("50%_off") == "%50\\%\\_off%"
    assert like_pattern(None) is None


def test_slug_is_ascii_bounded_and_unique() -> None:
    first, second = make_slug("Masjid Raya Al-Ikhlās", 30), make_slug("Masjid Raya Al-Ikhlās", 30)
    assert first != second
    assert first.startswith("masjid-raya-al-ikh")
    assert len(first) <= 30
    assert first.isascii()
