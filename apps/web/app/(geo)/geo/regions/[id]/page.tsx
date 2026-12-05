'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { Building2, CalendarCheck2, Home, Map, Radio } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export default function GeoRegionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { geoRegions } = useApp();
  const region = geoRegions.find((r) => r.id === id) || geoRegions[0];

  return (
    <GeoShell title="Detail Wilayah" showBack backHref="/geo/priorities">
      <div className="space-y-4">
        <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xs">
          <img
            src="/images/mosque_agung_bogor.jpg"
            alt={region.name}
            referrerPolicy="no-referrer"
            className="w-full h-44 sm:h-52 object-cover"
          />
          <div className="p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-xl font-extrabold text-[#102F60] dark:text-white">{region.name}</h2>
              <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">{region.province}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 text-center space-y-1">
                <Building2 className="w-5 h-5 text-[#15803D] mx-auto" />
                <p className="text-xl font-extrabold tabular-nums">{region.mosqueCount}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Masjid</p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 text-center space-y-1">
                <Home className="w-5 h-5 text-[#15803D] mx-auto" />
                <p className="text-xl font-extrabold tabular-nums">
                  {region.potentialHouseholds.toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">RT Potensial</p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 text-center space-y-1">
                <Radio className="w-5 h-5 text-[#15803D] mx-auto" />
                <p className="text-xl font-extrabold tabular-nums">{region.internetCoveragePct}%</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Cakupan Internet</p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 text-center space-y-1">
                <CalendarCheck2 className="w-5 h-5 text-[#15803D] mx-auto" />
                <p className="text-xl font-extrabold tabular-nums">{region.activePrograms}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">Program Aktif</p>
              </div>
            </div>

            <Link
              href="/geo/map"
              className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Map className="w-4 h-4" />
              Lihat Peta Wilayah
            </Link>
          </div>
        </div>
      </div>
    </GeoShell>
  );
}
