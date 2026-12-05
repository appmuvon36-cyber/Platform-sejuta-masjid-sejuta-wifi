'use client';

import { AreaCascadeSelect, EMPTY_AREA, type AreaSelection } from '@/components/forms/AreaCascadeSelect';
import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque, useMosqueWorkspace } from '@/components/mosque/MosqueWorkspace';
import { areaLabel, formatDate, mosqueBadgeStatus, MOSQUE_TYPE_LABELS } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useApp } from '@/lib/store/AppContext';
import {
  submitMosqueVerification,
  updateMosque,
  type MosqueProfile,
  type MosqueUpdateRequest,
} from '@sejuta/api-client';
import { MosqueVerificationBadge } from '@sejuta/ui/StatusBadge';
import { AlertCircle, Building2, Calendar, Edit3, ExternalLink, Eye, MapPin, Send, Users, X } from 'lucide-react';
import { useState } from 'react';

const INDONESIA_CENTER: LatLngPoint = { lat: -2.548926, lng: 118.014863 };
const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm';

function areaOf(mosque: MosqueProfile): AreaSelection {
  const area = mosque.address?.area;
  if (!area) return EMPTY_AREA;
  return {
    province_code: area.province_code ?? '',
    city_code: area.city_code ?? '',
    district_code: area.district_code ?? '',
    village_code: area.village_code ?? '',
  };
}

function EditDialog({ mosque, onClose }: { mosque: MosqueProfile; onClose: () => void }) {
  const { reload } = useMosqueWorkspace();
  const { showToast } = useApp();
  const location = mosque.address?.location;
  const [name, setName] = useState(mosque.name);
  const [description, setDescription] = useState(mosque.description ?? '');
  const [mosqueType, setMosqueType] = useState(mosque.mosque_type ?? '');
  const [capacity, setCapacity] = useState(mosque.capacity_estimate ? String(mosque.capacity_estimate) : '');
  const [publicVisibility, setPublicVisibility] = useState(mosque.public_visibility);
  const [area, setArea] = useState<AreaSelection>(areaOf(mosque));
  const [addressLine, setAddressLine] = useState(mosque.address?.address_line ?? '');
  const [postalCode, setPostalCode] = useState(mosque.address?.postal_code ?? '');
  const [pin, setPin] = useState<LatLngPoint | null>(location ? { lat: location.latitude, lng: location.longitude } : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameLocked = mosque.verification_status === 'verified';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!area.village_code || addressLine.trim().length < 5 || !pin) {
      setError('Lengkapi wilayah sampai kelurahan, alamat, dan titik lokasi masjid.');
      return;
    }
    const body: MosqueUpdateRequest = {
      version: mosque.version,
      ...(nameLocked ? {} : { name: name.trim() }),
      description: description.trim() || null,
      mosque_type: (mosqueType || null) as MosqueUpdateRequest['mosque_type'],
      capacity_estimate: capacity ? Number(capacity) : null,
      public_visibility: publicVisibility,
      address: {
        ...area,
        postal_code: postalCode || null,
        address_line: addressLine.trim(),
        latitude: pin.lat.toFixed(6),
        longitude: pin.lng.toFixed(6),
      },
    };
    setBusy(true);
    try {
      await updateMosque(mosque.id, body);
      reload();
      showToast('Profil masjid berhasil diperbarui.');
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <form
        onSubmit={save}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">Ubah Profil Masjid</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl">
            <X className="w-4 h-4" />
          </button>
        </div>
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label htmlFor="edit-name" className="block text-xs font-bold mb-1">
            Nama Masjid
          </label>
          <input id="edit-name" required minLength={3} maxLength={200} value={name} disabled={nameLocked} onChange={(e) => setName(e.target.value)} className={`${INPUT_CLASS} disabled:opacity-60`} />
          {nameLocked && <p className="text-[11px] text-[#5B6474] mt-1">Nama masjid terverifikasi hanya dapat diubah oleh admin platform.</p>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit-type" className="block text-xs font-bold mb-1">
              Tipologi
            </label>
            <select id="edit-type" value={mosqueType} onChange={(e) => setMosqueType(e.target.value)} className={INPUT_CLASS}>
              <option value="">Belum dipilih</option>
              {Object.entries(MOSQUE_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-capacity" className="block text-xs font-bold mb-1">
              Kapasitas Jamaah
            </label>
            <input id="edit-capacity" type="number" min={1} max={1000000} value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))} className={`${INPUT_CLASS} tabular-nums`} />
          </div>
        </div>
        <div>
          <label htmlFor="edit-desc" className="block text-xs font-bold mb-1">
            Deskripsi
          </label>
          <textarea id="edit-desc" rows={3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm" />
        </div>
        <AreaCascadeSelect value={area} onChange={(next) => setArea(next)} required idPrefix="edit" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="edit-address" className="block text-xs font-bold mb-1">
              Alamat Lengkap
            </label>
            <input id="edit-address" required minLength={5} maxLength={300} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="edit-postal" className="block text-xs font-bold mb-1">
              Kode Pos
            </label>
            <input id="edit-postal" inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={postalCode} onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))} className={`${INPUT_CLASS} tabular-nums`} />
          </div>
        </div>
        <GoogleMapsLocationPicker
          label="Titik Lokasi Masjid"
          helperText="Geser pin atau ketuk peta untuk memperbaiki koordinat masjid."
          value={pin}
          defaultCenter={pin ?? INDONESIA_CENTER}
          onChange={setPin}
          required
        />
        <label className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input type="checkbox" checked={publicVisibility} onChange={(e) => setPublicVisibility(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#15803D]" />
          <span>Tampilkan masjid di direktori publik setelah terverifikasi.</span>
        </label>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button type="button" onClick={onClose} className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold">
            Batal
          </button>
          <button type="submit" disabled={busy} className="min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold">
            {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ProfileBody({ mosque }: { mosque: MosqueProfile }) {
  const { reload } = useMosqueWorkspace();
  const { showToast } = useApp();
  const [tab, setTab] = useState<'informasi' | 'lokasi'>('informasi');
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = mosque.can_manage && ['draft', 'rejected'].includes(mosque.verification_status);
  const location = mosque.address?.location;

  const submitVerification = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await submitMosqueVerification(mosque.id);
      reload();
      showToast('Pengajuan verifikasi masjid terkirim.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
        <div className="h-24 sm:h-28 bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E]" />
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white break-words">{mosque.name}</h1>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                {(mosque.mosque_type && MOSQUE_TYPE_LABELS[mosque.mosque_type]) || 'Tipologi belum dipilih'}
              </p>
            </div>
            <MosqueVerificationBadge status={mosqueBadgeStatus(mosque.verification_status)} />
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
            {(
              [
                { key: 'informasi', label: 'Informasi' },
                { key: 'lokasi', label: 'Lokasi' },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`min-h-[40px] rounded-lg text-xs font-bold ${tab === t.key ? 'bg-[#102F60] text-white' : 'text-[#5B6474] dark:text-slate-300'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'informasi' && (
            <div className="space-y-3 text-xs sm:text-sm">
              {[
                { icon: Building2, label: 'Organisasi Pengelola', value: `${mosque.organization_status === 'approved' ? 'Disetujui' : 'Menunggu persetujuan'}` },
                { icon: Users, label: 'Kapasitas Jamaah', value: mosque.capacity_estimate ? `± ${mosque.capacity_estimate.toLocaleString('id-ID')} orang` : '-' },
                { icon: Calendar, label: 'Diajukan / Terverifikasi', value: `${formatDate(mosque.submitted_at)} / ${formatDate(mosque.verified_at)}` },
                { icon: Eye, label: 'Tampil di Direktori Publik', value: mosque.public_visibility ? 'Ya' : 'Tidak' },
                { icon: MapPin, label: 'Wilayah Program', value: mosque.region?.name ?? 'Belum ditetapkan admin' },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-2.5">
                  <Icon className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{label}</p>
                    <p className="font-bold break-words">{value}</p>
                  </div>
                </div>
              ))}
              {mosque.description && <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed whitespace-pre-line">{mosque.description}</p>}
            </div>
          )}

          {tab === 'lokasi' && (
            <div className="space-y-2 text-xs sm:text-sm">
              {mosque.address ? (
                <>
                  <p className="font-bold">{mosque.address.address_line}</p>
                  <p className="text-[#5B6474] dark:text-slate-300">
                    {areaLabel(mosque.address.area, 'village')}
                    {mosque.address.postal_code ? ` ${mosque.address.postal_code}` : ''}
                  </p>
                  {location && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1769C2] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka titik masjid di Google Maps
                    </a>
                  )}
                </>
              ) : (
                <p className="text-[#5B6474]">Alamat masjid belum diisi.</p>
              )}
            </div>
          )}

          {mosque.can_manage && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-4 h-4" />
                Ubah Profil
              </button>
              {canSubmit && (
                <button
                  type="button"
                  onClick={() => void submitVerification()}
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Mengirim...' : 'Ajukan Verifikasi'}
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      {editOpen && <EditDialog mosque={mosque} onClose={() => setEditOpen(false)} />}
    </div>
  );
}

export default function MosqueProfilePage() {
  return (
    <MosqueShell title="Profil Masjid" showBack>
      <WithMosque>{(mosque) => <ProfileBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
