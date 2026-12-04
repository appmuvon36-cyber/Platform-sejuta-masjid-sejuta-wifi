'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

function maskName(name: string): string {
  return name
    .split(' ')
    .map((part) => (part.length <= 2 ? part : `${part.slice(0, 2)}${'*'.repeat(part.length - 2)}`))
    .join(' ');
}

function maskAddress(addr: string): string {
  return addr.replace(/\d+/g, '***');
}

export default function MosqueInterestsPage() {
  const { interests, mosques, mosqueSession } = useApp();
  const [tab, setTab] = useState<'ALL' | 'VERIFIED'>('ALL');
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];

  const scoped = interests.filter((i) => i.mosqueId === mosque.id);
  const filtered = scoped.filter((i) => (tab === 'ALL' ? true : i.phoneVerified && i.status !== 'DITARIK_PEMOHON'));
  const verifiedCount = scoped.filter((i) => i.phoneVerified && i.status !== 'DITARIK_PEMOHON').length;

  return (
    <MosqueShell title="Data Minat" showBack>
      <div className="space-y-4 max-w-3xl">
        {/* Perlindungan data pribadi warga */}
        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
          <div>
            <strong>Proteksi Data Pribadi Warga:</strong> Untuk menjaga privasi, nama lengkap, nomor WhatsApp, dan alamat persis pemohon disamarkan pada portal pengurus masjid. Pengurus hanya memantau progres validasi secara agregat.
          </div>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1">
          <button
            type="button"
            onClick={() => setTab('ALL')}
            className={`min-h-[40px] rounded-lg text-xs font-bold tabular-nums ${
              tab === 'ALL' ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Semua ({scoped.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('VERIFIED')}
            className={`min-h-[40px] rounded-lg text-xs font-bold tabular-nums ${
              tab === 'VERIFIED' ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Terverifikasi ({verifiedCount})
          </button>
        </div>

        <div className="space-y-2.5">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/mosque/interests/${item.id}`}
              className="block rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 hover:border-[#1769C2] transition shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">
                      {maskName(item.fullName)}
                    </p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                      {maskAddress(item.address)} • {item.village}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  <InterestStatusBadge status={item.status} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </MosqueShell>
  );
}
