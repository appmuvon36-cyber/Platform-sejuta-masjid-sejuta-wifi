'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { CampaignProgress } from '@/packages/ui/CampaignProgress';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import { Copy, FileText, Share2, X } from 'lucide-react';
import { useState } from 'react';

export default function MosqueCampaignsPage() {
  const { mosques, campaigns, mosqueSession, showToast } = useApp();
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];
  const campaign = campaigns.find((c) => c.mosqueId === mosque.id) || campaigns[0];

  const [detailOpen, setDetailOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);

  const promoCopy = `Assalamu'alaikum warga sekitar ${mosque.name}!\n\nMari berpartisipasi dalam gotong royong Sejuta Masjid, Sejuta WiFi. Dengan mengisi formulir minat berlangganan internet rumah berbayar (tanpa transaksi di web; proses pemasangan WiFi berbayar dilakukan di luar platform setelah dihubungi Super Admin), kita membantu masjid mendapatkan fasilitas Free WiFi 12 bulan.\n\nCapaian saat ini: ${campaign.validInterestsCount}/${campaign.targetValidInterests} rumah tangga terverifikasi.`;

  const handleCopyPromo = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(promoCopy);
      showToast('Teks ajakan kampanye disalin untuk dibagikan ke grup jamaah.');
    }
  };

  return (
    <MosqueShell title="Kampanye WiFi" showBack>
      <div className="space-y-5 max-w-3xl">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <img
              src="/logo-full.webp"
              alt="Program Sejuta Masjid Sejuta WiFi"
              referrerPolicy="no-referrer"
              className="h-14 object-contain"
            />
            <CampaignStatusBadge status={campaign.status} />
          </div>

          <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1">
            <p className="text-xs text-[#5B6474] dark:text-slate-400">Periode Kampanye</p>
            <p className="text-sm font-bold text-[#102F60] dark:text-white">
              {campaign.periodStart} s/d {campaign.periodEnd}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-center">
              <p className="text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                {campaign.validInterestsCount}
              </p>
              <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Minat Masuk Valid</p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 text-center">
              <p className="text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {campaign.targetValidInterests}
              </p>
              <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Target</p>
            </div>
          </div>

          <CampaignProgress
            validCount={campaign.validInterestsCount}
            target={campaign.targetValidInterests}
            rawCount={campaign.rawSubmissionsCount}
          />

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setDetailOpen(true)}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] px-4 text-sm font-bold text-[#102F60] dark:text-white flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span className="inline-flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#15803D]" />
                Detail Kampanye & Tata Kelola Platform
              </span>
              <span>→</span>
            </button>
            <button
              type="button"
              onClick={() => setPromoOpen(true)}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 px-4 text-sm font-bold text-white flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <Share2 className="w-4 h-4" />
                Materi Promosi & Teks Ajakan Jamaah
              </span>
              <span>→</span>
            </button>
          </div>
        </section>
      </div>

      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Detail Kampanye</h2>
              <button type="button" onClick={() => setDetailOpen(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Penerbitan, perubahan target, dan penunjukan ISP mitra dikendalikan secara terpusat oleh platform. Setelah 25 minat unik terverifikasi tercapai, status beralih ke Validasi ISP untuk memastikan kesiapan jaringan sebelum aktivasi WiFi masjid 12 bulan.
            </p>
          </div>
        </div>
      )}

      {promoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Materi Promosi Resmi</h2>
              <button type="button" onClick={() => setPromoOpen(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={6}
              value={promoCopy}
              className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 text-xs leading-relaxed"
            />
            <button
              type="button"
              onClick={handleCopyPromo}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" />
              Salin Teks Promosi
            </button>
          </div>
        </div>
      )}
    </MosqueShell>
  );
}
