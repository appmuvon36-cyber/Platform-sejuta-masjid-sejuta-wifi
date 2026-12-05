"""Request and response DTOs for finance and the ledger (API_CONTRACTS §9.3).

Amounts are decimals with two places, serialized as strings. Ledger rows are
append-only: corrections go through ledger adjustments with dual approval.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

AccountType = Literal["asset", "liability", "equity", "revenue", "expense"]
AccountStatus = Literal["active", "inactive"]
Direction = Literal["inflow", "outflow"]
Category = Literal[
    "sponsorship_payment",
    "advertising_payment",
    "partner_settlement",
    "operational_expense",
    "refund",
    "other_income",
    "other_expense",
]
CounterpartyType = Literal["sponsor", "advertiser", "isp", "vendor", "other"]
PaymentMethod = Literal["bank_transfer", "virtual_account", "cash", "other"]
TransactionStatus = Literal["recorded", "reconciled", "reversed"]
AdjustmentType = Literal["correction", "reversal"]
AdjustmentStatus = Literal["pending", "approved", "rejected", "cancelled"]
InvoiceType = Literal["sponsorship", "advertising", "service_fee", "other"]
PartyType = Literal["sponsor", "advertiser", "isp", "other"]
InvoiceStatus = Literal["draft", "issued", "paid", "void"]
SettlementStatus = Literal["draft", "submitted", "approved", "rejected", "paid"]

Money = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2)]
LineAmount = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=2)]
Currency = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
Reference = Annotated[str, StringConstraints(min_length=3, max_length=120)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# --- inputs -----------------------------------------------------------------


class AccountCreate(_Input):
    code: Annotated[str, StringConstraints(pattern=r"^[0-9]{3,10}$")]
    name: Annotated[str, StringConstraints(min_length=3, max_length=120)]
    account_type: AccountType
    currency: Currency = "IDR"
    description: Annotated[str, StringConstraints(max_length=500)] | None = None


class AccountUpdate(_Input):
    name: Annotated[str, StringConstraints(min_length=3, max_length=120)]
    status: AccountStatus
    description: Annotated[str, StringConstraints(max_length=500)] | None = None


class TransactionCreate(_Input):
    direction: Direction
    category: Category
    counterparty_type: CounterpartyType
    counterparty_name: Annotated[str, StringConstraints(min_length=2, max_length=200)]
    sponsorship_id: uuid.UUID | None = None
    amount: Money
    currency: Currency = "IDR"
    occurred_on: date
    payment_method: PaymentMethod
    external_reference: Reference | None = None
    description: Annotated[str, StringConstraints(min_length=3, max_length=300)]
    debit_account_id: uuid.UUID
    credit_account_id: uuid.UUID

    @model_validator(mode="after")
    def _consistent(self) -> TransactionCreate:
        if self.debit_account_id == self.credit_account_id:
            raise ValueError("debit and credit accounts must differ")
        if (self.category == "sponsorship_payment") != (self.sponsorship_id is not None):
            raise ValueError("sponsorship_id is required exactly for sponsorship payments")
        if self.category == "sponsorship_payment" and self.direction != "inflow":
            raise ValueError("sponsorship payments are inflows")
        return self


class Reconcile(_Input):
    reconciliation_reference: Reference
    reconciliation_note: Annotated[str, StringConstraints(max_length=500)] | None = None


class AdjustmentLine(_Input):
    account_id: uuid.UUID
    debit: LineAmount = Decimal("0")
    credit: LineAmount = Decimal("0")
    description: Annotated[str, StringConstraints(max_length=300)] | None = None

    @model_validator(mode="after")
    def _one_side(self) -> AdjustmentLine:
        if (self.debit > 0) == (self.credit > 0):
            raise ValueError("each line has either a debit or a credit")
        return self


class AdjustmentCreate(_Input):
    adjustment_type: AdjustmentType
    transaction_id: uuid.UUID | None = None
    currency: Currency = "IDR"
    posting_date: date
    reason: Annotated[str, StringConstraints(min_length=10, max_length=1000)]
    evidence_reference: Annotated[str, StringConstraints(min_length=3, max_length=200)]
    lines: Annotated[list[AdjustmentLine], Field(max_length=50)] = []

    @model_validator(mode="after")
    def _shape(self) -> AdjustmentCreate:
        if self.adjustment_type == "reversal":
            if self.transaction_id is None or self.lines:
                raise ValueError("a reversal names a transaction and has no lines")
        else:
            if self.transaction_id is not None or len(self.lines) < 2:
                raise ValueError("a correction has at least two lines and no transaction")
            debit = sum((line.debit for line in self.lines), Decimal("0"))
            credit = sum((line.credit for line in self.lines), Decimal("0"))
            if debit != credit:
                raise ValueError("debit and credit lines must balance")
        return self


class InvoiceInput(_Input):
    invoice_type: InvoiceType
    party_type: PartyType
    party_name: Annotated[str, StringConstraints(min_length=2, max_length=200)]
    sponsorship_id: uuid.UUID | None = None
    ad_campaign_id: uuid.UUID | None = None
    issue_date: date
    due_date: date
    subtotal: Money
    tax: LineAmount = Decimal("0")
    currency: Currency = "IDR"
    description: Annotated[str, StringConstraints(min_length=3, max_length=500)]

    @model_validator(mode="after")
    def _consistent(self) -> InvoiceInput:
        if self.due_date < self.issue_date:
            raise ValueError("due_date cannot be before issue_date")
        if self.invoice_type == "sponsorship" and self.sponsorship_id is None:
            raise ValueError("sponsorship invoices need sponsorship_id")
        if self.invoice_type == "advertising" and self.ad_campaign_id is None:
            raise ValueError("advertising invoices need ad_campaign_id")
        return self


class PaymentLink(_Input):
    transaction_id: uuid.UUID


class VoidInvoice(_Input):
    void_reason: Annotated[str, StringConstraints(min_length=3, max_length=500)]


class SettlementCreate(_Input):
    isp_partner_id: uuid.UUID
    period_start: date
    period_end: date
    gross_amount: Money
    adjustments_amount: Annotated[Decimal, Field(max_digits=18, decimal_places=2)] = Decimal("0")
    currency: Currency = "IDR"
    contract_reference: Reference
    note: Annotated[str, StringConstraints(max_length=1000)] | None = None

    @model_validator(mode="after")
    def _consistent(self) -> SettlementCreate:
        if self.period_end < self.period_start:
            raise ValueError("period_end cannot be before period_start")
        if self.gross_amount + self.adjustments_amount <= 0:
            raise ValueError("net amount must be positive")
        return self


class SettlementUpdate(_Input):
    period_start: date
    period_end: date
    gross_amount: Money
    adjustments_amount: Annotated[Decimal, Field(max_digits=18, decimal_places=2)] = Decimal("0")
    currency: Currency = "IDR"
    contract_reference: Reference
    note: Annotated[str, StringConstraints(max_length=1000)] | None = None


class FinanceDecision(_Input):
    note: Note | None = None


class RequiredNote(_Input):
    note: Note


# --- outputs ----------------------------------------------------------------


class AccountView(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    account_type: AccountType
    currency: str
    status: AccountStatus
    description: str | None
    debit_total: Decimal
    credit_total: Decimal
    balance: Decimal
    created_at: datetime


class LedgerEntryView(BaseModel):
    id: uuid.UUID
    account_id: uuid.UUID
    account_code: str
    account_name: str
    debit: Decimal
    credit: Decimal
    currency: str
    description: str | None


class JournalView(BaseModel):
    id: uuid.UUID
    journal_number: str
    posting_date: date
    description: str
    source_type: Literal["transaction", "adjustment", "reversal"]
    source_id: uuid.UUID
    reverses_journal_id: uuid.UUID | None
    posted_by: uuid.UUID
    posted_by_name: str | None
    approved_by: uuid.UUID | None
    approved_by_name: str | None
    posted_at: datetime
    entries: list[LedgerEntryView]


class TransactionView(BaseModel):
    id: uuid.UUID
    reference_number: str
    direction: Direction
    category: Category
    counterparty_type: CounterpartyType
    counterparty_name: str
    sponsorship_id: uuid.UUID | None
    agreement_number: str | None
    amount: Decimal
    currency: str
    occurred_on: date
    payment_method: PaymentMethod
    external_reference: str | None
    description: str
    debit_account_id: uuid.UUID
    debit_account_name: str
    credit_account_id: uuid.UUID
    credit_account_name: str
    journal_id: uuid.UUID | None
    status: TransactionStatus
    reconciled_at: datetime | None
    reconciliation_reference: str | None
    reconciliation_note: str | None
    reversed_at: datetime | None
    recorded_by: uuid.UUID
    recorded_by_name: str | None
    created_at: datetime


class TransactionDetail(BaseModel):
    transaction: TransactionView
    journal: JournalView | None


class AdjustmentLineView(BaseModel):
    account_id: uuid.UUID
    account_code: str
    account_name: str
    debit: Decimal
    credit: Decimal
    description: str | None


class AdjustmentView(BaseModel):
    id: uuid.UUID
    adjustment_number: str
    adjustment_type: AdjustmentType
    transaction_id: uuid.UUID | None
    transaction_reference: str | None
    currency: str
    posting_date: date
    reason: str
    evidence_reference: str
    status: AdjustmentStatus
    requested_by: uuid.UUID
    requested_by_name: str | None
    decided_by: uuid.UUID | None
    decided_by_name: str | None
    decided_at: datetime | None
    decision_note: str | None
    journal_id: uuid.UUID | None
    created_at: datetime
    lines: list[AdjustmentLineView]


class InvoiceView(BaseModel):
    id: uuid.UUID
    invoice_number: str
    invoice_type: InvoiceType
    party_type: PartyType
    party_name: str
    sponsorship_id: uuid.UUID | None
    ad_campaign_id: uuid.UUID | None
    issue_date: date
    due_date: date
    subtotal: Decimal
    tax: Decimal
    total: Decimal
    currency: str
    description: str
    status: InvoiceStatus
    paid_transaction_id: uuid.UUID | None
    void_reason: str | None
    issued_at: datetime | None
    created_at: datetime


class SettlementView(BaseModel):
    id: uuid.UUID
    settlement_number: str
    isp_partner_id: uuid.UUID
    partner_name: str
    period_start: date
    period_end: date
    gross_amount: Decimal
    adjustments_amount: Decimal
    net_amount: Decimal
    currency: str
    contract_reference: str
    note: str | None
    status: SettlementStatus
    prepared_by: uuid.UUID
    prepared_by_name: str | None
    submitted_at: datetime | None
    approved_by: uuid.UUID | None
    approved_at: datetime | None
    decision_note: str | None
    payment_transaction_id: uuid.UUID | None
    paid_at: datetime | None
    created_at: datetime


class PartnerView(BaseModel):
    id: uuid.UUID
    name: str
    status: str
    settlement_count: int
    paid_amount: Decimal
    pending_amount: Decimal


class MonthlyFlow(BaseModel):
    month: date
    inflow: Decimal
    outflow: Decimal


class FinanceSummary(BaseModel):
    currency: str
    inflow_total: Decimal
    outflow_total: Decimal
    net_total: Decimal
    inflow_month: Decimal
    outflow_month: Decimal
    unreconciled_count: int
    pending_adjustments: int
    outstanding_invoices: int
    outstanding_invoice_amount: Decimal
    settlements_awaiting_approval: int
    monthly: list[MonthlyFlow]


class CategoryTotal(BaseModel):
    direction: Direction
    category: Category
    transaction_count: int
    amount: Decimal


class FinanceReport(BaseModel):
    period_start: date
    period_end: date
    currency: str
    categories: list[CategoryTotal]
    trial_balance: list[AccountView]
