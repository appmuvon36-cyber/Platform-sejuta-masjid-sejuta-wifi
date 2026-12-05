'use client';

import React from 'react';

export function SemicircleGauge({
  value,
  label = 'Skor',
  color = '#15803D',
}: {
  value: number;
  label?: string;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 64;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center justify-center pt-2">
      <svg viewBox="0 0 160 94" className="w-48 h-28 overflow-visible" aria-label={`${label} ${clamped}%`}>
        <path
          d="M 16 80 A 64 64 0 0 1 144 80"
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
          className="text-slate-200 dark:text-[#0F1F3A]"
        />
        <path
          d="M 16 80 A 64 64 0 0 1 144 80"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <div className="-mt-12 text-center">
        <p className="text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">{clamped}%</p>
        <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutGauge({
  centerValue,
  centerLabel,
  segments,
}: {
  centerValue: string;
  centerLabel: string;
  segments: DonutSegment[];
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0) || 1;
  const r = 42;
  const c = 2 * Math.PI * r;
  const arcs = segments.map((seg, idx) => {
    const prevSum = segments.slice(0, idx).reduce((acc, s) => acc + s.value, 0);
    const frac = seg.value / total;
    return {
      label: seg.label,
      color: seg.color,
      dash: frac * c,
      gap: c - frac * c,
      offset: -(prevSum / total) * c,
    };
  });

  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg viewBox="0 0 108 108" className="w-full h-full -rotate-90">
        <circle
          cx="54"
          cy="54"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          className="text-slate-200 dark:text-[#0F1F3A]"
        />
        {arcs.map((arc) => (
          <circle
            key={arc.label}
            cx="54"
            cy="54"
            r={r}
            fill="none"
            stroke={arc.color}
            strokeWidth="14"
            strokeDasharray={`${arc.dash} ${arc.gap}`}
            strokeDashoffset={arc.offset}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white tabular-nums leading-none">
          {centerValue}
        </span>
        <span className="text-[10px] font-semibold text-[#5B6474] dark:text-slate-300 mt-1 leading-tight">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}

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

export function AreaTrendChart({
  points,
  color = '#15803D',
  labels,
}: {
  points: number[];
  color?: string;
  labels?: string[];
}) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = max - min || 1;
  const w = 320;
  const h = 96;

  const coords = points.map((p, idx) => {
    const x = (idx / Math.max(1, points.length - 1)) * w;
    const y = h - 10 - ((p - min) / span) * (h - 22);
    return { x, y };
  });

  const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <div className="space-y-1.5">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="smw-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#smw-area-grad)" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((pt, idx) => (
          <circle key={idx} cx={pt.x} cy={pt.y} r="3" fill={color} />
        ))}
      </svg>
      {labels && (
        <div className="flex items-center justify-between text-[10px] font-semibold text-[#5B6474] dark:text-slate-400 tabular-nums">
          {labels.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      )}
    </div>
  );
}
