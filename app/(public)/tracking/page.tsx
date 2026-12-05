'use client';

import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { ConfirmDialog } from '@/packages/ui/ConfirmDialog';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { Check, CheckCircle2, Edit3, Info, MapPin, Search, ShieldCheck, Trash2, Wifi, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function TrackingContent() {
  const params = useSearchParams();
  const initialCode = params.get('code') || 'SMW-2026-8841';
  const { interests, mosques, campaigns, updateInterestData, respondToIspOffer, withdrawInterest } =
    useApp();

  const [lookup, setLookup] = useState(initialCode);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [editAddress, setEditAddress] = useState('');
  const [editPackage, setEditPackage] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editPoint, setEditPoint] = useState<LatLngPoint | null>(null);
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);

  const matched =
    interests.find((i) => i.id === selectedId) ||
    interests.find(
      (i) =>
        i.trackingCode.toLowerCase() === lookup.trim().toLowerCase() ||
        i.phone.replace(/\D/g, '') === lookup.replace(/\D/g, '')
    ) ||
    interests[0];

  const mosque = mosques.find((m) => m.id === matched?.mosqueId) || mosques[0];
  const campaign = campaigns.find((c) => c.id === matched?.campaignId) || campaigns[0];
  const assignedIsp = campaign.assignedIspName || 'Nusantara FiberNet (ISP Mitra Resmi)';

  const offerPrice =
    matched.packagePreference.includes('50')
      ? 'Rp 349.000 / bulan'
      : matched.packagePreference.includes('30')
      ? 'Rp 249.000 / bulan'
      : 'Rp 185.000 / bulan';

  const timelineSteps = [
    { label: 'Minat Diterima', detail: new Date(matched.createdAt).toLocaleDateString('id-ID'), done: true },
    {
      label: 'Kontak WhatsApp & Titik Lokasi Rumah',
      detail: matched.lat && matched.lng
        ? `No. WhatsApp tercatat • Titik Google Maps: ${matched.lat.toFixed(5)}, ${matched.lng.toFixed(5)}`
        : 'Nomor WhatsApp aktif & alamat tercatat',
      done: Boolean(matched.phone),
    },
    {
      label: 'Menunggu Target 25 Minat Masjid',
      detail: `${campaign.validInterestsCount} dari ${campaign.targetValidInterests} minat valid`,
      done: campaign.validInterestsCount >= campaign.targetValidInterests,
    },
    {
      label: 'Penugasan ISP Mitra Resmi',
      detail: campaign.assignedIspName || 'Menunggu validasi platform',
      done: Boolean(campaign.assignedIspName),
    },
    {
      label: 'Pemasangan & Penawaran Paket',
      detail:
        matched.ispOfferStatus === 'ACCEPTED'
          ? 'Penawaran paket disetujui pemohon'
          : matched.ispOfferStatus === 'DECLINED'
          ? 'Penawaran ditolak oleh pemohon'
          : 'Tersedia rincian penawaran resmi ISP',
      done:
        matched.status === 'PENJADWALAN_INSTALASI' ||
        matched.status === 'AKTIF' ||
        matched.ispOfferStatus === 'ACCEPTED',
    },
    {
      label: 'Aktivasi Layanan',
      detail: matched.status === 'AKTIF' ? 'Aktif' : 'Belum aktif',
      done: matched.status === 'AKTIF',
    },
  ];

  const handleOpenEdit = () => {
    setEditAddress(matched.address);
    setEditPackage(matched.packagePreference);
    setEditNotes(matched.notes);
    setEditPoint(
      matched.lat && matched.lng
        ? { lat: matched.lat, lng: matched.lng }
        : { lat: mosque.lat, lng: mosque.lng }
    );
    setEditOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateInterestData(matched.id, {
      address: editAddress,
      packagePreference: editPackage,
      notes: editNotes,
      lat: editPoint?.lat,
      lng: editPoint?.lng,
    });
    setEditOpen(false);
  };

  return (
    <PublicShell title="Status Pendaftaran" showBack>
      <div className="max-w-2xl mx-auto space-y-5 min-w-0">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Tracking Status Minat
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Pantau perkembangan minat berlangganan internet rumah berbayar Anda, tinjau rincian paket ISP resmi, atau tarik persetujuan privasi kapan saja.
          </p>
        </div>

        {/* Lookup Bar */}
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookup}
              onChange={(e) => {
                setLookup(e.target.value);
                setSelectedId(null);
              }}
              placeholder="Masukkan kode tracking atau nomor WhatsApp"
              className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
            />
          </div>
          <select
            value={matched.id}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Pilih data pendaftaran"
            className="w-full sm:w-auto sm:max-w-[240px] min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs font-semibold truncate"
          >
            {interests.map((item) => (
              <option key={item.id} value={item.id}>
                {item.trackingCode} — {item.fullName}
              </option>
            ))}
          </select>
        </div>

        {/* Status Card */}
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-3">
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold text-[#1769C2]">{matched.trackingCode}</p>
              <h2 className="text-base font-extrabold text-[#102F60] dark:text-white break-words">{mosque.name}</h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Pemohon: {matched.fullName} • {matched.packagePreference}
              </p>
              {matched.lat && matched.lng && (
                <p className="text-[11px] font-mono text-[#15803D] dark:text-emerald-400 mt-1 inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  Titik Lokasi: {matched.lat.toFixed(5)}, {matched.lng.toFixed(5)}
                </p>
              )}
            </div>
            <InterestStatusBadge status={matched.status} />
          </div>

          <div className="space-y-3">
            {timelineSteps.map((step) => (
              <div key={step.label} className="flex items-start gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    matched.status === 'DITARIK_PEMOHON'
                      ? 'bg-slate-200 text-slate-500'
                      : step.done
                      ? 'bg-[#15803D] text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474] dark:text-slate-300'
                  }`}
                >
                  {step.done && matched.status !== 'DITARIK_PEMOHON' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-current" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#172033] dark:text-white">{step.label}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Penawaran Paket Resmi ISP */}
          {matched.status !== 'DITARIK_PEMOHON' && (
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setOfferOpen(true)}
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 px-4"
              >
                <Wifi className="w-4 h-4 text-[#56B8E8] shrink-0" />
                <span>
                  {matched.ispOfferStatus === 'ACCEPTED'
                    ? 'Lihat Rincian Penawaran Paket ISP (Disetujui)'
                    : matched.ispOfferStatus === 'DECLINED'
                    ? 'Penawaran Paket ISP (Ditolak)'
                    : 'Lihat Penawaran Paket Resmi ISP'}
                </span>
              </button>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-1.5 px-3"
                >
                  <Edit3 className="w-4 h-4 shrink-0" />
                  Perbaiki Alamat &amp; Titik Peta
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWithdrawOpen(true)}
                  className="flex-1 min-h-[44px] rounded-xl border border-red-200 dark:border-red-800 text-xs font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-1.5 px-3"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  Tarik Minat &amp; Cabut Izin
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Kami akan mengirimkan notifikasi setiap ada perkembangan verifikasi ISP atau jadwal penawaran resmi.
            </span>
          </div>
        </section>
      </div>

      {/* Modal Card: Penawaran Paket Resmi ISP */}
      {offerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">
                Penawaran Paket Resmi ISP
              </h3>
              <button
                type="button"
                onClick={() => setOfferOpen(false)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Penyedia (ISP Berizin)</span>
                <span className="font-bold text-[#102F60] dark:text-white text-right">{assignedIsp}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Paket Pilihan</span>
                <span className="font-bold text-[#172033] dark:text-white text-right">{matched.packagePreference}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Biaya Langganan</span>
                <span className="font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">{offerPrice}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Biaya Instalasi &amp; Pembayaran</span>
                <span className="font-bold text-[#172033] dark:text-white text-right">Sesuai Paket ISP (Di Luar Platform)</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5B6474] dark:text-slate-400">Status Persetujuan Anda</span>
                <span className="font-bold text-[#1769C2]">
                  {matched.ispOfferStatus === 'ACCEPTED'
                    ? 'Disetujui Pemohon'
                    : matched.ispOfferStatus === 'DECLINED'
                    ? 'Ditolak Pemohon'
                    : 'Menunggu Keputusan Anda'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3 flex items-start gap-2 text-xs text-[#172033] dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
              <span>
                Seluruh transaksi langganan dan pemasangan WiFi rumah berbayar diproses di luar platform ini setelah Anda dihubungi tim Super Admin dan mitra ISP resmi sesuai paket pilihan Anda.
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  respondToIspOffer(matched.id, 'DECLINED');
                  setOfferOpen(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-red-200 dark:border-red-800 text-xs font-bold text-[#B91C1C] dark:text-red-300"
              >
                Tolak Penawaran
              </button>
              <button
                type="button"
                onClick={() => {
                  respondToIspOffer(matched.id, 'ACCEPTED');
                  setOfferOpen(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Terima Penawaran ISP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal with Google Maps Pin */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">Perbarui Data &amp; Titik Lokasi</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Alamat Pemasangan</label>
              <textarea
                rows={2}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Masukkan alamat lengkap lokasi pemasangan"
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>

            <GoogleMapsLocationPicker
              label="Perbarui Titik Lokasi Rumah di Google Maps"
              value={editPoint}
              defaultCenter={{ lat: mosque.lat, lng: mosque.lng }}
              referencePoint={{ lat: mosque.lat, lng: mosque.lng }}
              referenceLabel={mosque.name}
              onChange={setEditPoint}
              required
            />

            <div>
              <label className="block text-xs font-bold mb-1">Preferensi Paket</label>
              <select
                value={editPackage}
                onChange={(e) => setEditPackage(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option>Rumah Hemat 20 Mbps</option>
                <option>Keluarga Lancar 30 Mbps</option>
                <option>Produktivitas 50 Mbps</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Catatan</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Masukkan catatan tambahan untuk petugas survei"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan Perubahan
            </button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmWithdrawOpen}
        title="Tarik Minat & Cabut Persetujuan"
        description="Apakah Anda yakin ingin menarik pendaftaran minat Anda? Status akan berubah menjadi Ditarik Pemohon, persetujuan akses ISP dicabut, dan hitungan kampanye masjid akan diperbarui."
        confirmLabel="Ya, Tarik Minat Saya"
        destructive
        onConfirm={() => {
          withdrawInterest(matched.id);
          setConfirmWithdrawOpen(false);
        }}
        onCancel={() => setConfirmWithdrawOpen(false)}
      />
    </PublicShell>
  );
}

export default function TrackingPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat tracking status...</div>}>
      <TrackingContent />
    </Suspense>
  );
}
