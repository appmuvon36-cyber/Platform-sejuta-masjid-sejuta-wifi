'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { PlatformOrganizationRecord } from '@sejuta/schemas';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Handshake,
  HeartHandshake,
  Plus,
  Router,
  Search,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

const PAGE_SIZE = 4;

export default function AdminOrganizationsPage() {
  const router = useRouter();
  const { adminOrgs, addAdminOrg, updateAdminOrgStatus, bulkUpdateAdminOrgs, showToast } =
    useApp();
  const [tab, setTab] = useState<'ALL' | 'Masjid' | 'ISP' | 'Sponsor'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PlatformOrganizationRecord['status']>(
    'ALL'
  );
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<PlatformOrganizationRecord['status'] | null>(null);
  const [bulkReason, setBulkReason] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<PlatformOrganizationRecord | null>(null);

  const [nextStatus, setNextStatus] =
    useState<PlatformOrganizationRecord['status']>('Terverifikasi');
  const [reason, setReason] = useState('');

  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<PlatformOrganizationRecord['orgType']>('Masjid');
  const [city, setCity] = useState('');
  const [picName, setPicName] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adminOrgs.filter((o) => {
      const matchTab =
        tab === 'ALL'
          ? true
          : tab === 'Sponsor'
          ? o.orgType === 'Sponsor' || o.orgType === 'Lembaga Sosial'
          : o.orgType === tab;
      const matchStatus = statusFilter === 'ALL' ? true : o.status === statusFilter;
      const matchQuery = !q || o.name.toLowerCase().includes(q) || o.city.toLowerCase().includes(q);
      return matchTab && matchStatus && matchQuery;
    });
  }, [adminOrgs, tab, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedOrgs = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkStatus || selectedIds.length === 0) return;
    if (!bulkReason.trim()) {
      showToast('Alasan audit wajib diisi untuk perubahan status massal.');
      return;
    }
    bulkUpdateAdminOrgs(selectedIds, bulkStatus, bulkReason.trim());
    setSelectedIds([]);
    setBulkReason('');
    setBulkStatus(null);
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!reason.trim()) {
      showToast('Alasan keputusan verifikasi wajib diisi.');
      return;
    }
    updateAdminOrgStatus(selected.id, nextStatus, reason.trim());
    setReason('');
    setSelected(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim()) {
      showToast('Lengkapi nama organisasi dan kota.');
      return;
    }
    addAdminOrg({
      name: name.trim(),
      orgType,
      city: city.trim(),
      picName: picName.trim() || 'PIC Organisasi',
      status: 'Terverifikasi',
    });
    setName('');
    setCity('');
    setPicName('');
    setCreateOpen(false);
  };

  return (
    <AdminShell title="Organisasi" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {(['ALL', 'Masjid', 'ISP', 'Sponsor'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  if (t === 'ISP') {
                    router.push('/admin/isp');
                    return;
                  }
                  setTab(t);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold ${
                  tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t === 'ALL' ? 'Semua' : t}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | PlatformOrganizationRecord['status']);
              setPage(1);
            }}
            aria-label="Filter status verifikasi organisasi"
            className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold"
          >
            <option value="ALL">Semua Status</option>
            <option value="Terverifikasi">Terverifikasi</option>
            <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
            <option value="Perlu Perbaikan">Perlu Perbaikan</option>
            <option value="Ditangguhkan">Ditangguhkan</option>
          </select>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, kota, atau organisasi..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="rounded-2xl bg-[#102F60] text-white p-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tabular-nums">
              {selectedIds.length} organisasi dipilih
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setBulkReason('');
                  setBulkStatus('Terverifikasi');
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#15803D] text-white text-xs font-bold"
              >
                Verifikasi Massal
              </button>
              <button
                type="button"
                onClick={() => {
                  setBulkReason('');
                  setBulkStatus('Ditangguhkan');
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#B91C1C] text-white text-xs font-bold"
              >
                Tangguhkan
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {pagedOrgs.map((o) => {
            const Icon =
              o.orgType === 'ISP'
                ? Router
                : o.orgType === 'Sponsor'
                ? HeartHandshake
                : o.orgType === 'Lembaga Sosial'
                ? Handshake
                : Building2;
            const checked = selectedIds.includes(o.id);
            return (
              <div
                key={o.id}
                className={`rounded-2xl bg-white dark:bg-[#142646] border p-4 flex items-center gap-3 transition ${
                  checked
                    ? 'border-[#15803D] bg-[#ECFDF5]/40 dark:bg-emerald-950/20'
                    : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(o.id)}
                  aria-label={`Pilih ${o.name}`}
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                    checked
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNextStatus(o.status);
                    setReason('');
                    setSelected(o);
                  }}
                  className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                        {o.name}
                      </p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                        {o.orgType} • {o.city}
                      </p>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          o.status === 'Terverifikasi'
                            ? 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300'
                            : o.status === 'Ditangguhkan'
                            ? 'bg-rose-50 text-[#B91C1C] dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                </button>
              </div>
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

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Organisasi
        </button>
      </div>

      <ModalCard
        open={bulkStatus !== null}
        onClose={() => setBulkStatus(null)}
        title={`Konfirmasi Aksi Massal (${selectedIds.length} Organisasi)`}
        subtitle={`Perubahan status menjadi: ${bulkStatus}`}
      >
        <form onSubmit={handleBulkConfirm} className="space-y-3 text-xs">
          <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Perubahan status terhadap <strong>{selectedIds.length} organisasi</strong> akan tercatat di Log Audit Kepatuhan.
          </p>
          <div>
            <label className="block font-bold mb-1">Alasan Audit Wajib *</label>
            <textarea
              rows={3}
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              placeholder="Tuliskan hasil pemeriksaan dokumen atau alasan keputusan..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkStatus(null)}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`min-h-[42px] px-4 rounded-xl text-white font-bold ${
                bulkStatus === 'Ditangguhkan' ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
              }`}
            >
              Konfirmasi &amp; Terapkan
            </button>
          </div>
        </form>
      </ModalCard>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Verifikasi & Status Organisasi"
        subtitle={selected ? `${selected.name} (${selected.orgType})` : ''}
      >
        {selected && (
          <form onSubmit={handleReview} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
              <p>
                <strong>Wilayah:</strong> {selected.city}
              </p>
              <p>
                <strong>PIC:</strong> {selected.picName}
              </p>
              <p>
                <strong>Terdaftar:</strong> {selected.registeredAt}
              </p>
            </div>

            <div className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#1769C2] shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold truncate">
                    {selected.orgType === 'Masjid'
                      ? 'SK_Pengurus_DKM_Terbaru.pdf'
                      : selected.orgType === 'ISP'
                      ? 'NIB_Izin_Operasional_ISP.pdf'
                      : 'Akta_Legalitas_Organisasi.pdf'}
                  </p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    Dokumen legalitas terenkripsi (akses admin verifikasi)
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#15803D] text-[10px] font-bold shrink-0">
                PDF Valid
              </span>
            </div>

            <div>
              <label className="block font-bold mb-1">Keputusan Status</label>
              <select
                value={nextStatus}
                onChange={(e) =>
                  setNextStatus(e.target.value as PlatformOrganizationRecord['status'])
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Terverifikasi">Terverifikasi</option>
                <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Ditangguhkan">Ditangguhkan</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Catatan Audit *</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Alasan verifikasi atau perubahan status..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
            >
              Simpan Keputusan
            </button>
          </form>
        )}
      </ModalCard>

      <ModalCard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Organisasi Mitra"
        subtitle="Masjid, ISP, Sponsor, atau Lembaga Sosial"
      >
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Organisasi *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Tipe</label>
              <select
                value={orgType}
                onChange={(e) =>
                  setOrgType(e.target.value as PlatformOrganizationRecord['orgType'])
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Masjid">Masjid</option>
                <option value="ISP">ISP</option>
                <option value="Sponsor">Sponsor</option>
                <option value="Lembaga Sosial">Lembaga Sosial</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Kota / Provinsi *</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">Penanggung Jawab (PIC)</label>
            <input
              type="text"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Organisasi
          </button>
        </form>
      </ModalCard>
    </AdminShell>
  );
}
