'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, cardClass, inputClass, primaryButton, secondaryButton, successButton, textareaClass } from '@/components/portal/Controls';
import { formatDateTime } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { ARTICLE_AUDIENCE, ARTICLE_KIND, ARTICLE_TOPIC } from '@/lib/api/supportLabels';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import { adminListArticles, changeArticleStatus, createArticle, updateArticle, type ArticleInput, type ArticleView } from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Plus } from 'lucide-react';
import React, { useState } from 'react';

const EMPTY: ArticleInput = { kind: 'faq', slug: '', title: '', summary: null, body: '', topic: 'program', audience: 'public' };

const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'slate' }> = {
  draft: { label: 'Draf', tone: 'amber' },
  published: { label: 'Terbit', tone: 'green' },
  archived: { label: 'Diarsipkan', tone: 'slate' },
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 120);
}

/** Help centre articles (FAQ, guides, announcements): draft, publish, archive. */
export function ArticleManager({ kind }: { kind?: ArticleInput['kind'] }) {
  const { showToast } = useApp();
  const [status, setStatus] = useState('');
  const articles = useResource((signal) => adminListArticles(status || undefined, signal), [status]);
  const [editing, setEditing] = useState<{ id: string | null; input: ArticleInput } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items = (articles.data ?? []).filter((a) => !kind || a.kind === kind);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError(null);
    const input = { ...editing.input, summary: editing.input.summary?.trim() || null };
    try {
      if (editing.id) await updateArticle(editing.id, input);
      else await createArticle(input);
      showToast('Artikel disimpan sebagai draf.');
      setEditing(null);
      articles.reload();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const transition = async (article: ArticleView, action: 'publish' | 'archive') => {
    setError(null);
    try {
      await changeArticleStatus(article.id, action);
      showToast(action === 'publish' ? 'Artikel diterbitkan.' : 'Artikel diarsipkan.');
      articles.reload();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  };

  const set = <K extends keyof ArticleInput>(key: K, value: ArticleInput[K]) =>
    setEditing((prev) => (prev ? { ...prev, input: { ...prev.input, [key]: value } } : prev));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status artikel" className={`${inputClass} sm:w-48 font-bold`}>
          <option value="">Semua status</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button type="button" onClick={() => setEditing({ id: null, input: { ...EMPTY, kind: kind ?? 'faq' } })} className={primaryButton}>
          <Plus className="w-4 h-4" /> Artikel Baru
        </button>
      </div>
      {!editing && <FormError message={error} />}
      {articles.error ? (
        <ApiErrorPanel error={articles.error} onRetry={articles.reload} />
      ) : !articles.data ? (
        <LoadingPanel />
      ) : items.length === 0 ? (
        <EmptyPanel title="Belum ada artikel." />
      ) : (
        <div className="space-y-2">
          {items.map((a) => (
            <div key={a.id} className={`${cardClass} space-y-1.5 text-xs`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="blue">{ARTICLE_KIND[a.kind]}</Badge>
                <Badge tone={STATUS[a.status]?.tone ?? 'slate'}>{STATUS[a.status]?.label ?? a.status}</Badge>
                <span className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {ARTICLE_TOPIC[a.topic]} • {ARTICLE_AUDIENCE[a.audience]} • diperbarui {formatDateTime(a.updated_at)}
                </span>
              </div>
              <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{a.title}</p>
              {a.summary && <p className="text-[#5B6474] dark:text-slate-300">{a.summary}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                {a.status !== 'archived' && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ id: a.id, input: { kind: a.kind, slug: a.slug, title: a.title, summary: a.summary, body: a.body, topic: a.topic, audience: a.audience } })
                    }
                    className={secondaryButton}
                  >
                    Ubah
                  </button>
                )}
                {a.status !== 'published' && (
                  <button type="button" onClick={() => void transition(a, 'publish')} className={successButton}>Terbitkan</button>
                )}
                {a.status === 'published' && (
                  <button type="button" onClick={() => void transition(a, 'archive')} className={secondaryButton}>Arsipkan</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalCard open={editing !== null} onClose={() => setEditing(null)} title={editing?.id ? 'Ubah Artikel' : 'Artikel Baru'} subtitle="Perubahan disimpan sebagai draf sampai diterbitkan." maxWidthClass="max-w-2xl">
        {editing && (
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Field label="Jenis" htmlFor="article-kind">
                <select id="article-kind" value={editing.input.kind} onChange={(e) => set('kind', e.target.value as ArticleInput['kind'])} className={inputClass}>
                  {Object.entries(ARTICLE_KIND).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Topik" htmlFor="article-topic">
                <select id="article-topic" value={editing.input.topic} onChange={(e) => set('topic', e.target.value as ArticleInput['topic'])} className={inputClass}>
                  {Object.entries(ARTICLE_TOPIC).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
              <Field label="Pembaca" htmlFor="article-audience">
                <select id="article-audience" value={editing.input.audience} onChange={(e) => set('audience', e.target.value as ArticleInput['audience'])} className={inputClass}>
                  {Object.entries(ARTICLE_AUDIENCE).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Judul" htmlFor="article-title">
              <input
                id="article-title"
                required
                minLength={5}
                maxLength={160}
                value={editing.input.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setEditing((prev) =>
                    prev ? { ...prev, input: { ...prev.input, title, slug: prev.id ? prev.input.slug : slugify(title) } } : prev,
                  );
                }}
                className={inputClass}
              />
            </Field>
            <Field label="Slug URL" htmlFor="article-slug" hint="Huruf kecil, angka dan tanda hubung.">
              <input id="article-slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={120} value={editing.input.slug} onChange={(e) => set('slug', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Ringkasan (opsional)" htmlFor="article-summary">
              <input id="article-summary" maxLength={300} value={editing.input.summary ?? ''} onChange={(e) => set('summary', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Isi" htmlFor="article-body">
              <textarea id="article-body" required minLength={10} maxLength={20000} rows={10} value={editing.input.body} onChange={(e) => set('body', e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={error} />
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>Simpan Draf</button>
          </form>
        )}
      </ModalCard>
    </div>
  );
}
