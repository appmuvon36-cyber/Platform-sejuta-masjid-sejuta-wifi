'use client';

import { RichText } from '@/components/content/RichText';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { formatDate } from '@/lib/api/labels';
import { useResource } from '@/lib/api/useResource';
import { ApiError, getCurrentPrivacyNotice, getHelpArticle, getMosqueManagerPrivacyNotice, type NoticeView } from '@sejuta/api-client';
import { X } from 'lucide-react';

/** Slug of the published guide that holds the programme terms. */
const TERMS_ARTICLE_SLUG = 'syarat-dan-ketentuan';

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[#102F60] dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
        <button type="button" onClick={onClose} className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold">
          Tutup
        </button>
      </div>
    </div>
  );
}

function NoticeDialog({
  title,
  load,
  onClose,
}: {
  title: string;
  load: (signal: AbortSignal) => Promise<NoticeView>;
  onClose: () => void;
}) {
  const notice = useResource(load, []);
  return (
    <Dialog title={title} onClose={onClose}>
      {notice.error ? (
        <ApiErrorPanel error={notice.error} onRetry={notice.reload} />
      ) : !notice.data ? (
        <LoadingPanel label="Memuat pemberitahuan privasi..." />
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400">
            Versi {notice.data.version} • berlaku {formatDate(notice.data.effective_at)}
          </p>
          <RichText body={notice.data.content} compact />
        </div>
      )}
    </Dialog>
  );
}

/** The current household privacy notice, exactly as residents consent to it. */
export function PrivacyNoticeDialog({ onClose }: { onClose: () => void }) {
  return <NoticeDialog title="Pemberitahuan Privasi" load={getCurrentPrivacyNotice} onClose={onClose} />;
}

/** The privacy notice for mosque managers' phone number and e-mail (ADR 0013). */
export function MosqueManagerNoticeDialog({ onClose }: { onClose: () => void }) {
  return (
    <NoticeDialog title="Pemberitahuan Privasi Pengurus Masjid" load={getMosqueManagerPrivacyNotice} onClose={onClose} />
  );
}

/** Programme terms, published by the platform as a help guide. */
export function TermsDialog({ onClose }: { onClose: () => void }) {
  const terms = useResource((signal) => getHelpArticle(TERMS_ARTICLE_SLUG, signal), []);
  const missing = terms.error instanceof ApiError && terms.error.status === 404;
  return (
    <Dialog title="Syarat & Ketentuan Program" onClose={onClose}>
      {missing ? (
        <EmptyPanel title="Syarat dan ketentuan belum diterbitkan." />
      ) : terms.error ? (
        <ApiErrorPanel error={terms.error} onRetry={terms.reload} />
      ) : !terms.data ? (
        <LoadingPanel label="Memuat syarat dan ketentuan..." />
      ) : (
        <RichText body={terms.data.body} compact />
      )}
    </Dialog>
  );
}
