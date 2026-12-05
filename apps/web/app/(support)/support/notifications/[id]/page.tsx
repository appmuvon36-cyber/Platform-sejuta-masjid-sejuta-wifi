'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { Wifi } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React from 'react';

export default function SupportNotificationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notifications } = useApp();
  const scoped = notifications.filter((n) => n.scope === 'SUPPORT');
  const item = scoped.find((n) => n.id === id) || scoped[0];

  return (
    <SupportShell title="Detail Notifikasi" showBack backHref="/support/notifications">
      <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 space-y-5 shadow-xs">
        <div className="text-center space-y-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-md">
            <Wifi className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-extrabold text-[#102F60] dark:text-white">{item?.title}</h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-400">{item?.timeLabel}</p>
        </div>

        <div className="text-sm leading-relaxed text-[#172033] dark:text-slate-200 whitespace-pre-line">
          {item?.detailBody || item?.message}
        </div>

        <Link
          href={item?.href || '/kampanye'}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center"
        >
          {item?.ctaLabel || 'Lihat Detail Kampanye'}
        </Link>
      </div>
    </SupportShell>
  );
}
