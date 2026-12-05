'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { GroupedBarChart } from '@/packages/ui/PortalCharts';
import { Award, Building2, Home, ShieldCheck, Users } from 'lucide-react';
import React, { useState } from 'react';

export default function SponsorImpactPage() {
  const [tab, setTab] = useState<'RINGKASAN' | 'DETAIL' | 'INFOGRAFIS'>('RINGKASAN');

  return (
    <SponsorShell title="Dampak & Manfaat" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {[
            { id: 'RINGKASAN', label: 'Ringkasan' },
            { id: 'DETAIL', label: 'Detail' },
            { id: 'INFOGRAFIS', label: 'Infografis' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'RINGKASAN' | 'DETAIL' | 'INFOGRAFIS')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Privacy compliance notice (PRD SPN-007: no household PII to sponsor) */}
        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Perlindungan Privasi Warga:</strong> Seluruh data dampak disajikan dalam bentuk metrik agregat tingkat masjid dan wilayah tanpa menampilkan identitas pribadi warga.
          </p>
        </div>

        {tab === 'RINGKASAN' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { val: '250', label: 'Rumah Tangga Terkoneksi', icon: Home },
                { val: '10', label: 'Masjid Aktif', icon: Building2 },
                { val: '1.200+', label: 'Penerima Manfaat', icon: Users },
                { val: '4', label: 'Kegiatan Edukasi', icon: Award },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5 text-center shadow-xs"
                  >
                    <Icon className="w-5 h-5 text-[#15803D] mx-auto" />
                    <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                      {kpi.val}
                    </p>
                    <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">{kpi.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646]">
              <img
                src="/images/wifi_education.jpg"
                alt="Dokumentasi kegiatan edukasi digital jamaah masjid"
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover"
              />
              <div className="p-4 text-xs text-[#5B6474] dark:text-slate-300">
                Dokumentasi agregat pemanfaatan WiFi masjid untuk pembelajaran remaja dan literasi digital warga.
              </div>
            </div>
          </div>
        )}

        {tab === 'DETAIL' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
            {[
              { wilayah: 'Kota Bogor', masjid: 4, rt: 100, kegiatan: '2 Lokakarya Literasi' },
              { wilayah: 'Kota Depok', masjid: 3, rt: 75, kegiatan: '1 Pelatihan DKM Digital' },
              { wilayah: 'Kab. Bekasi', masjid: 3, rt: 75, kegiatan: '1 Sesi Pengajian Daring' },
            ].map((row) => (
              <div key={row.wilayah} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-extrabold text-sm text-[#102F60] dark:text-white">{row.wilayah}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">{row.kegiatan}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-bold text-[#15803D]">{row.masjid} Masjid</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">±{row.rt} RT</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'INFOGRAFIS' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Pertumbuhan Dampak Bulanan (Masjid &amp; Edukasi)
            </h2>
            <GroupedBarChart
              primaryLabel="Masjid Aktif"
              secondaryLabel="Penerima Manfaat (x100)"
              data={[
                { label: 'Jul', primary: 2, secondary: 3 },
                { label: 'Agu', primary: 4, secondary: 5 },
                { label: 'Sep', primary: 7, secondary: 9 },
                { label: 'Okt', primary: 10, secondary: 12 },
              ]}
            />
          </div>
        )}
      </div>
    </SponsorShell>
  );
}
