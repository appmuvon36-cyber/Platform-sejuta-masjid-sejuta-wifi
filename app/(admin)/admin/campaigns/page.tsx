'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { Campaign, CampaignStatus, PlatformAdPlacement } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  PauseCircle,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { HouseholdInterest } from '@/packages/schemas';
import React, { useMemo, useState } from 'react';

const PAGE_SIZE = 5;

export default function AdminCampaignsPage() {
  const {
    campaigns,
    mosques,
    interests,
    adPlacements,
    approveCampaignActivationByAdmin,
    updateCampaignStatusByAdmin,
    updateAdPlacementStatus,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'KAMPANYE' | 'IKLAN' | 'MINAT'>('KAMPANYE');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CampaignStatus>('ALL');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<Campaign | null>(null);
  const [reason, setReason] = useState(
    'Bukti foto perangkat, uji kecepatan, dan BAST instalasi telah diverifikasi.'
  );
  const [pauseReason, setPauseReason] = useState('');

  const [selectedAd, setSelectedAd] = useState<PlatformAdPlacement | null>(null);
  const [adStatus, setAdStatus] = useState<PlatformAdPlacement['status']>('Aktif');
  const [adReason, setAdReason] = useState('');
  const [selectedInterest, setSelectedInterest] = useState<HouseholdInterest | null>(null);

  const filteredCampaigns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return campaigns.filter((c) => {
      const m = mosques.find((ms) => ms.id === c.mosqueId);
      const matchStatus = statusFilter === 'ALL' ? true : c.status === statusFilter;
      const matchQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (m?.name || '').toLowerCase().includes(q) ||
        (m?.city || '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [campaigns, mosques, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCampaigns = filteredCampaigns.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reason.trim()) {
      showToast('Catatan audit aktivasi wajib diisi.');
      return;
    }
    approveCampaignActivationByAdmin(selected.id, reason.trim());
    setSelected(null);
  };

  const handleStatusChange = (nextStatus: CampaignStatus) => {
    if (!selected) return;
    if (!pauseReason.trim()) {
      showToast('Alasan perubahan status kampanye wajib diisi untuk audit.');
      return;
    }
    updateCampaignStatusByAdmin(selected.id, nextStatus, pauseReason.trim());
    setPauseReason('');
    setSelected(null);
  };

  const handleModerateAd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAd) return;
    if (!adReason.trim()) {
      showToast('Alasan moderasi penempatan sponsor/iklan wajib diisi.');
      return;
    }
    updateAdPlacementStatus(selectedAd.id, adStatus, adReason.trim());
    setAdReason('');
    setSelectedAd(null);
  };

  return (
    <AdminShell title="Kampanye & Governance" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: 'Total', value: '2.350', tone: 'text-[#102F60] dark:text-white' },
            { label: 'Aktif', value: '1.820', tone: 'text-[#15803D]' },
            { label: 'Selesai', value: '315', tone: 'text-[#1769C2]' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 text-center"
            >
              <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-300">{k.label}</p>
              <p className={`text-lg sm:text-xl font-extrabold tabular-nums ${k.tone}`}>{k.value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {[
            { id: 'KAMPANYE', label: 'Kampanye' },
            { id: 'IKLAN', label: 'Iklan & Sponsor' },
            { id: 'MINAT', label: 'Minat & Consent' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'KAMPANYE' | 'IKLAN' | 'MINAT')}
              className={`flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'KAMPANYE' && (
          <>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama masjid, judul kampanye, atau kota..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ALL' | CampaignStatus);
                  setPage(1);
                }}
                aria-label="Filter status kampanye"
                className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold"
              >
                <option value="ALL">Semua Status</option>
                <option value="COLLECTING">Mengumpulkan Minat</option>
                <option value="ISP_VALIDATION">Validasi ISP</option>
                <option value="ACTIVE">Aktif (WiFi 12 Bln)</option>
                <option value="PAUSED">Dijeda Admin</option>
                <option value="CANCELLED">Ditutup</option>
              </select>
            </div>

            <div className="space-y-2.5">
              {pagedCampaigns.map((c) => {
                const m = mosques.find((ms) => ms.id === c.mosqueId);
                const pct = Math.min(
                  100,
                  Math.round((c.validInterestsCount / (c.targetValidInterests || 25)) * 100)
                );
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setPauseReason('');
                      setSelected(c);
                    }}
                    className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-3 text-left hover:border-[#15803D]"
                  >
                    <img
                      src={m?.imageUrl || '/images/mosque_al_ikhlas.jpg'}
                      alt={m?.name || c.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                        {m?.name || c.title}
                      </p>
                      <div className="flex items-center justify-between text-xs text-[#5B6474] dark:text-slate-300">
                        <span>{m?.city || 'Jawa Barat'}</span>
                        <strong className="tabular-nums">
                          {c.validInterestsCount}/{c.targetValidInterests}
                        </strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0F1F3A] overflow-hidden">
                          <div className="h-full rounded-full bg-[#15803D]" style={{ width: `${pct}%` }} />
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300'
                              : c.status === 'PAUSED' || c.status === 'CANCELLED'
                              ? 'bg-rose-50 text-[#B91C1C] dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {c.status === 'ACTIVE'
                            ? 'Aktif'
                            : c.status === 'PAUSED'
                            ? 'Dijeda'
                            : c.status === 'CANCELLED'
                            ? 'Ditutup'
                            : 'Siap Instalasi'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] font-bold disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Sebelumnya
                </button>
                <span className="font-bold text-[#5B6474] dark:text-slate-300 tabular-nums">
                  Halaman {safePage} dari {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] font-bold disabled:opacity-40 inline-flex items-center gap-1"
                >
                  Berikutnya <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'IKLAN' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Sesuai kebijakan §6.10, setiap penempatan komersial wajib berlabel jelas <strong>&ldquo;Sponsor&rdquo;</strong> atau <strong>&ldquo;Iklan Berlabel&rdquo;</strong> dan dilarang keras menggunakan data pribadi warga (non-PII targeting).
              </p>
            </div>

            {adPlacements.map((ad) => (
              <button
                key={ad.id}
                type="button"
                onClick={() => {
                  setAdStatus(ad.status);
                  setAdReason('');
                  setSelectedAd(ad);
                }}
                className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1769C2] flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#1769C2] dark:text-[#56B8E8] text-[10px] font-bold">
                        {ad.placementLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          ad.status === 'Aktif'
                            ? 'bg-emerald-50 text-[#15803D]'
                            : ad.status === 'Dijeda'
                            ? 'bg-rose-50 text-[#B91C1C]'
                            : 'bg-amber-50 text-[#B45309]'
                        }`}
                      >
                        {ad.status}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                      {ad.title}
                    </p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-300 truncate">
                      {ad.sponsorName} • {ad.slotLocation} • {ad.impressionsCount.toLocaleString('id-ID')} tayangan
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            ))}
          </div>
        )}

        {tab === 'MINAT' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 text-xs">
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-[#102F60] dark:text-white">
                  Pengawasan Minat &amp; Persetujuan Warga (ADM-004)
                </p>
                <p className="text-[#5B6474] dark:text-slate-300">
                  Total {interests.length} entri minat berlangganan WiFi rumah berbayar (transaksi &amp; pemasangan di luar platform). Ketuk entri untuk tindak lanjut kontak warga.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {interests.slice(0, 8).map((item) => {
                const maskedName = item.fullName
                  .split(' ')
                  .map((p) => (p.length <= 2 ? p : `${p.slice(0, 2)}${'*'.repeat(p.length - 2)}`))
                  .join(' ');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedInterest(item)}
                    className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#102F60] dark:text-white truncate">
                        {item.trackingCode} • {maskedName}
                      </p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-300 truncate">
                        {item.district}, {item.city} • {item.packagePreference}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#15803D] text-[10px] font-bold">
                        {item.ispDisclosureConsent ? 'Siap Dihubungi' : 'Consent Dicabut'}
                      </span>
                      <p className="text-[10px] text-[#5B6474] dark:text-slate-400 mt-0.5">
                        {item.status}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Verifikasi & Tata Kelola Kampanye"
        subtitle={mosques.find((ms) => ms.id === selected?.mosqueId)?.name || selected?.title}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1.5">
              <div className="flex justify-between">
                <span>Minat Tervalidasi</span>
                <strong className="tabular-nums">
                  {selected.validInterestsCount}/{selected.targetValidInterests} Rumah Tangga
                </strong>
              </div>
              <div className="flex justify-between">
                <span>ISP Terpasang</span>
                <strong>{selected.assignedIspName || 'PT Nusantara Internet'}</strong>
              </div>
              <div className="flex justify-between">
                <span>Status Layanan</span>
                <strong className="text-[#15803D]">{selected.wifiServiceStatus}</strong>
              </div>
            </div>

            {selected.status === 'ACTIVE' ? (
              <div className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/30 text-[#15803D] font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Layanan WiFi gratis 12 bulan sudah aktif.
              </div>
            ) : (
              <form onSubmit={handleActivate} className="space-y-3">
                <div>
                  <label className="block font-bold mb-1">Catatan Pengesahan Audit *</label>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
                >
                  Sahkan &amp; Aktifkan WiFi 12 Bulan
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-2">
              <p className="font-bold text-[#102F60] dark:text-white flex items-center gap-1.5">
                <PauseCircle className="w-4 h-4 text-[#B45309]" />
                Kontrol Jeda / Tutup Kampanye (CMP-010)
              </p>
              <input
                type="text"
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="Alasan wajib untuk menjeda atau menutup kampanye..."
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleStatusChange(selected.status === 'PAUSED' ? 'COLLECTING' : 'PAUSED')}
                  className="min-h-[40px] rounded-xl border border-amber-300 text-[#B45309] font-bold"
                >
                  {selected.status === 'PAUSED' ? 'Lanjutkan Kampanye' : 'Jeda Kampanye'}
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('CANCELLED')}
                  className="min-h-[40px] rounded-xl border border-rose-300 text-[#B91C1C] font-bold"
                >
                  Tutup Permanen
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalCard>

      <ModalCard
        open={selectedAd !== null}
        onClose={() => setSelectedAd(null)}
        title="Moderasi Penempatan Sponsor & Iklan"
        subtitle={selectedAd?.sponsorName || ''}
      >
        {selectedAd && (
          <form onSubmit={handleModerateAd} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
              <p className="font-bold">{selectedAd.title}</p>
              <p className="text-[#5B6474] dark:text-slate-300">
                Label: <strong>{selectedAd.placementLabel}</strong> • Target Wilayah: {selectedAd.targetRegion}
              </p>
              <p className="text-[#15803D] font-bold">
                Kepatuhan Non-PII: Terpenuhi (tanpa profil pribadi warga)
              </p>
            </div>
            <div>
              <label className="block font-bold mb-1">Status Penayangan</label>
              <select
                value={adStatus}
                onChange={(e) => setAdStatus(e.target.value as PlatformAdPlacement['status'])}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Aktif">Aktif</option>
                <option value="Ditinjau">Ditinjau</option>
                <option value="Dijeda">Dijeda</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Alasan Moderasi *</label>
              <textarea
                rows={3}
                value={adReason}
                onChange={(e) => setAdReason(e.target.value)}
                placeholder="Catatan pemeriksaan kepatuhan label sponsor & konten..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
            >
              Simpan Keputusan Moderasi
            </button>
          </form>
        )}
      </ModalCard>

      <ModalCard
        open={selectedInterest !== null}
        onClose={() => setSelectedInterest(null)}
        title="Tindak Lanjut Warga (WiFi Berbayar)"
        subtitle={selectedInterest?.trackingCode || ''}
      >
        {selectedInterest && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1.5">
              <div className="flex justify-between gap-2">
                <span>Nama Warga</span>
                <strong>{selectedInterest.fullName}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>No. WhatsApp</span>
                <strong className="tabular-nums">{selectedInterest.phone}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Paket Berbayar Dipilih</span>
                <strong>{selectedInterest.packagePreference}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Wilayah / Alamat</span>
                <strong className="text-right">
                  {selectedInterest.address}, {selectedInterest.district}
                </strong>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-950 dark:text-amber-200">
              Pemasangan WiFi rumah bersifat berbayar di luar platform sesuai paket pilihan warga untuk mendukung masjid memperoleh Free WiFi 12 bulan.
            </div>
            <button
              type="button"
              onClick={() => {
                showToast(`Catatan tindak lanjut pemasangan WiFi berbayar untuk ${selectedInterest.fullName} dicatat.`);
                setSelectedInterest(null);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold inline-flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              Tandai Sedang Dihubungi (Luar Platform)
            </button>
          </div>
        )}
      </ModalCard>
    </AdminShell>
  );
}
