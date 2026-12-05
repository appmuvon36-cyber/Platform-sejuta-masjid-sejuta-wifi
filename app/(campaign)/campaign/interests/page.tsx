'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { ChevronRight, MapPin, Plus, Search, User, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

type TabKey = 'SEMUA' | 'TERVERIFIKASI';

export default function CampaignInterestsPage() {
  const { interests, campaigns, mosques, submitInterest, showToast } = useApp();
  const [tab, setTab] = useState<TabKey>('SEMUA');
  const [query, setQuery] = useState('');
  const [campaignFilter, setCampaignFilter] = useState<string>('ALL');

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('Bogor Tengah');
  const [notes, setNotes] = useState('Bersedia berlangganan setelah aktivasi program.');
  const [targetCampaignId, setTargetCampaignId] = useState(campaigns[0]?.id || 'camp-al-ikhlas');
  const [consentChecked, setConsentChecked] = useState(true);

  const verifiedCount = useMemo(
    () =>
      interests.filter((i) =>
        ['TERVERIFIKASI', 'PENUGASAN_ISP', 'PENJADWALAN_INSTALASI', 'AKTIF'].includes(i.status)
      ).length,
    [interests]
  );

  const filtered = useMemo(() => {
    return interests.filter((item) => {
      if (campaignFilter !== 'ALL' && item.campaignId !== campaignFilter) return false;
      if (
        tab === 'TERVERIFIKASI' &&
        !['TERVERIFIKASI', 'PENUGASAN_ISP', 'PENJADWALAN_INSTALASI', 'AKTIF'].includes(item.status)
      ) {
        return false;
      }
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.trackingCode.toLowerCase().includes(q)
      );
    });
  }, [campaignFilter, interests, query, tab]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !address.trim() || !consentChecked) return;
    const camp = campaigns.find((c) => c.id === targetCampaignId) || campaigns[0];
    const mosque = mosques.find((m) => m.id === camp?.mosqueId) || mosques[0];
    const result = submitInterest({
      mosqueId: mosque.id,
      campaignId: camp.id,
      fullName: fullName.trim(),
      phone: phone.trim(),
      phoneVerified: true,
      province: mosque.province,
      city: mosque.city,
      district: district.trim() || mosque.district,
      village: mosque.village,
      address: address.trim(),
      householdSize: 4,
      packagePreference: 'Paket Rumah Hemat 20 Mbps',
      ispPreference: 'ISP Rekomendasi Program',
      notes: notes.trim(),
      source: 'Input Koordinator',
      privacyNoticeAccepted: true,
      ispDisclosureConsent: true,
      marketingConsent: false,
    });
    if (result.duplicate) {
      showToast('Nomor WhatsApp ini sudah terdaftar pada kampanye yang sama.');
      return;
    }
    showToast(`Data minat ${result.interest.fullName} (${result.interest.trackingCode}) ditambahkan.`);
    setFullName('');
    setPhone('');
    setAddress('');
    setManualModalOpen(false);
  };

  return (
    <CampaignShell title="Data Minat Rumah Tangga" showBack backHref="/campaign/dashboard">
      <div className="space-y-4">
        {/* Tabs + Campaign Filter (Screen 09) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('SEMUA')}
              className={`min-h-[42px] px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'SEMUA'
                  ? 'bg-[#102F60] text-white'
                  : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              Semua ({interests.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('TERVERIFIKASI')}
              className={`min-h-[42px] px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'TERVERIFIKASI'
                  ? 'bg-[#15803D] text-white'
                  : 'bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300'
              }`}
            >
              Terverifikasi ({verifiedCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setManualModalOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Minat Manual
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau alamat..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-sm"
            />
          </div>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-semibold"
          >
            <option value="ALL">Semua Kampanye Masjid</option>
            {campaigns.map((c) => {
              const m = mosques.find((mq) => mq.id === c.mosqueId);
              return (
                <option key={c.id} value={c.id}>
                  {m?.name || c.title}
                </option>
              );
            })}
          </select>
        </div>

        {/* List */}
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center text-sm text-[#5B6474] dark:text-slate-300">
              Belum ada pendaftar rumah tangga yang cocok dengan pencarian Anda.
            </div>
          ) : (
            filtered.map((item) => (
              <Link
                key={item.id}
                href={`/campaign/interests/${item.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 hover:border-[#15803D] transition shadow-xs"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-[#102F60] dark:text-white truncate">
                        {item.fullName}
                      </p>
                      <span className="text-[11px] font-mono text-[#5B6474] dark:text-slate-400">
                        {item.trackingCode}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 inline-flex items-center gap-1 truncate max-w-full">
                      <MapPin className="w-3.5 h-3.5 text-[#1769C2] shrink-0" />
                      <span className="truncate">{item.address}</span>
                    </p>
                    <div>
                      <InterestStatusBadge status={item.status} />
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#5B6474] shrink-0" />
              </Link>
            ))
          )}
        </div>
      </div>

      {/* Modal Tambah Minat Manual */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Tambah Minat Manual</h2>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold block">Kampanye Masjid</label>
                <select
                  value={targetCampaignId}
                  onChange={(e) => setTargetCampaignId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                >
                  {campaigns.map((c) => {
                    const m = mosques.find((mq) => mq.id === c.mosqueId);
                    return (
                      <option key={c.id} value={c.id}>
                        {m?.name || c.title}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Nama Lengkap Warga *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Rizki Maulana"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">No. WhatsApp Unik *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Kecamatan</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Alamat Rumah *</label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Raya Pajajaran No. 12"
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Keterangan</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-[#5B6474] dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#15803D]"
                />
                <span>
                  Pemohon telah menyetujui kebijakan privasi &amp; penerusan data ke ISP mitra untuk survei jaringan.
                </span>
              </label>
              <button
                type="submit"
                disabled={!consentChecked}
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold"
              >
                Simpan &amp; Verifikasi Minat
              </button>
            </form>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
