import type { Tone } from '@/components/portal/Controls';

export const CATEGORY_LABELS: Record<string, string> = {
  sponsorship_payment: 'Pembayaran Sponsorship',
  advertising_payment: 'Pembayaran Iklan',
  partner_settlement: 'Settlement Mitra ISP',
  operational_expense: 'Biaya Operasional',
  refund: 'Pengembalian Dana',
  other_income: 'Pendapatan Lain',
  other_expense: 'Pengeluaran Lain',
};

export const INFLOW_CATEGORIES = ['sponsorship_payment', 'advertising_payment', 'other_income', 'refund'] as const;
export const OUTFLOW_CATEGORIES = ['partner_settlement', 'operational_expense', 'refund', 'other_expense'] as const;

export const COUNTERPARTY_LABELS: Record<string, string> = {
  sponsor: 'Sponsor',
  advertiser: 'Pengiklan',
  isp: 'Mitra ISP',
  vendor: 'Vendor',
  other: 'Lainnya',
};

export const METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Transfer Bank',
  virtual_account: 'Virtual Account',
  cash: 'Tunai',
  other: 'Lainnya',
};

export const TRANSACTION_STATUS: Record<string, { label: string; tone: Tone }> = {
  recorded: { label: 'Tercatat', tone: 'amber' },
  reconciled: { label: 'Terekonsiliasi', tone: 'green' },
  reversed: { label: 'Dibalik', tone: 'slate' },
};

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  asset: 'Aset',
  liability: 'Liabilitas',
  equity: 'Ekuitas',
  revenue: 'Pendapatan',
  expense: 'Beban',
};

export const ADJUSTMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Menunggu Persetujuan', tone: 'amber' },
  approved: { label: 'Disetujui & Diposting', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  cancelled: { label: 'Dibatalkan', tone: 'slate' },
};

export const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Draf', tone: 'slate' },
  issued: { label: 'Terbit', tone: 'amber' },
  paid: { label: 'Lunas', tone: 'green' },
  void: { label: 'Dibatalkan', tone: 'red' },
};

export const INVOICE_TYPE: Record<string, string> = {
  sponsorship: 'Sponsorship',
  advertising: 'Iklan',
  service_fee: 'Biaya Layanan',
  other: 'Lainnya',
};

export const PARTY_TYPE: Record<string, string> = {
  sponsor: 'Sponsor',
  advertiser: 'Pengiklan',
  isp: 'Mitra ISP',
  other: 'Lainnya',
};

export const SETTLEMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Draf', tone: 'slate' },
  submitted: { label: 'Menunggu Persetujuan', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'blue' },
  rejected: { label: 'Ditolak', tone: 'red' },
  paid: { label: 'Dibayar', tone: 'green' },
};
