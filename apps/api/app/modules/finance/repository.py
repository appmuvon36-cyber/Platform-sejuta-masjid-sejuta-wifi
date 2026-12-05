"""SQL for finance and the ledger (DATABASE_SCHEMA_v1.1 §16).

Statements are constants with bound parameters. Journals are posted only by
``finance.post_journal`` inside the database; balancing, append-only ledger,
dual approval and payment matching are enforced by the triggers in
``20261205001800_finance_ledger.sql``.
"""

from __future__ import annotations

import uuid
from datetime import date
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.rows import found

_ACCOUNT = (
    "select a.id, a.code, a.name, a.account_type, a.currency, a.status, a.description,"
    " a.created_at, coalesce(t.debit, 0) as debit_total, coalesce(t.credit, 0) as credit_total,"
    " case when a.account_type in ('asset', 'expense')"
    "      then coalesce(t.debit, 0) - coalesce(t.credit, 0)"
    "      else coalesce(t.credit, 0) - coalesce(t.debit, 0) end as balance"
    " from finance.ledger_accounts a"
    " left join lateral (select sum(e.debit) as debit, sum(e.credit) as credit"
    "                      from finance.ledger_entries e"
    "                      join finance.journals j on j.id = e.journal_id"
    "                     where e.account_id = a.id"
    "                       and (%(until)s::date is null or j.posting_date <= %(until)s::date)) t"
    "   on true"
)

_TRANSACTION = (
    "select t.id, t.reference_number, t.direction, t.category, t.counterparty_type,"
    " t.counterparty_name, t.sponsorship_id, s.agreement_number, t.amount, t.currency,"
    " t.occurred_on, t.payment_method, t.external_reference, t.description,"
    " t.debit_account_id, da.code || ' ' || da.name as debit_account_name,"
    " t.credit_account_id, ca.code || ' ' || ca.name as credit_account_name, t.journal_id,"
    " t.status, t.reconciled_at, t.reconciliation_reference, t.reconciliation_note,"
    " t.reversed_at, t.recorded_by, app.staff_display_name(t.recorded_by) as recorded_by_name,"
    " t.created_at"
    " from finance.transactions t"
    " join finance.ledger_accounts da on da.id = t.debit_account_id"
    " join finance.ledger_accounts ca on ca.id = t.credit_account_id"
    " left join sponsor.sponsorships s on s.id = t.sponsorship_id"
)

_ADJUSTMENT = (
    "select a.id, a.adjustment_number, a.adjustment_type, a.transaction_id,"
    " t.reference_number as transaction_reference, a.currency, a.posting_date, a.reason,"
    " a.evidence_reference, a.status, a.requested_by,"
    " app.staff_display_name(a.requested_by) as requested_by_name, a.decided_by,"
    " app.staff_display_name(a.decided_by) as decided_by_name, a.decided_at, a.decision_note,"
    " a.journal_id, a.created_at"
    " from finance.ledger_adjustments a"
    " left join finance.transactions t on t.id = a.transaction_id"
)

_INVOICE = (
    "select id, invoice_number, invoice_type, party_type, party_name, sponsorship_id,"
    " ad_campaign_id, issue_date, due_date, subtotal, tax, total, currency, description, status,"
    " paid_transaction_id, void_reason, issued_at, created_at from finance.invoices"
)

_SETTLEMENT = (
    "select s.id, s.settlement_number, s.isp_partner_id, o.display_name as partner_name,"
    " s.period_start, s.period_end, s.gross_amount, s.adjustments_amount, s.net_amount,"
    " s.currency, s.contract_reference, s.note, s.status, s.prepared_by,"
    " app.staff_display_name(s.prepared_by) as prepared_by_name, s.submitted_at, s.approved_by,"
    " s.approved_at, s.decision_note, s.payment_transaction_id, s.paid_at, s.created_at"
    " from finance.settlements s"
    " join partner.isp_partners p on p.id = s.isp_partner_id"
    " join app.organizations o on o.id = p.organization_id"
)


# --- accounts ------------------------------------------------------------------


async def list_accounts(conn: AsyncConnection[Row], until: date | None = None) -> list[Row]:
    cursor = await conn.execute(_ACCOUNT + " order by a.code", {"until": until})
    return list(await cursor.fetchall())


async def get_account(conn: AsyncConnection[Row], account_id: uuid.UUID) -> Row:
    cursor = await conn.execute(
        _ACCOUNT + " where a.id = %(id)s", {"until": None, "id": account_id}
    )
    return found(await cursor.fetchone())


async def insert_account(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into finance.ledger_accounts (code, name, account_type, currency, description,"
        " created_by, updated_by) values (%(code)s, %(name)s, %(account_type)s, %(currency)s,"
        " %(description)s, %(actor)s, %(actor)s) returning id",
        {**values, "actor": actor},
    )
    account_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return account_id


async def update_account(
    conn: AsyncConnection[Row], account_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update finance.ledger_accounts set name = %(name)s, status = %(status)s,"
        " description = %(description)s where id = %(id)s returning id",
        {**values, "id": account_id},
    )
    found(await cursor.fetchone())


# --- transactions ----------------------------------------------------------------


async def search_transactions(
    conn: AsyncConnection[Row],
    *,
    direction: str | None,
    status: str | None,
    category: str | None,
    query: str | None,
    date_from: date | None,
    date_to: date | None,
    after: tuple[date, uuid.UUID] | None,
    limit: int,
) -> list[Row]:
    cursor = await conn.execute(
        _TRANSACTION + " where (%(direction)s::text is null or t.direction = %(direction)s)"
        "   and (%(status)s::text is null or t.status = %(status)s)"
        "   and (%(category)s::text is null or t.category = %(category)s)"
        "   and (%(query)s::text is null"
        "        or t.reference_number ilike %(pattern)s or t.counterparty_name ilike %(pattern)s"
        "        or t.external_reference ilike %(pattern)s)"
        "   and (%(date_from)s::date is null or t.occurred_on >= %(date_from)s)"
        "   and (%(date_to)s::date is null or t.occurred_on <= %(date_to)s)"
        "   and (%(after_on)s::date is null"
        "        or (t.occurred_on, t.id) < (%(after_on)s::date, %(after_id)s::uuid))"
        " order by t.occurred_on desc, t.id desc limit %(limit)s",
        {
            "direction": direction,
            "status": status,
            "category": category,
            "query": query,
            "pattern": _contains(query),
            "date_from": date_from,
            "date_to": date_to,
            "after_on": after[0] if after else None,
            "after_id": after[1] if after else None,
            "limit": limit + 1,
        },
    )
    return list(await cursor.fetchall())


def _contains(query: str | None) -> str | None:
    """A literal ILIKE pattern: user wildcards are escaped."""
    if query is None:
        return None
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


async def get_transaction(conn: AsyncConnection[Row], transaction_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_TRANSACTION + " where t.id = %s", (transaction_id,))
    return found(await cursor.fetchone())


async def insert_transaction(conn: AsyncConnection[Row], values: dict[str, Any]) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into finance.transactions (direction, category, counterparty_type,"
        " counterparty_name, sponsorship_id, amount, currency, occurred_on, payment_method,"
        " external_reference, description, debit_account_id, credit_account_id)"
        " values (%(direction)s, %(category)s, %(counterparty_type)s, %(counterparty_name)s,"
        " %(sponsorship_id)s, %(amount)s, %(currency)s, %(occurred_on)s, %(payment_method)s,"
        " %(external_reference)s, %(description)s, %(debit_account_id)s, %(credit_account_id)s)"
        " returning id",
        values,
    )
    transaction_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return transaction_id


async def reconcile_transaction(
    conn: AsyncConnection[Row], transaction_id: uuid.UUID, reference: str, note: str | None
) -> None:
    cursor = await conn.execute(
        "update finance.transactions set status = 'reconciled',"
        " reconciliation_reference = %s, reconciliation_note = %s where id = %s returning id",
        (reference, note, transaction_id),
    )
    found(await cursor.fetchone())


# --- journals ----------------------------------------------------------------------


async def list_journals(
    conn: AsyncConnection[Row],
    *,
    journal_id: uuid.UUID | None,
    after: tuple[date, str] | None,
    limit: int,
) -> list[Row]:
    cursor = await conn.execute(
        "select j.id, j.journal_number, j.posting_date, j.description, j.source_type, j.source_id,"
        " j.reverses_journal_id, j.posted_by,"
        " app.staff_display_name(j.posted_by) as posted_by_name, j.approved_by,"
        " app.staff_display_name(j.approved_by) as approved_by_name, j.posted_at"
        " from finance.journals j"
        " where (%(id)s::uuid is null or j.id = %(id)s)"
        "   and (%(after_date)s::date is null"
        "        or (j.posting_date, j.journal_number)"
        "           < (%(after_date)s::date, %(after_no)s::text))"
        " order by j.posting_date desc, j.journal_number desc limit %(limit)s",
        {
            "id": journal_id,
            "after_date": after[0] if after else None,
            "after_no": after[1] if after else None,
            "limit": limit + 1,
        },
    )
    return list(await cursor.fetchall())


async def journal_entries(conn: AsyncConnection[Row], journal_ids: list[uuid.UUID]) -> list[Row]:
    if not journal_ids:
        return []
    cursor = await conn.execute(
        "select e.id, e.journal_id, e.account_id, a.code as account_code, a.name as account_name,"
        " e.debit, e.credit, e.currency, e.description"
        " from finance.ledger_entries e join finance.ledger_accounts a on a.id = e.account_id"
        " where e.journal_id = any(%s) order by e.journal_id, e.debit desc, e.created_at, e.id",
        (journal_ids,),
    )
    return list(await cursor.fetchall())


# --- adjustments ----------------------------------------------------------------------


async def list_adjustments(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        _ADJUSTMENT + " where (%(status)s::text is null or a.status = %(status)s)"
        " order by (a.status = 'pending') desc, a.created_at desc limit 200",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_adjustment(conn: AsyncConnection[Row], adjustment_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_ADJUSTMENT + " where a.id = %s", (adjustment_id,))
    return found(await cursor.fetchone())


async def adjustment_lines(
    conn: AsyncConnection[Row], adjustment_ids: list[uuid.UUID]
) -> list[Row]:
    if not adjustment_ids:
        return []
    cursor = await conn.execute(
        "select l.adjustment_id, l.account_id, a.code as account_code, a.name as account_name,"
        " l.debit, l.credit, l.description"
        " from finance.ledger_adjustment_lines l"
        " join finance.ledger_accounts a on a.id = l.account_id"
        " where l.adjustment_id = any(%s) order by l.created_at, l.id",
        (adjustment_ids,),
    )
    return list(await cursor.fetchall())


async def insert_adjustment(conn: AsyncConnection[Row], values: dict[str, Any]) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into finance.ledger_adjustments (adjustment_type, transaction_id, currency,"
        " posting_date, reason, evidence_reference) values (%(adjustment_type)s,"
        " %(transaction_id)s, %(currency)s, %(posting_date)s, %(reason)s, %(evidence_reference)s)"
        " returning id",
        values,
    )
    adjustment_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return adjustment_id


async def insert_adjustment_line(
    conn: AsyncConnection[Row], adjustment_id: uuid.UUID, line: dict[str, Any]
) -> None:
    await conn.execute(
        "insert into finance.ledger_adjustment_lines (adjustment_id, account_id, debit, credit,"
        " description) values (%(adjustment)s, %(account_id)s, %(debit)s, %(credit)s,"
        " %(description)s)",
        {**line, "adjustment": adjustment_id},
    )


async def decide_adjustment(
    conn: AsyncConnection[Row], adjustment_id: uuid.UUID, status: str, note: str | None
) -> None:
    cursor = await conn.execute(
        "update finance.ledger_adjustments set status = %s, decision_note = %s"
        " where id = %s returning id",
        (status, note, adjustment_id),
    )
    found(await cursor.fetchone())


# --- invoices ------------------------------------------------------------------------


async def list_invoices(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        _INVOICE + " where (%(status)s::text is null or status = %(status)s)"
        " order by created_at desc limit 200",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_invoice(conn: AsyncConnection[Row], invoice_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_INVOICE + " where id = %s", (invoice_id,))
    return found(await cursor.fetchone())


async def insert_invoice(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into finance.invoices (invoice_type, party_type, party_name, sponsorship_id,"
        " ad_campaign_id, issue_date, due_date, subtotal, tax, currency, description, created_by,"
        " updated_by) values (%(invoice_type)s, %(party_type)s, %(party_name)s,"
        " %(sponsorship_id)s, %(ad_campaign_id)s, %(issue_date)s, %(due_date)s, %(subtotal)s,"
        " %(tax)s, %(currency)s, %(description)s, %(actor)s, %(actor)s) returning id",
        {**values, "actor": actor},
    )
    invoice_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return invoice_id


async def update_invoice(
    conn: AsyncConnection[Row], invoice_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update finance.invoices set invoice_type = %(invoice_type)s, party_type = %(party_type)s,"
        " party_name = %(party_name)s, sponsorship_id = %(sponsorship_id)s,"
        " ad_campaign_id = %(ad_campaign_id)s, issue_date = %(issue_date)s,"
        " due_date = %(due_date)s, subtotal = %(subtotal)s, tax = %(tax)s,"
        " currency = %(currency)s, description = %(description)s where id = %(id)s returning id",
        {**values, "id": invoice_id},
    )
    found(await cursor.fetchone())


async def set_invoice_status(
    conn: AsyncConnection[Row],
    invoice_id: uuid.UUID,
    status: str,
    *,
    transaction_id: uuid.UUID | None = None,
    void_reason: str | None = None,
) -> None:
    cursor = await conn.execute(
        "update finance.invoices set status = %s,"
        " paid_transaction_id = coalesce(%s, paid_transaction_id),"
        " void_reason = coalesce(%s, void_reason) where id = %s returning id",
        (status, transaction_id, void_reason, invoice_id),
    )
    found(await cursor.fetchone())


# --- settlements and partners ----------------------------------------------------------


async def list_settlements(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        _SETTLEMENT + " where (%(status)s::text is null or s.status = %(status)s)"
        " order by s.created_at desc limit 200",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_settlement(conn: AsyncConnection[Row], settlement_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_SETTLEMENT + " where s.id = %s", (settlement_id,))
    return found(await cursor.fetchone())


async def insert_settlement(conn: AsyncConnection[Row], values: dict[str, Any]) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into finance.settlements (isp_partner_id, period_start, period_end, gross_amount,"
        " adjustments_amount, currency, contract_reference, note) values (%(isp_partner_id)s,"
        " %(period_start)s, %(period_end)s, %(gross_amount)s, %(adjustments_amount)s,"
        " %(currency)s, %(contract_reference)s, %(note)s) returning id",
        values,
    )
    settlement_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return settlement_id


async def update_settlement(
    conn: AsyncConnection[Row], settlement_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update finance.settlements set period_start = %(period_start)s,"
        " period_end = %(period_end)s, gross_amount = %(gross_amount)s,"
        " adjustments_amount = %(adjustments_amount)s, currency = %(currency)s,"
        " contract_reference = %(contract_reference)s, note = %(note)s"
        " where id = %(id)s returning id",
        {**values, "id": settlement_id},
    )
    found(await cursor.fetchone())


async def set_settlement_status(
    conn: AsyncConnection[Row],
    settlement_id: uuid.UUID,
    status: str,
    *,
    note: str | None = None,
    transaction_id: uuid.UUID | None = None,
) -> None:
    cursor = await conn.execute(
        "update finance.settlements set status = %s, decision_note = coalesce(%s, decision_note),"
        " payment_transaction_id = coalesce(%s, payment_transaction_id)"
        " where id = %s returning id",
        (status, note, transaction_id, settlement_id),
    )
    found(await cursor.fetchone())


async def list_partners(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(
        "select p.id, o.display_name as name, p.operational_status as status,"
        " count(s.id) as settlement_count,"
        " coalesce(sum(s.net_amount) filter (where s.status = 'paid'), 0) as paid_amount,"
        " coalesce(sum(s.net_amount) filter (where s.status in ('submitted', 'approved')), 0)"
        "   as pending_amount"
        " from partner.isp_partners p"
        " join app.organizations o on o.id = p.organization_id"
        " left join finance.settlements s on s.isp_partner_id = p.id"
        " where p.application_status = 'approved'"
        " group by p.id, o.display_name, p.operational_status order by o.display_name"
    )
    return list(await cursor.fetchall())


# --- summary and reports ------------------------------------------------------------------


async def summary(conn: AsyncConnection[Row], currency: str) -> Row:
    cursor = await conn.execute(
        "select"
        " coalesce(sum(amount) filter (where direction = 'inflow'), 0) as inflow_total,"
        " coalesce(sum(amount) filter (where direction = 'outflow'), 0) as outflow_total,"
        " coalesce(sum(amount) filter (where direction = 'inflow'"
        "   and occurred_on >= date_trunc('month', current_date)), 0) as inflow_month,"
        " coalesce(sum(amount) filter (where direction = 'outflow'"
        "   and occurred_on >= date_trunc('month', current_date)), 0) as outflow_month,"
        " count(*) filter (where status = 'recorded') as unreconciled_count,"
        " (select count(*) from finance.ledger_adjustments where status = 'pending')"
        "   as pending_adjustments,"
        " (select count(*) from finance.invoices where status = 'issued' and currency = %(c)s)"
        "   as outstanding_invoices,"
        " (select coalesce(sum(total), 0) from finance.invoices"
        "   where status = 'issued' and currency = %(c)s) as outstanding_invoice_amount,"
        " (select count(*) from finance.settlements where status = 'submitted')"
        "   as settlements_awaiting_approval"
        " from finance.transactions where status <> 'reversed' and currency = %(c)s",
        {"c": currency},
    )
    return found(await cursor.fetchone())


async def monthly_flows(conn: AsyncConnection[Row], currency: str) -> list[Row]:
    cursor = await conn.execute(
        "select m.month::date as month,"
        " coalesce(sum(t.amount) filter (where t.direction = 'inflow'), 0) as inflow,"
        " coalesce(sum(t.amount) filter (where t.direction = 'outflow'), 0) as outflow"
        " from generate_series(date_trunc('month', current_date) - interval '11 months',"
        "                      date_trunc('month', current_date), interval '1 month') m(month)"
        " left join finance.transactions t on date_trunc('month', t.occurred_on) = m.month"
        "   and t.status <> 'reversed' and t.currency = %s"
        " group by m.month order by m.month",
        (currency,),
    )
    return list(await cursor.fetchall())


async def category_totals(
    conn: AsyncConnection[Row], currency: str, start: date, end: date
) -> list[Row]:
    cursor = await conn.execute(
        "select direction, category, count(*) as transaction_count, sum(amount) as amount"
        " from finance.transactions"
        " where status <> 'reversed' and currency = %s and occurred_on between %s and %s"
        " group by direction, category order by direction, category",
        (currency, start, end),
    )
    return list(await cursor.fetchall())
