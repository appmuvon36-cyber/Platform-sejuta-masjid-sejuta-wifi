'use client';

import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { MosqueVerificationBadge } from '@/packages/ui/StatusBadge';
import { Building2, Calendar, Camera, Edit3, ExternalLink, Mail, MapPin, Phone, Users, X } from 'lucide-react';
import { useState } from 'react';

const PHOTO_PRESETS = [
  { label: 'Foto Utama Masjid', url: '/images/mosque_al_ikhlas.jpg' },
  { label: 'Masjid Agung & Pelataran', url: '/images/mosque_agung_bogor.jpg' },
  { label: 'Kubah & Menara Masjid', url: '/images/hero_mosque_bogor.jpg' },
  { label: 'Kegiatan Jamaah Masjid', url: '/images/community_mosque_study.jpg' },
];

export default function MosqueProfilePage() {
  const { mosques, mosqueSession, updateMosqueProfile } = useApp();
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];

  const [tab, setTab] = useState<'informasi' | 'lokasi' | 'kontak'>('informasi');
  const [editOpen, setEditOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const [editName, setEditName] = useState(mosque.name);
  const [editCapacity, setEditCapacity] = useState(mosque.capacity);
  const [editDesc, setEditDesc] = useState(mosque.description);
  const [editAddress, setEditAddress] = useState(mosque.address);
  const [editDistrict, setEditDistrict] = useState(mosque.district);
  const [editCity, setEditCity] = useState(mosque.city);
  const [editProvince, setEditProvince] = useState(mosque.province);
  const [editPhone, setEditPhone] = useState(mosque.phone);
  const [editEmail, setEditEmail] = useState(mosque.email);
  const [editPoint, setEditPoint] = useState<LatLngPoint | null>({ lat: mosque.lat, lng: mosque.lng });

  const openEditModal = () => {
    setEditName(mosque.name);
    setEditCapacity(mosque.capacity);
    setEditDesc(mosque.description);
    setEditAddress(mosque.address);
    setEditDistrict(mosque.district);
    setEditCity(mosque.city);
    setEditProvince(mosque.province);
    setEditPhone(mosque.phone);
    setEditEmail(mosque.email);
    setEditPoint({ lat: mosque.lat, lng: mosque.lng });
    setEditOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMosqueProfile(mosque.id, {
      name: editName.trim() || mosque.name,
      capacity: editCapacity,
      description: editDesc,
      address: editAddress.trim() || mosque.address,
      district: editDistrict.trim() || mosque.district,
      city: editCity.trim() || mosque.city,
      province: editProvince.trim() || mosque.province,
      phone: editPhone.trim() || mosque.phone,
      email: editEmail.trim() || mosque.email,
      lat: editPoint?.lat ?? mosque.lat,
      lng: editPoint?.lng ?? mosque.lng,
    });
    setEditOpen(false);
  };

  return (
    <MosqueShell title="Profil Masjid" showBack>
      <div className="space-y-5 max-w-3xl">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="relative">
            <img
              src={mosque.imageUrl}
              alt={mosque.name}
              referrerPolicy="no-referrer"
              className="w-full h-48 sm:h-56 object-cover"
            />
            <button
              type="button"
              onClick={() => setPhotoModalOpen(true)}
              aria-label="Ganti foto masjid"
              className="absolute bottom-3 right-3 min-h-[44px] px-3 rounded-xl bg-white/95 text-[#102F60] shadow-md text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4 text-[#15803D]" />
              Ganti Foto
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white break-words">
                  {mosque.name}
                </h1>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">{mosque.type}</p>
              </div>
              <MosqueVerificationBadge status={mosque.verificationStatus} />
            </div>

            <div className="grid grid-cols-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
              {[
                { key: 'informasi', label: 'Informasi' },
                { key: 'lokasi', label: 'Lokasi' },
                { key: 'kontak', label: 'Kontak' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key as typeof tab)}
                  className={`min-h-[40px] rounded-lg text-xs font-bold ${
                    tab === t.key ? 'bg-[#102F60] text-white' : 'text-[#5B6474] dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'informasi' && (
              <div className="space-y-3 text-xs sm:text-sm">
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Nama &amp; Pengelola</p>
                    <p className="font-bold break-words">
                      {mosque.name} — {mosque.managerName}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#1769C2] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Tahun Berdiri</p>
                    <p className="font-bold tabular-nums">{mosque.establishedYear}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Kapasitas Jamaah</p>
                    <p className="font-bold tabular-nums">± {mosque.capacity.toLocaleString('id-ID')} orang</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mb-1">Deskripsi</p>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#5B6474] dark:text-slate-300">
                    {mosque.description}
                  </p>
                </div>
              </div>
            )}

            {tab === 'lokasi' && (
              <div className="space-y-3 text-xs sm:text-sm">
                <p className="flex items-start gap-2 font-semibold">
                  <MapPin className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                  <span>
                    {mosque.address}, Kel. {mosque.village}, Kec. {mosque.district}, {mosque.city}, {mosque.province}
                  </span>
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3">
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 font-mono">
                    Koordinat Maps: {mosque.lat.toFixed(5)}, {mosque.lng.toFixed(5)}
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${mosque.lat},${mosque.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-[#1769C2] inline-flex items-center gap-1 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka di Google Maps
                  </a>
                </div>
              </div>
            )}

            {tab === 'kontak' && (
              <div className="space-y-2.5 text-xs sm:text-sm">
                <p className="flex items-center gap-2 font-semibold">
                  <Phone className="w-4 h-4 text-[#15803D] shrink-0" /> {mosque.phone}
                </p>
                <p className="flex items-center gap-2 font-semibold break-all">
                  <Mail className="w-4 h-4 text-[#1769C2] shrink-0" /> {mosque.email}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={openEditModal}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Edit3 className="w-4 h-4" />
              Edit Profil &amp; Titik Peta Masjid
            </button>
          </div>
        </section>
      </div>

      {/* Modal Card: Ganti Foto Masjid */}
      {photoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Pilih Foto Sampul Masjid</h2>
              <button
                type="button"
                onClick={() => setPhotoModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {PHOTO_PRESETS.map((p) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => {
                    updateMosqueProfile(mosque.id, { imageUrl: p.url });
                    setPhotoModalOpen(false);
                  }}
                  className={`rounded-xl overflow-hidden border text-left transition ${
                    mosque.imageUrl === p.url
                      ? 'border-[#15803D] ring-2 ring-[#15803D]'
                      : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                  }`}
                >
                  <img src={p.url} alt={p.label} referrerPolicy="no-referrer" className="w-full h-24 object-cover" />
                  <p className="p-2 text-[11px] font-bold truncate">{p.label}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Card: Edit Profil Masjid + Google Maps Pin */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Edit Profil Masjid</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Masjid</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Masukkan nama resmi masjid"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">Kapasitas Jamaah</label>
                <input
                  type="number"
                  value={editCapacity}
                  onChange={(e) => setEditCapacity(Number(e.target.value) || 100)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">No. Telepon / WhatsApp DKM</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Masukkan nomor telepon atau WhatsApp DKM"
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Email Resmi DKM</label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="Masukkan alamat email resmi DKM"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Alamat Jalan</label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="Masukkan alamat lengkap masjid"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">Kecamatan</label>
                <input
                  type="text"
                  value={editDistrict}
                  onChange={(e) => setEditDistrict(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Kota/Kab</label>
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Provinsi</label>
                <input
                  type="text"
                  value={editProvince}
                  onChange={(e) => setEditProvince(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs"
                />
              </div>
            </div>

            <GoogleMapsLocationPicker
              label="Titik Koordinat Masjid di Google Maps"
              helperText="Geser pin atau ketuk peta untuk memperbarui lokasi akurat masjid."
              value={editPoint}
              defaultCenter={{ lat: mosque.lat, lng: mosque.lng }}
              onChange={setEditPoint}
              required
            />

            <div>
              <label className="block text-xs font-bold mb-1">Deskripsi</label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Masukkan deskripsi singkat profil dan kegiatan masjid"
                className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan Perubahan
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
