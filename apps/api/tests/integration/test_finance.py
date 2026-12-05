"""Finance ledger against the real schema (API_CONTRACTS §9.3): balanced journals
for every transaction, sponsorship funding, reconciliation, and reversals that
only an independent approver can post."""

from __future__ import annotations

from datetime import date

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, active_agreement, csrf, idempotent


async def _account(api: httpx.AsyncClient, code: str, name: str, kind: str) -> str:
    response = await api.post(
        "/api/v1/admin/finance/accounts",
        json={"code": code, "name": name, "account_type": kind},
        headers=csrf(api),
    )
    assert response.status_code == 201, response.text
    return str(response.json()["data"]["id"])


async def test_sponsorship_payment_reconcile_and_dual_approved_reversal(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    agreement = await active_agreement(actors)
    actors.add("maker", "finance_operator")
    actors.add("checker", "finance_approver")

    await actors.use("maker")
    bank = await _account(api, "1101", "Bank Operasional", "asset")
    revenue = await _account(api, "4101", "Pendapatan Sponsor", "revenue")
    duplicate = await api.post(
        "/api/v1/admin/finance/accounts",
        json={"code": "1101", "name": "Bank Lain", "account_type": "asset"},
        headers=csrf(api),
    )
    assert duplicate.status_code == 409

    payment = {
        "direction": "inflow",
        "category": "sponsorship_payment",
        "counterparty_type": "sponsor",
        "counterparty_name": "Yayasan Uji",
        "sponsorship_id": agreement["agreement_id"],
        "amount": "10000000.00",
        "occurred_on": date.today().isoformat(),
        "payment_method": "bank_transfer",
        "external_reference": "BCA-TRF-0001",
        "description": "Termin pertama sponsor",
        "debit_account_id": bank,
        "credit_account_id": revenue,
    }
    headers = idempotent(api)
    recorded = await api.post("/api/v1/admin/finance/transactions", json=payment, headers=headers)
    assert recorded.status_code == 201, recorded.text
    body = recorded.json()["data"]
    transaction_id = body["transaction"]["id"]
    assert body["transaction"]["reference_number"].startswith("TRX-")
    entries = body["journal"]["entries"]
    assert sum(float(e["debit"]) for e in entries) == sum(float(e["credit"]) for e in entries)
    replay = await api.post("/api/v1/admin/finance/transactions", json=payment, headers=headers)
    assert replay.json()["data"]["transaction"]["id"] == transaction_id
    # The same bank reference cannot be recorded twice.
    again = await api.post(
        "/api/v1/admin/finance/transactions", json=payment, headers=idempotent(api)
    )
    assert again.status_code == 409

    funded = await api.get(f"/api/v1/admin/sponsorship/agreements/{agreement['agreement_id']}")
    assert funded.json()["data"]["agreement"]["funded_amount"] == "10000000.00"

    summary = (await api.get("/api/v1/admin/finance/summary")).json()["data"]
    assert summary["inflow_total"] == "10000000.00"
    assert summary["unreconciled_count"] == 1
    assert len(summary["monthly"]) == 12

    listed = await api.get("/api/v1/admin/finance/transactions", params={"q": "BCA-TRF"})
    assert [t["id"] for t in listed.json()["data"]] == [transaction_id]

    reconciled = await api.post(
        f"/api/v1/admin/finance/transactions/{transaction_id}/reconcile",
        json={"reconciliation_reference": "MUTASI-2026-001"},
        headers=csrf(api),
    )
    assert reconciled.json()["data"]["transaction"]["status"] == "reconciled"

    # Unbalanced corrections are refused before reaching the ledger.
    unbalanced = await api.post(
        "/api/v1/admin/finance/ledger-adjustments",
        json={
            "adjustment_type": "correction",
            "posting_date": date.today().isoformat(),
            "reason": "Koreksi salah input nominal",
            "evidence_reference": "MEMO-01",
            "lines": [
                {"account_id": bank, "debit": "100.00"},
                {"account_id": revenue, "credit": "90.00"},
            ],
        },
        headers=idempotent(api),
    )
    assert unbalanced.status_code == 422

    reversal = await api.post(
        "/api/v1/admin/finance/ledger-adjustments",
        json={
            "adjustment_type": "reversal",
            "transaction_id": transaction_id,
            "posting_date": date.today().isoformat(),
            "reason": "Dana dikembalikan ke sponsor",
            "evidence_reference": "SURAT-RETUR-01",
        },
        headers=idempotent(api),
    )
    assert reversal.status_code == 201, reversal.text
    adjustment_id = reversal.json()["data"]["id"]
    # The requester holds no approve permission at all.
    denied = await api.post(
        f"/api/v1/admin/finance/ledger-adjustments/{adjustment_id}/approve",
        json={},
        headers=csrf(api),
    )
    assert denied.status_code == 403

    await actors.use("checker")
    approved = await api.post(
        f"/api/v1/admin/finance/ledger-adjustments/{adjustment_id}/approve",
        json={"note": "Sesuai surat"},
        headers=csrf(api),
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["status"] == "approved"
    assert approved.json()["data"]["requested_by_name"] == "Maker"

    detail = await api.get(f"/api/v1/admin/finance/transactions/{transaction_id}")
    assert detail.json()["data"]["transaction"]["status"] == "reversed"
    journals = (await api.get("/api/v1/admin/finance/journals")).json()["data"]
    reversal_journal = next(j for j in journals if j["source_type"] == "reversal")
    assert reversal_journal["approved_by_name"] == "Checker"

    report = await api.get(
        "/api/v1/admin/finance/reports",
        params={"period_start": "2026-01-01", "period_end": date.today().isoformat()},
    )
    balances = {a["code"]: a["balance"] for a in report.json()["data"]["trial_balance"]}
    assert balances == {"1101": "0.00", "4101": "0.00"}

    await actors.use("sponsor_maker")
    refunded = await api.get(f"/api/v1/admin/sponsorship/agreements/{agreement['agreement_id']}")
    assert refunded.json()["data"]["agreement"]["funded_amount"] == "0.00"
