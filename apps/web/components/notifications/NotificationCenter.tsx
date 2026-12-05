'use client';

import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
import { apiErrorMessage } from '@/lib/api/messages';
import { usePagedList } from '@/lib/api/usePagedList';
import { useAuth } from '@/lib/auth/AuthContext';
import { useNotifications } from '@/lib/notifications/NotificationsContext';
import { useApp } from '@/lib/store/AppContext';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  safeRedirectPath,
  type NotificationCategory,
  type NotificationView,
} from '@sejuta/api-client';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  sponsorship: 'Sponsor',
  advertising: 'Iklan',
  finance: 'Keuangan',
  support: 'Bantuan',
  account: 'Akun',
  system: 'Sistem',
};

type Filter = 'all' | 'unread' | NotificationCategory;

function timeLabel(value: string): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

/**
 * The signed-in actor's own notifications (GET /notifications), shared by every
 * portal. `categories` limits the filter chips to those relevant to the portal;
 * the list itself always shows everything addressed to the actor.
 */
export function NotificationCenter({
  categories,
  loginHref,
  signedOut,
}: {
  categories: NotificationCategory[];
  loginHref: string;
  /** Shown instead of the login prompt to visitors who are not signed in. */
  signedOut?: React.ReactNode;
}) {
  const { status } = useAuth();
  if (status === 'loading') return <LoadingPanel label="Memuat notifikasi..." />;
  if (status !== 'authenticated') {
    if (signedOut) return <>{signedOut}</>;
    return (
      <EmptyPanel title="Masuk untuk melihat notifikasi akun Anda.">
        <Link href={loginHref} className="inline-block text-xs font-bold text-[#1769C2] hover:underline">
          Masuk
        </Link>
      </EmptyPanel>
    );
  }
  return <NotificationList categories={categories} />;
}

function NotificationList({ categories }: { categories: NotificationCategory[] }) {
  const router = useRouter();
  const { showToast } = useApp();
  const { unread, refresh } = useNotifications();
  const [filter, setFilter] = useState<Filter>('all');
  const [version, setVersion] = useState(0);
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set());
  const [allReadAt, setAllReadAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const list = usePagedList<NotificationView>(
    (cursor, signal) =>
      listNotifications(
        {
          unreadOnly: filter === 'unread',
          category: filter === 'all' || filter === 'unread' ? undefined : filter,
          cursor,
        },
        signal,
      ),
    [filter, version],
  );

  const isRead = (n: NotificationView) => n.read_at !== null || readIds.has(n.id) || allReadAt !== null;

  const open = async (n: NotificationView) => {
    if (!isRead(n)) {
      setReadIds((prev) => new Set(prev).add(n.id));
      try {
        await markNotificationRead(n.id);
        refresh();
      } catch (error) {
        showToast(apiErrorMessage(error, 'Status notifikasi gagal diperbarui.'));
      }
    }
    const target = safeRedirectPath(n.link_path, '');
    if (target) router.push(target);
  };

  const readAll = async () => {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      setAllReadAt(Date.now());
      refresh();
      if (filter === 'unread') setVersion((v) => v + 1);
    } catch (error) {
      showToast(apiErrorMessage(error, 'Notifikasi gagal ditandai dibaca.'));
    } finally {
      setBusy(false);
    }
  };

  const chips: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'unread', label: 'Belum Dibaca' },
    ...categories.map((c) => ({ key: c, label: CATEGORY_LABELS[c] })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={filter === c.key}
              onClick={() => {
                setFilter(c.key);
                setReadIds(new Set());
                setAllReadAt(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                filter === c.key ? 'bg-[#102F60] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={readAll}
          disabled={busy || unread === 0}
          className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#15803D] inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          <CheckCheck className="w-4 h-4" />
          Tandai Semua Dibaca
        </button>
      </div>

      {list.error && list.items.length === 0 ? (
        <ApiErrorPanel error={list.error} onRetry={() => setVersion((v) => v + 1)} />
      ) : list.loading && list.items.length === 0 ? (
        <LoadingPanel label="Memuat notifikasi..." />
      ) : list.items.length === 0 ? (
        <EmptyPanel title={filter === 'unread' ? 'Tidak ada notifikasi yang belum dibaca.' : 'Belum ada notifikasi.'} />
      ) : (
        <div className="space-y-2.5">
          {list.items.map((n) => {
            const read = isRead(n);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => void open(n)}
                className={`w-full text-left block rounded-2xl border p-4 transition ${
                  read
                    ? 'bg-white dark:bg-[#142646] border-[#E2E8F0] dark:border-[#1E3A5F]'
                    : 'bg-emerald-50/70 dark:bg-[#142646] border-[#15803D]/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0F1F3A] text-[#15803D] flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#102F60] dark:text-white">{n.title}</p>
                      {!read && <span className="sr-only">Belum dibaca</span>}
                    </div>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5 whitespace-pre-line">{n.body}</p>
                    <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400 mt-1">
                      {CATEGORY_LABELS[n.category]} • {timeLabel(n.created_at)}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
          {list.error ? <ApiErrorPanel error={list.error} /> : null}
          {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}
        </div>
      )}
    </div>
  );
}
