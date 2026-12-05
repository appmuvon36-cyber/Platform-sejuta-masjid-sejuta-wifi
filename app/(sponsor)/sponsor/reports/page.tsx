'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { ChevronRight, Download, FileBarChart2, Globe, Image as ImageIcon, Sparkles } from 'lucide-react';
import React, { useState } from 'react';

export default function SponsorReportsPage() {
  const { sponsorPrograms, toggleSponsorProgramVisibility, showToast } = useApp();
  const [modalTopic, setModalTopic] = useState<'REALISASI' | 'DAMPAK' | 'DOKUMENTASI' | 'PUBLIKASI' | null>(null);

  return (
    <SponsorShell title="Laporan & Publikasi" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="space-y-2.5">
          {[
            {
              key: 'REALISASI' as const,
              title: 'Laporan Realisasi',
              desc: 'Progres, biaya, dan capaian alokasi per masjid',
              icon: FileBarChart2,
            },
            {
              key: 'DAMPAK' as const,
              title: 'Laporan Dampak',
              desc: 'Penerima manfaat & output agregat non-PII',
              icon: Sparkles,
            },
            {
              key: 'DOKUMENTASI' as const,
              title: 'Dokumentasi Kegiatan',
              desc: 'Foto, video, dan berita kegiatan CSR',
              icon: ImageIcon,
            },
            {
              key: 'PUBLIKASI' as const,
              title: 'Publikasi Program',
              desc: 'Tampilkan di portal publik',
              icon: Globe,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setModalTopic(card.key)}
                className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#15803D] transition text-left shadow-xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{card.title}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{card.desc}</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            showToast('Menyiapkan laporan PDF Sponsor & CSR...');
            if (typeof window !== 'undefined') window.print();
          }}
          className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh Laporan (PDF)
        </button>
      </div>

      <ModalCard
        open={modalTopic !== null}
        onClose={() => setModalTopic(null)}
        title={
          modalTopic === 'REALISASI'
            ? 'Ringkasan Laporan Realisasi'
            : modalTopic === 'DAMPAK'
            ? 'Ringkasan Laporan Dampak'
            : modalTopic === 'DOKUMENTASI'
            ? 'Dokumentasi Kegiatan CSR'
            : 'Pengaturan Publikasi Portal Publik'
        }
      >
        {modalTopic === 'REALISASI' && (
          <div className="space-y-2.5 text-xs">
            {sponsorPrograms.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between gap-2">
                <div>
                  <p className="font-bold">{p.title}</p>
                  <p className="text-[#5B6474] dark:text-slate-400">{p.targetMosques} Masjid</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-extrabold text-[#15803D]">{p.realizationPct}%</p>
                  <p>{formatIdr(p.realizedAmountIdr)}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {modalTopic === 'DAMPAK' && (
          <div className="space-y-2 text-xs">
            <p>
              Program CSR Anda telah menjangkau <strong>10 masjid aktif</strong> dan <strong>250 rumah tangga terkoneksi</strong> dengan total ±1.200 penerima manfaat langsung tanpa memaparkan data pribadi warga.
            </p>
          </div>
        )}

        {modalTopic === 'DOKUMENTASI' && (
          <div className="grid grid-cols-2 gap-2.5">
            <img
              src="/images/mosque_al_ikhlas.jpg"
              alt="Masjid Al-Ikhlas"
              referrerPolicy="no-referrer"
              className="rounded-xl h-28 w-full object-cover"
            />
            <img
              src="/images/wifi_education.jpg"
              alt="Edukasi Digital"
              referrerPolicy="no-referrer"
              className="rounded-xl h-28 w-full object-cover"
            />
          </div>
        )}

        {modalTopic === 'PUBLIKASI' && (
          <div className="space-y-2.5 text-xs">
            <p className="text-[#5B6474] dark:text-slate-300">
              Atur visibilitas label sponsor resmi pada halaman publik masjid.
            </p>
            {sponsorPrograms.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-2"
              >
                <span className="font-bold">{p.title}</span>
                <button
                  type="button"
                  onClick={() => toggleSponsorProgramVisibility(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    p.publishedPublicly
                      ? 'bg-[#15803D] text-white'
                      : 'bg-slate-200 dark:bg-[#0F1F3A] text-[#5B6474]'
                  }`}
                >
                  {p.publishedPublicly ? 'Ditampilkan' : 'Disembunyikan'}
                </button>
              </div>
            ))}
          </div>
        )}
      </ModalCard>
    </SponsorShell>
  );
}
