'use client';

import { SupportShell } from '@/components/support/SupportShell';
import {
  FileCheck2,
  FolderOpen,
  HelpCircle,
  Lightbulb,
  Router,
  Search,
  UserCheck,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function SupportHelpCenterPage() {
  const [query, setQuery] = useState('');

  const categories = [
    { label: 'Program & Kampanye', href: '/support/faq?cat=Program', icon: FolderOpen },
    { label: 'Akun & Akses', href: '/support/faq?cat=Akun', icon: UserCheck },
    { label: 'Instalasi & Jaringan', href: '/support/tickets/new', icon: Router },
    { label: 'Dokumen & Verifikasi', href: '/support/faq?cat=Dokumen', icon: FileCheck2 },
    { label: 'Keuangan & Sponsor', href: '/support/faq?cat=Keuangan', icon: Wallet },
    { label: 'Lainnya', href: '/support/tickets/new', icon: HelpCircle },
  ].filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <SupportShell title="Pusat Bantuan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari bantuan, contoh: instalasi, akun..."
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.label}
                href={cat.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center justify-center text-center gap-2.5 hover:border-[#15803D]"
              >
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-extrabold text-[#102F60] dark:text-white leading-snug">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-[#B45309] flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-[#102F60] dark:text-white">Belum menemukan jawaban?</p>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Buat tiket bantuan atau hubungi tim kami melalui Live Chat untuk respon cepat.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/support/tickets/new"
                className="px-3 py-2 rounded-lg bg-[#15803D] text-white font-bold text-xs"
              >
                Buat Tiket Bantuan →
              </Link>
              <Link
                href="/support/chat"
                className="px-3 py-2 rounded-lg border border-[#102F60] dark:border-[#56B8E8] text-[#102F60] dark:text-[#56B8E8] font-bold text-xs"
              >
                Buka Live Chat
              </Link>
            </div>
          </div>
        </div>
      </div>
    </SupportShell>
  );
}
