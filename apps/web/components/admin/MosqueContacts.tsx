'use client';

import { ManagerContactList } from '@/components/admin/ManagerContacts';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, cardClass, inputClass } from '@/components/portal/Controls';
import { campaignStatusLabel, formatDate } from '@/lib/api/labels';
import { campaignTone, MOSQUE_VERIFICATION } from '@/lib/api/reviewLabels';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { listMosqueContacts, type MosqueVerificationStatus } from '@sejuta/api-client';
import { MapPin, Search } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

const STATUS_FILTERS: { id: '' | MosqueVerificationStatus; label: string }[] = [
  { id: '', label: 'Semua status masjid' },
  { id: 'submitted', label: 'Menunggu verifikasi' },
  { id: 'verified', label: 'Terverifikasi' },
  { id: 'rejected', label: 'Ditolak' },
  { id: 'suspended', label: 'Ditangguhkan' },
];

/**
 * Follow-up list for the official team: every registered mosque, newest
 * first, with its managers' account phone (WhatsApp) and email and its latest
 * campaign, so registrations, campaigns and installations can be followed up.
 */
export function MosqueContacts() {
  const [status, setStatus] = useState<'' | MosqueVerificationStatus>('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const list = useResource(
    (signal) => listMosqueContacts({ status: status || undefined, q: q.length >= 2 ? q : undefined }, signal),
    [status, q],
  );

  return (
    <div className="space-y-3">
      <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 gap-2`}>
        <Field label="Cari" htmlFor="mc-search">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6474]" />
            <input
              id="mc-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nama masjid, lembaga, atau kota"
              className={`${inputClass} pl-9`}
            />
          </div>
        </Field>
        <Field label="Status masjid" htmlFor="mc-status">
          <select
            id="mc-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as '' | MosqueVerificationStatus)}
            className={inputClass}
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.id || 'all'} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel label="Memuat kontak pengurus..." />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada masjid pada filter ini." />
      ) : (
        <>
          <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
            {list.data.length} masjid{list.data.length === 200 ? ' (200 terbaru; persempit dengan pencarian)' : ''}. Setiap tampilan kontak dicatat di log audit.
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {list.data.map((m) => {
              const s = MOSQUE_VERIFICATION[m.verification_status];
              return (
                <article key={m.mosque_id} className={`${cardClass} space-y-3`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{m.mosque_name}</p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{m.organization_legal_name}</p>
                    </div>
                    <Badge tone={s.tone}>{s.label}</Badge>
                  </div>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {[m.city_name, m.province_name].filter(Boolean).join(', ') || 'Alamat belum lengkap'} · daftar {formatDate(m.registered_at)}
                  </p>
                  <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs space-y-1">
                    <p className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">
                      Kampanye terbaru{m.campaign_count > 1 ? ` (dari ${m.campaign_count})` : ''}
                    </p>
                    {m.latest_campaign_title && m.latest_campaign_status ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href="/admin/campaigns" className="font-semibold text-[#102F60] dark:text-white hover:underline min-w-0 truncate">
                          {m.latest_campaign_title}
                        </Link>
                        <Badge tone={campaignTone(m.latest_campaign_status)}>{campaignStatusLabel(m.latest_campaign_status)}</Badge>
                      </div>
                    ) : (
                      <p className="text-[#5B6474] dark:text-slate-300">Belum mengajukan kampanye.</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">Pengurus</p>
                    <ManagerContactList contacts={m.managers} compact />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
