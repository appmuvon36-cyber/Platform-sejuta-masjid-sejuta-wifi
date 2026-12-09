"""Household interest master data for the platform team (ADR 0003, migration
0022): filtered list with decrypted contacts, assisted capture, contact edits,
status follow-up, bulk selection and delete as anonymization."""

from __future__ import annotations

from typing import Any

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf

SUKASARI = {
    "province_code": "32",
    "city_code": "32.73",
    "district_code": "32.73.01",
    "village_code": "32.73.01.1001",
}


def _form(phone: str, name: str = "Keluarga Uji", version: str = "2.0") -> dict[str, Any]:
    return {
        "household_name": name,
        "phone": phone,
        "address": {
            **SUKASARI,
            "address_line": "Jl. Sarijadi Raya No. 10",
            "latitude": -6.8812,
            "longitude": 107.5801,
        },
        "connectivity_need": "home_internet",
        "preferred_contact_channel": "whatsapp",
        "privacy_notice_version": version,
        "consents": {"platform_processing": True},
        "campaign_terms_acknowledged": True,
        "program_package_code": "HOME-300",
    }


async def test_platform_team_manages_household_interests(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()
    _, _, owner = world.user()
    _, _, verifier = world.user()
    fixture = world.public_campaign(owner=owner, verifier=verifier)
    campaign_id = str(fixture["campaign_id"])
    actors = Actors(api, world)
    actors.add("operator", "household_operator", display_name="Tim Platform")
    actors.add("campaigner", "campaign_operator", display_name="Operator Kampanye")

    api.cookies.clear()
    public = await api.post(
        f"/api/v1/public/campaigns/{campaign_id}/household-interests", json=_form("081211110001")
    )
    assert public.status_code == 201, public.text

    # Without household_interest.contact nobody sees contact data.
    await actors.use("campaigner")
    assert (await api.get("/api/v1/admin/household-interests")).status_code == 403

    await actors.use("operator")
    assisted = await api.post(
        "/api/v1/admin/household-interests",
        json={**_form("081211110002", "Ibu Sari"), "campaign_id": campaign_id},
        headers=csrf(api),
    )
    assert assisted.status_code == 201, assisted.text
    created = assisted.json()["data"]
    assert created["public_reference"].startswith("HIF-")
    assert created["interest"]["capture_channel"] == "assisted"
    assert created["interest"]["status"] == "valid"
    assert created["interest"]["phone"] == "081211110002"
    assisted_id = created["interest"]["id"]
    again = await api.post(
        "/api/v1/admin/household-interests",
        json={**_form("6281211110002", "Ibu Sari"), "campaign_id": campaign_id},
        headers=csrf(api),
    )
    assert again.json()["error"]["code"] == "DUPLICATE_INTEREST"
    retired = await api.post(
        "/api/v1/admin/household-interests",
        json={
            **_form("081211110003", "Pak Budi"),
            "campaign_id": campaign_id,
            "program_package_code": "HOME-999",
        },
        headers=csrf(api),
    )
    assert retired.status_code == 422
    assert retired.json()["error"]["code"] == "PACKAGE_NOT_AVAILABLE"

    listed = await api.get("/api/v1/admin/household-interests", params={"limit": 1})
    assert listed.status_code == 200, listed.text
    body = listed.json()
    assert len(body["data"]) == 1
    cursor = body["meta"]["pagination"]["next_cursor"]
    assert cursor
    rest = await api.get("/api/v1/admin/household-interests", params={"cursor": cursor})
    names = {r["household_name"] for r in body["data"] + rest.json()["data"]}
    assert names == {"Keluarga Uji", "Ibu Sari"}
    by_phone = await api.get("/api/v1/admin/household-interests", params={"phone": "6281211110001"})
    [public_row] = by_phone.json()["data"]
    assert public_row["capture_channel"] == "web"
    assert public_row["city_name"] == "KOTA BANDUNG"
    assert public_row["program_package_name"] == "Internet Rumah 300 Mbps"
    assert public_row["program_package_monthly_price"] == "239000.00"
    assisted_only = await api.get(
        "/api/v1/admin/household-interests", params={"capture_channel": "assisted"}
    )
    assert [r["id"] for r in assisted_only.json()["data"]] == [assisted_id]

    detail = await api.get(f"/api/v1/admin/household-interests/{assisted_id}")
    assert detail.json()["data"]["address_line"] == "Jl. Sarijadi Raya No. 10"
    assert abs(detail.json()["data"]["latitude"] - -6.8812) < 1e-6

    edited = await api.patch(
        f"/api/v1/admin/household-interests/{assisted_id}/contact",
        json={"household_name": "Ibu Sari Wulan", "phone": "081299990000"},
        headers=csrf(api),
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["data"]["household_name"] == "Ibu Sari Wulan"
    assert edited.json()["data"]["phone"] == "081299990000"

    no_reason = await api.post(
        f"/api/v1/admin/household-interests/{assisted_id}/status",
        json={"to_status": "invalid"},
        headers=csrf(api),
    )
    assert no_reason.status_code == 422
    early = await api.post(
        f"/api/v1/admin/household-interests/{assisted_id}/status",
        json={"to_status": "converted"},
        headers=csrf(api),
    )
    assert early.status_code == 409
    contacted = await api.post(
        "/api/v1/admin/household-interests/bulk-status",
        json={"interest_ids": [assisted_id, public_row["id"]], "to_status": "contacted"},
        headers=csrf(api),
    )
    assert contacted.status_code == 200, contacted.text
    assert sorted(contacted.json()["data"]["updated"]) == sorted([assisted_id, public_row["id"]])
    repeat = await api.post(
        "/api/v1/admin/household-interests/bulk-status",
        json={"interest_ids": [assisted_id], "to_status": "contacted"},
        headers=csrf(api),
    )
    assert repeat.json()["data"]["skipped"] == [assisted_id]

    deleted = await api.delete(
        f"/api/v1/admin/household-interests/{public_row['id']}/household", headers=csrf(api)
    )
    assert deleted.status_code == 204, deleted.text
    gone = (await api.get(f"/api/v1/admin/household-interests/{public_row['id']}")).json()["data"]
    assert gone["anonymized"] is True
    assert gone["household_name"] is None
    assert gone["phone"] is None
    assert gone["address_line"] is None
    assert gone["status"] == "withdrawn"
    locked = await api.patch(
        f"/api/v1/admin/household-interests/{public_row['id']}/contact",
        json={"household_name": "Nama Baru"},
        headers=csrf(api),
    )
    assert locked.status_code == 409

    actions = {
        row[0]
        for row in world.fetch(
            "select action from audit.audit_events where actor_profile_id = ("
            " select id from app.profiles where display_name = 'Tim Platform')"
        )
    }
    assert {
        "household.contact.read",
        "household.interest.assisted_create",
        "household.contact.update",
        "household.interest.contacted",
        "household.interest.delete",
    } <= actions
