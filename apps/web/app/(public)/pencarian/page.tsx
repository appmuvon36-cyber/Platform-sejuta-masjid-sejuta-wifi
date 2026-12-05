'use client';

import { MosqueCard } from '@/components/portal/MosqueCard';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function PencarianLanjutanPage() {
  const { mosques, campaigns } = useApp();
  const [keyword, setKeyword] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [status, setStatus] = useState('ALL');

  const provinces = useMemo(() => Array.from(new Set(mosques.map((m) => m.province))), [mosques]);
  const cities = useMemo(() => Array.from(new Set(mosques.map((m) => m.city))), [mosques]);
  const districts = useMemo(() => Array.from(new Set(mosques.map((m) => m.district))), [mosques]);

  const results = useMemo(() => {
    return mosques.filter((m) => {
      const q = keyword.trim().toLowerCase();
      const matchQ =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.address.toLowerCase().includes(q) ||
        m.district.toLowerCase().includes(q);
      const matchProv = !province || m.province === province;
      const matchCity = !city || m.city === city;
      const matchDist = !district || m.district === district;
      const camp = campaigns.find((c) => c.mosqueId === m.id);
      const matchStatus = status === 'ALL' || camp?.status === status;
      return matchQ && matchProv && matchCity && matchDist && matchStatus;
    });
  }, [mosques, campaigns, keyword, province, city, district, status]);

  return (
    <PublicShell title="Pencarian Lanjutan" showBack backHref="/direktori">
      <div className="space-y-5">
        <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            Pencarian Lanjutan Masjid
          </h1>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Kata Kunci</label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Nama masjid, jalan, wilayah..."
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Provinsi</label>
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="">Semua Provinsi</option>
                {provinces.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kabupaten/Kota</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="">Semua Kabupaten/Kota</option>
                {cities.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kecamatan</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="">Semua Kecamatan</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Status Program</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option value="ALL">Semua Status</option>
                <option value="COLLECTING">Tahap Kampanye (Kumpul 25)</option>
                <option value="ISP_VALIDATION">Validasi ISP</option>
                <option value="ACTIVE">Free WiFi Aktif</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setKeyword('');
                  setProvince('');
                  setCity('');
                  setDistrict('');
                  setStatus('ALL');
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4" />
                Reset & Tampilkan ({results.length})
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.map((m) => (
            <MosqueCard key={m.id} mosque={m} campaign={campaigns.find((c) => c.mosqueId === m.id)} />
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
