import uuid

from app.modules.identity.actor import Actor, Membership, RoleAssignment
from app.modules.identity.repository import build_grants
from app.modules.identity.tokens import VerifiedToken

ORG_A, ORG_B, REGION = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()


def _token(aal: str) -> VerifiedToken:
    return VerifiedToken(
        subject=uuid.uuid4(),
        session_id=uuid.uuid4(),
        aal=aal,
        amr=(),
        issued_at=0,
        expires_at=0,
        claims={},
    )


def _membership(
    org: uuid.UUID, role: str, status="active", org_status="approved", org_type="mosque"
) -> Membership:
    return Membership(uuid.uuid4(), org, org_type, "Organization", org_status, role, status)


def _actor(memberships, assignments, permissions, aal="aal1", active_org=None) -> Actor:
    return Actor(
        profile_id=uuid.uuid4(),
        display_name=None,
        status="active",
        token=_token(aal),
        via_cookie=True,
        memberships=tuple(memberships),
        assignments=tuple(assignments),
        grants=tuple(build_grants(memberships, assignments, permissions)),
        active_organization_id=active_org,
    )


def test_deny_by_default() -> None:
    actor = _actor([], [], [])
    assert not actor.has_permission("campaign.read")
    assert actor.capabilities() == []


def test_organization_grant_is_scoped() -> None:
    perms = [("mosque_admin", "campaign.read", False)]
    actor = _actor([_membership(ORG_A, "mosque_admin")], [], perms)
    assert actor.has_permission("campaign.read", organization_id=ORG_A)
    assert not actor.has_permission("campaign.read", organization_id=ORG_B)
    assert not actor.has_permission("campaign.read")  # no platform-wide access


def test_inactive_membership_or_closed_org_grants_nothing() -> None:
    perms = [("mosque_admin", "campaign.read", False)]
    for m in (
        _membership(ORG_A, "mosque_admin", status="suspended"),
        _membership(ORG_A, "mosque_admin", org_status="suspended"),
        _membership(ORG_A, "mosque_admin", org_status="rejected"),
    ):
        assert not _actor([m], [], perms).has_permission("campaign.read", organization_id=ORG_A)


def test_pending_applicant_org_grants_like_the_database() -> None:
    # app.has_org_permission accepts pending organizations so applicants can
    # complete their profile and submit it for verification.
    perms = [("mosque_admin", "mosque.profile.update", False)]
    member = _membership(ORG_A, "mosque_admin", org_status="pending")
    actor = _actor([member], [], perms)
    assert actor.has_permission("mosque.profile.update", organization_id=ORG_A)


def test_region_grant_requires_matching_region() -> None:
    assignment = RoleAssignment(uuid.uuid4(), "regional_operator", "region", REGION, False)
    actor = _actor([], [assignment], [("regional_operator", "campaign.read", False)])
    assert actor.has_permission("campaign.read", region_id=REGION)
    assert not actor.has_permission("campaign.read", region_id=uuid.uuid4())
    assert not actor.has_permission("campaign.read")


def test_privileged_role_needs_aal2() -> None:
    assignment = RoleAssignment(uuid.uuid4(), "auditor", "platform", None, True)
    perms = [("auditor", "audit_event.read", True)]
    aal1 = _actor([], [assignment], perms, aal="aal1")
    assert aal1.mfa_required
    assert not aal1.mfa_satisfied
    assert not aal1.has_permission("audit_event.read")
    assert aal1.blocked_by_mfa("audit_event.read")
    aal2 = _actor([], [assignment], perms, aal="aal2")
    assert aal2.has_permission("audit_event.read")
    assert not aal2.blocked_by_mfa("audit_event.read")



def test_isp_membership_grants_require_one_session_organization_context() -> None:
    perms = [
        ("isp_admin", "isp_profile.update_own", True),
        ("isp_operator", "job.assigned.execute", False),
    ]
    memberships = [
        _membership(ORG_A, "isp_admin", org_type="isp"),
        _membership(ORG_B, "isp_operator", org_type="isp"),
    ]
    unselected = _actor(memberships, [], perms)
    assert not unselected.has_permission("isp_profile.update_own", organization_id=ORG_A)
    assert not unselected.has_permission("job.assigned.execute", organization_id=ORG_B)
    assert not unselected.mfa_required

    selected_a = _actor(memberships, [], perms, aal="aal2", active_org=ORG_A)
    assert selected_a.has_permission("isp_profile.update_own", organization_id=ORG_A)
    assert not selected_a.has_permission("job.assigned.execute", organization_id=ORG_B)
    assert selected_a.capabilities() == ["isp_profile.update_own"]

    selected_b = _actor(memberships, [], perms, active_org=ORG_B)
    assert selected_b.has_permission("job.assigned.execute", organization_id=ORG_B)
    assert not selected_b.has_permission("isp_profile.update_own", organization_id=ORG_A)
    assert not selected_b.mfa_required
