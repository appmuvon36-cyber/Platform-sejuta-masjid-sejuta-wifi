'use client';

import { MosqueShell } from '@/components/mosque/MosqueShell';
import { WithMosque } from '@/components/mosque/MosqueWorkspace';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  addBoardMember,
  listBoardMembers,
  removeBoardMember,
  updateBoardMember,
  type BoardMemberView,
  type MosqueProfile,
} from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { AlertCircle, ChevronRight, Plus, Search, Trash2, User, X } from 'lucide-react';
import { useState } from 'react';

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm';

interface FormState {
  full_name: string;
  position_title: string;
  public_visible: boolean;
}

function MemberDialog({
  mosqueId,
  member,
  onClose,
  onSaved,
}: {
  mosqueId: string;
  member: BoardMemberView | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>({
    full_name: member?.full_name ?? '',
    position_title: member?.position_title ?? '',
    public_visible: member?.public_visible ?? false,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = {
        full_name: form.full_name.trim(),
        position_title: form.position_title.trim(),
        public_visible: form.public_visible,
      };
      if (member) await updateBoardMember(mosqueId, member.id, body);
      else await addBoardMember(mosqueId, body);
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <form
        onSubmit={save}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">{member ? 'Ubah Pengurus DKM' : 'Tambah Pengurus DKM'}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="min-w-[44px] min-h-[44px] flex items-center justify-center">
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
          <label htmlFor="member-name" className="block text-xs font-bold mb-1">
            Nama Pengurus *
          </label>
          <input
            id="member-name"
            required
            minLength={2}
            maxLength={120}
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="member-position" className="block text-xs font-bold mb-1">
            Jabatan *
          </label>
          <input
            id="member-position"
            required
            minLength={2}
            maxLength={80}
            value={form.position_title}
            onChange={(e) => setForm({ ...form, position_title: e.target.value })}
            placeholder="Contoh: Ketua DKM, Sekretaris, Bendahara"
            className={INPUT_CLASS}
          />
        </div>
        <label className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={form.public_visible}
            onChange={(e) => setForm({ ...form, public_visible: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-[#15803D]"
          />
          <span>Tampilkan nama dan jabatan ini di halaman publik masjid.</span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold"
        >
          {busy ? 'Menyimpan...' : 'Simpan'}
        </button>
      </form>
    </div>
  );
}

function BoardBody({ mosque }: { mosque: MosqueProfile }) {
  const { showToast } = useApp();
  const board = useResource((signal) => listBoardMembers(mosque.id, signal), [mosque.id]);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<BoardMemberView | 'new' | null>(null);
  const [removing, setRemoving] = useState<BoardMemberView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const list = (board.data ?? []).filter(
    (m) => !q || m.full_name.toLowerCase().includes(q) || m.position_title.toLowerCase().includes(q),
  );

  const toggleActive = async (member: BoardMemberView) => {
    setActionError(null);
    try {
      await updateBoardMember(mosque.id, member.id, { status: member.status === 'active' ? 'inactive' : 'active' });
      board.reload();
    } catch (err) {
      setActionError(apiErrorMessage(err));
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setActionError(null);
    try {
      await removeBoardMember(mosque.id, removing.id);
      showToast('Pengurus dihapus dari daftar.');
      board.reload();
    } catch (err) {
      setActionError(apiErrorMessage(err));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="relative">
        <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <label htmlFor="board-search" className="sr-only">
          Cari pengurus
        </label>
        <input
          id="board-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama atau jabatan pengurus..."
          className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm"
        />
      </div>

      {actionError && (
        <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {board.error ? (
        <ApiErrorPanel error={board.error} onRetry={board.reload} />
      ) : board.loading ? (
        <LoadingPanel label="Memuat pengurus..." />
      ) : list.length === 0 ? (
        <EmptyPanel title={q ? 'Tidak ada pengurus yang cocok.' : 'Belum ada pengurus yang dicatat.'} />
      ) : (
        <div className="space-y-2.5">
          {list.map((member) => (
            <div
              key={member.id}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-xs"
            >
              <button
                type="button"
                onClick={() => mosque.can_manage && setEditing(member)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <div className="w-10 h-10 rounded-full bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{member.full_name}</p>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                    {member.position_title}
                    {member.public_visible ? ' • Tampil publik' : ''}
                  </p>
                </div>
              </button>
              {mosque.can_manage && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleActive(member)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      member.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {member.status === 'active' ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(member)}
                    aria-label={`Hapus ${member.full_name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-950/30 text-[#B91C1C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(member)}
                    aria-label={`Ubah ${member.full_name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#5B6474]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {mosque.can_manage && (
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengurus
        </button>
      )}

      {editing && (
        <MemberDialog
          mosqueId={mosque.id}
          member={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showToast('Data pengurus tersimpan.');
            board.reload();
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        title="Hapus Pengurus?"
        description={`${removing?.full_name ?? ''} akan dihapus dari daftar pengurus masjid.`}
        destructive
        confirmLabel="Hapus"
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}

export default function MosquePengurusPage() {
  return (
    <MosqueShell title="Pengurus Masjid" showBack>
      <WithMosque>{(mosque) => <BoardBody mosque={mosque} />}</WithMosque>
    </MosqueShell>
  );
}
