'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import type { PlatformAnnouncement } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { CalendarClock, Megaphone, Sparkles } from 'lucide-react';
import React, { useState } from 'react';

export default function SupportAnnouncementsPage() {
  const { announcements } = useApp();
  const [tab, setTab] = useState<'ALL' | 'Program' | 'Sistem'>('ALL');
  const [selected, setSelected] = useState<PlatformAnnouncement | null>(null);

  const filtered = announcements.filter((a) => (tab === 'ALL' ? true : a.category === tab));

  return (
    <SupportShell title="Pengumuman" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {(['ALL', 'Program', 'Sistem'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t === 'ALL' ? 'Semua' : t}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filtered.map((a) => {
            const Icon = a.category === 'Sistem' ? CalendarClock : a.title.includes('CSR') ? Sparkles : Megaphone;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected(a)}
                className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-left hover:border-[#15803D]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{a.title}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{a.summary}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">{a.publishedAt}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title || 'Pengumuman'}
        subtitle={`${selected?.category} • ${selected?.publishedAt}`}
      >
        <p className="text-xs leading-relaxed">{selected?.body}</p>
      </ModalCard>
    </SupportShell>
  );
}
