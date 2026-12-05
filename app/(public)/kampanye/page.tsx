'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import type { Campaign, Mosque } from '@/packages/schemas';
import { CampaignProgress } from '@/packages/ui/CampaignProgress';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import { ArrowRight, Check, Copy, Search, Share2, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function KampanyePage() {
  const { mosques, campaigns, showToast } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'COLLECTING' | 'TARGET_REACHED' | 'ACTIVE'>('ALL');
  const [inviteModal, setInviteModal] = useState<{ mosque: Mosque; campaign: Campaign } | null>(null);
  const [copied, setCopied] = useState(false);

  const items = campaigns.filter((c) => {
    const m = mosques.find((item) => item.id === c.mosqueId);
    const matchesQ =
      !query.trim() ||
      c.title.toLowerCase().includes(query.toLowerCase()) ||
      m?.name.toLowerCase().includes(query.toLowerCase()) ||
      m?.city.toLowerCase().includes(query.toLowerCase());
    const matchesStatus =
      filter === 'ALL' ||
      (filter === 'COLLECTING' && c.status === 'COLLECTING') ||
      (filter === 'TARGET_REACHED' && (c.status === 'TARGET_REACHED' || c.status === 'ISP_VALIDATION')) ||
      (filter === 'ACTIVE' && c.status === 'ACTIVE');
    return matchesQ && matchesStatus;
  });

  const handleCopyInvite = (mosque: Mosque, camp: Campaign) => {
    const remaining = Math.max(0, camp.targetValidInterests - camp.validInterestsCount);
    const msg = `Assalamu'alaikum warga sekitar ${mosque.name}!\n\nYuk ikut gotong royong program Sejuta Masjid, Sejuta WiFi agar ${mosque.name} memperoleh Free WiFi. Saat ini terkumpul ${camp.validInterestsCount}/${camp.targetValidInterests} minat rumah tangga (${remaining > 0 ? `kurang ${remaining} rumah tangga lagi` : 'target tercapai'}). Di web ini cukup isi formulir minat (tanpa transaksi); selanjutnya tim kami akan menghubungi Anda untuk pemasangan WiFi rumah berbayar sesuai paket pilihan di luar platform.`;
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(msg);
      setCopied(true);
      showToast('Pesan ajakan kampanye berhasil disalin.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <PublicShell title="Kampanye Aktif" showBack>
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Kampanye &amp; Progres Masjid
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Dukung masjid di wilayah Anda mencapai target minimal 25 minat rumah tangga terverifikasi.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kampanye masjid atau kota..."
              className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'ALL', label: 'Semua' },
              { key: 'COLLECTING', label: 'Kumpul 25' },
              { key: 'TARGET_REACHED', label: 'Validasi ISP' },
              { key: 'ACTIVE', label: 'WiFi Aktif' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key as typeof filter)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border ${
                  filter === f.key
                    ? 'bg-[#102F60] text-white border-[#102F60]'
                    : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((camp) => {
            const m = mosques.find((item) => item.id === camp.mosqueId);
            if (!m) return null;
            const remaining = Math.max(0, camp.targetValidInterests - camp.validInterestsCount);
            return (
              <div
                key={camp.id}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={m.imageUrl}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">
                        {m.name}
                      </h2>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                        {m.district}, {m.city}
                      </p>
                    </div>
                  </div>
                  <CampaignStatusBadge status={camp.status} />
                </div>

                <CampaignProgress
                  validCount={camp.validInterestsCount}
                  target={camp.targetValidInterests}
                  rawCount={camp.rawSubmissionsCount}
                />

                {remaining > 0 && (
                  <p className="text-xs rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-amber-900 dark:text-amber-200">
                    Ajak <strong>{remaining} rumah tangga lagi</strong> untuk mencapai target 25 minat &amp; membuka validasi Free WiFi Masjid.
                  </p>
                )}

                <div className="grid grid-cols-2 sm:flex items-center gap-2 pt-1">
                  <Link
                    href={`/daftar-minat?mosque=${m.id}`}
                    className="col-span-2 sm:flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 px-3"
                  >
                    Ikut Dukung
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setCopied(false);
                      setInviteModal({ mosque: m, campaign: camp });
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Ajak Warga
                  </button>
                  <Link
                    href={`/masjid/${m.slug}`}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center"
                  >
                    Detail
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Card: Ajak Sekarang / Bagikan Kampanye */}
      {inviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">
                Ajak Warga Sekitar {inviteModal.mosque.name}
              </h3>
              <button
                type="button"
                onClick={() => setInviteModal(null)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <CampaignProgress
              validCount={inviteModal.campaign.validInterestsCount}
              target={inviteModal.campaign.targetValidInterests}
            />

            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Bagikan pesan ajakan resmi ke tetangga atau grup jamaah agar warga di sekitar {inviteModal.mosque.name} dapat mengisi formulir minat berlangganan internet rumah berbayar (diproses di luar platform) untuk mendukung masjid mendapatkan Free WiFi.
            </p>

            <button
              type="button"
              onClick={() => handleCopyInvite(inviteModal.mosque, inviteModal.campaign)}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Pesan Ajakan Tersalin' : 'Salin Pesan Ajakan WhatsApp'}
            </button>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
