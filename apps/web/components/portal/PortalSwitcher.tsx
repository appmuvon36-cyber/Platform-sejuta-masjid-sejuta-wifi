'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { PORTALS, portalAccess, type PortalKey } from '@/lib/auth/portals';
import { ArrowLeft, ArrowLeftRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

const ORDER: readonly PortalKey[] = ['mosque', 'isp', 'sponsor', 'campaign', 'geo', 'finance', 'admin', 'support'];
const CURRENT_KEY = 'sejuta.portal.current';
const PREVIOUS_KEY = 'sejuta.portal.previous';

function isPortalKey(value: string | null): value is PortalKey {
  return value !== null && value in PORTALS;
}

/** Portals the signed-in account may open, as granted by GET /api/v1/auth/me. */
function useAccessiblePortals(): PortalKey[] {
  const { me } = useAuth();
  return useMemo(() => ORDER.filter((key) => portalAccess(me, key).allowed), [me]);
}

/**
 * Remembers which portal the user came from in this tab, so a feature opened
 * from one portal (e.g. "Buat Tiket" from the mosque dashboard) always offers
 * the way back. Navigation state only; nothing business-related is stored.
 */
function recordPortalVisit(current: PortalKey): PortalKey | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(CURRENT_KEY);
    if (isPortalKey(stored) && stored !== current) {
      window.sessionStorage.setItem(PREVIOUS_KEY, stored);
    }
    window.sessionStorage.setItem(CURRENT_KEY, current);
    const prev = window.sessionStorage.getItem(PREVIOUS_KEY);
    return isPortalKey(prev) && prev !== current ? prev : null;
  } catch {
    return null;
  }
}

/** Shells render only after PortalGuard confirms the session on the client, so this runs client-side. */
function usePreviousPortal(current: PortalKey): PortalKey | null {
  const [previous] = useState(() => recordPortalVisit(current));
  return previous;
}

/**
 * Strip under a portal header that leads back to the portal the user came
 * from. In the help & ticket portal, which every account can open, it falls
 * back to the user's main portal so it is never a dead end.
 */
export function PortalReturnBar({ current }: { current: PortalKey }) {
  const accessible = useAccessiblePortals();
  const previous = usePreviousPortal(current);

  const target =
    previous && accessible.includes(previous)
      ? previous
      : current === 'support'
        ? (accessible.find((key) => key !== 'support') ?? null)
        : null;

  if (!target) return null;
  const portal = PORTALS[target];

  return (
    <div className="bg-[#ECFDF5] dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900/60">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-4">
        <Link
          href={portal.homePath}
          className="min-h-[40px] inline-flex items-center gap-2 text-xs font-bold text-[#15803D] dark:text-emerald-300 hover:underline"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Kembali ke {portal.dashboardLabel}
        </Link>
      </div>
    </div>
  );
}

/**
 * "Pindah Portal" list for the side menu: every other portal the account
 * holds a role in, so moving between dashboards never needs the URL bar.
 */
export function PortalSwitchList({
  current,
  onNavigate,
  variant = 'drawer',
}: {
  current: PortalKey;
  onNavigate?: () => void;
  variant?: 'drawer' | 'sidebar';
}) {
  const others = useAccessiblePortals().filter((key) => key !== current);
  if (others.length === 0) return null;

  const wrapper =
    variant === 'sidebar'
      ? 'rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-2 space-y-1'
      : 'space-y-1';

  return (
    <nav aria-label="Pindah portal" className={wrapper}>
      <p className="px-3 pt-1 pb-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5B6474] dark:text-slate-400">
        <ArrowLeftRight className="w-3.5 h-3.5" />
        Pindah Portal
      </p>
      {others.map((key) => {
        const portal = PORTALS[key];
        return (
          <Link
            key={key}
            href={portal.homePath}
            onClick={onNavigate}
            className="flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold text-[#102F60] dark:text-white border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A]"
          >
            <span className="min-w-0">
              <span className="block truncate">{portal.dashboardLabel}</span>
              <span className="block text-[11px] font-semibold text-[#5B6474] dark:text-slate-400 truncate">
                {portal.label}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#15803D] shrink-0" />
          </Link>
        );
      })}
    </nav>
  );
}
