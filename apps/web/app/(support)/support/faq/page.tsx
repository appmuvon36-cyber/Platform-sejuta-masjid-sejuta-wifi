'use client';

import { FaqList } from '@/components/content/FaqList';
import { SupportShell } from '@/components/support/SupportShell';
import Link from 'next/link';

export default function SupportFaqPage() {
  return (
    <SupportShell title="FAQ (Pertanyaan Umum)" showBack backHref="/support/help">
      <div className="space-y-4">
        <FaqList />
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Belum menemukan jawaban?{' '}
          <Link href="/support/tickets/new" className="font-bold text-[#15803D]">
            Buat tiket bantuan
          </Link>
          .
        </p>
      </div>
    </SupportShell>
  );
}
