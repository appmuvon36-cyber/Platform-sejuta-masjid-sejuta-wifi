import pytest

from app.core.url_safety import is_safe_redirect_path


@pytest.mark.parametrize(
    "value",
    ["/", "/admin", "/mosque/dashboard?tab=kampanye", "/kampanye/abc-123", "/a/b%20c"],
)
def test_accepts_relative_paths(value: str) -> None:
    assert is_safe_redirect_path(value)


@pytest.mark.parametrize(
    "value",
    [
        "",
        "https://evil.example",
        "//evil.example",
        "/\\evil.example",
        "/%2F%2Fevil.example",
        "/%252F%252Fevil.example",
        "javascript:alert(1)",
        "/admin\nSet-Cookie:x=1",
        "/%0d%0aLocation:%20https://evil",
        "/../etc/passwd",
        "/a/%2e%2e/b",
        "admin",
        "/" + "a" * 600,
    ],
)
def test_rejects_unsafe_targets(value: str) -> None:
    assert not is_safe_redirect_path(value)
