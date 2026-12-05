'use client';

import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { useApp } from '@/lib/store/AppContext';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function MosqueRegisterPage() {
  const router = useRouter();
  const { registerMosque } = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [name, setName] = useState('');
  const [province, setProvince] = useState('Jawa Barat');
  const [city, setCity] = useState('Kota Bogor');
  const [district, setDistrict] = useState('Bogor Tengah');
  const [village, setVillage] = useState('Babakan');
  const [address, setAddress] = useState('');
  const [mosqueLocation, setMosqueLocation] = useState<LatLngPoint | null>(null);
  const [capacity, setCapacity] = useState(600);
  const [managerName, setManagerName] = useState('');
  const [phone, setPhone] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);

  const handleNextStep2 = () => {
    setStepError(null);
    if (!address.trim()) {
      setStepError('Mohon isi alamat lengkap masjid terlebih dahulu.');
      return;
    }
    if (!mosqueLocation) {
      setStepError('Wajib menentukan titik lokasi masjid pada Google Maps sebelum melanjutkan.');
      return;
    }
    setStep(3);
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim() || !managerName.trim() || !phone.trim() || !mosqueLocation) {
      setStepError('Mohon lengkapi seluruh data wajib termasuk titik lokasi masjid di Google Maps.');
      return;
    }
    registerMosque({
      name: name.trim(),
      province,
      city,
      district,
      village,
      address: address.trim(),
      capacity,
      managerName: managerName.trim(),
      phone: phone.trim(),
      lat: mosqueLocation.lat,
      lng: mosqueLocation.lng,
    });
    router.push('/mosque/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] py-6 sm:py-8 px-4">
      <div className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/mosque/login"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">Daftar Masjid</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Pendaftaran akun &amp; verifikasi masjid peserta program Sejuta Masjid, Sejuta WiFi
            </p>
          </div>
        </div>

        {/* Step Indicator 1 - 2 - 3 */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
          {[
            { num: 1, label: 'Data Masjid' },
            { num: 2, label: 'Alamat & Titik Maps' },
            { num: 3, label: 'Pengurus DKM' },
          ].map((s) => (
            <div key={s.num} className="space-y-1">
              <div
                className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center ${
                  step >= s.num
                    ? 'bg-[#15803D] text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-[#5B6474]'
                }`}
              >
                {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
              </div>
              <p className={step === s.num ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#5B6474]'}>
                {s.label}
              </p>
            </div>
          ))}
        </div>

        {stepError && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{stepError}</span>
          </div>
        )}

        <form onSubmit={handleFinish} className="space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Masjid *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masukkan nama resmi masjid"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Provinsi *</label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
                >
                  <option>Jawa Barat</option>
                  <option>DKI Jakarta</option>
                  <option>Banten</option>
                  <option>Jawa Tengah</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Kabupaten/Kota *</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Masukkan nama kota atau kabupaten"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Kecamatan *</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Masukkan nama kecamatan"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => {
                  setStepError(null);
                  setStep(2);
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                Lanjutkan
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Kelurahan / Desa</label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Masukkan nama kelurahan atau desa"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Alamat Lengkap Masjid *</label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Masukkan alamat lengkap masjid (jalan, nomor bangunan, RT/RW)"
                  className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 py-2 text-sm"
                />
              </div>

              <GoogleMapsLocationPicker
                label="Titik Lokasi Masjid di Google Maps"
                helperText="Wajib menandai koordinat akurat bangunan masjid agar tim platform dan mitra ISP dapat memvalidasi jarak cakupan jaringan warga sekitar."
                value={mosqueLocation}
                defaultCenter={{ lat: -6.5971, lng: 106.806 }}
                onChange={(pt) => {
                  setMosqueLocation(pt);
                  setStepError(null);
                }}
                required
              />

              <div>
                <label className="block text-xs font-bold mb-1">Estimasi Kapasitas Jamaah</label>
                <input
                  type="number"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value) || 100)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm tabular-nums"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleNextStep2}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  Lanjutkan
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Perwakilan / Ketua DKM *</label>
                <input
                  type="text"
                  required
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="Masukkan nama lengkap ketua atau perwakilan DKM"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">No. WhatsApp Pengurus *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Masukkan nomor WhatsApp aktif pengurus"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm"
                />
              </div>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-300 leading-relaxed">
                Setelah pendaftaran dikirim, status masjid adalah <strong>Menunggu Verifikasi</strong>. Kampanye baru dapat diterbitkan ke publik setelah titik lokasi &amp; berkas disetujui oleh tim platform.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] text-white text-sm font-bold"
                >
                  Kirim Pendaftaran Masjid
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
