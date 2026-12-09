import { campaignBadgeStatus, formatDate } from '@/lib/api/labels';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { CampaignStatusBadge } from '@sejuta/ui/StatusBadge';
import type React from 'react';

/**
 * A campaign as the public sees it in the campaign list. The campaign form
 * renders the same card as its preview, so pengurus see exactly what will be
 * published.
 */
export function CampaignPublicCard({
  coverUrl,
  mosqueName,
  areaText,
  title,
  summary,
  status,
  validCount,
  target,
  deadline,
  children,
}: {
  coverUrl: string | null;
  mosqueName: string;
  areaText: string;
  title: string;
  summary: string;
  status: string;
  validCount: number;
  target: number;
  deadline: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is
        <img src={coverUrl} alt={`Foto ${mosqueName}`} loading="lazy" className="w-full aspect-[16/9] object-cover bg-slate-200 dark:bg-slate-800" />
      )}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-sm sm:text-base text-[#102F60] dark:text-white truncate">{mosqueName}</h2>
            {areaText && <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{areaText}</p>}
            <p className="text-xs font-semibold text-[#172033] dark:text-slate-200 mt-1">{title}</p>
          </div>
          <CampaignStatusBadge status={campaignBadgeStatus(status)} />
        </div>
        {summary && <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed line-clamp-3">{summary}</p>}
        <CampaignProgress validCount={validCount} target={target} showClarification={false} />
        {deadline && (
          <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Batas pengumpulan minat: {formatDate(deadline)}</p>
        )}
        {children}
      </div>
    </div>
  );
}
