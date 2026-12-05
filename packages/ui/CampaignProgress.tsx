'use client';

export function CampaignProgress({
  validCount,
  target = 25,
  rawCount,
  showClarification = true,
  compact = false,
}: {
  validCount: number;
  target?: number;
  rawCount?: number;
  showClarification?: boolean;
  compact?: boolean;
}) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((validCount / safeTarget) * 100));
  const remaining = Math.max(0, safeTarget - validCount);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#172033] dark:text-slate-100 tabular-nums">
          {validCount} dari {safeTarget} minat rumah tangga valid
        </span>
        <span className="font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">{pct}%</span>
      </div>

      <div
        className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={validCount}
        aria-valuemin={0}
        aria-valuemax={safeTarget}
      >
        <div
          className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#102F60] via-[#1769C2] to-[#15803D]"
          style={{ width: `${pct}%` }}
        />
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6474] dark:text-slate-400">
          <span>
            {remaining > 0
              ? `Butuh ${remaining} minat valid lagi untuk mencapai target kampanye.`
              : 'Target minat tercapai — masuk tahap validasi cakupan ISP & konfirmasi.'}
          </span>
          {typeof rawCount === 'number' && rawCount > validCount && (
            <span className="tabular-nums">Total formulir masuk: {rawCount}</span>
          )}
        </div>
      )}

      {showClarification && !compact && (
        <p className="text-[11px] text-[#5B6474] dark:text-slate-400 leading-relaxed">
          Target mengukur minat valid unik per rumah tangga (satu nomor telepon per kampanye), bukan aktivasi berlangganan otomatis.
        </p>
      )}
    </div>
  );
}
