'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import type { InterestStatus } from '@/packages/schemas';
import { InterestStatusBadge } from '@/packages/ui/StatusBadge';
import { FileText, MapPin, Phone, ShieldCheck, User, Users, X } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';

function maskName(name: string): string {
  return name
    .split(' ')
    .map((p) => (p.length <= 2 ? p : `${p.slice(0, 2)}${'*'.repeat(p.length - 2)}`))
    .join(' ');
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return '***';
  return `+62 ${digits.slice(1, 4)}-****-${digits.slice(-4)}`;
}

function maskAddress(addr: string): string {
  return addr.replace(/\d+/g, '***');
}

export default function MosqueInterestDetailPage() {
  const params = useParams<{ id: string }>();
  const { interests, updateInterestStatusByMosque } = useApp();
  const item = interests.find((i) => i.id === params.id) || interests[0];

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState<InterestStatus>(item.status);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateInterestStatusByMosque(item.id, nextStatus);
    setStatusModalOpen(false);
  };

  return (
    <MosqueShell title="Detail Minat" showBack backHref="/mosque/interests">
      <div className="max-w-2xl space-y-4">
        <div className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>
            Identitas penuh pemohon dilindungi kebijakan privasi Sejuta Masjid, Sejuta WiFi. Pengurus melihat ringkasan wilayah dan status verifikasi tanpa akses ke kontak langsung warga.
          </span>
        </div>

        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">
                  {maskName(item.fullName)}
                </h1>
                <p className="text-xs font-mono text-[#5B6474] dark:text-slate-400">{item.trackingCode}</p>
              </div>
            </div>
            <InterestStatusBadge status={item.status} />
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <h2 className="text-xs font-bold text-[#5B6474] dark:text-slate-400 uppercase tracking-wider">
              Informasi Pemohon (Disamarkan)
            </h2>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#15803D] shrink-0" />
              <div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">No. WhatsApp</p>
                <p className="font-bold font-mono">{maskPhone(item.phone)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[#1769C2] shrink-0" />
              <div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Wilayah / Alamat</p>
                <p className="font-bold">
                  {maskAddress(item.address)}, {item.village}, Kec. {item.district}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Users className="w-4 h-4 text-[#15803D] shrink-0" />
              <div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Jumlah Penghuni & Preferensi</p>
                <p className="font-bold tabular-nums">
                  {item.householdSize} orang • {item.packagePreference}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Keterangan</p>
                <p className="font-medium text-[#5B6474] dark:text-slate-300">
                  {item.notes || 'Bersedia dihubungi ISP mitra resmi untuk cek coverage.'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setNextStatus(item.status);
              setStatusModalOpen(true);
            }}
            className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
          >
            Perbarui Catatan Validasi
          </button>
        </section>
      </div>

      {statusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Catatan Validasi</h2>
              <button type="button" onClick={() => setStatusModalOpen(false)} className="min-w-[44px] min-h-[44px] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as InterestStatus)}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
            >
              <option value="MINAT_DITERIMA">Menunggu Verifikasi</option>
              <option value="VERIFIKASI_DATA">Proses Verifikasi</option>
              <option value="TERVERIFIKASI">Terverifikasi</option>
              <option value="MENUNGGU_TARGET">Menunggu Target 25</option>
            </select>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan Status
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
