import { apiPage, apiRequest, query, type Page } from './http';
import type {
  AccountCreate,
  AccountUpdate,
  AccountView,
  AdjustmentCreate,
  AdjustmentView,
  FinanceReport,
  FinanceSummary,
  InvoiceInput,
  InvoiceView,
  JournalView,
  PartnerView,
  SettlementCreate,
  SettlementUpdate,
  SettlementView,
  TransactionCreate,
  TransactionDetail,
  TransactionView,
} from './generated';

const id = encodeURIComponent;
const BASE = '/admin/finance';

export function getFinanceSummary(signal?: AbortSignal): Promise<FinanceSummary> {
  return apiRequest(`${BASE}/summary`, { signal });
}

export function getFinanceReport(periodStart: string, periodEnd: string, signal?: AbortSignal): Promise<FinanceReport> {
  return apiRequest(`${BASE}/reports${query({ period_start: periodStart, period_end: periodEnd })}`, { signal });
}

export function listLedgerAccounts(signal?: AbortSignal): Promise<AccountView[]> {
  return apiRequest(`${BASE}/accounts`, { signal });
}

export function createLedgerAccount(body: AccountCreate): Promise<AccountView> {
  return apiRequest(`${BASE}/accounts`, { method: 'POST', body });
}

export function updateLedgerAccount(accountId: string, body: AccountUpdate): Promise<AccountView> {
  return apiRequest(`${BASE}/accounts/${id(accountId)}`, { method: 'PUT', body });
}

export function listJournals(cursor: string | null, signal?: AbortSignal): Promise<Page<JournalView>> {
  return apiPage(`${BASE}/journals${query({ cursor, limit: 25 })}`, signal);
}

export interface TransactionFilters {
  direction?: 'inflow' | 'outflow';
  status?: 'recorded' | 'reconciled' | 'reversed';
  category?: string;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function searchTransactions(
  filters: TransactionFilters,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<Page<TransactionView>> {
  return apiPage(
    `${BASE}/transactions${query({
      direction: filters.direction,
      status: filters.status,
      category: filters.category,
      q: filters.q,
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      cursor,
      limit: 25,
    })}`,
    signal,
  );
}

export function recordTransaction(body: TransactionCreate, idempotencyKey: string): Promise<TransactionDetail> {
  return apiRequest(`${BASE}/transactions`, { method: 'POST', body, idempotencyKey });
}

export function getTransaction(transactionId: string, signal?: AbortSignal): Promise<TransactionDetail> {
  return apiRequest(`${BASE}/transactions/${id(transactionId)}`, { signal });
}

export function reconcileTransaction(
  transactionId: string,
  body: { reconciliation_reference: string; reconciliation_note?: string | null },
): Promise<TransactionDetail> {
  return apiRequest(`${BASE}/transactions/${id(transactionId)}/reconcile`, { method: 'POST', body });
}

export function listLedgerAdjustments(status?: string, signal?: AbortSignal): Promise<AdjustmentView[]> {
  return apiRequest(`${BASE}/ledger-adjustments${query({ status })}`, { signal });
}

export function requestLedgerAdjustment(body: AdjustmentCreate, idempotencyKey: string): Promise<AdjustmentView> {
  return apiRequest(`${BASE}/ledger-adjustments`, { method: 'POST', body, idempotencyKey });
}

export function decideLedgerAdjustment(
  adjustmentId: string,
  action: 'approve' | 'reject' | 'cancel',
  note?: string | null,
): Promise<AdjustmentView> {
  return apiRequest(`${BASE}/ledger-adjustments/${id(adjustmentId)}/${action}`, {
    method: 'POST',
    body: action === 'cancel' ? undefined : { note: note ?? null },
  });
}

export function listInvoices(status?: string, signal?: AbortSignal): Promise<InvoiceView[]> {
  return apiRequest(`${BASE}/invoices${query({ status })}`, { signal });
}

export function createInvoice(body: InvoiceInput): Promise<InvoiceView> {
  return apiRequest(`${BASE}/invoices`, { method: 'POST', body });
}

export function updateInvoice(invoiceId: string, body: InvoiceInput): Promise<InvoiceView> {
  return apiRequest(`${BASE}/invoices/${id(invoiceId)}`, { method: 'PUT', body });
}

export function issueInvoice(invoiceId: string): Promise<InvoiceView> {
  return apiRequest(`${BASE}/invoices/${id(invoiceId)}/issue`, { method: 'POST' });
}

export function payInvoice(invoiceId: string, transactionId: string): Promise<InvoiceView> {
  return apiRequest(`${BASE}/invoices/${id(invoiceId)}/pay`, {
    method: 'POST',
    body: { transaction_id: transactionId },
  });
}

export function voidInvoice(invoiceId: string, voidReason: string): Promise<InvoiceView> {
  return apiRequest(`${BASE}/invoices/${id(invoiceId)}/void`, { method: 'POST', body: { void_reason: voidReason } });
}

export function listFinancePartners(signal?: AbortSignal): Promise<PartnerView[]> {
  return apiRequest(`${BASE}/partners`, { signal });
}

export function listSettlements(status?: string, signal?: AbortSignal): Promise<SettlementView[]> {
  return apiRequest(`${BASE}/settlements${query({ status })}`, { signal });
}

export function createSettlement(body: SettlementCreate): Promise<SettlementView> {
  return apiRequest(`${BASE}/settlements`, { method: 'POST', body });
}

export function updateSettlement(settlementId: string, body: SettlementUpdate): Promise<SettlementView> {
  return apiRequest(`${BASE}/settlements/${id(settlementId)}`, { method: 'PUT', body });
}

export function changeSettlement(
  settlementId: string,
  action: 'submit' | 'reopen' | 'approve' | 'reject',
  note?: string | null,
): Promise<SettlementView> {
  const needsBody = action === 'approve' || action === 'reject';
  return apiRequest(`${BASE}/settlements/${id(settlementId)}/${action}`, {
    method: 'POST',
    body: needsBody ? { note: note ?? null } : undefined,
  });
}

export function paySettlement(settlementId: string, transactionId: string): Promise<SettlementView> {
  return apiRequest(`${BASE}/settlements/${id(settlementId)}/pay`, {
    method: 'POST',
    body: { transaction_id: transactionId },
  });
}
