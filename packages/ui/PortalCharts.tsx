'use client';

import React from 'react';

export function GroupedBarChart({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#1769C2',
  secondaryColor = '#15803D',
  formatValue = (v) => String(v),
}: {
  data: Array<{ label: string; primary: number; secondary: number }>;
  primaryLabel: string;
  secondaryLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  formatValue?: (val: number) => string;
}) {
  const maxVal = Math.max(...data.flatMap((d) => [d.primary, d.secondary]), 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-4 text-[11px] font-semibold">
        <span className="inline-flex items-center gap-1.5 text-[#172033] dark:text-slate-200">
          <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: primaryColor }} />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#172033] dark:text-slate-200">
          <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: secondaryColor }} />
          {secondaryLabel}
        </span>
      </div>

      <div className="h-44 flex items-end justify-between gap-2 pt-4 pb-1 border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
        {data.map((d) => {
          const pPct = Math.max(8, Math.round((d.primary / maxVal) * 100));
          const sPct = Math.max(8, Math.round((d.secondary / maxVal) * 100));
          return (
            <div key={d.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
              <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-32">
                <div
                  title={`${primaryLabel}: ${formatValue(d.primary)}`}
                  className="w-3 sm:w-5 rounded-t-md transition-all"
                  style={{ height: `${pPct}%`, backgroundColor: primaryColor }}
                />
                <div
                  title={`${secondaryLabel}: ${formatValue(d.secondary)}`}
                  className="w-3 sm:w-5 rounded-t-md transition-all"
                  style={{ height: `${sPct}%`, backgroundColor: secondaryColor }}
                />
              </div>
              <span className="text-[11px] font-bold text-[#5B6474] dark:text-slate-300 truncate">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
