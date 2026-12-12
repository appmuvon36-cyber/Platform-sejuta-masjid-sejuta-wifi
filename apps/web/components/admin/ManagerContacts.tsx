'use client';

import { WhatsAppButton } from '@/components/admin/WhatsAppButton';
import { ApiErrorPanel } from '@/components/portal/ApiStates';
import { useResource } from '@/lib/api/useResource';
import { ROLE_LABELS } from '@/lib/auth/portals';
import { listMosqueManagerContacts, type ManagerContact } from '@sejuta/api-client';
import { Mail } from 'lucide-react';

/** Account phone (with WhatsApp) and email of mosque managers, for follow-up by the official team. */
export function ManagerContactList({ contacts, compact = false }: { contacts: ManagerContact[]; compact?: boolean }) {
  if (contacts.length === 0) {
    return <p className="text-xs text-[#5B6474] dark:text-slate-300">Belum ada pengurus aktif pada akun masjid ini.</p>;
  }
  return (
    <ul className="space-y-1.5">
      {contacts.map((c) => (
        <li key={c.profile_id} className={compact ? 'space-y-1' : 'p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1.5'}>
          <p className="text-xs font-bold text-[#102F60] dark:text-white">
            {c.display_name ?? 'Tanpa nama'}
            <span className="font-normal text-[#5B6474] dark:text-slate-400"> · {ROLE_LABELS[c.role] ?? c.role}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {c.phone_number ? (
              <>
                <span className="tabular-nums font-semibold text-[#172033] dark:text-slate-200">{c.phone_number}</span>
                <WhatsAppButton phone={c.phone_number} compact />
              </>
            ) : (
              <span className="text-amber-700 dark:text-amber-300">Nomor telepon belum diisi</span>
            )}
          </div>
          {c.email && (
            <a
              href={`mailto:${c.email}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1769C2] break-all"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              {c.email}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

/** "Kontak Pengurus" section of the mosque and campaign review modals (audited read). */
export function MosqueManagerContacts({ mosqueId }: { mosqueId: string }) {
  const contacts = useResource((signal) => listMosqueManagerContacts(mosqueId, signal), [mosqueId]);
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Kontak Pengurus</h3>
      {contacts.error ? (
        <ApiErrorPanel error={contacts.error} onRetry={contacts.reload} />
      ) : !contacts.data ? (
        <p className="text-xs text-[#5B6474]">Memuat kontak pengurus...</p>
      ) : (
        <ManagerContactList contacts={contacts.data} />
      )}
    </section>
  );
}
