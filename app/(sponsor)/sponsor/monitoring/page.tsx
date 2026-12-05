'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { useApp } from '@/lib/store/AppContext';
import type { SponsorProgram } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import { DonutGauge } from '@/packages/ui/PortalCharts';
import { CheckCircle2, ChevronRight, Clock, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';

type ActivityItem = SponsorProgram['activities'][number];

export default function SponsorMonitoringPage() {
  const { sponsorPrograms } = useApp();
  const [selectedId, setSelectedId] = useState(sponsorPrograms[0]?.id || 'spg-wifi-masjid');
  const [tab, setTab] = useState<'PROGRES' | 'AKTIVITAS' | 'TIMELINE'>('PROGRES');
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);

  const program = sponsorPrograms.find((p) => p.id === selectedId) || sponsorPrograms[0];

  return (
    <SponsorShell title="Monitoring Realisasi" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {[
              { id: 'PROGRES', label: 'Progres' },
              { id: 'AKTIVITAS', label: 'Aktivitas' },
              { id: 'TIMELINE', label: 'Timeline' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'PROGRES' | 'AKTIVITAS' | 'TIMELINE')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-[#15803D] text-white'
                    : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={program.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold"
          >
            {sponsorPrograms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        {tab === 'PROGRES' && (
          <div className="space-y-4">
            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 flex items-center gap-6">
              <DonutGauge
                centerValue={`${program.realizationPct}%`}
                centerLabel="Realisasi"
                segments={[
                  { label: 'Sudah Aktif', value: program.activeMosqueCount || 8, color: '#15803D' },
                  { label: 'Dalam Proses', value: program.inProgressMosqueCount || 2, color: '#E2E8F0' },
                ]}
              />
              <div className="space-y-2 text-xs">
                <p className="font-bold text-[#102F60] dark:text-white tabular-nums">
                  <span className="text-base font-extrabold mr-1.5">{program.targetMosques}</span>
                  Target Masjid
                </p>
                <p className="font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  <span className="text-base font-extrabold mr-1.5">{program.activeMosqueCount}</span>
                  Sudah Aktif
                </p>
                <p className="font-bold text-[#B45309] dark:text-amber-300 tabular-nums">
                  <span className="text-base font-extrabold mr-1.5">{program.inProgressMosqueCount}</span>
                  Dalam Proses
                </p>
              </div>
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
                Progres per Tahap
              </h2>
              {program.stageProgress.map((st) => {
                const pct = Math.min(100, Math.round((st.done / Math.max(1, st.total)) * 100));
                return (
                  <div key={st.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                        {st.label}
                      </span>
                      <span className="font-bold tabular-nums text-[#5B6474] dark:text-slate-300">
                        {st.done} / {st.total} masjid
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                      <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {tab === 'AKTIVITAS' && (
          <div className="space-y-3">
            {program.activities.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => setSelectedActivity(act)}
                className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] p-4 flex items-center justify-between gap-3 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{act.title}</p>
                    <span className="text-[11px] font-semibold text-[#15803D]">{act.mosqueName}</span>
                  </div>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 line-clamp-2">{act.detail}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{act.date}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            ))}
          </div>
        )}

        {tab === 'TIMELINE' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            {program.stageProgress.map((st, idx) => (
              <div key={st.label} className="flex items-start gap-3">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    st.done >= st.total
                      ? 'bg-[#15803D] text-white'
                      : 'bg-amber-100 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {st.done >= st.total ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                </div>
                <div className="space-y-0.5 text-xs">
                  <p className="font-bold text-[#102F60] dark:text-white">
                    Tahap {idx + 1}: {st.label}
                  </p>
                  <p className="text-[#5B6474] dark:text-slate-300 tabular-nums">
                    Capaian: {st.done} dari {st.total} lokasi selesai diverifikasi
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalCard
        open={selectedActivity !== null}
        onClose={() => setSelectedActivity(null)}
        title={selectedActivity?.title || 'Detail Aktivitas Realisasi'}
        subtitle={selectedActivity ? `${selectedActivity.mosqueName} • ${selectedActivity.date}` : ''}
        footer={
          <button
            type="button"
            onClick={() => setSelectedActivity(null)}
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold"
          >
            Tutup
          </button>
        }
      >
        {selectedActivity && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1.5">
              <p className="font-bold text-[#102F60] dark:text-white">Ringkasan Bukti Tahap</p>
              <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">{selectedActivity.detail}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                Sesuai kebijakan privasi SPN-007, laporan aktivitas sponsor bersifat agregat tingkat masjid dan tidak menampilkan identitas pribadi warga.
              </p>
            </div>
          </div>
        )}
      </ModalCard>
    </SponsorShell>
  );
}
