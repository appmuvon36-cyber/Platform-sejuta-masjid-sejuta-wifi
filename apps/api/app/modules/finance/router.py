"""Finance and ledger endpoints (API_CONTRACTS §9.3), all under ``/admin/finance``.

Every write runs in one transaction with its journal posting and audit event.
Reversals and corrections are ledger adjustments decided by an independent
approver with a fresh step-up; nothing in the ledger is ever updated in place.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import ValidationFailed
from app.core.idempotency import IdempotencyKey, run_idempotent
from app.core.pagination import as_text, as_uuid, decode_cursor, next_cursor
from app.core.rate_limit import FINANCE_WRITE_PER_ACTOR
from app.core.services import Services
from app.modules.audit.service import record_success
from app.modules.finance import repository as repo
from app.modules.finance.schemas import (
    AccountCreate,
    AccountUpdate,
    AccountView,
    AdjustmentCreate,
    AdjustmentLineView,
    AdjustmentStatus,
    AdjustmentView,
    Category,
    CategoryTotal,
    Currency,
    Direction,
    FinanceDecision,
    FinanceReport,
    FinanceSummary,
    InvoiceInput,
    InvoiceStatus,
    InvoiceView,
    JournalView,
    LedgerEntryView,
    MonthlyFlow,
    PartnerView,
    PaymentLink,
    Reconcile,
    RequiredNote,
    SettlementCreate,
    SettlementStatus,
    SettlementUpdate,
    SettlementView,
    TransactionCreate,
    TransactionDetail,
    TransactionStatus,
    TransactionView,
    VoidInvoice,
)
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ServicesDep, require_permission, require_recent_mfa

router = APIRouter(prefix="/admin/finance", tags=["finance"])

SummaryReader = Annotated[Actor, Depends(require_permission("finance.summary.read"))]
LedgerReader = Annotated[Actor, Depends(require_permission("finance.ledger.read"))]
AccountManager = Annotated[Actor, Depends(require_permission("finance.account.manage"))]
TransactionReader = Annotated[Actor, Depends(require_permission("finance.transaction.read"))]
Recorder = Annotated[Actor, Depends(require_permission("finance.transaction.record"))]
Reconciler = Annotated[Actor, Depends(require_permission("finance.transaction.reconcile"))]
AdjustmentRequester = Annotated[
    Actor, Depends(require_permission("finance.ledger_adjustment.request"))
]
AdjustmentApprover = Annotated[
    Actor, Depends(require_permission("finance.ledger_adjustment.approve"))
]
InvoiceManager = Annotated[Actor, Depends(require_permission("finance.invoice.manage"))]
SettlementManager = Annotated[Actor, Depends(require_permission("finance.settlement.manage"))]
SettlementApprover = Annotated[Actor, Depends(require_permission("finance.settlement.approve"))]
PartnerReader = Annotated[Actor, Depends(require_permission("isp_partner.read"))]

CurrencyQuery = Annotated[Currency, Query()]


def _as_date(value: object) -> date:
    if not isinstance(value, str):
        raise TypeError("expected an ISO date")
    return date.fromisoformat(value)


async def _audit(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    action: str,
    resource_type: str,
    resource_id: uuid.UUID,
) -> None:
    await record_success(
        conn,
        services,
        request,
        actor,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
    )


async def _journals(conn: AsyncConnection[Row], rows: list[Row]) -> list[JournalView]:
    entries = await repo.journal_entries(conn, [r["id"] for r in rows])
    by_journal: dict[uuid.UUID, list[LedgerEntryView]] = defaultdict(list)
    for entry in entries:
        by_journal[entry["journal_id"]].append(LedgerEntryView.model_validate(entry))
    return [JournalView.model_validate({**r, "entries": by_journal[r["id"]]}) for r in rows]


async def _transaction_detail(
    conn: AsyncConnection[Row], actor: Actor, transaction_id: uuid.UUID
) -> TransactionDetail:
    row = await repo.get_transaction(conn, transaction_id)
    journal = None
    if row["journal_id"] and actor.has_permission("finance.ledger.read"):
        journals = await _journals(
            conn, await repo.list_journals(conn, journal_id=row["journal_id"], after=None, limit=1)
        )
        journal = journals[0] if journals else None
    return TransactionDetail(transaction=TransactionView.model_validate(row), journal=journal)


async def _adjustments(conn: AsyncConnection[Row], rows: list[Row]) -> list[AdjustmentView]:
    lines = await repo.adjustment_lines(conn, [r["id"] for r in rows])
    by_adjustment: dict[uuid.UUID, list[AdjustmentLineView]] = defaultdict(list)
    for line in lines:
        by_adjustment[line["adjustment_id"]].append(AdjustmentLineView.model_validate(line))
    return [AdjustmentView.model_validate({**r, "lines": by_adjustment[r["id"]]}) for r in rows]


async def _adjustment(conn: AsyncConnection[Row], adjustment_id: uuid.UUID) -> AdjustmentView:
    [view] = await _adjustments(conn, [await repo.get_adjustment(conn, adjustment_id)])
    return view


# --- overview and reports -----------------------------------------------------------


@router.get("/summary")
async def finance_summary(
    services: ServicesDep, actor: SummaryReader, currency: CurrencyQuery = "IDR"
) -> Envelope[FinanceSummary]:
    async with services.db.transaction(actor.token.claims) as conn:
        row = await repo.summary(conn, currency)
        monthly = await repo.monthly_flows(conn, currency)
    return envelope(
        FinanceSummary(
            currency=currency,
            inflow_total=row["inflow_total"],
            outflow_total=row["outflow_total"],
            net_total=row["inflow_total"] - row["outflow_total"],
            inflow_month=row["inflow_month"],
            outflow_month=row["outflow_month"],
            unreconciled_count=row["unreconciled_count"],
            pending_adjustments=row["pending_adjustments"],
            outstanding_invoices=row["outstanding_invoices"],
            outstanding_invoice_amount=row["outstanding_invoice_amount"],
            settlements_awaiting_approval=row["settlements_awaiting_approval"],
            monthly=[MonthlyFlow.model_validate(m) for m in monthly],
        )
    )


@router.get("/reports")
async def finance_report(
    services: ServicesDep,
    actor: SummaryReader,
    period_start: date,
    period_end: date,
    currency: CurrencyQuery = "IDR",
) -> Envelope[FinanceReport]:
    if period_end < period_start or (period_end - period_start).days > 366:
        raise ValidationFailed(details=[{"field": "period_end", "reason": "INVALID_RANGE"}])
    async with services.db.transaction(actor.token.claims) as conn:
        categories = await repo.category_totals(conn, currency, period_start, period_end)
        accounts = (
            await repo.list_accounts(conn, until=period_end)
            if actor.has_permission("finance.ledger.read")
            else []
        )
    return envelope(
        FinanceReport(
            period_start=period_start,
            period_end=period_end,
            currency=currency,
            categories=[CategoryTotal.model_validate(c) for c in categories],
            trial_balance=[
                AccountView.model_validate(a) for a in accounts if a["currency"] == currency
            ],
        )
    )


# --- ledger accounts and journals ------------------------------------------------------


@router.get("/accounts")
async def list_accounts(services: ServicesDep, actor: LedgerReader) -> Envelope[list[AccountView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_accounts(conn)
    return envelope([AccountView.model_validate(r) for r in rows])


@router.post("/accounts", status_code=status.HTTP_201_CREATED)
async def create_account(
    body: AccountCreate, request: Request, services: ServicesDep, actor: AccountManager
) -> Envelope[AccountView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            account_id = await repo.insert_account(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        await _audit(
            conn, services, request, actor, "finance.account.create", "ledger_account", account_id
        )
        return envelope(AccountView.model_validate(await repo.get_account(conn, account_id)))


@router.put("/accounts/{account_id}")
async def update_account(
    account_id: uuid.UUID,
    body: AccountUpdate,
    request: Request,
    services: ServicesDep,
    actor: AccountManager,
) -> Envelope[AccountView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_account(conn, account_id, body.model_dump(mode="python"))
        await _audit(
            conn, services, request, actor, "finance.account.update", "ledger_account", account_id
        )
        return envelope(AccountView.model_validate(await repo.get_account(conn, account_id)))


@router.get("/journals")
async def list_journals(
    services: ServicesDep,
    actor: LedgerReader,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[JournalView]]:
    after = None
    if cursor:
        posting_date, number = decode_cursor(cursor, (_as_date, as_text))
        after = (posting_date, number)
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_journals(conn, journal_id=None, after=after, limit=limit)
        views = await _journals(conn, rows[:limit])
    page = [dict(r) for r in rows]
    for row in page:
        row["posting_date"] = row["posting_date"].isoformat()
    return envelope(
        views,
        Pagination(
            limit=limit, next_cursor=next_cursor(page, limit, ("posting_date", "journal_number"))
        ),
    )


# --- transactions ------------------------------------------------------------------------


@router.get("/transactions")
async def search_transactions(
    services: ServicesDep,
    actor: TransactionReader,
    direction: Direction | None = None,
    status_filter: Annotated[TransactionStatus | None, Query(alias="status")] = None,
    category: Category | None = None,
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[TransactionView]]:
    after = None
    if cursor:
        occurred_on, transaction_id = decode_cursor(cursor, (_as_date, as_uuid))
        after = (occurred_on, transaction_id)
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.search_transactions(
            conn,
            direction=direction,
            status=status_filter,
            category=category,
            query=q,
            date_from=date_from,
            date_to=date_to,
            after=after,
            limit=limit,
        )
    page = [dict(r) for r in rows]
    for row in page:
        row["occurred_on"] = row["occurred_on"].isoformat()
    return envelope(
        [TransactionView.model_validate(r) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(page, limit, ("occurred_on", "id"))),
    )


@router.post("/transactions", status_code=status.HTTP_201_CREATED)
async def record_transaction(
    body: TransactionCreate,
    request: Request,
    services: ServicesDep,
    actor: Recorder,
    idempotency_key: IdempotencyKey,
) -> Envelope[TransactionDetail]:
    await services.limiter.hit(FINANCE_WRITE_PER_ACTOR, str(actor.profile_id))

    async with services.db.transaction(actor.token.claims) as conn:

        async def command() -> TransactionDetail:
            with domain_errors():
                transaction_id = await repo.insert_transaction(conn, body.model_dump(mode="python"))
            await _audit(
                conn,
                services,
                request,
                actor,
                "finance.transaction.record",
                "finance_transaction",
                transaction_id,
            )
            return await _transaction_detail(conn, actor, transaction_id)

        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST /admin/finance/transactions",
            key=idempotency_key,
            body=body,
            model=TransactionDetail,
            command=command,
        )
    return envelope(result)


@router.get("/transactions/{transaction_id}")
async def get_transaction(
    transaction_id: uuid.UUID, services: ServicesDep, actor: TransactionReader
) -> Envelope[TransactionDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _transaction_detail(conn, actor, transaction_id))


@router.post("/transactions/{transaction_id}/reconcile")
async def reconcile_transaction(
    transaction_id: uuid.UUID,
    body: Reconcile,
    request: Request,
    services: ServicesDep,
    actor: Reconciler,
) -> Envelope[TransactionDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.reconcile_transaction(
                conn, transaction_id, body.reconciliation_reference, body.reconciliation_note
            )
        await _audit(
            conn,
            services,
            request,
            actor,
            "finance.transaction.reconcile",
            "finance_transaction",
            transaction_id,
        )
        return envelope(await _transaction_detail(conn, actor, transaction_id))


# --- ledger adjustments ----------------------------------------------------------------------


@router.get("/ledger-adjustments")
async def list_adjustments(
    services: ServicesDep,
    actor: LedgerReader,
    status_filter: Annotated[AdjustmentStatus | None, Query(alias="status")] = None,
) -> Envelope[list[AdjustmentView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _adjustments(conn, await repo.list_adjustments(conn, status_filter)))


@router.get("/ledger-adjustments/{adjustment_id}")
async def get_adjustment(
    adjustment_id: uuid.UUID, services: ServicesDep, actor: LedgerReader
) -> Envelope[AdjustmentView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _adjustment(conn, adjustment_id))


@router.post("/ledger-adjustments", status_code=status.HTTP_201_CREATED)
async def request_adjustment(
    body: AdjustmentCreate,
    request: Request,
    services: ServicesDep,
    actor: AdjustmentRequester,
    idempotency_key: IdempotencyKey,
) -> Envelope[AdjustmentView]:
    await services.limiter.hit(FINANCE_WRITE_PER_ACTOR, str(actor.profile_id))
    values = body.model_dump(mode="python", exclude={"lines"})

    async with services.db.transaction(actor.token.claims) as conn:

        async def command() -> AdjustmentView:
            with domain_errors():
                adjustment_id = await repo.insert_adjustment(conn, values)
                for line in body.lines:
                    await repo.insert_adjustment_line(
                        conn, adjustment_id, line.model_dump(mode="python")
                    )
            await _audit(
                conn,
                services,
                request,
                actor,
                "finance.ledger_adjustment.request",
                "ledger_adjustment",
                adjustment_id,
            )
            return await _adjustment(conn, adjustment_id)

        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST /admin/finance/ledger-adjustments",
            key=idempotency_key,
            body=body,
            model=AdjustmentView,
            command=command,
        )
    return envelope(result)


async def _decide(
    services: Services,
    request: Request,
    actor: Actor,
    adjustment_id: uuid.UUID,
    target: str,
    note: str | None,
) -> AdjustmentView:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.decide_adjustment(conn, adjustment_id, target, note)
        await _audit(
            conn,
            services,
            request,
            actor,
            f"finance.ledger_adjustment.{target}",
            "ledger_adjustment",
            adjustment_id,
        )
        return await _adjustment(conn, adjustment_id)


@router.post("/ledger-adjustments/{adjustment_id}/approve")
async def approve_adjustment(
    adjustment_id: uuid.UUID,
    body: FinanceDecision,
    request: Request,
    services: ServicesDep,
    actor: AdjustmentApprover,
) -> Envelope[AdjustmentView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(await _decide(services, request, actor, adjustment_id, "approved", body.note))


@router.post("/ledger-adjustments/{adjustment_id}/reject")
async def reject_adjustment(
    adjustment_id: uuid.UUID,
    body: RequiredNote,
    request: Request,
    services: ServicesDep,
    actor: AdjustmentApprover,
) -> Envelope[AdjustmentView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(await _decide(services, request, actor, adjustment_id, "rejected", body.note))


@router.post("/ledger-adjustments/{adjustment_id}/cancel")
async def cancel_adjustment(
    adjustment_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: AdjustmentRequester,
) -> Envelope[AdjustmentView]:
    return envelope(await _decide(services, request, actor, adjustment_id, "cancelled", None))


# --- invoices ------------------------------------------------------------------------------------


@router.get("/invoices")
async def list_invoices(
    services: ServicesDep,
    actor: TransactionReader,
    status_filter: Annotated[InvoiceStatus | None, Query(alias="status")] = None,
) -> Envelope[list[InvoiceView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_invoices(conn, status_filter)
    return envelope([InvoiceView.model_validate(r) for r in rows])


@router.post("/invoices", status_code=status.HTTP_201_CREATED)
async def create_invoice(
    body: InvoiceInput, request: Request, services: ServicesDep, actor: InvoiceManager
) -> Envelope[InvoiceView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            invoice_id = await repo.insert_invoice(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        await _audit(
            conn, services, request, actor, "finance.invoice.create", "invoice", invoice_id
        )
        return envelope(InvoiceView.model_validate(await repo.get_invoice(conn, invoice_id)))


@router.put("/invoices/{invoice_id}")
async def update_invoice(
    invoice_id: uuid.UUID, body: InvoiceInput, services: ServicesDep, actor: InvoiceManager
) -> Envelope[InvoiceView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_invoice(conn, invoice_id, body.model_dump(mode="python"))
        return envelope(InvoiceView.model_validate(await repo.get_invoice(conn, invoice_id)))


async def _invoice_status(
    services: Services,
    actor: Actor,
    invoice_id: uuid.UUID,
    target: str,
    *,
    transaction_id: uuid.UUID | None = None,
    void_reason: str | None = None,
) -> InvoiceView:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.set_invoice_status(
                conn, invoice_id, target, transaction_id=transaction_id, void_reason=void_reason
            )
        return InvoiceView.model_validate(await repo.get_invoice(conn, invoice_id))


@router.post("/invoices/{invoice_id}/issue")
async def issue_invoice(
    invoice_id: uuid.UUID, services: ServicesDep, actor: InvoiceManager
) -> Envelope[InvoiceView]:
    return envelope(await _invoice_status(services, actor, invoice_id, "issued"))


@router.post("/invoices/{invoice_id}/pay")
async def mark_invoice_paid(
    invoice_id: uuid.UUID, body: PaymentLink, services: ServicesDep, actor: InvoiceManager
) -> Envelope[InvoiceView]:
    return envelope(
        await _invoice_status(
            services, actor, invoice_id, "paid", transaction_id=body.transaction_id
        )
    )


@router.post("/invoices/{invoice_id}/void")
async def void_invoice(
    invoice_id: uuid.UUID, body: VoidInvoice, services: ServicesDep, actor: InvoiceManager
) -> Envelope[InvoiceView]:
    return envelope(
        await _invoice_status(services, actor, invoice_id, "void", void_reason=body.void_reason)
    )


# --- partner settlements --------------------------------------------------------------------------


@router.get("/partners")
async def list_partners(services: ServicesDep, actor: PartnerReader) -> Envelope[list[PartnerView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_partners(conn)
    return envelope([PartnerView.model_validate(r) for r in rows])


@router.get("/settlements")
async def list_settlements(
    services: ServicesDep,
    actor: TransactionReader,
    status_filter: Annotated[SettlementStatus | None, Query(alias="status")] = None,
) -> Envelope[list[SettlementView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_settlements(conn, status_filter)
    return envelope([SettlementView.model_validate(r) for r in rows])


@router.post("/settlements", status_code=status.HTTP_201_CREATED)
async def create_settlement(
    body: SettlementCreate, request: Request, services: ServicesDep, actor: SettlementManager
) -> Envelope[SettlementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            settlement_id = await repo.insert_settlement(conn, body.model_dump(mode="python"))
        await _audit(
            conn, services, request, actor, "finance.settlement.create", "settlement", settlement_id
        )
        return envelope(
            SettlementView.model_validate(await repo.get_settlement(conn, settlement_id))
        )


@router.put("/settlements/{settlement_id}")
async def update_settlement(
    settlement_id: uuid.UUID,
    body: SettlementUpdate,
    services: ServicesDep,
    actor: SettlementManager,
) -> Envelope[SettlementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_settlement(conn, settlement_id, body.model_dump(mode="python"))
        return envelope(
            SettlementView.model_validate(await repo.get_settlement(conn, settlement_id))
        )


async def _settlement_status(
    services: Services,
    request: Request,
    actor: Actor,
    settlement_id: uuid.UUID,
    target: str,
    *,
    note: str | None = None,
    transaction_id: uuid.UUID | None = None,
) -> SettlementView:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.set_settlement_status(
                conn, settlement_id, target, note=note, transaction_id=transaction_id
            )
        await _audit(
            conn,
            services,
            request,
            actor,
            f"finance.settlement.{target}",
            "settlement",
            settlement_id,
        )
        return SettlementView.model_validate(await repo.get_settlement(conn, settlement_id))


@router.post("/settlements/{settlement_id}/submit")
async def submit_settlement(
    settlement_id: uuid.UUID, request: Request, services: ServicesDep, actor: SettlementManager
) -> Envelope[SettlementView]:
    return envelope(await _settlement_status(services, request, actor, settlement_id, "submitted"))


@router.post("/settlements/{settlement_id}/reopen")
async def reopen_settlement(
    settlement_id: uuid.UUID, request: Request, services: ServicesDep, actor: SettlementManager
) -> Envelope[SettlementView]:
    return envelope(await _settlement_status(services, request, actor, settlement_id, "draft"))


@router.post("/settlements/{settlement_id}/approve")
async def approve_settlement(
    settlement_id: uuid.UUID,
    body: FinanceDecision,
    request: Request,
    services: ServicesDep,
    actor: SettlementApprover,
) -> Envelope[SettlementView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(
        await _settlement_status(
            services, request, actor, settlement_id, "approved", note=body.note
        )
    )


@router.post("/settlements/{settlement_id}/reject")
async def reject_settlement(
    settlement_id: uuid.UUID,
    body: RequiredNote,
    request: Request,
    services: ServicesDep,
    actor: SettlementApprover,
) -> Envelope[SettlementView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(
        await _settlement_status(
            services, request, actor, settlement_id, "rejected", note=body.note
        )
    )


@router.post("/settlements/{settlement_id}/pay")
async def mark_settlement_paid(
    settlement_id: uuid.UUID,
    body: PaymentLink,
    request: Request,
    services: ServicesDep,
    actor: SettlementManager,
) -> Envelope[SettlementView]:
    return envelope(
        await _settlement_status(
            services, request, actor, settlement_id, "paid", transaction_id=body.transaction_id
        )
    )
