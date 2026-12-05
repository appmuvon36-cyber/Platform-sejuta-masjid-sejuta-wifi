'use client';

import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { EmptyPanel } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import Link from 'next/link';

export default function NotifikasiPage() {
  return (
    <PublicShell title="Notifikasi" showBack>
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">Notifikasi</h1>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Pembaruan untuk akun yang sedang masuk.</p>
        </div>
        <NotificationCenter
          categories={['support', 'account', 'system']}
          loginHref="/mosque/login"
          signedOut={
            <EmptyPanel title="Warga tidak perlu akun untuk mengikuti pendaftaran minat.">
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Pantau status pendaftaran Anda dengan kode pendaftaran di halaman Lacak Status.
              </p>
              <Link href="/tracking" className="inline-block text-xs font-bold text-[#1769C2] hover:underline">
                Lacak Status Pendaftaran →
              </Link>
            </EmptyPanel>
          }
        />
      </div>
    </PublicShell>
  );
}
