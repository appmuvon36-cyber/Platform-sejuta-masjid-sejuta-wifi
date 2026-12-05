'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import type { SupportNotificationPrefs } from '@/packages/schemas';
import React from 'react';

export default function SupportSettingsPage() {
  const { supportPrefs, updateSupportPrefs } = useApp();

  const items: Array<{
    key: keyof SupportNotificationPrefs;
    label: string;
    sub: string;
  }> = [
    {
      key: 'programAndCampaign',
      label: 'Notifikasi Program & Kampanye',
      sub: 'Update progres, target, dan jadwal',
    },
    {
      key: 'ticketUpdates',
      label: 'Notifikasi Tiket Bantuan',
      sub: 'Update status dan balasan tiket',
    },
    {
      key: 'systemAnnouncements',
      label: 'Pengumuman Sistem',
      sub: 'Pemeliharaan dan informasi penting',
    },
    {
      key: 'emailSummary',
      label: 'Email Notifikasi',
      sub: 'Terima ringkasan penting via email',
    },
    {
      key: 'pushNotifications',
      label: 'Notifikasi Push',
      sub: 'Terima notifikasi di perangkat ini',
    },
  ];

  return (
    <SupportShell title="Pengaturan Notifikasi" showBack backHref="/support/account">
      <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
        {items.map((item) => {
          const active = supportPrefs[item.key];
          return (
            <div key={item.key} className="px-4 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">{item.label}</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-0.5">{item.sub}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={active}
                aria-label={item.label}
                onClick={() => updateSupportPrefs({ [item.key]: !active })}
                className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                  active ? 'bg-[#15803D]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    active ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </SupportShell>
  );
}
