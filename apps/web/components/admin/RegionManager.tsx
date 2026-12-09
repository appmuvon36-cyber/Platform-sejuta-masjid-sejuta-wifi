'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  cardClass,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
} from '@/components/portal/Controls';
import { REGION_STATUS } from '@/lib/api/reviewLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import {
  addRegionArea,
  createRegion,
  listAdminRegions,
  listCities,
  listProvinces,
  removeRegionArea,
  updateRegion,
  type AdminRegionView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Map, Plus, X } from 'lucide-react';
import React, { useState } from 'react';

export function RegionManager() {
  const regions = useResource((signal) => listAdminRegions(signal), []);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = regions.data?.find((r) => r.id === openId) ?? null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Wilayah operasional mengelompokkan provinsi atau kota untuk penugasan operator dan masjid.
        </p>
        <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
          <Plus className="w-4 h-4" />
          Wilayah Baru
        </button>
      </div>

      {regions.error ? (
        <ApiErrorPanel error={regions.error} onRetry={regions.reload} />
      ) : !regions.data ? (
        <LoadingPanel />
      ) : regions.data.length === 0 ? (
        <EmptyPanel title="Belum ada wilayah operasional." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {regions.data.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setOpenId(r.id)}
              className={`${cardClass} text-left space-y-1.5 hover:border-[#15803D]`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-extrabold text-[#102F60] dark:text-white inline-flex items-center gap-1.5">
                  <Map className="w-4 h-4 text-[#1769C2]" />
                  {r.name}
                </p>
                <Badge tone={REGION_STATUS[r.status].tone}>{REGION_STATUS[r.status].label}</Badge>
              </div>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {r.code} · {r.areas.length} area · {r.mosque_count} masjid
              </p>
            </button>
          ))}
        </div>
      )}

      <ModalCard open={creating} onClose={() => setCreating(false)} title="Wilayah Operasional Baru">
        <CreateRegion
          onCreated={(r) => {
            setCreating(false);
            regions.reload();
            setOpenId(r.id);
          }}
        />
      </ModalCard>
      <ModalCard open={open !== null} onClose={() => setOpenId(null)} title={open?.name ?? ''} subtitle={open?.code}>
        {open && <RegionDetail key={open.id} region={open} onChanged={regions.reload} />}
      </ModalCard>
    </div>
  );
}

function CreateRegion({ onCreated }: { onCreated: (r: AdminRegionView) => void }) {
  const action = useAction();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(async () => onCreated(await createRegion({ code, name: name.trim() })), 'Wilayah dibuat sebagai draf.');
      }}
    >
      <Field label="Kode wilayah" htmlFor="region-code" hint="Huruf kecil, angka, dan tanda hubung. Contoh: jabar-bandung-raya">
        <input
          id="region-code"
          required
          pattern="[a-z0-9][a-z0-9\-]{1,62}"
          value={code}
          onChange={(e) => setCode(e.target.value.toLowerCase())}
          className={inputClass}
        />
      </Field>
      <Field label="Nama wilayah" htmlFor="region-name">
        <input id="region-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </Field>
      <FormError message={action.error} />
      <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>
        Simpan
      </button>
    </form>
  );
}

function RegionDetail({ region, onChanged }: { region: AdminRegionView; onChanged: () => void }) {
  const action = useAction();
  const provinces = useResource((signal) => listProvinces(signal), []);
  const [province, setProvince] = useState('');
  const cities = useResource((signal) => listCities(province, signal), [province], province !== '');
  const [city, setCity] = useState('');
  const [name, setName] = useState(region.name);

  const setStatus = (status: AdminRegionView['status'], message: string) =>
    void action.run(() => updateRegion(region.id, { status }), message, onChanged);

  return (
    <div className="space-y-4 text-xs">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(() => updateRegion(region.id, { name: name.trim() }), 'Nama wilayah disimpan.', onChanged);
        }}
      >
        <input
          aria-label="Nama wilayah"
          required
          minLength={2}
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${inputClass} flex-1`}
        />
        <button type="submit" disabled={action.busy || name.trim() === region.name} className={secondaryButton}>
          Ubah Nama
        </button>
      </form>

      <section className="space-y-2">
        <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Cakupan Area</h3>
        {region.areas.length === 0 ? (
          <p className="text-[#5B6474] dark:text-slate-300">Belum ada area. Tambahkan minimal satu sebelum mengaktifkan wilayah.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {region.areas.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF5FB] dark:bg-[#0F1F3A] text-[#1769C2] dark:text-sky-300 font-semibold">
                {a.city_name ?? `Seluruh ${a.province_name ?? a.province_code}`}
                <button
                  type="button"
                  aria-label={`Hapus area ${a.city_name ?? a.province_name ?? a.province_code}`}
                  disabled={action.busy}
                  onClick={() => void action.run(() => removeRegionArea(region.id, a.id), 'Area dihapus.', onChanged)}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
        <form
          className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!province) return;
            void action.run(
              () => addRegionArea(region.id, { province_code: province, city_code: city || null }),
              'Area ditambahkan.',
              () => {
                setCity('');
                onChanged();
              },
            );
          }}
        >
          <select
            aria-label="Provinsi"
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setCity('');
            }}
            className={inputClass}
          >
            <option value="">Pilih provinsi</option>
            {provinces.data?.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
          <select aria-label="Kota/kabupaten" value={city} onChange={(e) => setCity(e.target.value)} disabled={!province} className={inputClass}>
            <option value="">Seluruh provinsi</option>
            {cities.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" disabled={action.busy || !province} className={secondaryButton}>
            <Plus className="w-4 h-4" />
            Tambah
          </button>
        </form>
        {provinces.error ? <ApiErrorPanel error={provinces.error} onRetry={provinces.reload} /> : null}
      </section>

      <FormError message={action.error} />
      <div className="flex flex-wrap gap-2">
        {region.status !== 'published' && (
          <button type="button" disabled={action.busy} onClick={() => setStatus('published', 'Wilayah diaktifkan.')} className={successButton}>
            Aktifkan Wilayah
          </button>
        )}
        {region.status === 'published' && (
          <button type="button" disabled={action.busy} onClick={() => setStatus('archived', 'Wilayah diarsipkan.')} className={dangerButton}>
            Arsipkan
          </button>
        )}
      </div>
    </div>
  );
}
