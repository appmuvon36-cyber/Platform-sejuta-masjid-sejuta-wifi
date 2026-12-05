'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, MapPin, Navigation, Radio, Wifi } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function GeoMosqueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { mosques } = useApp();
  const mosque = mosques.find((m) => m.id === id) || mosques[0];
  const [tab, setTab] = useState<'INFORMASI' | 'JARINGAN' | 'LINGKUNGAN'>('INFORMASI');

  return (
    <GeoShell title="Detail Masjid" showBack backHref="/geo/map">
      <div className="space-y-4">
        <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xs">
          <img
            src={mosque.imageUrl}
            alt={mosque.name}
            referrerPolicy="no-referrer"
            className="w-full h-44 sm:h-52 object-cover"
          />

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#102F60] dark:text-white">{mosque.name}</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">
                  {mosque.city}, {mosque.province}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Terverifikasi
              </span>
            </div>

            <div className="inline-flex rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 gap-1">
              {[
                { id: 'INFORMASI', label: 'Informasi' },
                { id: 'JARINGAN', label: 'Jaringan' },
                { id: 'LINGKUNGAN', label: 'Lingkungan' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as 'INFORMASI' | 'JARINGAN' | 'LINGKUNGAN')}
                  className={`px-3 py-2 rounded-lg text-xs font-bold ${
                    tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'INFORMASI' && (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
                <div className="py-3 flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Alamat</p>
                    <p className="text-[#5B6474] dark:text-slate-300 mt-0.5">{mosque.address}</p>
                  </div>
                </div>
                <div className="py-3 flex items-start gap-3">
                  <Wifi className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Cakupan Internet</p>
                    <p className="text-[#15803D] dark:text-emerald-400 font-bold mt-0.5">Baik (78%)</p>
                  </div>
                </div>
                <div className="py-3 flex items-start gap-3">
                  <Radio className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">ISP Tersedia</p>
                    <p className="text-[#5B6474] dark:text-slate-300 mt-0.5">Telkom, Biznet, Iconnet</p>
                  </div>
                </div>
                <div className="py-3 flex items-start gap-3">
                  <Navigation className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Akses Lokasi</p>
                    <p className="text-[#5B6474] dark:text-slate-300 mt-0.5">Mudah (jalan beraspal &amp; tiang fiber terdekat ±60m)</p>
                  </div>
                </div>
              </div>
            )}

            {tab === 'JARINGAN' && (
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                  <span>Jarak ODP FTTH Terdekat</span>
                  <strong className="tabular-nums">65 meter</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                  <span>Kekuatan Sinyal 4G/5G</span>
                  <strong className="text-[#15803D]">Sangat Kuat (-78 dBm)</strong>
                </div>
              </div>
            )}

            {tab === 'LINGKUNGAN' && (
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                  <span>Kepadatan Rumah Tangga Radius 300m</span>
                  <strong className="tabular-nums">±140 Rumah Tangga</strong>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
                  <span>Kapasitas Jamaah Masjid</span>
                  <strong className="tabular-nums">{mosque.capacity} Jamaah</strong>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/geo/map"
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-4 h-4 text-[#1769C2]" />
                Lihat di Peta
              </Link>
              <Link
                href="/geo/feasibility"
                className="min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center"
              >
                Analisis Kelayakan
              </Link>
            </div>
          </div>
        </div>
      </div>
    </GeoShell>
  );
}
