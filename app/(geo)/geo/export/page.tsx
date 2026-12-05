'use client';

import { GeoShell } from '@/components/geo/GeoShell';
import { useApp } from '@/lib/store/AppContext';
import { Check, Download, Info, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';

export default function GeoExportPage() {
  const { geoRegions, showToast } = useApp();
  const [selectedSets, setSelectedSets] = useState<string[]>([
    'Data Masjid',
    'Cakupan Jaringan ISP',
    'Analisis Kelayakan',
  ]);
  const [format, setFormat] = useState<'Excel (.xlsx)' | 'CSV (.csv)' | 'PDF'>('Excel (.xlsx)');

  const options = [
    'Data Masjid',
    'Cakupan Jaringan ISP',
    'Analisis Kelayakan',
    'Potensi & Prioritas Wilayah',
    'Realisasi Program',
  ];

  const toggle = (name: string) => {
    setSelectedSets((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleDownload = () => {
    if (format === 'PDF') {
      showToast('Menyiapkan ekspor PDF ringkasan agregat non-PII...');
      if (typeof window !== 'undefined') window.print();
      return;
    }
    const header = 'Wilayah,Provinsi,Prioritas,Skor,Masjid,RumahTanggaPotensial,CakupanInternetPct\n';
    const rows = geoRegions
      .map(
        (r) =>
          `${r.name},${r.province},${r.priorityTier},${r.priorityScore},${r.mosqueCount},${r.potentialHouseholds},${r.internetCoveragePct}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `geo-intelligence-agregat-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Ekspor ${selectedSets.length} dataset (${format}) berhasil diunduh.`);
  };

  return (
    <GeoShell title="Ekspor Data" showBack backHref="/geo/reports">
      <div className="space-y-4">
        <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">
          Pilih jenis data agregat yang ingin diunduh:
        </p>

        <div className="space-y-2.5">
          {options.map((opt) => {
            const active = selectedSets.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center gap-3 text-left text-xs font-bold"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                </span>
                {opt}
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold">Format File</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as 'Excel (.xlsx)' | 'CSV (.csv)' | 'PDF')}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm font-bold"
          >
            <option value="Excel (.xlsx)">Excel (.xlsx)</option>
            <option value="CSV (.csv)">CSV (.csv)</option>
            <option value="PDF">PDF</option>
          </select>
        </div>

        <button
          type="button"
          disabled={selectedSets.length === 0}
          onClick={handleDownload}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Unduh Data
        </button>

        <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#142646] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold inline-flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-[#1769C2]" />
              Kebijakan Ekspor Non-PII
            </p>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Data akan diproses dan diunduh dalam beberapa detik. Ekspor hanya berisi metrik masjid &amp; wilayah agregat tanpa nama, nomor HP, atau koordinat rumah warga.
            </p>
          </div>
        </div>
      </div>
    </GeoShell>
  );
}
