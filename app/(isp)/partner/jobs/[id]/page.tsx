'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import type { IspAssignedLead } from '@/packages/schemas';
import { IspJobStatusBadge, IspLeadCoverageBadge } from '@/packages/ui/StatusBadge';
import { CheckCircle2, Circle, MapPin, Send, ShieldCheck, Star, X } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';

export default function IspJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ispJobs, ispPartners, ispSession, updateIspLeadCoverage } = useApp();
  const job = ispJobs.find((j) => j.id === id) || ispJobs[0];
  const activeIsp = ispPartners.find((p) => p.id === ispSession.ispId) || ispPartners[0];

  const [tab, setTab] = useState<'DETAIL' | 'TARGET' | 'TIMELINE'>('DETAIL');
  const [offerLead, setOfferLead] = useState<IspAssignedLead | null>(null);
  const [selectedPkgName, setSelectedPkgName] = useState<string>(
    activeIsp?.packages[0]?.name || 'Paket Standar Rumah 20 Mbps'
  );
  const [offerNote, setOfferNote] = useState('Pemasangan WiFi rumah berbayar & survei ODP dijadwalkan dalam 2x24 jam kerja setelah konfirmasi warga.');

  if (!job) {
    return (
      <IspShell title="Detail Penugasan" showBack backHref="/partner/jobs">
        <div className="rounded-2xl bg-white dark:bg-[#142646] p-6 text-center text-sm">
          Data penugasan tidak ditemukan.
        </div>
      </IspShell>
    );
  }

  return (
    <IspShell title="Detail Penugasan" showBack backHref="/partner/jobs">
      <div className="max-w-2xl mx-auto space-y-5">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="relative h-44 sm:h-52">
            <img
              src={job.imageUrl}
              alt={job.mosqueName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold">{job.mosqueName}</h1>
                <p className="text-xs text-slate-200 inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#56B8E8]" />
                  {job.city}, {job.province}
                </p>
              </div>
              <IspJobStatusBadge status={job.status} />
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* 3 Tabs: Detail | Target | Timeline (Screen 10) */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'DETAIL', label: 'Detail' },
                  { key: 'TARGET', label: `Target (${job.assignedLeads.length})` },
                  { key: 'TIMELINE', label: 'Timeline' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`min-h-[42px] rounded-xl text-xs font-bold transition ${
                    tab === item.key
                      ? 'bg-[#102F60] text-white'
                      : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'DETAIL' && (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs sm:text-sm">
                <div className="py-3 flex justify-between gap-3">
                  <span className="text-[#5B6474] dark:text-slate-400">Program</span>
                  <span className="font-bold text-[#102F60] dark:text-white text-right">
                    Sejuta Masjid, Sejuta WiFi
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-3">
                  <span className="text-[#5B6474] dark:text-slate-400">Target Minat</span>
                  <span className="font-bold text-[#102F60] dark:text-white tabular-nums">
                    {job.targetHouseholds} Rumah Tangga
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-3">
                  <span className="text-[#5B6474] dark:text-slate-400">Periode Kampanye</span>
                  <span className="font-bold text-[#102F60] dark:text-white tabular-nums text-right">
                    {job.periodLabel}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-3">
                  <span className="text-[#5B6474] dark:text-slate-400">PIC Program</span>
                  <span className="font-bold text-[#102F60] dark:text-white">{job.picProgram}</span>
                </div>
                <div className="py-3 flex justify-between gap-3">
                  <span className="text-[#5B6474] dark:text-slate-400">Batas Waktu Respon</span>
                  <span className="font-bold text-[#B45309] dark:text-amber-300 tabular-nums">
                    {job.dueDate}
                  </span>
                </div>
                <div className="py-3 space-y-1">
                  <p className="text-[#5B6474] dark:text-slate-400">Ruang Lingkup Data (Masking)</p>
                  <p className="font-semibold text-xs text-[#172033] dark:text-slate-200">
                    {job.allowedFieldsScope}
                  </p>
                </div>
              </div>
            )}

            {tab === 'TARGET' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] p-3 text-xs text-[#102F60] dark:text-slate-200 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>
                    Sesuai kebijakan privasi, nama warga di-masking &amp; ekspor massal dinonaktifkan. Cek kelayakan jaringan tiap rumah lalu kirim penawaran paket resmi.
                  </span>
                </div>

                {job.assignedLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#102F60] dark:text-white">{lead.maskedName}</p>
                        <p className="text-xs text-[#5B6474] dark:text-slate-400">
                          Kel. {lead.village}, Kec. {lead.district} • {lead.packagePreference}
                        </p>
                      </div>
                      <IspLeadCoverageBadge coverage={lead.coverageResult} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={lead.coverageResult}
                        onChange={(e) =>
                          updateIspLeadCoverage(
                            job.id,
                            lead.id,
                            e.target.value as IspAssignedLead['coverageResult'],
                            false
                          )
                        }
                        className="flex-1 min-w-[160px] min-h-[38px] px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-semibold"
                      >
                        <option value="MENUNGGU">Belum Dicek</option>
                        <option value="LAYAK_FIBER">Layak Fiber (FTTH)</option>
                        <option value="COVERAGE_TERBATAS">Coverage Terbatas (FWA)</option>
                        <option value="TIDAK_TERJANGKAU">Tidak Terjangkau</option>
                      </select>
                      <button
                        type="button"
                        disabled={lead.offerSent || lead.coverageResult === 'TIDAK_TERJANGKAU'}
                        onClick={() => {
                          setSelectedPkgName(
                            activeIsp?.packages[0]?.name || lead.packagePreference || 'Paket Rumah 20 Mbps'
                          );
                          setOfferNote('Pemasangan WiFi rumah berbayar sesuai paket pilihan diproses di luar platform setelah konfirmasi warga.');
                          setOfferLead(lead);
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {lead.offerSent ? 'Penawaran Terkirim' : 'Kirim Penawaran'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'TIMELINE' && (
              <div className="space-y-3 py-1">
                {job.timeline.map((step, idx) => (
                  <div key={step.stage} className="flex items-start gap-3 relative">
                    {idx < job.timeline.length - 1 && (
                      <div
                        className={`absolute left-[11px] top-7 bottom-[-14px] w-0.5 ${
                          step.done ? 'bg-[#15803D]' : 'bg-[#E2E8F0] dark:bg-[#1E3A5F]'
                        }`}
                      />
                    )}
                    <div className="relative z-10 shrink-0 mt-0.5">
                      {step.done ? (
                        <CheckCircle2 className="w-6 h-6 text-[#15803D] bg-white dark:bg-[#142646] rounded-full" />
                      ) : step.active ? (
                        <div className="w-6 h-6 rounded-full bg-amber-100 border-2 border-[#F59E0B] flex items-center justify-center">
                          <Star className="w-3 h-3 text-[#B45309] fill-[#F59E0B]" />
                        </div>
                      ) : (
                        <Circle className="w-6 h-6 text-slate-300 dark:text-slate-600 bg-white dark:bg-[#142646] rounded-full" />
                      )}
                    </div>
                    <div className="pb-1">
                      <p className="text-xs font-bold text-[#102F60] dark:text-white">{step.label}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                        {step.timestamp || '-'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Link
              href={`/partner/installations/${job.id}`}
              className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold flex items-center justify-center"
            >
              Update Progress
            </Link>
          </div>
        </section>
      </div>

      {/* Modal Penawaran Paket Resmi ISP */}
      {offerLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-[#102F60] dark:text-white">
                  Kirim Penawaran Paket Resmi
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">
                  Target: {offerLead.maskedName} • Kel. {offerLead.village}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOfferLead(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Pilih Paket Resmi ISP</label>
              <select
                value={selectedPkgName}
                onChange={(e) => setSelectedPkgName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold"
              >
                {(activeIsp?.packages || []).map((pkg) => (
                  <option key={pkg.id} value={`${pkg.name} (Rp ${pkg.monthlyPriceIdr.toLocaleString('id-ID')}/bln)`}>
                    {pkg.name} — {pkg.speedMbps} Mbps (Rp {pkg.monthlyPriceIdr.toLocaleString('id-ID')}/bln)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Catatan Teknis &amp; Estimasi Pasang</label>
              <textarea
                rows={3}
                value={offerNote}
                onChange={(e) => setOfferNote(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
            </div>

            <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-[11px] text-[#15803D] dark:text-emerald-300">
              Pemasangan dan pembayaran internet rumah berbayar diproses di luar platform setelah warga dihubungi dan menyepakati paket resmi ISP.
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOfferLead(null)}
                className="w-1/3 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  updateIspLeadCoverage(
                    job.id,
                    offerLead.id,
                    offerLead.coverageResult === 'MENUNGGU' ? 'LAYAK_FIBER' : offerLead.coverageResult,
                    true,
                    selectedPkgName
                  );
                  setOfferLead(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim Penawaran Resmi
              </button>
            </div>
          </div>
        </div>
      )}
    </IspShell>
  );
}
