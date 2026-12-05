import uuid

import pytest

from app.core.csrf import issue_token, verify_origin, verify_token
from app.core.errors import Forbidden

SECRET = b"s" * 32


def test_valid_token_round_trip() -> None:
    session = uuid.uuid4()
    token = issue_token(SECRET, session)
    verify_token(SECRET, session, token, token)


def test_header_must_match_cookie() -> None:
    session = uuid.uuid4()
    with pytest.raises(Forbidden):
        verify_token(SECRET, session, issue_token(SECRET, session), issue_token(SECRET, session))


def test_token_is_bound_to_session() -> None:
    token = issue_token(SECRET, uuid.uuid4())
    with pytest.raises(Forbidden):
        verify_token(SECRET, uuid.uuid4(), token, token)


def test_forged_signature_rejected() -> None:
    session = uuid.uuid4()
    forged = "nonce.forged"
    with pytest.raises(Forbidden):
        verify_token(SECRET, session, forged, forged)


@pytest.mark.parametrize(("header", "cookie"), [(None, "x.y"), ("x.y", None), (None, None)])
def test_missing_parts_rejected(header: str | None, cookie: str | None) -> None:
    with pytest.raises(Forbidden):
        verify_token(SECRET, uuid.uuid4(), header, cookie)


def test_origin_allow_list() -> None:
    allowed = ("https://app.example.org",)
    verify_origin(None, allowed)
    verify_origin("https://app.example.org", allowed)
    with pytest.raises(Forbidden):
        verify_origin("https://evil.example", allowed)
