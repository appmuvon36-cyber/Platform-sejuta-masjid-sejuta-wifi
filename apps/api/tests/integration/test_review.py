"""Platform review against the real schema: the short flow of ADR 0012
(registration is the verification request, one campaign action for the
manager, one approval that verifies, approves and publishes), managers'
contacts, organization approval and province readiness metrics."""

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
    assert mosque["verification_status"] == "submitted"
    phone = await api.put(
        "/api/v1/auth/me/phone",
        headers=csrf(api),
        json={"phone_number": "081298765432", "privacy_notice_version": "1.0"},
    )
    assert phone.status_code == 200, phone.text
    org_id = mosque["organization_id"]

    # One action files the campaign while the mosque still awaits verification.
    campaign = await api.post(
        f"/api/v1/mosques/{mosque_id}/campaigns",
        headers=csrf(api),
        json={
            "title": "Internet Rumah Sarimanah",
            "summary": "Kumpulkan minat warga sekitar masjid.",
        },
    )
    assert campaign.status_code == 201, campaign.text
    assert campaign.json()["data"]["status"] == "under_review"
    campaign_id = campaign.json()["data"]["id"]
    # A mosque admin cannot approve, decide or read contacts.
    assert (
        await api.post(f"/api/v1/admin/campaigns/{campaign_id}/approve", headers=csrf(api))
    ).status_code == 403
    assert (await api.get("/api/v1/admin/mosque-contacts")).status_code == 403

    await actors.use("outsider")
    assert (await api.get("/api/v1/admin/mosques")).status_code == 403
    assert (await api.get(f"/api/v1/admin/mosques/{mosque_id}/contacts")).status_code == 403

    await actors.use("reviewer")
    queue = await api.get("/api/v1/admin/mosques", params={"verification_status": "submitted"})
    assert queue.status_code == 200, queue.text
    [listed] = [m for m in queue.json()["data"] if m["id"] == mosque_id]
    assert listed["city_name"] == "KOTA BANDUNG"
    assert listed["province_name"] == "JAWA BARAT"
    assert "region" not in listed

    # The follow-up list shows the manager's account phone and email.
    contacts = await api.get("/api/v1/admin/mosque-contacts", params={"q": "Al-Hidayah"})
    assert contacts.status_code == 200, contacts.text
    [row] = [r for r in contacts.json()["data"] if r["mosque_id"] == mosque_id]
    assert row["latest_campaign_id"] == campaign_id
    assert row["latest_campaign_status"] == "under_review"
    [manager] = row["managers"]
    assert manager["role"] == "mosque_admin"
    assert manager["phone_number"] == "081298765432"
    assert manager["email"] == actors.email("dkm")
    detail_contacts = await api.get(f"/api/v1/admin/mosques/{mosque_id}/contacts")
    assert detail_contacts.status_code == 200, detail_contacts.text
    assert detail_contacts.json()["data"][0]["email"] == actors.email("dkm")

    gone = await api.post(
        f"/api/v1/admin/campaigns/{campaign_id}/decision",
        json={"to_status": "approved"},
        headers=csrf(api),
    )
    assert gone.status_code == 422
    # One "Setujui" verifies the mosque, approves and publishes the campaign.
    live = await api.post(f"/api/v1/admin/campaigns/{campaign_id}/approve", headers=csrf(api))
    assert live.status_code == 200, live.text
    published = live.json()["data"]
    assert published["status"] == "published"
    assert published["approved_at"] is not None
    assert published["published_at"] is not None
    assert [e["to_status"] for e in published["events"]][:2] == ["published", "approved"]
    again = await api.post(f"/api/v1/admin/campaigns/{campaign_id}/approve", headers=csrf(api))
    assert again.status_code == 409
    verified = await api.get(f"/api/v1/admin/mosques/{mosque_id}")
    assert verified.json()["data"]["verification_status"] == "verified"
    assert verified.json()["data"]["organization_status"] == "approved"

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

    # Team Official corrects the form of a published campaign (ADR 0015):
    # an expired deadline is extended, the text fixed; the target stays locked.
    world.execute(
        "update campaign.campaigns set published_at = now() - interval '2 hours',"
        " collection_deadline = now() - interval '1 hour'"
        " where id = %s",
        (campaign_id,),
    )
    version = (await api.get(f"/api/v1/campaigns/{campaign_id}")).json()["data"]["version"]
    past = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}",
        headers=csrf(api),
        json={"version": version, "collection_deadline": "2020-01-01T00:00:00Z"},
    )
    assert past.status_code == 422
    empty = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}", headers=csrf(api), json={"version": version}
    )
    assert empty.status_code == 422
    extended = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}",
        headers=csrf(api),
        json={
            "version": version,
            "collection_deadline": "2099-03-12T16:59:00Z",
            "summary": "Ringkasan diperbaiki oleh Team Official.",
        },
    )
    assert extended.status_code == 200, extended.text
    edited = extended.json()["data"]
    assert edited["collection_deadline"].startswith("2099-03-12T16:59")
    assert edited["summary"] == "Ringkasan diperbaiki oleh Team Official."
    assert edited["status"] == "paused"
    stale = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}",
        headers=csrf(api),
        json={"version": version, "title": "Judul dari versi lama"},
    )
    assert stale.status_code == 409
    locked = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}",
        headers=csrf(api),
        json={"version": edited["version"], "target_interest_count": 10},
    )
    assert locked.status_code == 409
    assert locked.json()["error"]["code"] == "IMMUTABLE_FIELDS"
    [audit_meta] = [
        row[0]
        for row in world.fetch(
            "select metadata_redacted from audit.audit_events"
            " where action = 'campaign.admin_update' and resource_id = %s",
            (campaign_id,),
        )
    ]
    assert audit_meta["fields"] == ["collection_deadline", "summary"]
    assert audit_meta["deadline_to"].startswith("2099-03-12T16:59")
    await actors.use("dkm")
    manager_edit = await api.patch(
        f"/api/v1/admin/campaigns/{campaign_id}",
        headers=csrf(api),
        json={"version": edited["version"], "title": "Diubah pengurus lewat admin"},
    )
    assert manager_edit.status_code == 403
    await actors.use("reviewer")

    # A draft left over from the old flow is filed and published by one approval.
    await actors.use("dkm")
    second = await api.post(
        f"/api/v1/mosques/{mosque_id}/campaigns",
        headers=csrf(api),
        json={"title": "Internet Rumah Tahap Dua", "summary": "Kampanye tahap kedua masjid."},
    )
    assert second.status_code == 201, second.text
    second_id = second.json()["data"]["id"]
    world.execute(
        "update campaign.campaigns set status = 'changes_required' where id = %s", (second_id,)
    )
    await actors.use("reviewer")
    redone = await api.post(f"/api/v1/admin/campaigns/{second_id}/approve", headers=csrf(api))
    assert redone.status_code == 200, redone.text
    assert redone.json()["data"]["status"] == "published"

    # Rejection needs a note; a submitted mosque is decided directly.
    no_note = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "suspended"},
        headers=csrf(api),
    )
    assert no_note.status_code == 422
    obsolete = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "under_review"},
        headers=csrf(api),
    )
    assert obsolete.status_code == 422

    actions = {
        row[0]
        for row in world.fetch(
            "select action from audit.audit_events where resource_id in (%s, %s, %s)",
            (mosque_id, campaign_id, org_id),
        )
    }
    assert {
        "mosque.register",
        "mosque.verification.verified",
        "mosque.contact.read",
        "campaign.submit_review",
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


async def test_rejected_mosque_returns_to_review_when_corrected(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()
    actors = Actors(api, world)
    actors.add("dkm", display_name="Pengurus DKM")
    actors.add("reviewer", "campaign_operator", display_name="Operator Kampanye")

    await actors.use("dkm")
    registered = await api.post(
        "/api/v1/mosque/registrations",
        headers=csrf(api),
        json={
            "organization_legal_name": "DKM Masjid At-Taqwa",
            "name": "Masjid At-Taqwa",
            "address": {
                **SUKASARI,
                "address_line": "Jl. Sarimanah 9",
                "latitude": -6.88,
                "longitude": 107.58,
            },
        },
    )
    assert registered.status_code == 201, registered.text
    mosque_id = registered.json()["data"]["id"]

    await actors.use("reviewer")
    rejected = await api.post(
        f"/api/v1/admin/mosques/{mosque_id}/verification",
        json={"decision": "rejected", "note": "Alamat belum lengkap."},
        headers=csrf(api),
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["data"]["verification_status"] == "rejected"

    await actors.use("dkm")
    current = (await api.get(f"/api/v1/mosques/{mosque_id}")).json()["data"]
    corrected = await api.patch(
        f"/api/v1/mosques/{mosque_id}",
        headers=csrf(api),
        json={"version": current["version"], "description": "Alamat sudah dilengkapi."},
    )
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["data"]["verification_status"] == "submitted"
