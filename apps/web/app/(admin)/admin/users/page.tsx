'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useGuardedAction } from '@/components/auth/StepUpProvider';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  Tabs,
  cardClass,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { useAuth } from '@/lib/auth/AuthContext';
import { formatDate, formatDateTime } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  createRoleRequest,
  decideRoleRequest,
  finalizeRoleGrant,
  getUser,
  listRoleRequests,
  listRoles,
  revokeRole,
  searchUsers,
  setUserStatus,
  type RoleRequestView,
  type UserDetail,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Search, ShieldCheck, User } from 'lucide-react';
import React, { useState } from 'react';

type Tab = 'PENGGUNA' | 'PERMINTAAN' | 'ROLE';

const REQUEST_LABELS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'slate' }> = {
  pending: { label: 'Menunggu', tone: 'amber' },
  approved: { label: 'Disetujui', tone: 'green' },
  rejected: { label: 'Ditolak', tone: 'red' },
  cancelled: { label: 'Dibatalkan', tone: 'slate' },
  expired: { label: 'Kedaluwarsa', tone: 'slate' },
};

const PROFILE_LABELS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' }> = {
  active: { label: 'Aktif', tone: 'green' },
  suspended: { label: 'Ditangguhkan', tone: 'amber' },
  closed: { label: 'Ditutup', tone: 'red' },
};

export default function AdminUsersPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const canAssign = caps.has('identity.role.assign');
  const canApprove = caps.has('identity.role.approve');
  const canManage = caps.has('identity.user.manage');
  const [tab, setTab] = useState<Tab>('PENGGUNA');

  return (
    <AdminShell title="Pengguna & Akses" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { id: 'PENGGUNA', label: 'Pengguna' },
            { id: 'PERMINTAAN', label: 'Permintaan Role' },
            { id: 'ROLE', label: 'Katalog Role' },
          ]}
        />
        {tab === 'PENGGUNA' && <UsersTab canAssign={canAssign} canManage={canManage} selfId={me?.actor.id ?? null} />}
        {tab === 'PERMINTAAN' && <RequestsTab canApprove={canApprove} selfId={me?.actor.id ?? null} />}
        {tab === 'ROLE' && <RolesTab />}
      </div>
    </AdminShell>
  );
}

function UsersTab({ canAssign, canManage, selfId }: { canAssign: boolean; canManage: boolean; selfId: string | null }) {
  const [query, setQuery] = useState('');
  const [staffOnly, setStaffOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const q = useDebounced(query.trim(), 400);
  const users = useResource((signal) => searchUsers({ q: q || undefined, staffOnly }, signal), [q, staffOnly]);

  return (
    <>
      <section className={`${cardClass} space-y-3`}>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama pengguna..."
              aria-label="Cari pengguna"
              className={`${inputClass} pl-9`}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={staffOnly} onChange={(e) => setStaffOnly(e.target.checked)} className="rounded accent-[#15803D]" />
            Hanya petugas platform
          </label>
        </div>
      </section>

      {users.error ? (
        <ApiErrorPanel error={users.error} onRetry={users.reload} />
      ) : !users.data ? (
        <LoadingPanel />
      ) : users.data.length === 0 ? (
        <EmptyPanel title="Tidak ada pengguna yang cocok." />
      ) : (
        <div className="space-y-2">
          {users.data.map((u) => {
            const status = PROFILE_LABELS[u.status];
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => setSelectedId(u.id)}
                className={`${cardClass} w-full text-left flex items-center justify-between gap-3 hover:border-[#15803D]`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{u.display_name || 'Tanpa nama'}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                      {u.active_roles.length ? u.active_roles.join(', ') : 'Tanpa role platform'} • bergabung {formatDate(u.created_at)}
                    </p>
                  </div>
                </div>
                {status && <Badge tone={status.tone}>{status.label}</Badge>}
              </button>
            );
          })}
        </div>
      )}

      {selectedId && (
        <UserDialog
          userId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={users.reload}
          canAssign={canAssign}
          canManage={canManage}
          isSelf={selectedId === selfId}
        />
      )}
    </>
  );
}

function UserDialog({
  userId,
  onClose,
  onChanged,
  canAssign,
  canManage,
  isSelf,
}: {
  userId: string;
  onClose: () => void;
  onChanged: () => void;
  canAssign: boolean;
  canManage: boolean;
  isSelf: boolean;
}) {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const detail = useResource((signal) => getUser(userId, signal), [userId]);
  const roles = useResource((signal) => listRoles(signal), [], canAssign);
  const [mode, setMode] = useState<'view' | 'status' | 'request' | { revoke: string }>('view');
  const [reason, setReason] = useState('');
  const [roleKey, setRoleKey] = useState('');
  const [validDays, setValidDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<UserDetail | RoleRequestView>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await guard(action);
      showToast(done);
      setMode('view');
      setReason('');
      detail.reload();
      onChanged();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const user = detail.data?.user;
  const nextStatus = user?.status === 'active' ? 'suspended' : 'active';

  return (
    <ModalCard open onClose={onClose} title={user?.display_name || 'Detail Pengguna'} subtitle={user ? `Bergabung ${formatDate(user.created_at)}` : undefined} maxWidthClass="max-w-2xl">
      {detail.error ? (
        <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
      ) : !detail.data || !user ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-4 text-xs">
          <section className="space-y-2">
            <h3 className="font-extrabold text-[#102F60] dark:text-white">Role Platform</h3>
            {detail.data.role_assignments.length === 0 ? (
              <p className="text-[#5B6474] dark:text-slate-300">Belum ada role platform.</p>
            ) : (
              detail.data.role_assignments.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[#102F60] dark:text-white">{a.role_name}</strong>
                    {a.revoked_at ? <Badge tone="slate">Dicabut</Badge> : <Badge tone="green">Aktif</Badge>}
                  </div>
                  <p className="text-[#5B6474] dark:text-slate-300">{a.reason}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    Berlaku {formatDate(a.valid_from)}
                    {a.expires_at ? ` s.d. ${formatDate(a.expires_at)}` : ''} • diberikan {a.granted_by_name ?? (a.grant_channel === 'bootstrap' ? 'bootstrap' : '-')}
                    {a.approved_by_name ? `, disetujui ${a.approved_by_name}` : ''}
                    {a.revoked_at ? ` • dicabut ${formatDate(a.revoked_at)}: ${a.revoke_reason ?? ''}` : ''}
                  </p>
                  {canAssign && !a.revoked_at && !isSelf && (
                    <button type="button" onClick={() => setMode({ revoke: a.id })} className="text-[11px] font-bold text-red-600 underline">
                      Cabut role
                    </button>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="space-y-2">
            <h3 className="font-extrabold text-[#102F60] dark:text-white">Keanggotaan Organisasi</h3>
            {detail.data.memberships.length === 0 ? (
              <p className="text-[#5B6474] dark:text-slate-300">Tidak tergabung di organisasi.</p>
            ) : (
              detail.data.memberships.map((m) => (
                <div key={`${m.organization_id}-${m.role_key}`} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between gap-2">
                  <span>
                    <strong className="text-[#102F60] dark:text-white">{m.organization_name ?? m.organization_type}</strong> • {m.role_key}
                  </span>
                  <Badge tone={m.status === 'active' ? 'green' : 'slate'}>{m.status}</Badge>
                </div>
              ))
            )}
          </section>

          {mode === 'view' && (
            <div className="flex flex-wrap gap-2">
              {canManage && !isSelf && user.status !== 'closed' && (
                <button type="button" onClick={() => setMode('status')} className={secondaryButton}>
                  {user.status === 'active' ? 'Tangguhkan Akun' : 'Aktifkan Kembali'}
                </button>
              )}
              {canAssign && user.status === 'active' && (
                <button type="button" onClick={() => setMode('request')} className={primaryButton}>
                  <ShieldCheck className="w-4 h-4" /> Ajukan Role
                </button>
              )}
            </div>
          )}

          {mode === 'status' && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => setUserStatus(userId, nextStatus, reason.trim()), 'Status akun diperbarui.');
              }}
            >
              <Field label="Alasan (tercatat di log audit)" htmlFor="status-reason">
                <textarea id="status-reason" rows={3} minLength={5} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
              </Field>
              <FormError message={error} />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setMode('view')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={busy} className={nextStatus === 'suspended' ? dangerButton : successButton}>
                  {nextStatus === 'suspended' ? 'Tangguhkan' : 'Aktifkan'}
                </button>
              </div>
            </form>
          )}

          {mode === 'request' && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () =>
                    createRoleRequest({
                      profile_id: userId,
                      role_key: roleKey,
                      reason: reason.trim(),
                      valid_days: validDays ? Number(validDays) : null,
                    }),
                  'Permintaan role diajukan. Setujui di tab Permintaan, lalu selesaikan pemberiannya.',
                );
              }}
            >
              <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px]">
                Permintaan ini perlu disetujui oleh pemegang izin persetujuan role (boleh Anda sendiri), lalu Anda menyelesaikan pemberiannya dalam 7 hari. Semua langkah tercatat di log audit.
              </p>
              <Field label="Role" htmlFor="role-key">
                <select id="role-key" required value={roleKey} onChange={(e) => setRoleKey(e.target.value)} className={inputClass}>
                  <option value="">Pilih role</option>
                  {(roles.data ?? [])
                    .filter((r) => r.scope_type === 'platform')
                    .map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                        {r.requires_mfa ? ' (wajib MFA)' : ''}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Masa berlaku (hari, kosongkan bila tanpa batas)" htmlFor="valid-days">
                <input id="valid-days" type="number" min={1} max={730} value={validDays} onChange={(e) => setValidDays(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Alasan bisnis" htmlFor="request-reason">
                <textarea id="request-reason" rows={3} minLength={5} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
              </Field>
              {roles.error ? <ApiErrorPanel error={roles.error} onRetry={roles.reload} /> : null}
              <FormError message={error} />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setMode('view')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={busy} className={primaryButton}>Ajukan</button>
              </div>
            </form>
          )}

          {typeof mode === 'object' && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => revokeRole(mode.revoke, reason.trim()), 'Role dicabut.');
              }}
            >
              <Field label="Alasan pencabutan" htmlFor="revoke-reason">
                <textarea id="revoke-reason" rows={3} minLength={5} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
              </Field>
              <FormError message={error} />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setMode('view')} className={secondaryButton}>Batal</button>
                <button type="submit" disabled={busy} className={dangerButton}>Cabut Role</button>
              </div>
            </form>
          )}
        </div>
      )}
    </ModalCard>
  );
}

function RequestsTab({ canApprove, selfId }: { canApprove: boolean; selfId: string | null }) {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const [status, setStatus] = useState('pending');
  const requests = useResource((signal) => listRoleRequests(status || undefined, signal), [status]);
  const [deciding, setDeciding] = useState<{ request: RoleRequestView; action: 'approve' | 'reject' } | null>(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (id: string, action: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    setError(null);
    try {
      await guard(action);
      showToast(done);
      setDeciding(null);
      setReason('');
      requests.reload();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status permintaan" className={`${inputClass} sm:w-56 font-bold`}>
          <option value="">Semua status</option>
          {Object.entries(REQUEST_LABELS).map(([key, v]) => (
            <option key={key} value={key}>{v.label}</option>
          ))}
        </select>
      </div>
      {!deciding && <FormError message={error} />}
      {requests.error ? (
        <ApiErrorPanel error={requests.error} onRetry={requests.reload} />
      ) : !requests.data ? (
        <LoadingPanel />
      ) : requests.data.length === 0 ? (
        <EmptyPanel title="Tidak ada permintaan role." />
      ) : (
        <div className="space-y-2">
          {requests.data.map((r) => {
            const label = REQUEST_LABELS[r.status];
            const mine = r.requested_by === selfId;
            const canDecide = canApprove && r.status === 'pending';
            const canFinalize = mine && r.status === 'approved' && !r.assignment_id;
            return (
              <div key={r.id} className={`${cardClass} space-y-2 text-xs`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-[#102F60] dark:text-white">
                    {r.role_key} → {r.profile_name ?? r.profile_id}
                  </strong>
                  {label && <Badge tone={label.tone}>{r.assignment_id ? 'Sudah diberikan' : label.label}</Badge>}
                </div>
                <p className="text-[#5B6474] dark:text-slate-300">{r.reason}</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  Diajukan {r.requested_by_name ?? '-'} • {formatDateTime(r.created_at)} • kedaluwarsa {formatDateTime(r.expires_at)}
                  {r.decided_at ? ` • diputuskan ${r.decided_by_name ?? '-'} ${formatDateTime(r.decided_at)}` : ''}
                  {r.decision_reason ? `: ${r.decision_reason}` : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  {canDecide && (
                    <>
                      <button type="button" onClick={() => setDeciding({ request: r, action: 'approve' })} className={successButton}>Setujui</button>
                      <button type="button" onClick={() => setDeciding({ request: r, action: 'reject' })} className={secondaryButton}>Tolak</button>
                    </>
                  )}
                  {canFinalize && (
                    <button type="button" disabled={busyId === r.id} onClick={() => void act(r.id, () => finalizeRoleGrant(r.id), 'Role berhasil diberikan.')} className={primaryButton}>
                      Selesaikan Pemberian Role
                    </button>
                  )}
                  {mine && r.status === 'pending' && (
                    <button type="button" disabled={busyId === r.id} onClick={() => void act(r.id, () => decideRoleRequest(r.id, 'cancel'), 'Permintaan dibatalkan.')} className={secondaryButton}>
                      Batalkan
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalCard
        open={deciding !== null}
        onClose={() => setDeciding(null)}
        title={deciding?.action === 'approve' ? 'Setujui Permintaan Role' : 'Tolak Permintaan Role'}
        subtitle={deciding ? `${deciding.request.role_key} untuk ${deciding.request.profile_name ?? deciding.request.profile_id}` : undefined}
      >
        {deciding && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const text = reason.trim();
              void act(
                deciding.request.id,
                () => decideRoleRequest(deciding.request.id, deciding.action, text || null),
                deciding.action === 'approve' ? 'Permintaan disetujui.' : 'Permintaan ditolak.',
              );
            }}
          >
            <Field label={deciding.action === 'reject' ? 'Alasan penolakan' : 'Catatan (opsional)'} htmlFor="decision-reason">
              <textarea
                id="decision-reason"
                rows={3}
                minLength={5}
                maxLength={500}
                required={deciding.action === 'reject'}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={textareaClass}
              />
            </Field>
            <FormError message={error} />
            <button type="submit" disabled={busyId !== null} className={`${deciding.action === 'approve' ? successButton : dangerButton} w-full`}>
              {deciding.action === 'approve' ? 'Setujui' : 'Tolak'}
            </button>
          </form>
        )}
      </ModalCard>
    </>
  );
}

function RolesTab() {
  const roles = useResource((signal) => listRoles(signal), []);
  if (roles.error) return <ApiErrorPanel error={roles.error} onRetry={roles.reload} />;
  if (!roles.data) return <LoadingPanel />;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
      {roles.data.map((r) => (
        <details key={r.key} className={`${cardClass} text-xs`}>
          <summary className="cursor-pointer flex items-center justify-between gap-2">
            <span>
              <strong className="text-sm text-[#102F60] dark:text-white">{r.name}</strong>
              <span className="block text-[11px] text-[#5B6474] dark:text-slate-400">
                {r.key} • cakupan {r.scope_type} • {r.permissions.length} izin
              </span>
            </span>
            {r.requires_mfa && <Badge tone="amber">Wajib MFA</Badge>}
          </summary>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {r.permissions.map((p) => (
              <li key={p} className="px-2 py-0.5 rounded-md bg-[#F5F7FA] dark:bg-[#0F1F3A] font-mono text-[10px]">{p}</li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
