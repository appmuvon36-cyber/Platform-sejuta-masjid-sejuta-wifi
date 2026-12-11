"""Platform review against the real schema: mosque verification, organization
approval, campaign review/publication and province readiness metrics."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf

SUKASARI = {
    "province_code": "32",
    "city_code": "32.73",
    "district_code": "32.73.01",
    "village_code": "32.73.01.1001",
}


async def test_mosque_verification_and_campaign_review(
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

    await actors.use("reviewer")
    queue = await api.get("/api/v1/admin/mosques", params={"verification_status": "submitted"})
    assert queue.status_code == 200, queue.text
    [listed] = [m for m in queue.json()["data"] if m["id"] == mosque_id]
    assert listed["city_name"] == "KOTA BANDUNG"
    assert listed["province_name"] == "JAWA BARAT"
    assert "region" not in listed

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
    no_note = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "rejected"},
        headers=csrf(api),
    )
    assert no_note.status_code == 422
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
        },
    )
    assert campaign.status_code == 201, campaign.text
    campaign_id = campaign.json()["data"]["id"]
    sent = await api.post(f"/api/v1/campaigns/{campaign_id}/submit-review", headers=csrf(api))
    assert sent.status_code == 200, sent.text
    # A mosque admin has no campaign review permission.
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
        "mosque.verification.verified",
        "campaign.approved",
        "campaign.published",
        "campaign.paused",
    } <= actions

    # Geo readiness: aggregate counts per province of the mosque address.
    geo = await api.get("/api/v1/admin/geo/provinces")
    assert geo.status_code == 200, geo.text
    [metrics] = [r for r in geo.json()["data"] if r["code"] == "32"]
    assert metrics["name"] == "JAWA BARAT"
    assert metrics["mosques_total"] >= 1
    assert metrics["mosques_verified"] >= 1
    assert metrics["campaigns_collecting"] >= 1
    assert metrics["target_interests"] >= 20
    assert set(metrics) == {
        "code",
        "name",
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
    assert (await api.get("/api/v1/admin/regions")).status_code == 404

    # Super Admin home totals come from the base tables, not the public projections.
    overview = await api.get("/api/v1/admin/overview")
    assert overview.status_code == 200, overview.text
    totals = overview.json()["data"]
    assert set(totals) == {
        "verified_mosques",
        "open_campaigns",
        "campaigns_target_reached",
        "active_services",
        "valid_interests",
    }
    assert totals["verified_mosques"] >= 1
    assert totals["open_campaigns"] >= 1

    # Verification lists the mosque publicly without a separate switch, so the
    # public catalogue and figures include it and its paused campaign.
    public_mosque = await api.get(f"/api/v1/public/mosques/{mosque_id}")
    assert public_mosque.status_code == 200, public_mosque.text
    public_campaign = await api.get(f"/api/v1/public/campaigns/{campaign_id}")
    assert public_campaign.status_code == 200, public_campaign.text
    public_stats = (await api.get("/api/v1/public/platform")).json()["data"]
    assert public_stats["verified_mosques"] >= 1

    await actors.use("outsider")
    assert (await api.get("/api/v1/admin/geo/provinces")).status_code == 403
    assert (await api.get("/api/v1/admin/overview")).status_code == 403
