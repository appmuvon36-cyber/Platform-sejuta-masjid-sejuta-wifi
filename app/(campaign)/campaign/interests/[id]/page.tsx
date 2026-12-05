'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import type { InterestStatus } from '@/packages/schemas';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import {
  Calendar,
  FileText,
  Globe,
  MapPin,
  MessageSquarePlus,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { use, useState } from 'react';

export default function CampaignInterestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { interests, mosques, updateInterestStatusByCampaignAdmin } = useApp();

  const interest = interests.find((i) => i.id === id) || interests[0];
  const mosque = mosques.find((m) => m.id === interest?.mosqueId);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<InterestStatus>(interest?.status || 'TERVERIFIKASI');
  const [adminNote, setAdminNote] = useState('');

  if (!interest) {
    return (
      <CampaignShell title="Detail Minat" showBack backHref="/campaign/interests">
        <div className="rounded-2xl bg-white dark:bg-[#142646] p-6 text-center text-sm">
          Data minat tidak ditemukan.
        </div>
      </CampaignShell>
    );
  }

  const handleStatusSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateInterestStatusByCampaignAdmin(interest.id, nextStatus, adminNote.trim() || undefined);
    setAdminNote('');
    setStatusModalOpen(false);
  };

  const handleNoteSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminNote.trim()) return;
    updateInterestStatusByCampaignAdmin(interest.id, interest.status, adminNote.trim());
    setAdminNote('');
    setNoteModalOpen(false);
  };

  return (
    <CampaignShell title="Detail Minat" showBack backHref="/campaign/interests">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Header Card (Screen 10) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white truncate">
                {interest.fullName}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <InterestStatusBadge status={interest.status} />
                <span className="text-xs font-mono text-[#5B6474] dark:text-slate-400">
                  {interest.trackingCode}
                </span>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-sm">
            <div className="py-3 flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">No. WhatsApp</p>
                <p className="font-bold text-[#102F60] dark:text-white tabular-nums">{interest.phone}</p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Alamat Rumah</p>
                <p className="font-bold text-[#102F60] dark:text-white">
                  {interest.address}, Kec. {interest.district}, {interest.city}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <FileText className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Keterangan &amp; Preferensi Paket</p>
                <p className="font-semibold text-[#172033] dark:text-slate-200">
                  {interest.notes || 'Bersedia berlangganan setelah aktivasi program.'} • {interest.packagePreference}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <Globe className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Sumber &amp; Masjid Terkait</p>
                <p className="font-bold text-[#102F60] dark:text-white">
                  {interest.source || 'Formulir Online'} • {mosque?.name || 'Masjid Terdaftar'}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#5B6474] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Tanggal Daftar</p>
                <p className="font-bold text-[#102F60] dark:text-white tabular-nums">
                  {interest.createdAt.slice(0, 16).replace('T', ', ')}
                </p>
              </div>
            </div>

            <div className="py-3 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">Persetujuan Privasi &amp; Penerusan ISP</p>
                <p className="font-semibold text-xs text-[#15803D] dark:text-emerald-400">
                  {interest.ispDisclosureConsent
                    ? `Disetujui (${interest.consentVersion})`
                    : 'Ditarik / Belum disetujui'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setNextStatus(interest.status);
                setStatusModalOpen(true);
              }}
              className="min-h-[46px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
            >
              Ubah Status
            </button>
            <button
              type="button"
              onClick={() => setNoteModalOpen(true)}
              className="min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#15803D]" />
              Catatan
            </button>
          </div>
        </section>
      </div>

      {/* Modal Ubah Status */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Ubah Status Pemohon</h2>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleStatusSave} className="space-y-3">
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as InterestStatus)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              >
                <option value="MINAT_DITERIMA">Menunggu Verifikasi</option>
                <option value="VERIFIKASI_DATA">Proses Verifikasi</option>
                <option value="TERVERIFIKASI">Terverifikasi</option>
                <option value="PENUGASAN_ISP">Penugasan ISP</option>
                <option value="PENJADWALAN_INSTALASI">Jadwal Instalasi</option>
                <option value="AKTIF">Layanan Aktif</option>
                <option value="DITOLAK">Tidak Memenuhi Syarat</option>
              </select>
              <textarea
                rows={2}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Catatan verifikasi (opsional)..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold"
              >
                Simpan Status
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Catatan */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#102F60] dark:text-white">Tambah Catatan Koordinator</h2>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleNoteSave} className="space-y-3">
              <textarea
                rows={3}
                required
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Tulis hasil konfirmasi WhatsApp atau catatan survei..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
              >
                Simpan Catatan
              </button>
            </form>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
