'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel, LoadMoreButton } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import { areaLabel, campaignBadgeStatus } from '@/lib/api/labels';
import { useDebounced } from '@/lib/api/useDebounced';
import { usePagedList } from '@/lib/api/usePagedList';
import { useApp } from '@/lib/store/AppContext';
import { listPublicCampaigns, type CampaignSummary } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { ArrowRight, Check, Copy, Search, Share2, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function KampanyePage() {
  const { showToast } = useApp();
  const [query, setQuery] = useState('');
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const [inviteModal, setInviteModal] = useState<CampaignSummary | null>(null);
  const [copied, setCopied] = useState(false);
  const q = useDebounced(query.trim());

  const campaigns = usePagedList(
    (cursor, signal) => listPublicCampaigns({ q: q.length >= 2 ? q : undefined, acceptingOnly, cursor }, signal),
    [q, acceptingOnly],
  );

  const handleCopyInvite = (camp: CampaignSummary) => {
    const target = camp.progress.target_interest_count;
    const valid = camp.progress.valid_interest_count;
    const remaining = Math.max(0, target - valid);
    const link = `${window.location.origin}/daftar-minat?campaign=${camp.id}`;
    const msg = `Assalamu'alaikum warga sekitar ${camp.mosque_name}!\n\nYuk ikut gotong royong program Sejuta Masjid, Sejuta WiFi agar ${camp.mosque_name} memperoleh Free WiFi. Saat ini terkumpul ${valid}/${target} minat rumah tangga (${remaining > 0 ? `kurang ${remaining} rumah tangga lagi` : 'target tercapai'}). Di web ini cukup isi formulir minat (tanpa transaksi); selanjutnya tim kami akan menghubungi Anda untuk pemasangan WiFi rumah berbayar di luar platform.\n\n${link}`;
    if (navigator.clipboard) {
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
            Dukung masjid di wilayah Anda mencapai target minat rumah tangga valid.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari kampanye"
              maxLength={80}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kampanye masjid atau kota..."
              className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: false, label: 'Semua' },
              { key: true, label: 'Menerima Minat' },
            ].map((f) => (
              <button
                key={String(f.key)}
                type="button"
                aria-pressed={acceptingOnly === f.key}
                onClick={() => setAcceptingOnly(f.key)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border ${
                  acceptingOnly === f.key
                    ? 'bg-[#102F60] text-white border-[#102F60]'
                    : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {campaigns.error ? (
          <ApiErrorPanel error={campaigns.error} />
        ) : campaigns.loading && campaigns.items.length === 0 ? (
          <LoadingPanel label="Memuat kampanye..." />
        ) : campaigns.items.length === 0 ? (
          <EmptyPanel title="Belum ada kampanye yang cocok dengan pencarian." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.items.map((camp) => {
              const target = camp.progress.target_interest_count;
              const valid = camp.progress.valid_interest_count;
              const remaining = Math.max(0, target - valid);
              return (
                <div
                  key={camp.id}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">{camp.mosque_name}</h2>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{areaLabel(camp.area)}</p>
                      <p className="text-xs font-semibold text-[#172033] dark:text-slate-200 mt-1">{camp.title}</p>
                    </div>
                    <CampaignStatusBadge status={campaignBadgeStatus(camp.status)} />
                  </div>

                  <CampaignProgress validCount={valid} target={target} showClarification={false} />

                  {remaining > 0 && camp.accepting_interest && (
                    <p className="text-xs rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-amber-900 dark:text-amber-200">
                      Ajak <strong>{remaining} rumah tangga lagi</strong> untuk mencapai target {target} minat &amp; membuka validasi Free WiFi Masjid.
                    </p>
                  )}

                  <div className="grid grid-cols-2 sm:flex items-center gap-2 pt-1">
                    {camp.accepting_interest && (
                      <Link
                        href={`/daftar-minat?campaign=${camp.id}`}
                        className="col-span-2 sm:flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 px-3"
                      >
                        Ikut Dukung
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCopied(false);
                        setInviteModal(camp);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Ajak Warga
                    </button>
                    <Link
                      href={`/masjid/${camp.mosque_slug}`}
                      className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center"
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {campaigns.hasMore && <LoadMoreButton onClick={campaigns.loadMore} loading={campaigns.loading} />}
      </div>

      {/* Modal Card: Ajak Sekarang / Bagikan Kampanye */}
      {inviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">
                Ajak Warga Sekitar {inviteModal.mosque_name}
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
              validCount={inviteModal.progress.valid_interest_count}
              target={inviteModal.progress.target_interest_count}
              showClarification={false}
            />

            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Bagikan pesan ajakan resmi ke tetangga atau grup jamaah agar warga di sekitar {inviteModal.mosque_name} dapat mengisi formulir minat berlangganan internet rumah berbayar (diproses di luar platform) untuk mendukung masjid mendapatkan Free WiFi.
            </p>

            <button
              type="button"
              onClick={() => handleCopyInvite(inviteModal)}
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
