'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useGuardedAction } from '@/components/auth/StepUpProvider';
import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  Tabs,
  cardClass,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { POST_CATEGORY_LABELS, POST_KIND_LABELS, postHref } from '@/lib/api/contentLabels';
import { formatDate } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { usePagedList } from '@/lib/api/usePagedList';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import {
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_UPLOAD_TYPES,
  adminAddPlatformPhoto,
  adminArchivePost,
  adminCreatePost,
  adminHidePhoto,
  adminListGallery,
  adminListPosts,
  adminPublishPost,
  adminRestorePhoto,
  adminUpdatePost,
  adminUploadCover,
  type AdminPostView,
  type ManagedGalleryItemView,
  type PostCategory,
  type PostKind,
  type PostStatus,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { ExternalLink, ImagePlus, Plus } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

type Tab = 'TULISAN' | 'GALERI';

const STATUS: Record<PostStatus, { label: string; tone: 'green' | 'amber' | 'slate' }> = {
  draft: { label: 'Draf', tone: 'amber' },
  published: { label: 'Terbit', tone: 'green' },
  archived: { label: 'Diarsipkan', tone: 'slate' },
};

const CATEGORIES = Object.keys(POST_CATEGORY_LABELS) as PostCategory[];

function checkImage(file: File | null): string | null {
  if (!file) return null;
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return 'Format gambar harus JPG, PNG, atau WebP.';
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) return 'Ukuran gambar maksimal 5 MB.';
  return null;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 120)
    .replace(/-+$/g, '');
}

export default function AdminContentPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const canWrite = caps.has('content.post.manage');
  const canModerate = caps.has('content.gallery.moderate');
  const [tab, setTab] = useState<Tab>(canWrite || !canModerate ? 'TULISAN' : 'GALERI');

  return (
    <AdminShell title="Konten Publik" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { id: 'TULISAN', label: 'Berita & Artikel' },
            { id: 'GALERI', label: 'Galeri Foto' },
          ]}
        />
        {tab === 'TULISAN' &&
          (canWrite ? <PostsTab /> : <EmptyPanel title="Akun Anda tidak memiliki izin mengelola berita dan artikel." />)}
        {tab === 'GALERI' &&
          (canModerate ? (
            <GalleryTab canAdd={canWrite} />
          ) : (
            <EmptyPanel title="Akun Anda tidak memiliki izin memoderasi galeri." />
          ))}
      </div>
    </AdminShell>
  );
}

// --- posts ---------------------------------------------------------------------------

function PostsTab() {
  const [kind, setKind] = useState<PostKind | ''>('');
  const [status, setStatus] = useState<PostStatus | ''>('');
  const [editing, setEditing] = useState<AdminPostView | 'new' | null>(null);
  const posts = useResource(
    (signal) => adminListPosts({ kind: kind || undefined, status: status || undefined }, signal),
    [kind, status],
  );

  return (
    <>
      <section className={`${cardClass} flex flex-col sm:flex-row gap-2 sm:items-end`}>
        <Field label="Jenis" htmlFor="post-kind-filter">
          <select id="post-kind-filter" value={kind} onChange={(e) => setKind(e.target.value as PostKind | '')} className={inputClass}>
            <option value="">Semua</option>
            <option value="news">Berita</option>
            <option value="article">Artikel</option>
          </select>
        </Field>
        <Field label="Status" htmlFor="post-status-filter">
          <select id="post-status-filter" value={status} onChange={(e) => setStatus(e.target.value as PostStatus | '')} className={inputClass}>
            <option value="">Semua</option>
            <option value="draft">Draf</option>
            <option value="published">Terbit</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </Field>
        <button type="button" onClick={() => setEditing('new')} className={`${successButton} sm:ml-auto`}>
          <Plus className="w-4 h-4" />
          Tulisan Baru
        </button>
      </section>

      {posts.error ? (
        <ApiErrorPanel error={posts.error} onRetry={posts.reload} />
      ) : !posts.data ? (
        <LoadingPanel />
      ) : posts.data.length === 0 ? (
        <EmptyPanel title="Belum ada tulisan." />
      ) : (
        <div className="space-y-2.5">
          {posts.data.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setEditing(post)}
              className={`${cardClass} w-full text-left flex items-start justify-between gap-3 hover:border-[#1769C2]`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#15803D]">
                  {POST_KIND_LABELS[post.kind]} • {POST_CATEGORY_LABELS[post.category]}
                </p>
                <p className="text-sm font-bold text-[#102F60] dark:text-white truncate">{post.title}</p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  Diperbarui {formatDate(post.updated_at)}
                  {post.published_at ? ` • terbit ${formatDate(post.published_at)}` : ''}
                </p>
              </div>
              <Badge tone={STATUS[post.status].tone}>{STATUS[post.status].label}</Badge>
            </button>
          ))}
        </div>
      )}

      {editing && (
        <PostEditor
          post={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(saved);
            posts.reload();
          }}
        />
      )}
    </>
  );
}

function PostEditor({
  post,
  onClose,
  onSaved,
}: {
  post: AdminPostView | null;
  onClose: () => void;
  onSaved: (post: AdminPostView) => void;
}) {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const [kind, setKind] = useState<PostKind>(post?.kind ?? 'news');
  const [title, setTitle] = useState(post?.title ?? '');
  const [slug, setSlug] = useState(post?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? '');
  const [body, setBody] = useState(post?.body ?? '');
  const [category, setCategory] = useState<PostCategory>(post?.category ?? 'program');
  const [author, setAuthor] = useState(post?.author_name ?? '');
  const [cover, setCover] = useState<{ id: string; url: string } | null>(
    post?.cover_media_id && post.cover_url ? { id: post.cover_media_id, url: post.cover_url } : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadCover = async (file: File | null) => {
    const problem = checkImage(file);
    if (problem || !file) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const media = await guard(() => adminUploadCover(file));
      setCover({ id: media.id, url: media.url });
    } catch (err) {
      setError(apiErrorMessage(err, 'Gambar sampul gagal diunggah.'));
    } finally {
      setBusy(false);
    }
  };

  const run = async (action: () => Promise<AdminPostView>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      const saved = await guard(action);
      showToast(done);
      onSaved(saved);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const fields = {
      slug: slug.trim(),
      title: title.trim(),
      excerpt: excerpt.trim(),
      body: body.trim(),
      category,
      author_name: author.trim(),
    };
    if (post) {
      const coverChange = cover
        ? cover.id !== post.cover_media_id
          ? { cover_media_id: cover.id }
          : {}
        : post.cover_media_id
          ? { remove_cover: true }
          : {};
      void run(() => adminUpdatePost(post.id, { ...fields, ...coverChange }), 'Tulisan disimpan.');
    } else {
      void run(() => adminCreatePost({ ...fields, kind, cover_media_id: cover?.id ?? null }), 'Draf tulisan dibuat.');
    }
  };

  return (
    <ModalCard
      open
      onClose={onClose}
      title={post ? 'Ubah Tulisan' : 'Tulisan Baru'}
      subtitle={post ? `${STATUS[post.status].label} • ${POST_KIND_LABELS[post.kind]}` : 'Tulisan baru selalu disimpan sebagai draf'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={save} className="space-y-3">
        {!post && (
          <Field label="Jenis" htmlFor="post-kind">
            <select id="post-kind" value={kind} onChange={(e) => setKind(e.target.value as PostKind)} className={inputClass}>
              <option value="news">Berita</option>
              <option value="article">Artikel</option>
            </select>
          </Field>
        )}
        <Field label="Judul *" htmlFor="post-title">
          <input
            id="post-title"
            required
            minLength={5}
            maxLength={160}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            className={inputClass}
          />
        </Field>
        <Field label="Slug URL *" htmlFor="post-slug" hint="Huruf kecil, angka, dan tanda hubung.">
          <input
            id="post-slug"
            required
            maxLength={120}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            className={inputClass}
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Kategori" htmlFor="post-category">
            <select id="post-category" value={category} onChange={(e) => setCategory(e.target.value as PostCategory)} className={inputClass}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {POST_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Penulis *" htmlFor="post-author">
            <input id="post-author" required minLength={2} maxLength={120} value={author} onChange={(e) => setAuthor(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Ringkasan *" htmlFor="post-excerpt" hint="10–300 karakter, tampil di daftar tulisan.">
          <textarea id="post-excerpt" required minLength={10} maxLength={300} rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className={textareaClass} />
        </Field>
        <Field label="Isi *" htmlFor="post-body" hint='Pisahkan paragraf dengan baris kosong. Awali baris dengan "## " untuk subjudul dan "- " untuk poin.'>
          <textarea id="post-body" required minLength={50} maxLength={30000} rows={12} value={body} onChange={(e) => setBody(e.target.value)} className={textareaClass} />
        </Field>
        <div className="space-y-2 text-xs">
          <p className="font-bold">Gambar Sampul</p>
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is
            <img src={cover.url} alt="" className="w-full max-h-48 object-cover rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F]" />
          )}
          <div className="flex flex-wrap gap-2">
            <label className={`${secondaryButton} cursor-pointer`}>
              <ImagePlus className="w-4 h-4" />
              {cover ? 'Ganti Gambar' : 'Unggah Gambar'}
              <input
                type="file"
                accept={IMAGE_UPLOAD_TYPES.join(',')}
                className="sr-only"
                disabled={busy}
                onChange={(e) => void uploadCover(e.target.files?.[0] ?? null)}
              />
            </label>
            {cover && (
              <button type="button" onClick={() => setCover(null)} className={secondaryButton}>
                Hapus Sampul
              </button>
            )}
          </div>
        </div>
        <FormError message={error} />
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="submit" disabled={busy} className={primaryButton}>
            {post ? 'Simpan Perubahan' : 'Simpan Draf'}
          </button>
          {post && post.status !== 'published' && (
            <button type="button" disabled={busy} onClick={() => void run(() => adminPublishPost(post.id), 'Tulisan diterbitkan.')} className={successButton}>
              Terbitkan
            </button>
          )}
          {post?.status === 'published' && (
            <>
              <button type="button" disabled={busy} onClick={() => void run(() => adminArchivePost(post.id), 'Tulisan diarsipkan.')} className={secondaryButton}>
                Arsipkan
              </button>
              <Link href={postHref(post.kind, post.slug)} target="_blank" className={secondaryButton}>
                <ExternalLink className="w-4 h-4" />
                Lihat Halaman
              </Link>
            </>
          )}
        </div>
      </form>
    </ModalCard>
  );
}

// --- gallery -------------------------------------------------------------------------

function GalleryTab({ canAdd }: { canAdd: boolean }) {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const [status, setStatus] = useState<'published' | 'hidden' | ''>('');
  const [version, setVersion] = useState(0);
  const [hiding, setHiding] = useState<ManagedGalleryItemView | null>(null);
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = usePagedList<ManagedGalleryItemView>(
    (cursor, signal) => adminListGallery({ status: status || undefined, cursor }, signal),
    [status, version],
  );
  const refresh = () => setVersion((v) => v + 1);

  const act = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await guard(action);
      showToast(done);
      setHiding(null);
      setReason('');
      refresh();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className={`${cardClass} flex flex-col sm:flex-row gap-2 sm:items-end`}>
        <Field label="Status" htmlFor="gallery-status">
          <select id="gallery-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={inputClass}>
            <option value="">Semua</option>
            <option value="published">Tampil</option>
            <option value="hidden">Disembunyikan</option>
          </select>
        </Field>
        {canAdd && (
          <button type="button" onClick={() => setAdding(true)} className={`${successButton} sm:ml-auto`}>
            <Plus className="w-4 h-4" />
            Foto Program
          </button>
        )}
      </section>
      <FormError message={hiding ? null : error} />

      {list.error && list.items.length === 0 ? (
        <ApiErrorPanel error={list.error} onRetry={refresh} />
      ) : list.loading && list.items.length === 0 ? (
        <LoadingPanel />
      ) : list.items.length === 0 ? (
        <EmptyPanel title="Belum ada foto." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {list.items.map((item) => (
            <div key={item.id} className={`${cardClass} p-0 overflow-hidden`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is */}
              <img src={item.image_url} alt={item.title} loading="lazy" className="w-full aspect-[16/10] object-cover" />
              <div className="p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#102F60] dark:text-white line-clamp-1">{item.title}</p>
                  <Badge tone={item.status === 'published' ? 'green' : 'amber'}>{item.status === 'published' ? 'Tampil' : 'Disembunyikan'}</Badge>
                </div>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {item.mosque_name ?? 'Foto program'} • {formatDate(item.created_at)}
                </p>
                {item.hidden_reason && <p className="text-[11px] text-[#B45309]">Alasan: {item.hidden_reason}</p>}
                {item.status === 'published' ? (
                  <button type="button" disabled={busy} onClick={() => setHiding(item)} className={secondaryButton}>
                    Sembunyikan
                  </button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => void act(() => adminRestorePhoto(item.id), 'Foto ditampilkan kembali.')} className={secondaryButton}>
                    Tampilkan Lagi
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}

      {hiding && (
        <ModalCard open onClose={() => setHiding(null)} title="Sembunyikan Foto" subtitle={hiding.title}>
          <div className="space-y-3">
            <Field label="Alasan (dilihat pengurus masjid) *" htmlFor="hide-reason">
              <textarea id="hide-reason" minLength={5} maxLength={300} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={error} />
            <button
              type="button"
              disabled={busy || reason.trim().length < 5}
              onClick={() => void act(() => adminHidePhoto(hiding.id, reason.trim()), 'Foto disembunyikan dari publik.')}
              className={primaryButton}
            >
              Sembunyikan Foto
            </button>
          </div>
        </ModalCard>
      )}

      {adding && <PlatformPhotoForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} />}
    </>
  );
}

function PlatformPhotoForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const guard = useGuardedAction();
  const { showToast } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [takenOn, setTakenOn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = checkImage(file);
    if (problem || !file) {
      setError(problem ?? 'Pilih foto yang akan diunggah.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await guard(() => adminAddPlatformPhoto(file, { title: title.trim(), caption: caption.trim() || null, takenOn: takenOn || null }));
      showToast('Foto program ditambahkan.');
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err, 'Foto gagal diunggah.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalCard open onClose={onClose} title="Tambah Foto Program">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Foto (JPG, PNG, WebP; maks. 5 MB) *" htmlFor="platform-photo">
          <input id="platform-photo" type="file" required accept={IMAGE_UPLOAD_TYPES.join(',')} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        </Field>
        <Field label="Judul *" htmlFor="platform-title">
          <input id="platform-title" required minLength={3} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Keterangan" htmlFor="platform-caption">
          <textarea id="platform-caption" maxLength={500} rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} className={textareaClass} />
        </Field>
        <Field label="Tanggal Kegiatan" htmlFor="platform-date">
          <input id="platform-date" type="date" value={takenOn} onChange={(e) => setTakenOn(e.target.value)} className={inputClass} />
        </Field>
        <FormError message={error} />
        <button type="submit" disabled={busy} className={successButton}>
          {busy ? 'Mengunggah...' : 'Unggah Foto'}
        </button>
      </form>
    </ModalCard>
  );
}
