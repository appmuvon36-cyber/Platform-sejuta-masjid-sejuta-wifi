'use client';

import Link from 'next/link';

export function BrandLogo({
  href = '/',
  compact = false,
  light = false,
}: {
  href?: string;
  compact?: boolean;
  light?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <img
        src="/logo-icon.png"
        alt="Logo Sejuta Masjid Sejuta WiFi"
        referrerPolicy="no-referrer"
        className="w-9 h-9 rounded-lg object-contain shrink-0 bg-white p-0.5 shadow-sm"
      />
      {!compact && (
        <div className="leading-tight">
          <div className={`text-sm font-extrabold tracking-tight ${light ? 'text-white' : 'text-[#102F60] dark:text-white'}`}>
            Sejuta Masjid
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`text-xs font-bold ${light ? 'text-[#56B8E8]' : 'text-[#15803D] dark:text-emerald-400'}`}>
              Sejuta WiFi
            </span>
          </div>
        </div>
      )}
    </Link>
  );
}
