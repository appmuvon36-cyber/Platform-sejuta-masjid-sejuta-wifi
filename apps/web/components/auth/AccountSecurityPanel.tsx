'use client';

import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDateTime } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { listMySessions, revokeMySession, type SessionView } from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { Laptop, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

/**
 * Account security for every portal: the session's MFA state from GET /auth/me
 * and the user's active sessions (GET /auth/sessions), each of which except the
 * current one can be ended (DELETE /auth/sessions/{id}, audited by the API).
 */
export function AccountSecurityPanel() {
  const { me } = useAuth();
  const { showToast } = useApp();
  const sessions = useResource((signal) => listMySessions(signal), []);
  const [revoking, setRevoking] = useState<SessionView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mfa = me?.mfa;
  const confirmRevoke = async () => {
    if (!revoking) return;
    setBusy(true);
    setError(null);
    try {
      await revokeMySession(revoking.session_id);
      showToast('Sesi di perangkat tersebut telah diakhiri.');
      setRevoking(null);
      sessions.reload();
    } catch (err) {
      setError(apiErrorMessage(err, 'Sesi gagal diakhiri.'));
      setRevoking(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex items-start gap-3">
        {mfa?.satisfied ? (
          <ShieldCheck className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Keamanan Akun</h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
            {mfa?.satisfied
              ? 'Sesi ini sudah terverifikasi dengan autentikasi dua faktor (MFA).'
              : mfa?.required
                ? 'Peran Anda mewajibkan MFA. Aksi sensitif akan meminta kode dari aplikasi autentikator.'
                : 'Sesi ini masuk dengan email dan kata sandi.'}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-bold text-[#102F60] dark:text-white">Sesi Aktif</h3>
        {sessions.loading && !sessions.data ? <LoadingPanel label="Memuat sesi..." /> : null}
        {sessions.error ? <ApiErrorPanel error={sessions.error} onRetry={sessions.reload} /> : null}
        {error ? <p className="text-xs font-semibold text-[#B91C1C] dark:text-red-400">{error}</p> : null}
        {(sessions.data ?? []).map((s) => (
          <div
            key={s.session_id}
            className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Laptop className="w-4 h-4 text-[#1769C2] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#102F60] dark:text-white truncate">
                  {s.user_agent_summary || 'Perangkat tidak dikenal'}
                  {s.current ? <span className="ml-1.5 text-[#15803D]">• Perangkat ini</span> : null}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  Aktif terakhir {formatDateTime(s.last_seen_at)} • Masuk {formatDateTime(s.created_at)}
                </p>
              </div>
            </div>
            {!s.current && (
              <button
                type="button"
                onClick={() => setRevoking(s)}
                className="min-h-[36px] px-3 rounded-lg border border-red-200 dark:border-red-900 text-[11px] font-bold text-[#B91C1C] dark:text-red-400 shrink-0 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                Akhiri
              </button>
            )}
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={revoking !== null}
        title="Akhiri sesi ini?"
        description="Perangkat tersebut akan keluar dan harus masuk kembali dengan email dan kata sandi."
        confirmLabel="Ya, Akhiri"
        destructive
        loading={busy}
        onConfirm={() => void confirmRevoke()}
        onCancel={() => setRevoking(null)}
      />
    </section>
  );
}
