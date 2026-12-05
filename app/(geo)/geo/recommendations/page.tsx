'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { GraduationCap, HandHeart, Network, Wifi } from 'lucide-react';
import React, { useState } from 'react';

export default function GeoRecommendationsPage() {
  const { showToast } = useApp();
  const [planOpen, setPlanOpen] = useState(false);
  const [planTitle, setPlanTitle] = useState('Ekspansi 42 Masjid Prioritas P1');

  const items = [
    {
      title: 'Program WiFi Masjid',
      desc: '42 masjid prioritas, target 25 RT/masjid',
      icon: Wifi,
    },
    {
      title: 'Edukasi Digital',
      desc: 'Pelatihan literasi digital di 20 lokasi',
      icon: GraduationCap,
    },
    {
      title: 'Penguatan Infrastruktur',
      desc: 'Penambahan backbone di 3 zona prioritas',
      icon: Network,
    },
    {
      title: 'Kolaborasi CSR',
      desc: 'Potensi dukungan untuk 28 masjid',
      icon: HandHeart,
    },
  ];

  return (
    <GeoShell title="Rekomendasi Program" showBack backHref="/geo/dashboard">
      <div className="space-y-4">
        <div className="space-y-2.5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5 shadow-xs"
              >
                <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{item.title}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPlanOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white font-bold text-sm"
        >
          Buat Rencana Program
        </button>
      </div>

      <ModalCard
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="Buat Rencana Program Wilayah"
        subtitle="Rekomendasi diteruskan ke Tim Campaign & Sponsorship."
      >
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="font-bold">Judul Rencana</label>
            <input
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              showToast(`Rencana "${planTitle}" berhasil disimpan untuk pengajuan gelombang berikutnya.`);
              setPlanOpen(false);
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold"
          >
            Simpan Rencana
          </button>
        </div>
      </ModalCard>
    </GeoShell>
  );
}
