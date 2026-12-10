'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { PublicShell } from '@/components/portal/PublicShell';
import { areaLabel, campaignBadgeStatus, formatDate, MOSQUE_TYPE_LABELS } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { PublicGallery } from '@/components/content/PublicGallery';
import { osmDirectionsUrl } from '@/lib/maps/geo';
import { useApp } from '@/lib/store/AppContext';
import { getPublicMosque, type MosqueDetail } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge, MosqueVerificationBadge } from '@sejuta/ui/StatusBadge';
import { Building2, Calendar, Check, Copy, Heart, MapPin, Navigation, Share2, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

type Tab = 'tentang' | 'pengurus' | 'program' | 'galeri';

/**
 * Public mosque profile. `initial` is the profile the server already read
 * (rendered into the HTML for search engines); the browser then skips the
 * duplicate request.
 */
export function MosqueProfileView({ slug, initial }: { slug: string; initial?: MosqueDetail }) {
  const { favoriteMosqueIds, toggleFavoriteMosque, showToast } = useApp();
  const [tab, setTab] = useState<Tab>('program');
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const detail = useResource((signal) => getPublicMosque(slug, signal), [slug], !initial);
  const mosque = initial ?? detail.data;

  if (!mosque) {
    return (
      <PublicShell title="Detail Masjid" showBack backHref="/direktori">
        <div className="max-w-4xl mx-auto">
          {detail.error ? <ApiErrorPanel error={detail.error} onRetry={detail.reload} /> : <LoadingPanel label="Memuat profil masjid..." />}
        </div>
      </PublicShell>
    );
  }

  const isFav = favoriteMosqueIds.includes(mosque.id);
  const openCampaign = mosque.campaigns.find((c) => c.accepting_interest);
  const directions = mosque.location
    ? osmDirectionsUrl({ lat: mosque.location.latitude, lng: mosque.location.longitude })
    : null;

  const handleCopyLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      showToast('Tautan profil masjid disalin ke papan klip.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <PublicShell title="Detail Masjid" showBack backHref="/direktori">
      <div className="space-y-5 max-w-4xl mx-auto">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="relative h-40 sm:h-52 bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E]">
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label="Bagikan masjid"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/95 text-[#102F60] flex items-center justify-center shadow-md"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleFavoriteMosque(mosque.id)}
                aria-label="Favoritkan masjid"
                className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shadow-md ${
                  isFav ? 'bg-[#15803D] text-white' : 'bg-white/95 text-[#102F60]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
              </button>
            </div>
            <div className="absolute -bottom-7 left-5 w-16 h-16 rounded-full bg-white dark:bg-[#142646] border-2 border-white dark:border-[#1E3A5F] shadow-md flex items-center justify-center p-1.5">
              <img src="/logo-icon.png" alt="" className="w-full h-full object-contain" />
            </div>
          </div>

          <div className="p-4 sm:p-6 pt-10 sm:pt-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <MosqueVerificationBadge status="APPROVED" />
              {openCampaign && <CampaignStatusBadge status={campaignBadgeStatus(openCampaign.status)} />}
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">{mosque.name}</h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 mt-1 flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                <span>{[mosque.address_line, areaLabel(mosque.area, 'village')].filter(Boolean).join(', ')}</span>
              </p>
              {directions && (
                <a
                  href={directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 text-xs font-bold text-[#1769C2] hover:underline inline-flex items-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Petunjuk arah di OpenStreetMap
                </a>
              )}
            </div>

            <div className="grid grid-cols-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]" role="tablist">
              {(
                [
                  { key: 'program', label: 'Program' },
                  { key: 'tentang', label: 'Tentang' },
                  { key: 'pengurus', label: 'Pengurus' },
                  { key: 'galeri', label: 'Galeri' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  onClick={() => setTab(item.key)}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition ${
                    tab === item.key ? 'bg-[#102F60] text-white shadow-xs' : 'text-[#5B6474] dark:text-slate-300 hover:text-[#102F60]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'galeri' && (
              <PublicGallery mosqueId={mosque.id} emptyTitle="Masjid ini belum mengunggah foto kegiatan." />
            )}

            {tab === 'tentang' && (
              <div className="space-y-4 pt-1">
                {mosque.description && (
                  <div>
                    <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Tentang Masjid</h2>
                    <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-line">
                      {mosque.description}
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { icon: Building2, label: 'Jenis', value: (mosque.mosque_type && MOSQUE_TYPE_LABELS[mosque.mosque_type]) || '-' },
                    { icon: Calendar, label: 'Terverifikasi Sejak', value: formatDate(mosque.verified_at) },
                    { icon: MapPin, label: 'Wilayah Program', value: mosque.region?.name ?? '-' },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400 flex items-center gap-1">
                        <Icon className="w-3.5 h-3.5" /> {label}
                      </p>
                      <p className="text-sm font-bold text-[#172033] dark:text-white mt-0.5">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'pengurus' &&
              (mosque.board.length === 0 ? (
                <EmptyPanel title="Pengurus belum dipublikasikan oleh masjid." />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {mosque.board.map((member) => (
                    <div
                      key={`${member.position_title}-${member.full_name}`}
                      className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 flex items-start gap-3"
                    >
                      <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#142646] flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                        <Users className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8]" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#172033] dark:text-white">{member.full_name}</p>
                        <p className="text-xs text-[#5B6474] dark:text-slate-300">{member.position_title}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ))}

            {tab === 'program' &&
              (mosque.campaigns.length === 0 ? (
                <EmptyPanel title="Belum ada kampanye yang diterbitkan untuk masjid ini." />
              ) : (
                <div className="space-y-3 pt-1">
                  {mosque.campaigns.map((campaign) => (
                    <div
                      key={campaign.id}
                      className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#102F60] dark:text-white">{campaign.title}</h2>
                        <CampaignStatusBadge status={campaignBadgeStatus(campaign.status)} />
                      </div>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">{campaign.summary}</p>
                      <CampaignProgress
                        validCount={campaign.progress.valid_interest_count}
                        target={campaign.progress.target_interest_count}
                      />
                      <div className="space-y-2 pt-1 text-xs">
                        {[
                          { label: '1. Masjid Terdaftar & Terverifikasi', done: true },
                          {
                            label: `2. Pengumpulan Minat Valid (${campaign.progress.valid_interest_count}/${campaign.progress.target_interest_count})`,
                            done: campaign.target_reached_at !== null,
                          },
                          {
                            label: '3. Validasi Cakupan ISP Mitra & Penugasan',
                            done: ['customer_confirmation', 'installation', 'activation_pending', 'active', 'renewal_review', 'renewed'].includes(campaign.status),
                          },
                          { label: '4. Aktivasi Free WiFi Masjid', done: ['active', 'renewal_review', 'renewed'].includes(campaign.status) },
                        ].map((step) => (
                          <div key={step.label} className="flex items-center gap-2">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                step.done ? 'bg-[#15803D] text-white' : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474] dark:text-slate-300'
                              }`}
                            >
                              {step.done ? <Check className="w-3 h-3" /> : '•'}
                            </span>
                            <span className="font-semibold text-[#172033] dark:text-slate-200">{step.label}</span>
                          </div>
                        ))}
                      </div>
                      {campaign.collection_deadline && (
                        <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                          Batas pengumpulan minat: {formatDate(campaign.collection_deadline)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ))}

            {openCampaign && (
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <Link
                  href={`/daftar-minat?campaign=${openCampaign.id}`}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  Dukung Program — Daftar Minat Rumah Tangga
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>

      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">Bagikan Kampanye Masjid</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Tutup"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Ajak warga dari mana pun di Indonesia mendukung {mosque.name} agar target minat rumah tangga segera tercapai.
            </p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tautan Tersalin' : 'Salin Tautan Masjid'}
            </button>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
