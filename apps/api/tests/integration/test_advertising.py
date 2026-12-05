"""Advertising lifecycle against the real schema (API_CONTRACTS §9.2): inventory,
landing host allow-list, independent review, publish gate on advertiser
verification, contextual delivery and deduplicated, bot-flagged events."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf


async def test_ad_campaign_review_publish_and_delivery(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    actors.add("maker", "advertising_operator")
    actors.add("checker", "advertising_operator")

    await actors.use("maker")
    advertiser = await api.post(
        "/api/v1/admin/advertising/advertisers",
        json={"name": "Toko Buku Uji", "billing_email": "tagihan@example.org"},
        headers=csrf(api),
    )
    assert advertiser.status_code == 201, advertiser.text
    advertiser_id = advertiser.json()["data"]["id"]
    placement = await api.post(
        "/api/v1/admin/advertising/placements",
        json={
            "key": "home.hero_banner",
            "name": "Banner utama beranda",
            "page_context": "public_home",
            "format": "banner",
        },
        headers=csrf(api),
    )
    assert placement.status_code == 201, placement.text
    placement_id = placement.json()["data"]["id"]

    created = await api.post(
        "/api/v1/admin/advertisements",
        json={
            "advertiser_id": advertiser_id,
            "name": "Promo Buku Ramadan",
            "objective": "traffic",
            "start_at": "2026-01-01T00:00:00+07:00",
            "end_at": "2030-01-01T00:00:00+07:00",
            "budget": "1500000.00",
        },
        headers=csrf(api),
    )
    assert created.status_code == 201, created.text
    ad_id = created.json()["data"]["campaign"]["id"]

    # Submitting without a creative and placement is rejected by the database.
    early = await api.post(f"/api/v1/admin/advertisements/{ad_id}/submit-review", headers=csrf(api))
    assert early.status_code == 422

    blocked = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/creatives",
        json={"headline": "Diskon buku", "landing_url": "https://evil.example.net/x"},
        headers=csrf(api),
    )
    assert blocked.status_code == 422
    assert blocked.json()["error"]["details"][0]["reason"] == "HOST_NOT_ALLOWED"
    creative = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/creatives",
        json={
            "headline": "Diskon buku 20%",
            "call_to_action": "Lihat",
            "landing_url": "https://toko.example.org/promo",
        },
        headers=csrf(api),
    )
    assert creative.status_code == 201, creative.text
    linked = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/placements",
        json={"placement_id": placement_id},
        headers=csrf(api),
    )
    assert linked.status_code == 201, linked.text
    submitted = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/submit-review", headers=csrf(api)
    )
    assert submitted.json()["data"]["campaign"]["status"] == "in_review"

    # Separation of duties: the maker cannot approve their own campaign.
    own = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/review",
        json={"decision": "approved"},
        headers=csrf(api),
    )
    assert own.status_code == 403
    # Editing after submission is not allowed.
    locked = await api.patch(
        f"/api/v1/admin/advertisements/{ad_id}",
        json={
            "name": "Promo Buku Ramadan 2",
            "objective": "traffic",
            "start_at": "2026-01-01T00:00:00+07:00",
            "end_at": "2030-01-01T00:00:00+07:00",
            "budget": "1500000.00",
        },
        headers=csrf(api),
    )
    assert locked.status_code in {403, 409}

    await actors.use("checker")
    needs_note = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/review",
        json={"decision": "rejected"},
        headers=csrf(api),
    )
    assert needs_note.status_code == 422
    approved = await api.post(
        f"/api/v1/admin/advertisements/{ad_id}/review",
        json={"decision": "approved"},
        headers=csrf(api),
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["creatives"][0]["moderation_state"] == "approved"

    unverified = await api.post(f"/api/v1/admin/advertisements/{ad_id}/publish", headers=csrf(api))
    assert unverified.status_code == 409
    assert unverified.json()["error"]["code"] == "ADVERTISER_NOT_VERIFIED"
    verified = await api.post(
        f"/api/v1/admin/advertising/advertisers/{advertiser_id}/verification",
        json={"decision": "verified"},
        headers=csrf(api),
    )
    assert verified.status_code == 200, verified.text
    published = await api.post(f"/api/v1/admin/advertisements/{ad_id}/publish", headers=csrf(api))
    assert published.status_code == 200, published.text

    api.cookies.clear()
    ads = await api.get("/api/v1/public/advertisements", params={"placement": "home.hero_banner"})
    [ad] = ads.json()["data"]
    assert ad["sponsored_label"] == "Bersponsor"
    assert ad["landing_url"] == "https://toko.example.org/promo"
    assert set(ad) == {
        "ad_campaign_id",
        "placement_id",
        "creative_id",
        "headline",
        "body",
        "call_to_action",
        "landing_url",
        "sponsored_label",
        "advertiser_name",
    }

    event = {"ad_campaign_id": ad_id, "placement_id": placement_id, "event_type": "impression"}
    browser = {"user-agent": "Mozilla/5.0 (Linux; Android 14) Mobile Safari/537.36"}
    first = await api.post("/api/v1/public/advertisements/events", json=event, headers=browser)
    assert first.json()["data"] == {"recorded": True}
    again = await api.post("/api/v1/public/advertisements/events", json=event, headers=browser)
    assert again.json()["data"] == {"recorded": False}
    bot = await api.post(
        "/api/v1/public/advertisements/events", json=event, headers={"user-agent": "Googlebot/2.1"}
    )
    assert bot.json()["data"] == {"recorded": True}
    unknown = await api.post(
        "/api/v1/public/advertisements/events",
        json={**event, "placement_id": advertiser_id},
        headers=browser,
    )
    assert unknown.status_code == 404

    await actors.use("checker")
    detail = await api.get(f"/api/v1/admin/advertisements/{ad_id}")
    assert detail.json()["data"]["campaign"]["metrics"]["impressions"] == 1  # bot excluded
