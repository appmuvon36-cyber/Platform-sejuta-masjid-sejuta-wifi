'use client';

import { useMemo, useSyncExternalStore } from 'react';

/** Session-only storage for the receipt shown once after an interest submission. */
export const RECEIPT_STORAGE_KEY = 'smsw.interest-receipt';
export const REFERENCE_PATTERN = /^HIF-[A-Za-z0-9_-]{24}$/;

export interface StoredReceipt {
  reference: string;
  status: string;
  campaignTitle: string;
  mosqueName: string;
}

function parse(raw: string | null): StoredReceipt | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredReceipt>;
    if (typeof value.reference !== 'string' || !REFERENCE_PATTERN.test(value.reference)) return null;
    return {
      reference: value.reference,
      status: String(value.status ?? ''),
      campaignTitle: String(value.campaignTitle ?? ''),
      mosqueName: String(value.mosqueName ?? ''),
    };
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

/**
 * The receipt saved by the interest form in this tab, or null. `ready` is
 * false during server rendering and hydration, before storage can be read.
 */
export function useStoredReceipt(): { receipt: StoredReceipt | null; ready: boolean } {
  const raw = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(RECEIPT_STORAGE_KEY) ?? '',
    () => null,
  );
  return useMemo(() => ({ receipt: parse(raw || null), ready: raw !== null }), [raw]);
}
