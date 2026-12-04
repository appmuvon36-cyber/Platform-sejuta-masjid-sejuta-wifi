'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { WifiServiceStatusBadge } from '@/packages/ui/StatusBadge';
import { AlertTriangle, Check, Info, Wifi, X } from 'lucide-react';
import { useState } from 'react';

export default function MosqueServicesPage() {
  const { mosques, campaigns, mosqueSession, submitSupportTicket } = useApp();
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];
  const campaign = campaigns.find((c) => c.mosqueId === mosque.id) || campaigns[0];
  const [detailOpen, setDetailOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [issueType, setIssueType] = useState('Perpanjangan Masa Layanan 12 Bulan');
  const [issueDesc, setIssueDesc] = useState('');

  const stages = [
    { label: 'Pengajuan Program', date: campaign.periodStart, done: true },
    { label: 'Verifikasi & Persetujuan Masjid', date: '15 Okt 2026', done: mosque.verificationStatus === 'APPROVED' },
    {
      label: 'Penetapan ISP Mitra & Pendanaan',
      date: campaign.assignedIspName || 'Menunggu target 25 & alokasi platform',
      done: Boolean(campaign.assignedIspName),
    },
    {
      label: 'Instalasi & Bukti Aktivasi',
      date: campaign.activatedAt || 'Menunggu penjadwalan',
      done: campaign.wifiServiceStatus === 'ACTIVE',
    },
    {
      label: 'WiFi Aktif (12 Bulan)',
      date: campaign.expiresAt ? `Aktif s/d ${campaign.expiresAt}` : 'Mulai setelah bukti aktivasi diverifikasi',
      done: campaign.wifiServiceStatus === 'ACTIVE',
    },
  ];

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueDesc.trim()) return;
    submitSupportTicket({
      name: `${mosqueSession.managerName} (${mosque.name})`,
      contact: mosque.phone,
      roleType: 'Pengurus Masjid',
      subject: issueType,
      message: issueDesc.trim(),
    });
    setIssueDesc('');
    setSupportOpen(false);
  };

  return (
    <MosqueShell title="Status Layanan WiFi" showBack>
      <div className="max-w-2xl space-y-4">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                <Wifi className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-[#102F60] dark:text-white truncate">
                  WiFi {mosque.name}
                </h1>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Masa layanan: 12 Bulan setelah aktivasi</p>
              </div>
            </div>
            <WifiServiceStatusBadge status={campaign.wifiServiceStatus} />
          </div>

          <div className="space-y-4 pt-2">
            {stages.map((st) => (
              <div key={st.label} className="flex items-start gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    st.done ? 'bg-[#15803D] text-white' : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474]'
                  }`}
                >
                  {st.done ? <Check className="w-3.5 h-3.5" /> : <span className="w-2 h-2 rounded-full bg-current" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#172033] dark:text-white">{st.label}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300">{st.date}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Masa manfaat Free WiFi 12 bulan baru dihitung sejak bukti instalasi dan aktivasi layanan diverifikasi oleh tim Sejuta Masjid, Sejuta WiFi.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDetailOpen(true)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs sm:text-sm font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Detail Spesifikasi &amp; Renewal
            </button>
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
              Perpanjangan / Lapor Kendala
            </button>
          </div>
        </section>
      </div>

      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Detail Layanan &amp; Renewal</h2>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs sm:text-sm space-y-2 text-[#5B6474] dark:text-slate-300">
              <p>
                <strong>Mitra ISP Ditunjuk:</strong> {campaign.assignedIspName || 'Belum ditetapkan'}
              </p>
              <p>
                <strong>Sponsor / Sumber Dana:</strong> {campaign.sponsorName || 'Dialokasikan setelah validasi'}
              </p>
              <p>
                <strong>Pengingat Perpanjangan:</strong> Otomatis dikirim pada H-90, H-60, dan H-30 sebelum masa layanan 12 bulan berakhir.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal Card: Perpanjangan & Lapor Kendala Layanan */}
      {supportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">
                Perpanjangan / Laporan Layanan WiFi
              </h2>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jenis Permintaan</label>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option>Perpanjangan Masa Layanan 12 Bulan</option>
                <option>Lapor Gangguan / Outage Koneksi WiFi</option>
                <option>Konfirmasi Jadwal Teknisi ISP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Keterangan / Kronologi *</label>
              <textarea
                rows={3}
                required
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
                placeholder="Tuliskan detail kondisi router, jadwal survei, atau kebutuhan perpanjangan..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Kirim Permintaan ke Platform
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
