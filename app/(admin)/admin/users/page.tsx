'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { PlatformUserAccount, PlatformUserRole } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

const PAGE_SIZE = 5;

export default function AdminUsersPage() {
  const { adminUsers, addAdminUser, updateAdminUserRole, bulkUpdateAdminUsers, showToast } =
    useApp();
  const [tab, setTab] = useState<'PENGGUNA' | 'ROLE' | 'HAK'>('PENGGUNA');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PlatformUserAccount['status']>('ALL');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkActionStatus, setBulkActionStatus] = useState<PlatformUserAccount['status'] | null>(
    null
  );
  const [bulkReason, setBulkReason] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<PlatformUserAccount | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [role, setRole] = useState<PlatformUserRole>('Operator Wilayah');
  const [regionScope, setRegionScope] = useState('Jawa Barat');

  const [nextRole, setNextRole] = useState<PlatformUserRole>('Operator Wilayah');
  const [reason, setReason] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adminUsers.filter((u) => {
      const matchStatus = statusFilter === 'ALL' ? true : u.status === statusFilter;
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organization.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [adminUsers, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = pagedUsers.map((u) => u.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkActionStatus || selectedIds.length === 0) return;
    if (!bulkReason.trim()) {
      showToast('Alasan audit wajib diisi untuk perubahan status massal.');
      return;
    }
    bulkUpdateAdminUsers(selectedIds, bulkActionStatus, bulkReason.trim());
    setSelectedIds([]);
    setBulkReason('');
    setBulkActionStatus(null);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !organization.trim()) {
      showToast('Lengkapi nama, email, dan organisasi.');
      return;
    }
    addAdminUser({
      name: name.trim(),
      email: email.trim(),
      organization: organization.trim(),
      role,
      regionScope: regionScope.trim() || 'Nasional',
      status: 'Aktif',
      mfaEnabled: true,
    });
    setName('');
    setEmail('');
    setOrganization('');
    setCreateOpen(false);
  };

  const handleUpdateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!reason.trim()) {
      showToast('Alasan perubahan hak akses wajib diisi untuk log audit.');
      return;
    }
    updateAdminUserRole(selected.id, nextRole, reason.trim());
    setReason('');
    setSelected(null);
  };

  return (
    <AdminShell title="Pengguna & Akses" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
          {[
            { id: 'PENGGUNA', label: 'Pengguna' },
            { id: 'ROLE', label: 'Role' },
            { id: 'HAK', label: 'Hak Akses' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'PENGGUNA' | 'ROLE' | 'HAK')}
              className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold ${
                tab === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'PENGGUNA' && (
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
                  placeholder="Cari nama, email, atau organisasi..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ALL' | PlatformUserAccount['status']);
                  setPage(1);
                }}
                aria-label="Filter status pengguna"
                className="min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold"
              >
                <option value="ALL">Semua Status</option>
                <option value="Aktif">Aktif</option>
                <option value="Menunggu">Menunggu</option>
                <option value="Ditangguhkan">Ditangguhkan</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <button
                type="button"
                onClick={toggleSelectAllOnPage}
                className="inline-flex items-center gap-2 font-bold text-[#102F60] dark:text-white"
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                    pagedUsers.length > 0 && pagedUsers.every((u) => selectedIds.includes(u.id))
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'border-slate-400'
                  }`}
                >
                  {pagedUsers.length > 0 && pagedUsers.every((u) => selectedIds.includes(u.id)) && (
                    <Check className="w-3 h-3" />
                  )}
                </span>
                Pilih Halaman ({pagedUsers.length})
              </button>
              <span className="text-[#5B6474] dark:text-slate-300 tabular-nums">
                Menampilkan {pagedUsers.length} dari {filtered.length} akun
              </span>
            </div>

            {selectedIds.length > 0 && (
              <div className="rounded-2xl bg-[#102F60] text-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tabular-nums">
                  {selectedIds.length} akun dipilih
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBulkReason('');
                      setBulkActionStatus('Aktif');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#15803D] text-white text-xs font-bold"
                  >
                    Aktifkan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkReason('');
                      setBulkActionStatus('Ditangguhkan');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#B91C1C] text-white text-xs font-bold"
                  >
                    Tangguhkan
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {pagedUsers.map((u) => {
                const isChecked = selectedIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className={`rounded-2xl bg-white dark:bg-[#142646] border p-4 flex items-center gap-3 transition ${
                      isChecked
                        ? 'border-[#15803D] bg-[#ECFDF5]/40 dark:bg-emerald-950/20'
                        : 'border-[#E2E8F0] dark:border-[#1E3A5F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelect(u.id)}
                      aria-label={`Pilih ${u.name}`}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                        isChecked
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNextRole(u.role);
                        setReason('');
                        setSelected(u);
                      }}
                      className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">
                            {u.role}
                          </p>
                          <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                            {u.organization} •{' '}
                            <span
                              className={`font-bold ${
                                u.status === 'Aktif'
                                  ? 'text-[#15803D]'
                                  : u.status === 'Menunggu'
                                  ? 'text-[#B45309]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {u.status}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">
                            {u.name} ({u.email})
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
                    </button>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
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

        {tab === 'ROLE' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F] text-xs">
            {[
              { r: 'Super Admin', desc: 'Kendali penuh sistem, audit log & konfigurasi global (Wajib MFA)' },
              { r: 'Tim Finance', desc: 'Buku besar append-only, rekonsiliasi & dual-approval payout' },
              { r: 'Operator Wilayah', desc: 'Koordinasi kampanye & verifikasi organisasi tingkat daerah' },
              { r: 'Mitra ISP', desc: 'Penugasan validasi minat rumah tangga & progres instalasi' },
              { r: 'Sponsor / CSR', desc: 'Pengelolaan dana terikat CSR & pemantauan realisasi non-PII' },
              { r: 'Admin Masjid', desc: 'Profil masjid, pengurus DKM, dokumen & kampanye WiFi gratis' },
            ].map((item) => (
              <div key={item.r} className="p-4 space-y-1">
                <p className="font-extrabold text-[#102F60] dark:text-white">{item.r}</p>
                <p className="text-[#5B6474] dark:text-slate-300">{item.desc}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'HAK' && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-[#102F60] dark:text-white">
              <ShieldCheck className="w-4 h-4 text-[#15803D]" />
              Matriks Kontrol Akses &amp; Privasi Data
            </div>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
              • Sponsor &amp; Geo Analyst hanya menerima agregat non-PII.
              <br />• Data minat rumah tangga berpersetujuan hanya dibuka ke ISP terpilih setelah penetapan kampanye.
              <br />• Seluruh perubahan role dan aksi massal mencatat alasan wajib ke Audit Log Super Admin.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      <ModalCard
        open={bulkActionStatus !== null}
        onClose={() => setBulkActionStatus(null)}
        title={`Konfirmasi Aksi Massal (${selectedIds.length} Akun)`}
        subtitle={`Perubahan status menjadi: ${bulkActionStatus}`}
      >
        <form onSubmit={handleBulkConfirm} className="space-y-3 text-xs">
          <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Tindakan ini akan mengubah status <strong>{selectedIds.length} akun pengguna</strong> menjadi{' '}
            <strong>{bulkActionStatus}</strong> dan terekam permanen di Audit Log Super Admin.
          </p>
          <div>
            <label className="block font-bold mb-1">Alasan Audit Wajib *</label>
            <textarea
              rows={3}
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              placeholder="Tuliskan dasar kebijakan atau verifikasi tindakan massal..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkActionStatus(null)}
              className="min-h-[42px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`min-h-[42px] px-4 rounded-xl text-white font-bold ${
                bulkActionStatus === 'Ditangguhkan' ? 'bg-[#B91C1C]' : 'bg-[#15803D]'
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
        title="Ubah Role & Hak Akses"
        subtitle={selected ? `${selected.name} • ${selected.organization}` : ''}
      >
        {selected && (
          <form onSubmit={handleUpdateRole} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1">Role Baru</label>
              <select
                value={nextRole}
                onChange={(e) => setNextRole(e.target.value as PlatformUserRole)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Admin Masjid">Admin Masjid</option>
                <option value="Mitra ISP">Mitra ISP</option>
                <option value="Sponsor / CSR">Sponsor / CSR</option>
                <option value="Operator Wilayah">Operator Wilayah</option>
                <option value="Tim Finance">Tim Finance</option>
                <option value="Super Admin">Super Admin</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Alasan Audit Perubahan Role *</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Wajib diisi untuk pencatatan Audit Log..."
                className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
            >
              Simpan Perubahan Hak Akses
            </button>
          </form>
        )}
      </ModalCard>

      <ModalCard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Pengguna Platform"
        subtitle="Penugasan role dan cakupan wilayah"
      >
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Nama Lengkap *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Organisasi / Unit *</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as PlatformUserRole)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              >
                <option value="Operator Wilayah">Operator Wilayah</option>
                <option value="Admin Masjid">Admin Masjid</option>
                <option value="Mitra ISP">Mitra ISP</option>
                <option value="Sponsor / CSR">Sponsor / CSR</option>
                <option value="Tim Finance">Tim Finance</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Cakupan Wilayah</label>
              <input
                type="text"
                value={regionScope}
                onChange={(e) => setRegionScope(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white font-bold text-sm"
          >
            Simpan Pengguna
          </button>
        </form>
      </ModalCard>
    </AdminShell>
  );
}
