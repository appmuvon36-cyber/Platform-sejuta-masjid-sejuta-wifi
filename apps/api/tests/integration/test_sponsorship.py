"""Sponsorship workflow against the real schema (API_CONTRACTS §9.1, RBAC §6.3):
application → acceptance → verification → agreement activation → allocation
guard, with separation of duties and idempotent creates."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf, idempotent

APPLICATION = {
    "organization_name": "PT Telekomunikasi Uji",
    "organization_kind": "company",
    "contact_name": "Rina Uji",
    "contact_email": "rina@example.org",
    "contact_phone": "081234567001",
    "program_interest": "mosque_wifi",
    "intended_amount": "50000000.00",
}


async def test_sponsor_onboarding_and_agreement_lifecycle(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    actors.add("applicant")
    actors.add("operator_a", "sponsorship_operator")
    actors.add("operator_b", "sponsorship_operator")
    world.geography()
    campaign = world.public_campaign(owner=world.user()[2], verifier=world.user()[2])

    # The applicant submits once; a retry with the same key replays the result.
    await actors.use("applicant")
    headers = idempotent(api)
    first = await api.post("/api/v1/sponsor/applications", json=APPLICATION, headers=headers)
    assert first.status_code == 201, first.text
    replay = await api.post("/api/v1/sponsor/applications", json=APPLICATION, headers=headers)
    assert replay.json()["data"]["id"] == first.json()["data"]["id"]
    reused = await api.post(
        "/api/v1/sponsor/applications",
        json={**APPLICATION, "contact_name": "Lain"},
        headers=headers,
    )
    assert reused.status_code == 409
    assert reused.json()["error"]["code"] == "IDEMPOTENCY_KEY_REUSED"
    application = first.json()["data"]
    assert application["reference_number"].startswith("SPA-")
    # Not yet a sponsor organization member.
    assert (await api.get("/api/v1/sponsor/summary")).status_code == 403
    # The applicant cannot reach the operator queue.
    assert (await api.get("/api/v1/admin/sponsorship/applications")).status_code == 403

    await actors.use("operator_a")
    queue = await api.get("/api/v1/admin/sponsorship/applications", params={"status": "submitted"})
    assert application["id"] in {a["id"] for a in queue.json()["data"]}
    accepted = await api.post(
        f"/api/v1/admin/sponsorship/applications/{application['id']}/accept",
        json={"note": "Dokumen lengkap"},
        headers=csrf(api),
    )
    assert accepted.status_code == 200, accepted.text
    sponsor_id = accepted.json()["data"]["sponsor_id"]
    assert sponsor_id

    # The operator who created the sponsor cannot also verify it.
    self_verify = await api.post(
        f"/api/v1/admin/sponsorship/sponsors/{sponsor_id}/verification",
        json={"decision": "verified", "risk_status": "low"},
        headers=csrf(api),
    )
    assert self_verify.status_code == 403
    assert self_verify.json()["error"]["code"] == "SELF_APPROVAL_FORBIDDEN"

    await actors.use("operator_b")
    verified = await api.post(
        f"/api/v1/admin/sponsorship/sponsors/{sponsor_id}/verification",
        json={"decision": "verified", "risk_status": "low"},
        headers=csrf(api),
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["data"]["verification_status"] == "verified"

    agreement_body = {
        "sponsor_id": sponsor_id,
        "program_type": "mosque_wifi",
        "title": "Program WiFi Masjid 2027",
        "agreement_number": "PKS/2027/001",
        "committed_amount": "25000000.00",
        "start_date": "2027-01-01",
        "end_date": "2027-12-31",
    }
    created = await api.post(
        "/api/v1/admin/sponsorship/agreements", json=agreement_body, headers=idempotent(api)
    )
    assert created.status_code == 201, created.text
    agreement = created.json()["data"]
    assert agreement["status"] == "draft"
    assert agreement["available_amount"] == "0.00"

    # The creator cannot activate their own draft.
    own = await api.post(
        f"/api/v1/admin/sponsorship/agreements/{agreement['id']}/activate", headers=csrf(api)
    )
    assert own.status_code == 403

    await actors.use("operator_a")
    activated = await api.post(
        f"/api/v1/admin/sponsorship/agreements/{agreement['id']}/activate", headers=csrf(api)
    )
    assert activated.status_code == 200, activated.text
    assert activated.json()["data"]["status"] == "active"

    opportunities = await api.get("/api/v1/admin/sponsorship/opportunities")
    assert str(campaign["campaign_id"]) in {o["campaign_id"] for o in opportunities.json()["data"]}

    # No funds have been received, so approving any allocation must fail.
    proposal = await api.post(
        f"/api/v1/admin/sponsorship/agreements/{agreement['id']}/allocations",
        json={
            "campaign_id": str(campaign["campaign_id"]),
            "allocated_amount": "1000000.00",
            "purpose": "installation",
        },
        headers=idempotent(api),
    )
    assert proposal.status_code == 201, proposal.text
    allocation_id = proposal.json()["data"]["id"]
    self_decision = await api.post(
        f"/api/v1/admin/sponsorship/allocations/{allocation_id}/decision",
        json={"decision": "approved"},
        headers=csrf(api),
    )
    assert self_decision.status_code == 403

    await actors.use("operator_b")
    over = await api.post(
        f"/api/v1/admin/sponsorship/allocations/{allocation_id}/decision",
        json={"decision": "approved"},
        headers=csrf(api),
    )
    assert over.status_code == 409, over.text
    assert over.json()["error"]["code"] == "ALLOCATION_EXCEEDS_FUNDS"

    detail = await api.get(f"/api/v1/admin/sponsorship/agreements/{agreement['id']}")
    assert detail.status_code == 200
    assert [a["status"] for a in detail.json()["data"]["allocations"]] == ["proposed"]

    # The applicant now sees their organization through the sponsor portal.
    await actors.use("applicant")
    summary = await api.get("/api/v1/sponsor/summary")
    assert summary.status_code == 200, summary.text
    assert summary.json()["data"]["active_agreements"] == 1
    agreements = await api.get("/api/v1/sponsor/agreements")
    [mine] = agreements.json()["data"]
    assert mine["agreement_number"] == "PKS/2027/001"
    assert "created_by" not in mine
    # Proposed allocations are not visible to the sponsor.
    own_detail = await api.get(f"/api/v1/sponsor/agreements/{agreement['id']}")
    assert own_detail.json()["data"]["allocations"] == []

    # Public acknowledgement only after the sponsor consents.
    assert sponsor_id not in {
        s["id"] for s in (await api.get("/api/v1/public/sponsors")).json()["data"]
    }
    consent = await api.put(
        "/api/v1/sponsor/organization",
        json={
            "contact_email": "rina@example.org",
            "contact_phone": "081234567001",
            "public_acknowledgement": True,
            "public_name": "Telekomunikasi Uji",
        },
        headers=csrf(api),
    )
    assert consent.status_code == 200, consent.text
    public = (await api.get("/api/v1/public/sponsors")).json()["data"]
    assert {"id": sponsor_id, "public_name": "Telekomunikasi Uji"}.items() <= next(
        s for s in public if s["id"] == sponsor_id
    ).items()
