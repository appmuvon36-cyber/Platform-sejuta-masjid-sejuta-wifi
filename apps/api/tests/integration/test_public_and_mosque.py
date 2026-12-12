"""Phase 03/05 behaviour against the real schema: public catalogue, household
interest submission, and the mosque portal (registration → campaign request)."""

from __future__ import annotations

import uuid
from typing import Any

import httpx

from app.core.pagination import encode_cursor
from tests.integration.conftest import World, pytestmark  # noqa: F401

SUKASARI = {
    "province_code": "32",
    "city_code": "32.73",
    "district_code": "32.73.01",
    "village_code": "32.73.01.1001",
}
CIWIDEY = {
    "province_code": "32",
    "city_code": "32.04",
    "district_code": "32.04.01",
    "village_code": "32.04.01.2001",
}


async def _login(api: httpx.AsyncClient, email: str, password: str) -> None:
    response = await api.post(
        "/api/v1/auth/session",
        json={"grant_type": "password", "email": email, "password": password},
    )
    assert response.status_code == 201, response.text


def _csrf(api: httpx.AsyncClient) -> dict[str, str]:
    return {"x-csrf-token": api.cookies.get("__Host-smsw-csrf") or ""}


def _interest(
    version: str,
    *,
    phone: str = "081234567890",
    area: dict[str, str] | None = None,
    consents: dict[str, bool] | None = None,
) -> dict[str, Any]:
    return {
        "household_name": "Keluarga Uji",
        "phone": phone,
        "address": {
            **(area or SUKASARI),
            "address_line": "Jl. Sarijadi Raya No. 10 RT 01/RW 02",
            "latitude": -6.8812,
            "longitude": 107.5801,
        },
        "connectivity_need": "home_internet",
        "preferred_contact_channel": "whatsapp",
        "privacy_notice_version": version,
        "consents": consents
        or {
            "platform_processing": True,
            "program_updates": False,
        },
        "campaign_terms_acknowledged": True,
        "program_package_code": "HOME-250",
    }


def _published(world: World) -> dict[str, Any]:
    world.geography()
    _, _, owner = world.user()
    _, _, verifier = world.user()
    return world.public_campaign(owner=owner, verifier=verifier)


async def test_public_catalogue_exposes_only_public_records(
    api: httpx.AsyncClient, world: World
) -> None:
    fixture = _published(world)
    # A draft mosque of another organization must never appear.
    world.execute(
        "insert into app.organizations (organization_type, legal_name, display_name)"
        " values ('mosque', 'Draft', 'Draft') returning id"
    )

    provinces = await api.get("/api/v1/public/geography/provinces")
    assert {"code": "32", "name": "JAWA BARAT"} in provinces.json()["data"]
    villages = await api.get(
        "/api/v1/public/geography/villages", params={"district_code": "32.73.01"}
    )
    assert villages.json()["data"] == [{"code": "32.73.01.1001", "name": "SARIJADI"}]
    bad = await api.get("/api/v1/public/geography/cities", params={"province_code": "3;2"})
    assert bad.status_code == 422

    mosques = await api.get("/api/v1/public/mosques", params={"q": fixture["mosque_slug"][-6:]})
    assert mosques.status_code == 200, mosques.text
    [item] = mosques.json()["data"]
    assert item["slug"] == fixture["mosque_slug"]
    assert item["area"]["city_name"] == "KOTA BANDUNG"
    assert item["featured_campaign"]["accepting_interest"] is True
    assert item["featured_campaign"]["progress"] == {
        "target_interest_count": 20,
        "valid_interest_count": 0,
        "percent": 0,
    }

    detail = await api.get(f"/api/v1/public/mosques/{fixture['mosque_slug']}")
    assert detail.status_code == 200
    assert detail.json()["data"]["campaigns"][0]["slug"] == fixture["campaign_slug"]

    campaign = await api.get(f"/api/v1/public/campaigns/{fixture['campaign_id']}")
    body = campaign.json()["data"]
    assert set(body) >= {"progress", "accepting_interest", "mosque_name", "description"}
    assert "eligibility_areas" not in body  # any household in Indonesia may support
    assert body["photos"] == []
    assert body["cover_image_url"] is None

    wildcard = await api.get("/api/v1/public/mosques", params={"q": "%%"})
    assert wildcard.json()["data"] == []  # LIKE wildcards are matched literally

    stats = await api.get("/api/v1/public/platform")
    assert stats.json()["data"]["verified_mosques"] >= 1
    assert (await api.get("/api/v1/public/mosques/tidak-ada")).status_code == 404


async def test_campaigns_rank_by_interests_still_needed(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()
    _, _, owner = world.user()
    _, _, verifier = world.user()
    title = f"Peringkat {uuid.uuid4().hex[:8]}"
    far = world.public_campaign(owner=owner, verifier=verifier, title=title, target=20)
    near = world.public_campaign(owner=owner, verifier=verifier, title=title, target=5)
    middle = world.public_campaign(owner=owner, verifier=verifier, title=title, target=12)
    path = "/api/v1/public/campaigns"

    newest = await api.get(path, params={"q": title})
    assert [c["id"] for c in newest.json()["data"]] == [
        str(middle["campaign_id"]),
        str(near["campaign_id"]),
        str(far["campaign_id"]),
    ]

    ranked: list[str] = []
    cursor: str | None = None
    while True:
        params: dict[str, Any] = {
            "q": title,
            "sort": "closest_to_target",
            "accepting_only": True,
            "limit": 1,
        }
        if cursor:
            params["cursor"] = cursor
        page = await api.get(path, params=params)
        assert page.status_code == 200, page.text
        ranked += [c["id"] for c in page.json()["data"]]
        cursor = page.json()["meta"]["pagination"]["next_cursor"]
        if cursor is None:
            break
    assert ranked == [
        str(near["campaign_id"]),
        str(middle["campaign_id"]),
        str(far["campaign_id"]),
    ]

    bad_sort = await api.get(path, params={"sort": "random"})
    assert bad_sort.status_code == 422
    # A newest-order cursor (two keys) is rejected by the ranked order (three keys).
    first = newest.json()["data"][0]
    stale = encode_cursor([first["published_at"], first["id"]])
    rejected = await api.get(path, params={"sort": "closest_to_target", "cursor": stale})
    assert rejected.status_code == 422


async def test_interest_submission_is_encrypted_deduplicated_and_receipted(
    api: httpx.AsyncClient, world: World
) -> None:
    fixture = _published(world)
    path = f"/api/v1/public/campaigns/{fixture['campaign_id']}/household-interests"

    # Notice v2.0 replaces the retired v1.0: household data stays with the
    # platform team, so platform processing is the only required purpose (ADR 0003).
    notice = (await api.get("/api/v1/privacy/notices/current")).json()["data"]
    version = notice["version"]
    assert version == "2.1"
    required = [p["purpose_code"] for p in notice["purposes"] if p["required"]]
    assert required == ["platform_processing"]
    assert "provider_contact_if_assigned" not in {p["purpose_code"] for p in notice["purposes"]}
    stale = await api.post(path, json=_interest("1.0", phone="081200000009"))
    assert stale.status_code == 422
    assert stale.json()["error"]["code"] == "NOTICE_VERSION_INVALID"

    foreign = await api.post(
        path, json=_interest(version), headers={"origin": "https://evil.example"}
    )
    assert foreign.status_code == 403

    missing_consent = await api.post(
        path,
        json=_interest(
            version,
            phone="081200000001",
            consents={"platform_processing": False, "program_updates": True},
        ),
    )
    assert missing_consent.status_code == 422
    assert missing_consent.json()["error"]["code"] == "CONSENT_REQUIRED"

    not_digits = await api.post(path, json=_interest(version, phone="+62 812-3456"))
    assert not_digits.status_code == 422

    # The four paid program packages chosen by the owner (ADR 0006).
    packages = (await api.get("/api/v1/public/program-packages")).json()["data"]
    assert [(p["code"], p["download_speed_mbps"], p["monthly_price"]) for p in packages] == [
        ("HOME-100", 100, "219000.00"),
        ("HOME-250", 250, "229000.00"),
        ("HOME-300", 300, "239000.00"),
        ("HOME-400", 400, "299000.00"),
    ]

    created = await api.post(path, json=_interest(version))
    assert created.status_code == 201, created.text
    assert created.json()["data"]["status"] == "valid"
    reference = created.json()["data"]["public_reference"]
    assert reference.startswith("HIF-")

    # Same household phone in another notation is the same household.
    duplicate = await api.post(path, json=_interest(version, phone="6281234567890"))
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "DUPLICATE_INTEREST"

    stored = world.fetch(
        "select c.name_ciphertext, c.phone_ciphertext, a.address_line, a.address_line_ciphertext,"
        " a.latitude, a.coordinates_ciphertext, f.status, pk.package_code"
        " from household.interest_forms f"
        " join household.households h on h.id = f.household_id"
        " join household.program_packages pk on pk.id = f.program_package_id"
        " join household.household_contacts c on c.household_id = h.id"
        " join app.addresses a on a.id = h.address_id"
        " where f.campaign_id = %s",
        (fixture["campaign_id"],),
    )
    [(name_ct, phone_ct, line, line_ct, latitude, pin_ct, status, package_code)] = stored
    assert package_code == "HOME-250"
    assert b"Keluarga" not in bytes(name_ct)  # type: ignore[arg-type]
    assert b"0812" not in bytes(phone_ct)  # type: ignore[arg-type]
    assert line is None
    assert line_ct is not None
    assert latitude is None  # the house pin is never stored in clear
    assert pin_ct is not None
    assert b"-6.88" not in bytes(pin_ct)  # type: ignore[arg-type]
    assert status == "valid"  # server-validated (ADR 0002)
    assert world.fetch(
        "select count(*) from privacy.consent_records r"
        " join household.interest_forms f on f.id = r.interest_form_id where f.campaign_id = %s",
        (fixture["campaign_id"],),
    ) == [(1,)]  # only the granted purpose (platform processing)

    receipt = await api.get(f"/api/v1/public/household-interests/{reference}")
    assert receipt.status_code == 200
    assert receipt.json()["data"]["status"] == "valid"
    assert "phone" not in receipt.text
    assert "Keluarga" not in receipt.text
    unknown = await api.get("/api/v1/public/household-interests/HIF-" + "A" * 24)
    assert unknown.status_code == 404

    # The server-validated interest counts toward the public aggregate.
    progress = await api.get(f"/api/v1/public/campaigns/{fixture['campaign_slug']}")
    assert progress.json()["data"]["progress"]["valid_interest_count"] == 1

    # A household far from the mosque (another district) may support it too.
    far = await api.post(path, json=_interest(version, phone="081200000002", area=CIWIDEY))
    assert far.status_code == 201, far.text
    progress = await api.get(f"/api/v1/public/campaigns/{fixture['campaign_slug']}")
    assert progress.json()["data"]["progress"]["valid_interest_count"] == 2


async def test_account_signup_does_not_reveal_existing_accounts(
    api: httpx.AsyncClient, world: World
) -> None:
    existing, _, _ = world.user()

    def body(email: str, password: str, confirmation: str | None = None) -> dict[str, str]:
        return {
            "display_name": "  Siti   Aminah ",
            "email": email,
            "password": password,
            "password_confirmation": confirmation or password,
        }

    for email in (existing, "baru@example.org"):
        response = await api.post("/api/v1/auth/accounts", json=body(email, "kata-sandi-kuat-1"))
        assert response.status_code == 202, response.text
        assert response.json()["data"]["status"] == "confirmation_pending"
    assert world.idp.signup_metadata["baru@example.org"] == {"display_name": "Siti Aminah"}
    weak = await api.post("/api/v1/auth/accounts", json=body("x@example.org", "pendek-123"))
    assert weak.status_code == 422
    mismatch = await api.post(
        "/api/v1/auth/accounts",
        json=body("y@example.org", "kata-sandi-kuat-1", "kata-sandi-kuat-2"),
    )
    assert mismatch.status_code == 422
    assert mismatch.json()["error"]["details"][0]["field"] == "password_confirmation"
    nameless = await api.post(
        "/api/v1/auth/accounts",
        json={
            "email": "z@example.org",
            "password": "kata-sandi-kuat-1",
            "password_confirmation": "kata-sandi-kuat-1",
        },
    )
    assert nameless.status_code == 422


async def test_registered_name_reaches_the_profile_and_can_be_changed(
    api: httpx.AsyncClient, world: World
) -> None:
    email, password, user_id = world.user()
    world.execute("update app.profiles set display_name = null where id = %s", (user_id,))
    world.idp.signup_metadata[email] = {"display_name": "Ahmad Fauzi"}
    await _login(api, email, password)
    me = (await api.get("/api/v1/auth/me")).json()["data"]
    assert me["actor"]["display_name"] == "Ahmad Fauzi"
    renamed = await api.patch(
        "/api/v1/auth/me/profile", json={"display_name": "Ahmad F."}, headers=_csrf(api)
    )
    assert renamed.status_code == 200, renamed.text
    assert renamed.json()["data"]["actor"]["display_name"] == "Ahmad F."
    too_short = await api.patch(
        "/api/v1/auth/me/profile", json={"display_name": "A"}, headers=_csrf(api)
    )
    assert too_short.status_code == 422


async def test_mosque_registration_profile_board_and_campaign_request(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()
    email, password, admin_id = world.user()
    await _login(api, email, password)
    registration = await api.post(
        "/api/v1/mosque/registrations",
        headers=_csrf(api),
        json={
            "organization_legal_name": "DKM Masjid Al-Ikhlas",
            "name": "Masjid Al-Ikhlas",
            "mosque_type": "masjid_jami",
            "address": {
                **SUKASARI,
                "address_line": "Jl. Sarijadi No. 5",
                "latitude": -6.8801,
                "longitude": 107.5799,
            },
        },
    )
    assert registration.status_code == 201, registration.text
    mosque = registration.json()["data"]
    # Registering is the verification request (ADR 0012).
    assert mosque["verification_status"] == "submitted"
    assert mosque["submitted_at"] is not None
    assert mosque["organization_status"] == "pending"
    assert mosque["slug"].startswith("masjid-al-ikhlas-")
    mosque_id = mosque["id"]

    me = await api.get("/api/v1/mosque/me")
    [membership] = me.json()["data"]
    assert membership["role"] == "mosque_admin"
    assert membership["mosque"]["can_manage"] is True

    updated = await api.patch(
        f"/api/v1/mosques/{mosque_id}",
        headers=_csrf(api),
        json={
            "version": mosque["version"],
            "description": "Masjid warga Sarijadi.",
            "capacity_estimate": 400,
        },
    )
    assert updated.status_code == 200, updated.text
    stale = await api.patch(
        f"/api/v1/mosques/{mosque_id}",
        headers=_csrf(api),
        json={"version": mosque["version"], "capacity_estimate": 500},
    )
    assert stale.status_code == 409
    no_csrf = await api.patch(f"/api/v1/mosques/{mosque_id}", json={"version": 9})
    assert no_csrf.status_code == 403

    board = await api.post(
        f"/api/v1/mosques/{mosque_id}/board-members",
        headers=_csrf(api),
        json={"full_name": "H. Ahmad", "position_title": "Ketua DKM", "public_visible": True},
    )
    assert board.status_code == 201, board.text
    member_id = board.json()["data"]["id"]
    listed = await api.get(f"/api/v1/mosques/{mosque_id}/board-members")
    assert [m["full_name"] for m in listed.json()["data"]] == ["H. Ahmad"]

    gone = await api.post(f"/api/v1/mosques/{mosque_id}/submit-verification", headers=_csrf(api))
    assert gone.status_code in (404, 405)

    request_body = {
        "title": "Internet Rumah Sarijadi",
        "summary": "Kumpulkan 20 minat warga sekitar masjid.",
    }
    # A manager must put a phone number on the account before filing.
    no_phone = await api.post(
        f"/api/v1/mosques/{mosque_id}/campaigns", headers=_csrf(api), json=request_body
    )
    assert no_phone.status_code == 409
    assert no_phone.json()["error"]["code"] == "PHONE_REQUIRED"
    notice = await api.get("/api/v1/privacy/notices/mosque-manager")
    assert notice.status_code == 200, notice.text
    assert notice.json()["data"]["notice_code"] == "mosque_manager_privacy"
    version = notice.json()["data"]["version"]
    bad_phone = await api.put(
        "/api/v1/auth/me/phone",
        headers=_csrf(api),
        json={"phone_number": "+62 812", "privacy_notice_version": version},
    )
    assert bad_phone.status_code == 422
    stale_notice = await api.put(
        "/api/v1/auth/me/phone",
        headers=_csrf(api),
        json={"phone_number": "081234567890", "privacy_notice_version": "0.9"},
    )
    assert stale_notice.status_code == 422
    assert stale_notice.json()["error"]["code"] == "NOTICE_VERSION_INVALID"
    phone = await api.put(
        "/api/v1/auth/me/phone",
        headers=_csrf(api),
        json={"phone_number": "081234567890", "privacy_notice_version": version},
    )
    assert phone.status_code == 200, phone.text
    assert phone.json()["data"]["actor"]["phone_number"] == "081234567890"
    assert (await api.get("/api/v1/auth/me")).json()["data"]["actor"][
        "phone_number"
    ] == "081234567890"

    # One action files the campaign, even before the mosque is verified.
    campaign = await api.post(
        f"/api/v1/mosques/{mosque_id}/campaigns", headers=_csrf(api), json=request_body
    )
    assert campaign.status_code == 201, campaign.text
    detail = campaign.json()["data"]
    assert detail["status"] == "under_review"
    assert detail["submitted_at"] is not None
    assert detail["editable"] is False
    assert detail["target_interest_count"] == 20
    assert "eligibility_areas" not in detail
    locked = await api.patch(
        f"/api/v1/campaigns/{detail['id']}",
        headers=_csrf(api),
        json={"version": detail["version"], "title": "Judul Baru Kampanye"},
    )
    assert locked.status_code == 409

    removed = await api.delete(
        f"/api/v1/mosques/{mosque_id}/board-members/{member_id}", headers=_csrf(api)
    )
    assert removed.status_code == 204
    actions = {
        row[0]
        for row in world.fetch(
            "select action from audit.audit_events where actor_profile_id = %s", (admin_id,)
        )
    }
    assert {
        "mosque.register",
        "mosque.profile.update",
        "campaign.create",
        "campaign.submit_review",
        "identity.profile.phone_update",
        "mosque.board.delete",
    } <= actions


async def test_same_mosque_cannot_be_registered_twice_nearby(
    api: httpx.AsyncClient, world: World
) -> None:
    world.geography()

    async def register(name: str, latitude: float) -> httpx.Response:
        email, password, _ = world.user()
        await _login(api, email, password)
        return await api.post(
            "/api/v1/mosque/registrations",
            headers=_csrf(api),
            json={
                "organization_legal_name": f"DKM {name}",
                "name": name,
                "address": {
                    **SUKASARI,
                    "address_line": "Jl. Gegerkalong No. 12",
                    "latitude": latitude,
                    "longitude": 107.5901,
                },
            },
        )

    first = await register("Masjid Nurul Falah", -6.8711)
    assert first.status_code == 201, first.text
    # The same name about 30 m away (spelling and case ignored) is a duplicate.
    again = await register("MASJID NURUL-FALAH", -6.87137)
    assert again.status_code == 409, again.text
    assert again.json()["error"]["code"] == "MOSQUE_ALREADY_REGISTERED"
    # A mosque with a common name 1 km away is another mosque.
    other = await register("Masjid Nurul Falah", -6.8801)
    assert other.status_code == 201, other.text


async def test_other_accounts_cannot_see_or_change_a_mosque(
    api: httpx.AsyncClient, world: World
) -> None:
    fixture = _published(world)
    email, password, _ = world.user()
    await _login(api, email, password)
    assert (await api.get(f"/api/v1/mosques/{fixture['mosque_id']}")).status_code == 404
    patch = await api.patch(
        f"/api/v1/mosques/{fixture['mosque_id']}", headers=_csrf(api), json={"version": 1}
    )
    assert patch.status_code == 404
    campaigns = await api.get(f"/api/v1/mosques/{fixture['mosque_id']}/campaigns")
    assert campaigns.status_code == 404
    assert (await api.get("/api/v1/mosque/me")).json()["data"] == []
