'use client';

import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { formatIdr } from '@/lib/data/portalsSeed';
import { useApp } from '@/lib/store/AppContext';
import { ModalCard } from '@/packages/ui/ModalCard';
import { Check, MapPin, Search, ShieldCheck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useMemo, useState } from 'react';

function SponsorMatchingInner({ queryProgramId }: { queryProgramId: string | null }) {
  const { mosques, sponsorPrograms, sponsorOrg, applySponsorMosqueMatching } = useApp();
  const [selectedProgramId, setSelectedProgramId] = useState(
    queryProgramId && sponsorPrograms.some((p) => p.id === queryProgramId)
      ? queryProgramId
      : sponsorPrograms[0]?.id || 'spg-wifi-masjid'
  );
  const activeProgram = sponsorPrograms.find((p) => p.id === selectedProgramId) || sponsorPrograms[0];

  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'REKOMENDASI' | 'TERDEKAT' | 'WILAYAH'>('REKOMENDASI');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    activeProgram?.matchedMosqueIds.length ? activeProgram.matchedMosqueIds : ['mosque-al-ikhlas', 'mosque-agung-bogor']
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const approvedMosques = useMemo(
    () => mosques.filter((m) => m.verificationStatus === 'APPROVED'),
    [mosques]
  );

  const cityOptions = useMemo(
    () => Array.from(new Set(approvedMosques.map((m) => m.city))),
    [approvedMosques]
  );

  const filteredMosques = useMemo(() => {
    const searched = approvedMosques.filter((m) => {
      const matchQuery =
        m.name.toLowerCase().includes(query.toLowerCase()) ||
        m.city.toLowerCase().includes(query.toLowerCase()) ||
        m.district.toLowerCase().includes(query.toLowerCase());
      const matchRegion =
        filterTab !== 'WILAYAH' || regionFilter === 'ALL' ? true : m.city === regionFilter;
      return matchQuery && matchRegion;
    });

    if (filterTab === 'TERDEKAT') {
      return [...searched].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (filterTab === 'WILAYAH') {
      return [...searched].sort((a, b) =>
        `${a.province} ${a.city}`.localeCompare(`${b.province} ${b.city}`, 'id')
      );
    }
    return searched;
  }, [approvedMosques, query, filterTab, regionFilter]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const estimatedAllocationCost = selectedIds.length * 10000000;
  const exceedsBalance = estimatedAllocationCost > sponsorOrg.availableBalanceIdr;

  return (
    <SponsorShell title="Matching Masjid" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4 pb-20 sm:pb-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">
                Pilih masjid terverifikasi yang akan didukung dalam program ini.
              </p>
            </div>
            <select
              value={activeProgram?.id}
              onChange={(e) => {
                const nextProg = sponsorPrograms.find((p) => p.id === e.target.value);
                setSelectedProgramId(e.target.value);
                setSelectedIds(nextProg?.matchedMosqueIds || []);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-bold"
            >
              {sponsorPrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama masjid atau wilayah..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
            />
          </div>

          <div className="inline-flex rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 gap-1">
            {[
              { id: 'REKOMENDASI', label: 'Rekomendasi' },
              { id: 'TERDEKAT', label: 'Terdekat' },
              { id: 'WILAYAH', label: 'Wilayah' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id as 'REKOMENDASI' | 'TERDEKAT' | 'WILAYAH')}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition ${
                  filterTab === t.id
                    ? 'bg-[#15803D] text-white'
                    : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filterTab === 'WILAYAH' && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setRegionFilter('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                  regionFilter === 'ALL'
                    ? 'bg-[#102F60] text-white border-[#102F60]'
                    : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                Semua Wilayah
              </button>
              {cityOptions.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setRegionFilter(city)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                    regionFilter === city
                      ? 'bg-[#102F60] text-white border-[#102F60]'
                      : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] text-[#5B6474] dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E3A5F]'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {filteredMosques.map((m) => {
            const checked = selectedIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleId(m.id)}
                className={`w-full rounded-2xl border p-4 text-left flex items-center gap-3.5 transition ${
                  checked
                    ? 'bg-[#ECFDF5]/80 dark:bg-emerald-950/30 border-[#15803D]'
                    : 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                    checked
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {checked && <Check className="w-4 h-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{m.name}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 inline-flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                    {m.city}, {m.province}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#15803D] dark:text-emerald-400 tabular-nums shrink-0">
                  ±{formatIdr(10000000)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Sticky Selection Bar (Screen 11) */}
        <div className="rounded-2xl bg-[#102F60] text-white p-4 flex items-center justify-between gap-3 shadow-lg">
          <div className="min-w-0">
            <p className="text-sm font-extrabold tabular-nums">{selectedIds.length} Masjid Dipilih</p>
            <p className="text-[11px] text-slate-300 tabular-nums">
              Estimasi alokasi {formatIdr(estimatedAllocationCost)} / saldo {formatIdr(sponsorOrg.availableBalanceIdr)}
            </p>
          </div>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmOpen(true)}
            className="min-h-[44px] px-5 rounded-xl bg-[#15803D] hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shrink-0"
          >
            Terapkan
          </button>
        </div>
      </div>

      <ModalCard
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Konfirmasi Alokasi Masjid"
        subtitle={`Program: ${activeProgram?.title}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={exceedsBalance}
              onClick={() => {
                if (activeProgram) {
                  applySponsorMosqueMatching(activeProgram.id, selectedIds);
                }
                setConfirmOpen(false);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#15803D] disabled:opacity-50 text-white text-xs font-bold"
            >
              Sahkan Alokasi
            </button>
          </>
        }
      >
        <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <p>
              Anda akan mengalokasikan dukungan ke <strong>{selectedIds.length} masjid</strong> dengan nilai estimasi{' '}
              <strong className="tabular-nums">{formatIdr(estimatedAllocationCost)}</strong>. Alokasi hanya berlaku untuk masjid terverifikasi.
            </p>
            <p className="text-[11px] font-semibold text-[#102F60] dark:text-emerald-300">
              Aturan Dana Terikat: Perubahan peruntukan dana terikat memerlukan persetujuan tertulis Admin Platform &amp; Sponsor.
            </p>
          </div>
        </div>
        {exceedsBalance && (
          <p className="text-xs font-bold text-[#B91C1C]">
            Alokasi melebihi saldo komitmen sponsor yang tersedia ({formatIdr(sponsorOrg.availableBalanceIdr)}).
          </p>
        )}
      </ModalCard>
    </SponsorShell>
  );
}

function SponsorMatchingContent() {
  const searchParams = useSearchParams();
  const queryProgramId = searchParams.get('programId');
  return <SponsorMatchingInner key={queryProgramId || 'default'} queryProgramId={queryProgramId} />;
}

export default function SponsorMatchingPage() {
  return (
    <Suspense
      fallback={
        <SponsorShell title="Matching Masjid" showBack backHref="/sponsor/dashboard">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center text-xs text-[#5B6474]">
            Memuat daftar masjid terverifikasi...
          </div>
        </SponsorShell>
      }
    >
      <SponsorMatchingContent />
    </Suspense>
  );
}
