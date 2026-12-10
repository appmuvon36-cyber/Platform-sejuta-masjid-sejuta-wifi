"""Client address resolution behind Railway and an optional Cloudflare edge."""

from ipaddress import ip_network

import pytest
from pydantic import ValidationError

from app.core.http_security import client_ip
from tests.conftest import make_settings

CDN = (ip_network("173.245.48.0/20"), ip_network("2400:cb00::/32"))


def headers(**values: str) -> list[tuple[bytes, bytes]]:
    return [(name.replace("_", "-").encode(), value.encode()) for name, value in values.items()]


def test_without_trusted_proxies_the_peer_is_used() -> None:
    assert client_ip(headers(x_forwarded_for="198.51.100.7"), "10.0.0.2", 0, CDN) == "10.0.0.2"


def test_trusted_hop_is_used_when_no_cdn_configured() -> None:
    scope = headers(x_forwarded_for="1.2.3.4, 198.51.100.7", cf_connecting_ip="203.0.113.9")
    assert client_ip(scope, "10.0.0.2", 1) == "198.51.100.7"


def test_cf_connecting_ip_used_when_hop_is_cloudflare() -> None:
    scope = headers(x_forwarded_for="203.0.113.9, 173.245.48.10", cf_connecting_ip="203.0.113.9")
    assert client_ip(scope, "10.0.0.2", 1, CDN) == "203.0.113.9"


def test_cf_connecting_ip_ipv6_edge() -> None:
    scope = headers(x_forwarded_for="2400:cb00:2049::1", cf_connecting_ip="2001:db8::5")
    assert client_ip(scope, "10.0.0.2", 1, CDN) == "2001:db8::5"


def test_spoofed_cf_header_ignored_when_request_bypasses_cdn() -> None:
    scope = headers(x_forwarded_for="198.51.100.7", cf_connecting_ip="203.0.113.9")
    assert client_ip(scope, "10.0.0.2", 1, CDN) == "198.51.100.7"


def test_invalid_cf_header_falls_back_to_hop() -> None:
    scope = headers(x_forwarded_for="173.245.48.10", cf_connecting_ip="not-an-ip")
    assert client_ip(scope, "10.0.0.2", 1, CDN) == "173.245.48.10"


def test_cdn_networks_parsed_from_csv() -> None:
    settings = make_settings(cdn_proxy_networks="173.245.48.0/20, 2400:cb00::/32")
    assert settings.cdn_proxy_networks == CDN


@pytest.mark.parametrize("value", ["173.245.48.1/20", "not-a-network"])
def test_invalid_cdn_networks_rejected(value: str) -> None:
    with pytest.raises(ValidationError):
        make_settings(cdn_proxy_networks=value)


UNSPECIFIED = ".".join(["0"] * 4)  # the address Railway logs for some CDN connections


def test_unspecified_hop_uses_cf_connecting_ip() -> None:
    scope = headers(x_forwarded_for=UNSPECIFIED, cf_connecting_ip="203.0.113.9")
    assert client_ip(scope, "10.0.0.2", 1, CDN) == "203.0.113.9"


def test_unspecified_hop_without_cdn_config_is_kept() -> None:
    scope = headers(x_forwarded_for=UNSPECIFIED, cf_connecting_ip="203.0.113.9")
    assert client_ip(scope, "10.0.0.2", 1) == UNSPECIFIED
