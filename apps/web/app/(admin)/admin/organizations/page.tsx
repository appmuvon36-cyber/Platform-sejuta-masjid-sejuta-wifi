'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { MosqueReview } from '@/components/admin/MosqueReview';
import { RegionManager } from '@/components/admin/RegionManager';
import { Tabs, cardClass } from '@/components/portal/Controls';
import { useAuth } from '@/lib/auth/AuthContext';
import { ChevronRight, Handshake, Router } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

type Tab = 'MASJID' | 'WILAYAH';

export default function AdminOrganizationsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const canMosques = caps.has('mosque.read_scoped');
  const canRegions = caps.has('region.manage');
  const [tab, setTab] = useState<Tab>(canMosques || !canRegions ? 'MASJID' : 'WILAYAH');
  const options = [
    ...(canMosques ? [{ id: 'MASJID' as const, label: 'Verifikasi Masjid' }] : []),
    ...(canRegions ? [{ id: 'WILAYAH' as const, label: 'Wilayah Operasional' }] : []),
  ];
  const links = [
    ...(caps.has('isp_partner.read') ? [{ href: '/admin/isp', label: 'Mitra ISP', icon: Router }] : []),
    ...(caps.has('sponsorship.sponsor.read') ? [{ href: '/admin/sponsors', label: 'Sponsor & Pengiklan', icon: Handshake }] : []),
  ];

  return (
    <AdminShell title="Organisasi" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        {options.length > 1 && <Tabs<Tab> value={tab} onChange={setTab} options={options} />}
        {options.length === 0 ? (
          <p className="text-xs text-[#5B6474] dark:text-slate-300">Akun Anda tidak memiliki izin verifikasi masjid atau wilayah.</p>
        ) : tab === 'MASJID' && canMosques ? (
          <MosqueReview caps={caps} />
        ) : (
          <RegionManager />
        )}
        {links.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <Link key={l.href} href={l.href} className={`${cardClass} flex items-center gap-2.5 hover:border-[#15803D]`}>
                  <div className="w-9 h-9 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-[#102F60] dark:text-white flex-1">{l.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#5B6474]" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
