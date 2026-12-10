'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { mfaPending, PORTALS, portalAccess, type PortalKey } from '@/lib/auth/portals';
import { Loader2, ShieldAlert, WifiOff } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect } from 'react';

/**
 * Renders a portal only for an authenticated actor whose server-issued roles
 * open it. Anonymous visitors and sessions with a pending second factor are
 * sent to the portal login. This is a UX gate; the API enforces access.
 */
export function PortalGuard({ portal, children }: { portal: PortalKey; children: React.ReactNode }) {
  const { status, me, logout, reload } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const rule = PORTALS[portal];
  const needsLogin = status === 'anonymous' || (status === 'authenticated' && mfaPending(me));

  useEffect(() => {
    if (needsLogin) {
      router.replace(`${rule.loginPath}?next=${encodeURIComponent(pathname)}`);
    }
  }, [needsLogin, pathname, router, rule.loginPath]);

  if (status === 'loading' || needsLogin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0A1628]" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-[#1769C2]" aria-hidden="true" />
        <span className="sr-only">Memeriksa sesi…</span>
      </div>
    );
  }

  if (status === 'unavailable') {
    return (
      <GuardMessage
        icon={<WifiOff className="w-8 h-8 text-[#B45309]" aria-hidden="true" />}
        title="Layanan sedang tidak dapat dihubungi"
        body="Kami tidak dapat memeriksa sesi Anda. Periksa koneksi lalu coba lagi."
        action={{ label: 'Coba lagi', onClick: () => void reload() }}
      />
    );
  }

  if (!portalAccess(me, portal).allowed) {
    const ownPortals = (Object.keys(PORTALS) as PortalKey[])
      .filter((key) => key !== portal && portalAccess(me, key).allowed)
      .map((key) => ({ href: PORTALS[key].homePath, label: `Buka ${PORTALS[key].dashboardLabel}` }));
    return (
      <GuardMessage
        icon={<ShieldAlert className="w-8 h-8 text-[#B91C1C]" aria-hidden="true" />}
        title={`Akun Anda tidak memiliki akses ke ${rule.label}`}
        body="Hubungi admin organisasi Anda bila akses ini seharusnya diberikan."
        links={[...ownPortals, { href: '/', label: 'Kembali ke Portal Publik' }]}
        action={{
          label: 'Keluar',
          onClick: () => void logout().then(() => router.replace(rule.loginPath)),
        }}
      />
    );
  }

  return <>{children}</>;
}

function GuardMessage({
  icon,
  title,
  body,
  action,
  links = [],
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action: { label: string; onClick: () => void };
  links?: { href: string; label: string }[];
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0A1628] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-3">
        <div className="flex justify-center">{icon}</div>
        <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">{title}</h1>
        <p className="text-sm text-[#5B6474] dark:text-slate-300">{body}</p>
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#102F60] dark:text-white font-bold text-sm flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {link.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={action.onClick}
          className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white font-bold text-sm"
        >
          {action.label}
        </button>
      </div>
    </div>
  );
}
