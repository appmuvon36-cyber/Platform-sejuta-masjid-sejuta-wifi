'use client';

import { CampaignPublicCard } from '@/components/campaign/CampaignPublicCard';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { areaLabel } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { listPublicCampaigns } from '@sejuta/api-client';
import { ArrowRight, Trophy } from 'lucide-react';
import Link from 'next/link';

const CATALOG_SIZE = 6;

/**
 * Home page catalogue of campaigns still accepting interest, ranked by the
 * API (`sort=closest_to_target`) so the mosques needing the fewest valid
 * household forms come first. While no campaign is close to its target the
 * same ranking still lists every open campaign, so the section is only empty
 * when no campaign is accepting interest at all.
 */
export function NearTargetCatalog() {
  const campaigns = useResource(
    (signal) => listPublicCampaigns({ acceptingOnly: true, sort: 'closest_to_target', limit: CATALOG_SIZE }, signal),
    [],
  );
  const items = campaigns.data?.items ?? [];

  return (
    <section className="space-y-4" aria-labelledby="near-target-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="near-target-heading" className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            Dukung Masjid Mendapat Free WiFi
          </h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-400">
            Kampanye diurutkan dari yang paling sedikit membutuhkan formulir minat lagi.
          </p>
        </div>
        <Link href="/kampanye" className="text-xs sm:text-sm font-bold text-[#1769C2] hover:underline whitespace-nowrap">
          Lihat Semua →
        </Link>
      </div>

      {campaigns.error ? (
        <ApiErrorPanel error={campaigns.error} onRetry={campaigns.reload} />
      ) : campaigns.loading ? (
        <LoadingPanel label="Memuat kampanye..." />
      ) : items.length === 0 ? (
        <EmptyPanel title="Belum ada kampanye masjid yang menerima minat.">
          <Link href="/mosque/register" className="text-xs font-bold text-[#1769C2] hover:underline">
            Daftarkan Masjidmu Sekarang →
          </Link>
        </EmptyPanel>
      ) : (
        <ol className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
          {items.map((camp, index) => {
            const target = camp.progress.target_interest_count;
            const valid = camp.progress.valid_interest_count;
            const remaining = Math.max(0, target - valid);
            return (
              <li key={camp.id} className="snap-start shrink-0 w-[85%] sm:w-[48%] lg:w-[32%] flex flex-col gap-2">
                <span className="inline-flex items-center gap-1.5 self-start rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                  <Trophy className="w-3.5 h-3.5" />
                  Peringkat {index + 1}
                </span>
                <CampaignPublicCard
                  coverUrl={camp.cover_image_url}
                  mosqueName={camp.mosque_name}
                  areaText={areaLabel(camp.area)}
                  title={camp.title}
                  summary={camp.summary}
                  status={camp.status}
                  validCount={valid}
                  target={target}
                  deadline={camp.collection_deadline}
                >
                  <p className="text-xs rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-amber-900 dark:text-amber-200">
                    {remaining > 0 ? (
                      <>
                        Sisa <strong>{remaining} formulir minat lagi</strong> untuk mencapai target {target} rumah tangga.
                      </>
                    ) : (
                      <>Target {target} minat rumah tangga sudah tercapai.</>
                    )}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href={`/daftar-minat?campaign=${camp.id}`}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 px-3"
                    >
                      Ikut Dukung
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href={`/masjid/${camp.mosque_slug}`}
                      className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center"
                    >
                      Detail
                    </Link>
                  </div>
                </CampaignPublicCard>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
