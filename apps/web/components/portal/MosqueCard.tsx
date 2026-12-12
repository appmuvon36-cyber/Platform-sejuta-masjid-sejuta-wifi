'use client';

import { areaLabel, campaignBadgeStatus, MOSQUE_TYPE_LABELS } from '@/lib/api/labels';
import { useApp } from '@/lib/store/AppContext';
import type { MosqueSummary } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import { ArrowRight, MapPin } from 'lucide-react';
import Link from 'next/link';

/** Card for a verified, public mosque from GET /public/mosques. */
export function MosqueCard({ mosque }: { mosque: MosqueSummary }) {
  const { favoriteMosqueIds, toggleFavoriteMosque } = useApp();
  const isFav = favoriteMosqueIds.includes(mosque.id);
  const campaign = mosque.featured_campaign;

  return (
    <article className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs hover:shadow-md transition flex flex-col">
      <div className="relative aspect-[16/9] bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] flex items-end p-3">
        <span className="text-[11px] font-bold text-white/90 uppercase tracking-wide">
          {(mosque.mosque_type && MOSQUE_TYPE_LABELS[mosque.mosque_type]) || 'Masjid Terverifikasi'}
        </span>
        <div className="absolute top-3 left-3">{campaign && <CampaignStatusBadge status={campaignBadgeStatus(campaign.status)} />}</div>
        <button
          type="button"
          onClick={() => toggleFavoriteMosque(mosque.id)}
          aria-label={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
          className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 text-xs font-semibold text-[#102F60] dark:text-white shadow-xs"
        >
          {isFav ? 'Disimpan' : 'Simpan'}
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <h3 className="font-bold text-base text-[#172033] dark:text-white leading-snug">{mosque.name}</h3>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            <span>{areaLabel(mosque.area, 'village')}</span>
          </p>
        </div>

        {campaign && (
          <CampaignProgress
            validCount={campaign.progress.valid_interest_count}
            target={campaign.progress.target_interest_count}
            showClarification={false}
            compact
          />
        )}

        <div className="flex items-center gap-2 pt-1">
          <Link
            href={`/masjid/${mosque.slug}`}
            className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
          >
            Lihat Detail
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {campaign?.accepting_interest && (
            <Link
              href={`/daftar-minat?campaign=${campaign.id}`}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
            >
              Daftar Minat
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
