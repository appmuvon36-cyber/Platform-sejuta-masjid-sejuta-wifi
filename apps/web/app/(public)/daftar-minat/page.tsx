'use client';

import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { AlertCircle, Info, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function DaftarMinatFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedMosqueId = searchParams.get('mosque') || '';
  const { mosques, campaigns, submitInterest } = useApp();

  const initialMosque = mosques.find((m) => m.id === preselectedMosqueId) || mosques[0];

  const [mosqueId, setMosqueId] = useState(initialMosque.id);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState(initialMosque.province);
  const [city, setCity] = useState(initialMosque.city);
  const [district, setDistrict] = useState(initialMosque.district);
  const [village, setVillage] = useState(initialMosque.village);
  const [address, setAddress] = useState('');
  const [homeLocation, setHomeLocation] = useState<LatLngPoint | null>(null);
  const [householdSize, setHouseholdSize] = useState(4);
  const [packagePreference, setPackagePreference] = useState('Rumah Hemat 20 Mbps');
  const [ispPreference, setIspPreference] = useState('Rekomendasi Platform (Sesuai Coverage)');
  const [notes, setNotes] = useState('');

  const [privacyNoticeAccepted, setPrivacyNoticeAccepted] = useState(false);
  const [ispDisclosureConsent, setIspDisclosureConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedMosque = mosques.find((m) => m.id === mosqueId) || mosques[0];
  const selectedCampaign = campaigns.find((c) => c.mosqueId === selectedMosque.id) || campaigns[0];

  const handleMosqueChange = (id: string) => {
    setMosqueId(id);
    const m = mosques.find((item) => item.id === id);
    if (m) {
      setProvince(m.province);
      setCity(m.city);
      setDistrict(m.district);
      setVillage(m.village);
      setHomeLocation(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setErrorMsg('Mohon lengkapi nama lengkap, nomor WhatsApp aktif, dan alamat lengkap pemasangan.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Masukkan nomor WhatsApp aktif yang valid (minimal 9 digit angka).');
      return;
    }
    if (!homeLocation) {
      setErrorMsg(
        'Wajib menentukan titik lokasi rumah pada Google Maps agar mitra ISP dapat memvalidasi cakupan jaringan secara akurat.'
      );
      return;
    }
    if (!privacyNoticeAccepted || !ispDisclosureConsent) {
      setErrorMsg('Anda wajib menyetujui Pemberitahuan Privasi dan izin penyampaian data kepada ISP mitra terpilih.');
      return;
    }

    const res = submitInterest({
      mosqueId: selectedMosque.id,
      campaignId: selectedCampaign.id,
      fullName: fullName.trim(),
      phone: phone.trim(),
      phoneVerified: true,
      province,
      city,
      district,
      village,
      address: address.trim(),
      lat: homeLocation.lat,
      lng: homeLocation.lng,
      householdSize,
      packagePreference,
      ispPreference,
      notes: notes.trim(),
      privacyNoticeAccepted,
      ispDisclosureConsent,
      marketingConsent,
    });

    if (res.duplicate) {
      setErrorMsg(
        `Nomor WhatsApp ini sudah terdaftar pada kampanye ${selectedMosque.name} (Kode: ${res.interest.trackingCode}). Satu rumah tangga hanya dihitung satu kali per kampanye.`
      );
      return;
    }

    router.push(`/konfirmasi?code=${encodeURIComponent(res.interest.trackingCode)}`);
  };

  return (
    <PublicShell title="Daftar Minat Internet Rumah" showBack>
      <div className="max-w-2xl mx-auto space-y-5 min-w-0">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Daftar Minat Internet Rumah
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Sampaikan minat berlangganan internet rumah berbayar di sekitar masjid pilihan Anda. Tidak ada transaksi di platform web ini—setelah mendaftar, Anda akan dihubungi tim Super Admin untuk proses pemasangan WiFi berbayar di luar platform guna mendukung masjid menerima Free WiFi.
          </p>
        </div>

        {/* Informasi skema gotong royong */}
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Skema Gotong Royong (Tanpa Transaksi di Platform Web):</strong> Kami hanya mengumpulkan data minimum formulir keminatan (tanpa KTP/KK). Layanan internet rumah untuk warga bersifat <strong>berbayar sesuai paket langganan yang dipilih</strong>; setelah formulir dikirim, tim Super Admin akan menghubungi Anda untuk proses pemasangan WiFi berbayar di luar platform agar masjid memperoleh Free WiFi.
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-6 space-y-4 shadow-xs min-w-0"
        >
          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="min-w-0">
            <label htmlFor="mosque-select" className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Masjid Pilihan *
            </label>
            <select
              id="mosque-select"
              value={mosqueId}
              onChange={(e) => handleMosqueChange(e.target.value)}
              className="w-full max-w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm font-semibold truncate"
            >
              {mosques.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.district}, {m.city}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="full-name" className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Nama Lengkap Pemohon *
            </label>
            <input
              id="full-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Masukkan nama lengkap sesuai identitas"
              className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="phone-input" className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              No. WhatsApp Aktif *
            </label>
            <input
              id="phone-input"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Masukkan nomor WhatsApp aktif Anda"
              className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
            />
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">
              Digunakan untuk informasi penawaran resmi ISP dan pelacakan status pendaftaran Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <div className="min-w-0">
              <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                Provinsi &amp; Kota/Kab
              </label>
              <input
                type="text"
                value={`${city}, ${province}`}
                readOnly
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-slate-100 dark:bg-slate-800 px-3.5 text-xs text-[#5B6474] dark:text-slate-300"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                Kecamatan &amp; Kelurahan
              </label>
              <input
                type="text"
                value={`${village}, Kec. ${district}`}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="Masukkan kelurahan atau kecamatan lokasi"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-xs"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="address-input" className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Alamat Pemasangan (Untuk Cek Cakupan ISP) *
            </label>
            <textarea
              id="address-input"
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Masukkan alamat lengkap lokasi pemasangan (nama jalan, nomor rumah, RT/RW)"
              className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Mandatory Google Maps Exact House Coordinate Pin */}
          <div className="pt-1">
            <GoogleMapsLocationPicker
              label="Titik Lokasi Rumah di Google Maps"
              helperText="Wajib ketuk peta, geser pin, atau gunakan GPS saat ini untuk menandai titik akurat rumah yang ingin dipasang internet."
              value={homeLocation}
              defaultCenter={{ lat: selectedMosque.lat, lng: selectedMosque.lng }}
              referencePoint={{ lat: selectedMosque.lat, lng: selectedMosque.lng }}
              referenceLabel={selectedMosque.name}
              onChange={setHomeLocation}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
            <div className="min-w-0">
              <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                Jumlah Penghuni
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={householdSize}
                onChange={(e) => setHouseholdSize(Number(e.target.value) || 1)}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm tabular-nums"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                Preferensi Kecepatan
              </label>
              <select
                value={packagePreference}
                onChange={(e) => setPackagePreference(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs font-semibold"
              >
                <option>Rumah Hemat 20 Mbps</option>
                <option>Keluarga Lancar 30 Mbps</option>
                <option>Produktivitas 50 Mbps</option>
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
                Preferensi ISP
              </label>
              <select
                value={ispPreference}
                onChange={(e) => setIspPreference(e.target.value)}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs font-semibold"
              >
                <option>Rekomendasi Platform (Sesuai Coverage)</option>
                <option>Nusantara FiberNet</option>
                <option>Jabar Connect Fiber</option>
              </select>
            </div>
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Masukkan patokan lokasi rumah atau catatan tambahan (opsional)"
              className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
            <label className="flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={privacyNoticeAccepted}
                onChange={(e) => setPrivacyNoticeAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#15803D] shrink-0"
              />
              <span>
                <strong>(Wajib)</strong> Saya telah membaca Pemberitahuan Privasi Program Sejuta Masjid, Sejuta WiFi serta memahami bahwa di platform ini tidak ada transaksi pembayaran dan saya bersedia dihubungi oleh Super Admin untuk proses pemasangan internet rumah berbayar di luar platform sesuai paket pilihan.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={ispDisclosureConsent}
                onChange={(e) => setIspDisclosureConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#15803D] shrink-0"
              />
              <span>
                <strong>(Wajib)</strong> Saya menyetujui penyampaian data kontak, alamat, dan titik koordinat lokasi secara terbatas kepada ISP mitra yang ditunjuk platform untuk pengecekan jaringan dan penawaran paket.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#5B6474] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#1769C2] shrink-0"
              />
              <span>
                (Opsional) Saya bersedia menerima informasi edukasi dan pembaruan program komunitas Sejuta Masjid, Sejuta WiFi.
              </span>
            </label>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-extrabold shadow-sm transition"
          >
            Kirim Minat
          </button>

          <p className="text-[11px] text-center text-[#5B6474] dark:text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            Data Anda aman, terenkripsi, dan tidak ditampilkan ke publik ataupun pengurus masjid.
          </p>
        </form>
      </div>
    </PublicShell>
  );
}

export default function DaftarMinatPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat formulir minat...</div>}>
      <DaftarMinatFormContent />
    </Suspense>
  );
}
