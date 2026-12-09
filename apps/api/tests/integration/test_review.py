"""Platform review against the real schema: regions, mosque verification,
organization approval and campaign review/publication."""

from __future__ import annotations

import uuid

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf

SUKASARI = {
    "province_code": "32",
    "city_code": "32.73",
    "district_code": "32.73.01",
    "village_code": "32.73.01.1001",
}


async def test_mosque_verification_region_and_campaign_review(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()
    actors = Actors(api, world)
    actors.add("dkm", display_name="Pengurus DKM")
    actors.add("platform", "platform_admin", display_name="Admin Platform")
    actors.add("reviewer", "campaign_operator", display_name="Operator Kampanye")
    actors.add("outsider", "support_operator", display_name="Operator Bantuan")

    await actors.use("dkm")
    registered = await api.post(
        "/api/v1/mosque/registrations",
        headers=csrf(api),
        json={
            "organization_legal_name": "DKM Masjid Al-Hidayah",
            "name": "Masjid Al-Hidayah",
            "mosque_type": "masjid_jami",
            "address": {
                **SUKASARI,
                "address_line": "Jl. Sarimanah 2",
                "latitude": -6.88,
                "longitude": 107.58,
            },
        },
    )
    assert registered.status_code == 201, registered.text
    mosque = registered.json()["data"]
    mosque_id = mosque["id"]
    submitted = await api.post(
        f"/api/v1/mosques/{mosque_id}/submit-verification", headers=csrf(api)
    )
    assert submitted.status_code == 200, submitted.text

    await actors.use("outsider")
    assert (await api.get("/api/v1/admin/mosques")).status_code == 403

    # Regions: created as draft, need an area before publishing.
    await actors.use("platform")
    code = f"bdg-{uuid.uuid4().hex[:6]}"
    region = await api.post(
        "/api/v1/admin/regions", json={"code": code, "name": "Bandung Raya"}, headers=csrf(api)
    )
    assert region.status_code == 201, region.text
    region_id = region.json()["data"]["id"]
    early = await api.patch(
        f"/api/v1/admin/regions/{region_id}", json={"status": "published"}, headers=csrf(api)
    )
    assert early.status_code == 409
    assert early.json()["error"]["code"] == "REGION_AREA_REQUIRED"
    wrong_city = await api.post(
        f"/api/v1/admin/regions/{region_id}/areas",
        json={"province_code": "31", "city_code": "32.73"},
        headers=csrf(api),
    )
    assert wrong_city.status_code == 422
    area = await api.post(
        f"/api/v1/admin/regions/{region_id}/areas",
        json={"province_code": "32", "city_code": "32.73"},
        headers=csrf(api),
    )
    assert area.status_code == 201, area.text
    assert area.json()["data"]["areas"][0]["city_name"] == "KOTA BANDUNG"
    published = await api.patch(
        f"/api/v1/admin/regions/{region_id}", json={"status": "published"}, headers=csrf(api)
    )
    assert published.status_code == 200, published.text
    assert published.json()["data"]["published_at"] is not None

    await actors.use("reviewer")
    queue = await api.get("/api/v1/admin/mosques", params={"verification_status": "submitted"})
    assert queue.status_code == 200, queue.text
    [listed] = [m for m in queue.json()["data"] if m["id"] == mosque_id]
    assert listed["suggested_region"]["id"] == region_id
    assert listed["city_name"] == "KOTA BANDUNG"
    assert listed["region"] is None

    skip = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "verified"},
        headers=csrf(api),
    )
    assert skip.status_code == 409
    review = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "under_review"},
        headers=csrf(api),
    )
    assert review.status_code == 200, review.text
    no_region = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "verified"},
        headers=csrf(api),
    )
    assert no_region.json()["error"]["code"] == "MOSQUE_REGION_REQUIRED"
    no_note = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "rejected"},
        headers=csrf(api),
    )
    assert no_note.status_code == 422
    assigned = await api.put(
        f"/api/v1/admin/mosques/{mosque_id}/region",
        json={"region_id": region_id},
        headers=csrf(api),
    )
    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["data"]["region"]["code"] == code
    verified = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "verified", "note": "Dokumen DKM sesuai."},
        headers=csrf(api),
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["data"]["verification_status"] == "verified"
    assert verified.json()["data"]["verification_note"] == "Dokumen DKM sesuai."
    assert verified.json()["data"]["organization_status"] == "approved"
    org_id = mosque["organization_id"]

    await actors.use("dkm")
    campaign = await api.post(
        f"/api/v1/mosques/{mosque_id}/campaigns",
        headers=csrf(api),
        json={
            "title": "Internet Rumah Sarimanah",
            "summary": "Kumpulkan minat warga sekitar masjid.",
            "eligibility_areas": [{"province_code": "32", "city_code": "32.73"}],
        },
    )
    assert campaign.status_code == 201, campaign.text
    campaign_id = campaign.json()["data"]["id"]
    sent = await api.post(f"/api/v1/campaigns/{campaign_id}/submit-review", headers=csrf(api))
    assert sent.status_code == 200, sent.text
    # The mosque cannot review its own campaign.
    assert (
        await api.post(
            f"/api/v1/admin/campaigns/{campaign_id}/decision",
            json={"to_status": "approved"},
            headers=csrf(api),
        )
    ).status_code == 403

    await actors.use("reviewer")
    pending = await api.get("/api/v1/admin/campaigns", params={"status": "under_review"})
    assert campaign_id in [c["id"] for c in pending.json()["data"]]
    too_early = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "published"},
        headers=csrf(api),
    )
    assert too_early.status_code == 409
    approved = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "approved"},
        headers=csrf(api),
    )
    assert approved.status_code == 200, approved.text
    live = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "published"},
        headers=csrf(api),
    )
    assert live.status_code == 200, live.text
    assert live.json()["data"]["published_at"] is not None
    reasonless = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "paused"},
        headers=csrf(api),
    )
    assert reasonless.status_code == 422
    paused = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "paused", "reason": "Menunggu konfirmasi wilayah"},
        headers=csrf(api),
    )
    assert paused.status_code == 200, paused.text
    [latest, *_] = paused.json()["data"]["events"]
    assert latest["to_status"] == "paused"
    assert latest["reason_code"] == "Menunggu konfirmasi wilayah"

    actions = {
        row[0]
        for row in world.fetch(
            "select action from audit.audit_events where resource_id in (%s, %s, %s)",
            (mosque_id, campaign_id, org_id),
        )
    }
    assert {
        "mosque.verification.under_review",
        "mosque.region.assign",
        "mosque.verification.verified",
        "campaign.approved",
        "campaign.published",
        "campaign.paused",
    } <= actions

    # Geo readiness: aggregate counts per published region, no household data.
    geo = await api.get("/api/v1/admin/geo/regions")
    assert geo.status_code == 200, geo.text
    [metrics] = [r for r in geo.json()["data"] if r["id"] == region_id]
    assert metrics["area_count"] >= 1
    assert metrics["mosques_total"] == 1
    assert metrics["mosques_verified"] == 1
    assert metrics["campaigns_collecting"] == 1
    assert metrics["campaigns_active"] == 0
    assert metrics["mosques_without_campaign"] == 0
    assert metrics["valid_interests"] == 0
    assert set(metrics) == {
        "id",
        "code",
        "name",
        "area_count",
        "mosques_total",
        "mosques_verified",
        "mosques_without_campaign",
        "campaigns_collecting",
        "campaigns_in_progress",
        "campaigns_active",
        "target_interests",
        "collected_interests",
        "valid_interests",
    }
    await actors.use("outsider")
    assert (await api.get("/api/v1/admin/geo/regions")).status_code == 403
