'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, Circle, History, Router, ShieldCheck, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function CampaignIspCoordinationPage() {
  const { campaigns, mosques, ispPartners, campaignAudits, assignIspToCampaign } = useApp();
  const [tab, setTab] = useState<'STATUS' | 'RIWAYAT'>('STATUS');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id || 'camp-al-ikhlas');
  const [modalOpen, setModalOpen] = useState(false);

  const approvedIsps = useMemo(
    () => ispPartners.filter((p) => p.verificationStatus === 'APPROVED'),
    [ispPartners]
  );

  const [ispId, setIspId] = useState<string>(approvedIsps[0]?.id || ispPartners[0]?.id || 'isp-nusantara');
  const [purpose, setPurpose] = useState('Survei kelayakan jaringan & instalasi Free WiFi masjid 12 bulan');
  const [dueDate, setDueDate] = useState('2026-10-30');
  const [allowedFieldsScope, setAllowedFieldsScope] = useState(
    'Nama ter-masking, Kecamatan/Kelurahan, Preferensi Paket (tanpa ekspor massal)'
  );
  const [reason, setReason] = useState('Kesiapan jalur FTTH terdekat & SLA 98% di wilayah masjid');

  const campaign = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0];
  const mosque = mosques.find((m) => m.id === campaign?.mosqueId);

  const stages = useMemo(() => {
    const hasIsp = Boolean(campaign?.assignedIspName);
    const isInstalled = ['INSTALLATION', 'ACTIVATION_PENDING', 'ACTIVE'].includes(campaign?.status || '');
    const isActive = campaign?.status === 'ACTIVE' || campaign?.wifiServiceStatus === 'ACTIVE';

    return [
      {
        title: 'Pengajuan Program',
        subtitle: `Terkirim (${campaign?.periodStart || '12 Okt 2026'})`,
        state: 'DONE' as const,
      },
      {
        title: 'Verifikasi & Persetujuan',
        subtitle: `Disetujui (${campaign?.periodStart || '15 Okt 2026'})`,
        state: 'DONE' as const,
      },
      {
        title: 'Penetapan ISP',
        subtitle: hasIsp ? `Ditetapkan: ${campaign?.assignedIspName}` : 'Menunggu penetapan / konfirmasi ISP',
        state: isInstalled ? ('DONE' as const) : ('ACTIVE' as const),
      },
      {
        title: 'Instalasi',
        subtitle: isInstalled ? 'Teknisi lapangan & bukti kerja diproses' : 'Menunggu tahap penetapan ISP selesai',
        state: isActive ? ('DONE' as const) : isInstalled ? ('ACTIVE' as const) : ('PENDING' as const),
      },
      {
        title: 'Aktivasi Layanan',
        subtitle: isActive ? 'Layanan Free WiFi 12 bulan aktif' : 'Menunggu verifikasi bukti aktivasi',
        state: isActive ? ('DONE' as const) : ('PENDING' as const),
      },
    ];
  }, [campaign]);

  const auditsForCampaign = campaignAudits.filter((a) => a.campaignId === campaign?.id);

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaign) return;
    assignIspToCampaign({
      campaignId: campaign.id,
      ispId,
      purpose,
      dueDate,
      allowedFieldsScope,
      reason,
    });
    setModalOpen(false);
  };

  return (
    <CampaignShell title="Koordinasi ISP" showBack backHref="/campaign/dashboard">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Status | Riwayat Tabs (Screen 12) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('STATUS')}
            className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold transition ${
              tab === 'STATUS'
                ? 'bg-[#102F60] text-white'
                : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Status
          </button>
          <button
            type="button"
            onClick={() => setTab('RIWAYAT')}
            className={`flex-1 min-h-[44px] rounded-xl text-xs font-bold transition ${
              tab === 'RIWAYAT'
                ? 'bg-[#102F60] text-white'
                : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
            }`}
          >
            Riwayat
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2">
          <label className="text-xs font-bold text-[#5B6474] dark:text-slate-400 block">
            Kampanye Masjid
          </label>
          <select
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm font-semibold"
          >
            {campaigns.map((c) => {
              const m = mosques.find((mq) => mq.id === c.mosqueId);
              return (
                <option key={c.id} value={c.id}>
                  {m?.name || c.title} ({c.assignedIspName || 'Belum ada ISP'})
                </option>
              );
            })}
          </select>
        </div>

        {tab === 'STATUS' ? (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-5 shadow-xs">
            <div className="space-y-4">
              {stages.map((st, idx) => (
                <div key={st.title} className="flex items-start gap-3.5 relative">
                  {idx < stages.length - 1 && (
                    <div
                      className={`absolute left-[13px] top-8 bottom-[-18px] w-0.5 ${
                        st.state === 'DONE' ? 'bg-[#15803D]' : 'bg-[#E2E8F0] dark:bg-[#1E3A5F]'
                      }`}
                    />
                  )}
                  <div className="relative z-10 shrink-0 mt-0.5">
                    {st.state === 'DONE' ? (
                      <CheckCircle2 className="w-7 h-7 text-[#15803D] bg-white dark:bg-[#142646] rounded-full" />
                    ) : st.state === 'ACTIVE' ? (
                      <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/60 border-2 border-[#F59E0B] flex items-center justify-center">
                        <Star className="w-3.5 h-3.5 text-[#B45309] fill-[#F59E0B]" />
                      </div>
                    ) : (
                      <Circle className="w-7 h-7 text-slate-300 dark:text-slate-600 bg-white dark:bg-[#142646] rounded-full" />
                    )}
                  </div>
                  <div className="pb-2">
                    <p className="font-bold text-sm text-[#102F60] dark:text-white">{st.title}</p>
                    <p
                      className={`text-xs mt-0.5 ${
                        st.state === 'ACTIVE'
                          ? 'text-[#B45309] dark:text-amber-300 font-semibold'
                          : 'text-[#5B6474] dark:text-slate-400'
                      }`}
                    >
                      {st.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Router className="w-4 h-4 text-[#56B8E8]" />
              {campaign?.assignedIspName ? 'Lihat Detail & Perbarui Penetapan ISP' : 'Tetapkan ISP Mitra Terverifikasi'}
            </button>
          </section>
        ) : (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
            <h2 className="font-bold text-sm text-[#102F60] dark:text-white inline-flex items-center gap-2">
              <History className="w-4 h-4 text-[#1769C2]" />
              Riwayat Koordinasi &amp; Penugasan
            </h2>
            {auditsForCampaign.length === 0 ? (
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Belum ada riwayat penugasan ISP.</p>
            ) : (
              <div className="space-y-2.5">
                {auditsForCampaign.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#102F60] dark:text-white">{item.action}</span>
                      <span className="text-[11px] text-[#5B6474] tabular-nums">{item.createdAt}</span>
                    </div>
                    <p className="text-[#5B6474] dark:text-slate-300">{item.detail}</p>
                    <p className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">
                      Petugas: {item.actor}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Modal Detail Koordinasi & Penetapan ISP (PRD AL-001..006) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">
                Penetapan &amp; Alokasi ISP Mitra
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] p-3 text-xs text-[#102F60] dark:text-slate-200 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <span>
                Hanya mitra ISP berstatus <strong>APPROVED</strong> yang dapat menerima penugasan. ISP hanya menerima data minimal yang disetujui pemohon.
              </span>
            </div>
            <form onSubmit={handleAssignSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold block">Pilih Mitra ISP Terverifikasi *</label>
                <select
                  value={ispId}
                  onChange={(e) => setIspId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                >
                  {approvedIsps.map((isp) => (
                    <option key={isp.id} value={isp.id}>
                      {isp.companyName} (SLA {isp.slaPercent}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Tujuan Penugasan</label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Batas Waktu Survei &amp; Respon</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Ruang Lingkup Data Minimum (Masking)</label>
                <input
                  type="text"
                  required
                  value={allowedFieldsScope}
                  onChange={(e) => setAllowedFieldsScope(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Alasan Penetapan (Tercatat Audit Log)</label>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold"
              >
                Simpan &amp; Kirim Penugasan ke ISP
              </button>
            </form>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
