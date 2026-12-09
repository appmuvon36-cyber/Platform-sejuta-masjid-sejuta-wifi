'use client';

import { MosqueCampaignManager } from '@/components/campaign/MosqueCampaignManager';
import { CampaignShell } from '@/components/campaign/CampaignShell';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { inputClass } from '@/components/portal/Controls';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import { getMosque, listAdminMosques } from '@sejuta/api-client';
import { Search } from 'lucide-react';
import { useState } from 'react';

export default function CampaignCreatePage() {
  const { me } = useAuth();
  const canCreate = (me?.capabilities ?? []).includes('campaign.create');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const mosques = useResource(
    (signal) => listAdminMosques({ status: 'verified', q: q.length >= 2 ? q : undefined }, signal),
    [q],
  );
  const [mosqueId, setMosqueId] = useState('');
  const profile = useResource((signal) => getMosque(mosqueId, signal), [mosqueId], mosqueId !== '');

  return (
    <CampaignShell title="Buat Kampanye" showBack backHref="/campaign/dashboard">
      <div className="space-y-4 max-w-3xl">
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Pilih masjid terverifikasi di wilayah Anda untuk menyiapkan atau mengelola kampanye Free WiFi atas nama pengurus.
        </p>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6474]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama masjid"
            aria-label="Cari masjid"
            className={`${inputClass} pl-9`}
          />
        </div>
        {mosques.error ? (
          <ApiErrorPanel error={mosques.error} onRetry={mosques.reload} />
        ) : !mosques.data ? (
          <LoadingPanel />
        ) : mosques.data.length === 0 ? (
          <EmptyPanel title="Tidak ada masjid terverifikasi yang cocok" />
        ) : (
          <select value={mosqueId} onChange={(e) => setMosqueId(e.target.value)} aria-label="Pilih masjid" className={inputClass}>
            <option value="">Pilih masjid…</option>
            {mosques.data.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} — {m.organization_legal_name}
              </option>
            ))}
          </select>
        )}

        {mosqueId &&
          (profile.error ? (
            <ApiErrorPanel error={profile.error} onRetry={profile.reload} />
          ) : !profile.data ? (
            <LoadingPanel />
          ) : (
            <MosqueCampaignManager key={profile.data.id} mosque={profile.data} canManage={canCreate} />
          ))}
      </div>
    </CampaignShell>
  );
}
