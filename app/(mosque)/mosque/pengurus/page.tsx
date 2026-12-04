'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import type { MosqueStaffMember } from '@/packages/schemas';
import { ChevronRight, Plus, Search, Trash2, User, X } from 'lucide-react';
import { useState } from 'react';

export default function MosquePengurusPage() {
  const { staff, mosqueSession, addStaffMember, updateStaffMember, deleteStaffMember, toggleStaffActive } =
    useApp();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<MosqueStaffMember['role']>('Humas');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');

  // Detail & Edit Staff Modal
  const [editingMember, setEditingMember] = useState<MosqueStaffMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<MosqueStaffMember['role']>('Humas');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const list = staff.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.role.toLowerCase().includes(query.toLowerCase())
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    addStaffMember({
      mosqueId: mosqueSession.mosqueId,
      name: newName.trim(),
      role: newRole,
      phone: newPhone.trim(),
      email: newEmail.trim() || 'pengurus@masjid.or.id',
      active: true,
    });
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setModalOpen(false);
  };

  const openEditStaff = (member: MosqueStaffMember) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditRole(member.role);
    setEditPhone(member.phone);
    setEditEmail(member.email);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || !editName.trim()) return;
    updateStaffMember(editingMember.id, {
      name: editName.trim(),
      role: editRole,
      phone: editPhone.trim(),
      email: editEmail.trim(),
    });
    setEditingMember(null);
  };

  return (
    <MosqueShell title="Pengurus Masjid" showBack>
      <div className="space-y-4 max-w-3xl">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama pengurus atau jabatan..."
            className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
          />
        </div>

        <div className="space-y-2.5">
          {list.map((member) => (
            <div
              key={member.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-xs"
            >
              <button
                type="button"
                onClick={() => openEditStaff(member)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <div className="w-10 h-10 rounded-full bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{member.name}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                    {member.role} • {member.phone}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleStaffActive(member.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    member.active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {member.active ? 'Aktif' : 'Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() => openEditStaff(member)}
                  aria-label={`Kelola ${member.name}`}
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#5B6474]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengurus
        </button>
      </div>

      {/* Add Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Tambah Pengurus DKM</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Pengurus *</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Masukkan nama lengkap pengurus"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jabatan / Peran</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as MosqueStaffMember['role'])}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option>Ketua DKM</option>
                <option>Sekretaris</option>
                <option>Bendahara</option>
                <option>Humas</option>
                <option>Staf Teknis</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp *</label>
              <input
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Masukkan nomor WhatsApp aktif pengurus"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Email (Opsional)</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Masukkan alamat email aktif (opsional)"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold">
              Simpan Pengurus
            </button>
          </form>
        </div>
      )}

      {/* Detail & Edit Staff Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">Detail &amp; Edit Pengurus</h2>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Pengurus *</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Masukkan nama lengkap pengurus"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jabatan / Peran</label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as MosqueStaffMember['role'])}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option>Ketua DKM</option>
                <option>Sekretaris</option>
                <option>Bendahara</option>
                <option>Humas</option>
                <option>Staf Teknis</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Masukkan nomor WhatsApp aktif pengurus"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Email</label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="Masukkan alamat email aktif"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  deleteStaffMember(editingMember.id);
                  setEditingMember(null);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-red-200 dark:border-red-800 text-xs font-bold text-[#B91C1C] dark:text-red-300 inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
              <button type="submit" className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] text-white text-sm font-bold">
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
