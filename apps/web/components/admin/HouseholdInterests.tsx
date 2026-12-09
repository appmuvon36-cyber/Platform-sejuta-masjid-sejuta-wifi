'use client';

import { AreaCascadeSelect, EMPTY_AREA, type AreaSelection } from '@/components/forms/AreaCascadeSelect';
import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { ApiErrorPanel, EmptyPanel, LoadMoreButton, LoadingPanel } from '@/components/portal/ApiStates';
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
import {
  CAPTURE_CHANNEL,
  CONNECTIVITY_NEEDS,
  CONTACT_CHANNELS,
  INDONESIA_CENTER,
  INTEREST_STATUS,
  INVALID_REASONS,
  whatsappUrl,
} from '@/lib/api/householdLabels';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/api/labels';
import { useAction } from '@/lib/api/useAction';
import { useDebounced } from '@/lib/api/useDebounced';
import { usePagedList } from '@/lib/api/usePagedList';
import { useResource } from '@/lib/api/useResource';
import {
  bulkChangeInterestStatus,
  changeInterestStatus,
  createAssistedInterest,
  deleteInterestHousehold,
  getCurrentPrivacyNotice,
  getHouseholdInterest,
  listHouseholdInterests,
  listProgramPackages,
  listPublicCampaigns,
  updateHouseholdContact,
  type HouseholdInterestDetail,
  type HouseholdInterestFilters,
  type HouseholdInterestRow,
  type HouseholdInterestState,
  type InterestStatusChange,
  type InterestSubmission,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { MessageCircle, Phone, Plus, Search } from 'lucide-react';
import React, { useState } from 'react';

type Target = InterestStatusChange['to_status'];

/** Follow-up transitions the platform team may apply from each status. */
const NEXT: Record<string, Target[]> = {
  submitted: ['invalid', 'withdrawn'],
  valid: ['contacted', 'invalid', 'withdrawn', 'closed'],
  contacted: ['converted', 'invalid', 'withdrawn', 'closed'],
  converted: ['closed'],
};

const TARGET_LABEL: Record<Target, string> = {
  contacted: 'Tandai Sudah Dihubungi',
  converted: 'Tandai Berlangganan',
  closed: 'Tutup',
  invalid: 'Tidak Memenuhi Syarat',
  withdrawn: 'Tarik Minat',
};

const STATUS_FILTERS: ('' | HouseholdInterestState)[] = ['', 'valid', 'contacted', 'converted', 'closed', 'invalid', 'withdrawn'];

function areaText(r: HouseholdInterestRow): string {
  return [r.village_name && `Kel. ${r.village_name}`, r.district_name && `Kec. ${r.district_name}`, r.city_name].filter(Boolean).join(', ');
}

function WhatsAppButton({ phone, compact = false }: { phone: string; compact?: boolean }) {
  return (
    <a
      href={whatsappUrl(phone)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label={`Hubungi ${phone} lewat WhatsApp`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] text-white font-bold ${
        compact ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[40px] px-4 text-xs'
      }`}
    >
      <MessageCircle className="w-4 h-4" />
      WhatsApp
    </a>
  );
}

export function HouseholdInterests({ canVerify }: { canVerify: boolean }) {
  const [status, setStatus] = useState<'' | HouseholdInterestState>('valid');
  const [campaignId, setCampaignId] = useState('');
  const [channel, setChannel] = useState<'' | HouseholdInterestRow['capture_channel']>('');
  const [area, setArea] = useState<AreaSelection>(EMPTY_AREA);
  const [phoneInput, setPhoneInput] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const phone = useDebounced(phoneInput.trim());
  const filters: HouseholdInterestFilters = {
    status: status || undefined,
    campaignId: campaignId || undefined,
    captureChannel: channel || undefined,
    provinceCode: area.province_code || undefined,
    cityCode: area.city_code || undefined,
    districtCode: area.district_code || undefined,
    phone: /^[0-9]{8,15}$/.test(phone) ? phone : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  };
  const list = usePagedList((cursor, signal) => listHouseholdInterests(filters, cursor, signal), [filters]);
  const campaigns = useResource((signal) => listPublicCampaigns({ limit: 100 }, signal), []);
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const pageIds = list.items.filter((r) => !r.anonymized).map((r) => r.id);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const refresh = () => {
    setSelected([]);
    list.reload();
  };

  return (
    <div className="space-y-3">
      <div className={`${cardClass} space-y-3`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <Field label="Status" htmlFor="hi-status">
            <select id="hi-status" value={status} onChange={(e) => setStatus(e.target.value as '' | HouseholdInterestState)} className={inputClass}>
              {STATUS_FILTERS.map((s) => (
                <option key={s || 'all'} value={s}>
                  {s ? INTEREST_STATUS[s].label : 'Semua status'}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kampanye" htmlFor="hi-campaign">
            <select id="hi-campaign" value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className={inputClass}>
              <option value="">Semua kampanye</option>
              {campaigns.data?.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sumber" htmlFor="hi-channel">
            <select id="hi-channel" value={channel} onChange={(e) => setChannel(e.target.value as '' | HouseholdInterestRow['capture_channel'])} className={inputClass}>
              <option value="">Semua sumber</option>
              {Object.entries(CAPTURE_CHANNEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cari nomor telepon (lengkap)" htmlFor="hi-phone">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6474]" />
              <input
                id="hi-phone"
                inputMode="numeric"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="08xxxxxxxxxx"
                className={`${inputClass} pl-9`}
              />
            </div>
          </Field>
          <Field label="Masuk sejak" htmlFor="hi-from">
            <input id="hi-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Masuk sampai" htmlFor="hi-to">
            <input id="hi-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <AreaCascadeSelect value={area} onChange={(next) => setArea(next)} depth="district_code" idPrefix="hi-area" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setStatus('');
              setCampaignId('');
              setChannel('');
              setArea(EMPTY_AREA);
              setPhoneInput('');
              setDateFrom('');
              setDateTo('');
            }}
            className={secondaryButton}
          >
            Reset Filter
          </button>
          <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
            <Plus className="w-4 h-4" />
            Tambah Minat Warga
          </button>
        </div>
      </div>

      {canVerify && selected.length > 0 && <BulkBar ids={selected} onDone={refresh} />}

      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : list.loading && list.items.length === 0 ? (
        <LoadingPanel />
      ) : list.items.length === 0 ? (
        <EmptyPanel title="Belum ada minat warga pada filter ini." />
      ) : (
        <div className={`${cardClass} p-0 overflow-x-auto`}>
          <table className="w-full text-xs">
            <thead className="text-left text-[#5B6474] dark:text-slate-400">
              <tr className="border-b border-[#E2E8F0] dark:border-[#1E3A5F]">
                {canVerify && (
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua di halaman ini"
                      checked={allSelected}
                      onChange={() => setSelected(allSelected ? [] : pageIds)}
                    />
                  </th>
                )}
                <th className="p-3">Warga</th>
                <th className="p-3">Nomor</th>
                <th className="p-3 hidden md:table-cell">Wilayah</th>
                <th className="p-3 hidden lg:table-cell">Kampanye</th>
                <th className="p-3 hidden xl:table-cell">Paket</th>
                <th className="p-3">Status</th>
                <th className="p-3 hidden sm:table-cell">Masuk</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((r) => {
                const s = INTEREST_STATUS[r.status];
                return (
                  <tr
                    key={r.id}
                    onClick={() => setOpenId(r.id)}
                    className="border-b last:border-0 border-[#E2E8F0] dark:border-[#1E3A5F] hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] cursor-pointer"
                  >
                    {canVerify && (
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${r.household_name ?? 'warga'}`}
                          disabled={r.anonymized}
                          checked={selected.includes(r.id)}
                          onChange={() => toggle(r.id)}
                        />
                      </td>
                    )}
                    <td className="p-3">
                      <p className="font-bold text-[#102F60] dark:text-white">{r.anonymized ? 'Data dihapus' : r.household_name ?? '-'}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{CAPTURE_CHANNEL[r.capture_channel]}</p>
                    </td>
                    <td className="p-3">
                      {r.phone ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="tabular-nums font-semibold">{r.phone}</span>
                          <WhatsAppButton phone={r.phone} compact />
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="p-3 hidden md:table-cell">{areaText(r) || '-'}</td>
                    <td className="p-3 hidden lg:table-cell">
                      <p className="font-semibold">{r.campaign_title ?? '-'}</p>
                      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{r.mosque_name ?? ''}</p>
                    </td>
                    <td className="p-3 hidden xl:table-cell">
                      <p className="font-semibold">{r.program_package_name ?? '-'}</p>
                      {r.program_package_monthly_price && (
                        <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                          {formatRupiah(r.program_package_monthly_price)} / bulan
                        </p>
                      )}
                    </td>
                    <td className="p-3">
                      <Badge tone={s.tone}>{s.label}</Badge>
                    </td>
                    <td className="p-3 hidden sm:table-cell whitespace-nowrap">{formatDate(r.submitted_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.hasMore && <LoadMoreButton onClick={list.loadMore} loading={list.loading} />}

      <ModalCard open={openId !== null} onClose={() => setOpenId(null)} title="Detail Minat Warga" maxWidthClass="max-w-2xl">
        {openId && (
          <InterestDetail
            key={openId}
            interestId={openId}
            canVerify={canVerify}
            onChanged={list.reload}
            onDeleted={() => {
              setOpenId(null);
              refresh();
            }}
          />
        )}
      </ModalCard>
      <ModalCard open={creating} onClose={() => setCreating(false)} title="Tambah Minat Warga" subtitle="Diinput tim platform atas permintaan warga" maxWidthClass="max-w-2xl">
        {creating && (
          <AssistedForm
            onCreated={(id) => {
              setCreating(false);
              refresh();
              setOpenId(id);
            }}
          />
        )}
      </ModalCard>
    </div>
  );
}

function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const action = useAction();
  const [target, setTarget] = useState<Target>('contacted');
  const [reason, setReason] = useState(INVALID_REASONS[0].code);
  return (
    <div className={`${cardClass} flex flex-col sm:flex-row sm:items-end gap-2`}>
      <p className="text-xs font-bold text-[#102F60] dark:text-white sm:mr-auto self-center">{ids.length} minat dipilih</p>
      <select aria-label="Ubah status terpilih" value={target} onChange={(e) => setTarget(e.target.value as Target)} className={`${inputClass} sm:w-56`}>
        {(['contacted', 'converted', 'closed', 'invalid', 'withdrawn'] as Target[]).map((t) => (
          <option key={t} value={t}>
            {TARGET_LABEL[t]}
          </option>
        ))}
      </select>
      {target === 'invalid' && (
        <select aria-label="Alasan" value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} sm:w-48`}>
          {INVALID_REASONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            const result = await bulkChangeInterestStatus({
              interest_ids: ids,
              to_status: target,
              reason_code: target === 'invalid' ? reason : null,
            });
            if (result.skipped.length > 0) {
              throw new Error(`${result.updated.length} diperbarui, ${result.skipped.length} dilewati karena statusnya tidak sesuai.`);
            }
          }, `${ids.length} minat diperbarui.`, onDone)
        }
        className={primaryButton}
      >
        Terapkan
      </button>
      <FormError message={action.error} />
    </div>
  );
}

function InterestDetail({
  interestId,
  canVerify,
  onChanged,
  onDeleted,
}: {
  interestId: string;
  canVerify: boolean;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const detail = useResource((signal) => getHouseholdInterest(interestId, signal), [interestId]);
  const action = useAction();
  const [reason, setReason] = useState(INVALID_REASONS[0].code);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.error) return <ApiErrorPanel error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <LoadingPanel />;
  const d = detail.data;
  const s = INTEREST_STATUS[d.status];
  const next = canVerify && !d.anonymized ? NEXT[d.status] ?? [] : [];
  const changed = () => {
    detail.reload();
    onChanged();
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={s.tone}>{s.label}</Badge>
        <span className="text-[#5B6474] dark:text-slate-300">
          {CAPTURE_CHANNEL[d.capture_channel]} · masuk {formatDateTime(d.submitted_at)}
        </span>
      </div>

      {d.anonymized ? (
        <p className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">Data kontak dan alamat rumah tangga ini sudah dihapus permanen. Hanya kode wilayah yang tersisa untuk statistik.</p>
      ) : editing ? (
        <ContactForm detail={d} onSaved={() => {
          setEditing(false);
          changed();
        }} onCancel={() => setEditing(false)} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Info label="Nama">{d.household_name ?? '-'}</Info>
          <Info label="Nomor telepon">
            {d.phone ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums">{d.phone}</span>
                <WhatsAppButton phone={d.phone} compact />
                <a href={`tel:${d.phone}`} className="inline-flex items-center gap-1 text-[#1769C2] font-bold">
                  <Phone className="w-3.5 h-3.5" />
                  Telepon
                </a>
              </div>
            ) : (
              '-'
            )}
          </Info>
          <Info label="Kontak yang disukai">{CONTACT_CHANNELS.find((c) => c.value === d.preferred_contact_channel)?.label ?? '-'}</Info>
          <Info label="Kebutuhan">{CONNECTIVITY_NEEDS.find((c) => c.value === d.connectivity_need)?.label ?? '-'}</Info>
          <Info label="Paket pilihan">
            {d.program_package_name
              ? `${d.program_package_name}${d.program_package_monthly_price ? ` — ${formatRupiah(d.program_package_monthly_price)} / bulan` : ''}`
              : '-'}
          </Info>
          <Info label="Alamat">
            {[d.address_line, areaText(d), d.province_name, d.postal_code].filter(Boolean).join(', ') || '-'}
          </Info>
          <Info label="Titik rumah">
            {d.latitude !== null && d.longitude !== null ? (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1769C2] font-bold"
              >
                Buka di Google Maps
              </a>
            ) : (
              '-'
            )}
          </Info>
          <Info label="Kampanye">{d.campaign_title ?? '-'}</Info>
          <Info label="Masjid">{d.mosque_name ?? '-'}</Info>
        </div>
      )}

      {!d.anonymized && !editing && (
        <button type="button" onClick={() => setEditing(true)} className={secondaryButton}>
          Ubah Kontak & Alamat
        </button>
      )}

      {next.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Tindak Lanjut</h3>
          {next.includes('invalid') && (
            <Field label="Alasan bila tidak memenuhi syarat" htmlFor="hi-reason">
              <select id="hi-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
                {INVALID_REASONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="flex flex-wrap gap-2">
            {next.map((t) => (
              <button
                key={t}
                type="button"
                disabled={action.busy}
                onClick={() =>
                  void action.run(
                    () => changeInterestStatus(d.id, { to_status: t, reason_code: t === 'invalid' ? reason : null }),
                    'Status minat diperbarui.',
                    changed,
                  )
                }
                className={t === 'contacted' || t === 'converted' ? successButton : t === 'invalid' ? dangerButton : secondaryButton}
              >
                {TARGET_LABEL[t]}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-1.5">
        <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Riwayat Status</h3>
        <ul className="space-y-1.5">
          {d.events.map((e) => (
            <li key={`${e.occurred_at}-${e.to_status}`} className="p-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
              <p className="font-semibold text-[#102F60] dark:text-white">
                {e.from_status ? `${INTEREST_STATUS[e.from_status]?.label ?? e.from_status} → ` : ''}
                {INTEREST_STATUS[e.to_status]?.label ?? e.to_status}
              </p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {formatDateTime(e.occurred_at)}
                {e.reason_code ? ` · ${INVALID_REASONS.find((r) => r.code === e.reason_code)?.label ?? e.reason_code}` : ''}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <FormError message={action.error} />

      {!d.anonymized && (
        <section className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-2">
          {confirmDelete ? (
            <>
              <p className="text-red-700 dark:text-red-300 font-semibold">
                Hapus permanen nama, nomor, alamat, dan titik rumah warga ini? Minat yang masih berjalan akan ditarik. Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={action.busy}
                  onClick={() => void action.run(() => deleteInterestHousehold(d.id), 'Data warga dihapus permanen.', onDeleted)}
                  className={dangerButton}
                >
                  Ya, Hapus Permanen
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className={secondaryButton}>
                  Batal
                </button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className={dangerButton}>
              Hapus Data Warga
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
      <p className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">{label}</p>
      <div className="font-semibold text-[#102F60] dark:text-white break-words">{children}</div>
    </div>
  );
}

interface AddressDraft {
  area: AreaSelection;
  addressLine: string;
  postalCode: string;
  point: LatLngPoint | null;
}

function AddressFields({ value, onChange, idPrefix }: { value: AddressDraft; onChange: (v: AddressDraft) => void; idPrefix: string }) {
  return (
    <div className="space-y-3">
      <AreaCascadeSelect value={value.area} onChange={(area) => onChange({ ...value, area })} required idPrefix={`${idPrefix}-area`} />
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
        <Field label="Alamat lengkap" htmlFor={`${idPrefix}-line`}>
          <input
            id={`${idPrefix}-line`}
            required
            minLength={5}
            maxLength={300}
            value={value.addressLine}
            onChange={(e) => onChange({ ...value, addressLine: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="Kode pos" htmlFor={`${idPrefix}-postal`}>
          <input
            id={`${idPrefix}-postal`}
            inputMode="numeric"
            pattern="[0-9]{5}"
            value={value.postalCode}
            onChange={(e) => onChange({ ...value, postalCode: e.target.value.replace(/[^0-9]/g, '').slice(0, 5) })}
            className={inputClass}
          />
        </Field>
      </div>
      <GoogleMapsLocationPicker
        label="Titik Lokasi Rumah di Google Maps"
        helperText="Ketuk peta atau geser pin ke titik rumah warga."
        value={value.point}
        defaultCenter={value.point ?? INDONESIA_CENTER}
        onChange={(point) => onChange({ ...value, point })}
        required
      />
    </div>
  );
}

function addressPayload(a: AddressDraft): InterestSubmission['address'] | null {
  if (!a.area.village_code || !a.point) return null;
  return {
    ...a.area,
    address_line: a.addressLine.trim(),
    postal_code: a.postalCode || null,
    latitude: Number(a.point.lat.toFixed(6)),
    longitude: Number(a.point.lng.toFixed(6)),
  };
}

function ContactForm({ detail, onSaved, onCancel }: { detail: HouseholdInterestDetail; onSaved: () => void; onCancel: () => void }) {
  const action = useAction();
  const [name, setName] = useState(detail.household_name ?? '');
  const [phone, setPhone] = useState(detail.phone ?? '');
  const [channel, setChannel] = useState(detail.preferred_contact_channel ?? 'whatsapp');
  const [changeAddress, setChangeAddress] = useState(false);
  const [address, setAddress] = useState<AddressDraft>({
    area: {
      province_code: detail.province_code,
      city_code: detail.city_code ?? '',
      district_code: detail.district_code ?? '',
      village_code: detail.village_code ?? '',
    },
    addressLine: detail.address_line ?? '',
    postalCode: detail.postal_code ?? '',
    point: detail.latitude !== null && detail.longitude !== null ? { lat: detail.latitude, lng: detail.longitude } : null,
  });
  const [localError, setLocalError] = useState<string | null>(null);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const payload = changeAddress ? addressPayload(address) : null;
        if (changeAddress && !payload) {
          setLocalError('Lengkapi wilayah sampai kelurahan dan titik rumah di peta.');
          return;
        }
        setLocalError(null);
        void action.run(
          () =>
            updateHouseholdContact(detail.id, {
              household_name: name.trim() !== detail.household_name ? name.trim() : null,
              phone: phone !== detail.phone ? phone : null,
              preferred_contact_channel: channel !== detail.preferred_contact_channel ? channel : null,
              address: payload,
            }),
          'Data warga diperbarui.',
          onSaved,
        );
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Field label="Nama" htmlFor="hc-name">
          <input id="hc-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Nomor telepon (angka saja)" htmlFor="hc-phone">
          <input
            id="hc-phone"
            required
            inputMode="numeric"
            pattern="[0-9]{8,15}"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
            className={inputClass}
          />
        </Field>
        <Field label="Kontak yang disukai" htmlFor="hc-channel">
          <select id="hc-channel" value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)} className={inputClass}>
            {CONTACT_CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <label className="inline-flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={changeAddress} onChange={(e) => setChangeAddress(e.target.checked)} />
        Ubah alamat dan titik rumah
      </label>
      {changeAddress && <AddressFields value={address} onChange={setAddress} idPrefix="hc" />}
      <FormError message={localError ?? action.error} />
      <div className="flex gap-2">
        <button type="submit" disabled={action.busy} className={primaryButton}>
          Simpan
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Batal
        </button>
      </div>
    </form>
  );
}

function AssistedForm({ onCreated }: { onCreated: (interestId: string) => void }) {
  const notice = useResource((signal) => getCurrentPrivacyNotice(signal), []);
  const campaigns = useResource((signal) => listPublicCampaigns({ acceptingOnly: true, limit: 100 }, signal), []);
  const packages = useResource((signal) => listProgramPackages(signal), []);
  const action = useAction();
  const [campaignId, setCampaignId] = useState('');
  const [packageCode, setPackageCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState<InterestSubmission['preferred_contact_channel']>('whatsapp');
  const [need, setNeed] = useState<InterestSubmission['connectivity_need']>('home_internet');
  const [address, setAddress] = useState<AddressDraft>({ area: EMPTY_AREA, addressLine: '', postalCode: '', point: null });
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [terms, setTerms] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [reference, setReference] = useState<{ ref: string; id: string } | null>(null);

  if (notice.error) return <ApiErrorPanel error={notice.error} onRetry={notice.reload} />;
  if (!notice.data) return <LoadingPanel />;
  const purposes = notice.data.purposes;

  if (reference) {
    return (
      <div className="space-y-3 text-xs">
        <p className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/35 text-[#15803D] dark:text-emerald-300 font-semibold">
          Minat warga tercatat dan langsung valid. Sampaikan kode pelacakan ini ke warga; kode hanya ditampilkan sekali.
        </p>
        <p className="text-base font-extrabold tabular-nums text-[#102F60] dark:text-white break-all">{reference.ref}</p>
        <button type="button" onClick={() => onCreated(reference.id)} className={primaryButton}>
          Lihat Data Warga
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3 text-xs"
      onSubmit={(e) => {
        e.preventDefault();
        const payload = addressPayload(address);
        const missing = purposes.filter((p) => p.required && !consents[p.purpose_code]);
        const problem = !campaignId
          ? 'Pilih kampanye.'
          : !packageCode
            ? 'Pilih paket internet yang diminati warga.'
          : !payload
            ? 'Lengkapi wilayah sampai kelurahan dan titik rumah di peta.'
            : missing.length > 0
              ? `Persetujuan wajib: ${missing.map((p) => p.name).join(', ')}.`
              : !terms
                ? 'Warga harus menyetujui ketentuan kampanye.'
                : null;
        setLocalError(problem);
        if (problem || !payload) return;
        void action.run(async () => {
          const created = await createAssistedInterest({
            campaign_id: campaignId,
            household_name: name.trim(),
            phone,
            address: payload,
            connectivity_need: need,
            preferred_contact_channel: channel,
            privacy_notice_version: notice.data!.version,
            consents: Object.fromEntries(purposes.map((p) => [p.purpose_code, Boolean(consents[p.purpose_code])])),
            campaign_terms_acknowledged: terms,
            program_package_code: packageCode,
          });
          setReference({ ref: created.public_reference, id: created.interest.id });
        }, 'Minat warga ditambahkan.');
      }}
    >
      <Field label="Kampanye" htmlFor="as-campaign">
        <select id="as-campaign" required value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className={inputClass}>
          <option value="">{campaigns.loading ? 'Memuat...' : 'Pilih kampanye yang menerima minat'}</option>
          {campaigns.data?.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Field label="Nama kepala keluarga" htmlFor="as-name">
          <input id="as-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Nomor telepon (angka saja)" htmlFor="as-phone">
          <input
            id="as-phone"
            required
            inputMode="numeric"
            pattern="[0-9]{8,15}"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
            className={inputClass}
          />
        </Field>
        <Field label="Kontak yang disukai" htmlFor="as-channel">
          <select id="as-channel" value={channel} onChange={(e) => setChannel(e.target.value as InterestSubmission['preferred_contact_channel'])} className={inputClass}>
            {CONTACT_CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Paket internet berbayar" htmlFor="as-package">
          <select id="as-package" required value={packageCode} onChange={(e) => setPackageCode(e.target.value)} className={inputClass}>
            <option value="">{packages.loading ? 'Memuat...' : packages.error ? 'Paket gagal dimuat' : 'Pilih paket'}</option>
            {packages.data?.map((p) => (
              <option key={p.code} value={p.code}>
                {p.download_speed_mbps} Mbps — {formatRupiah(p.monthly_price, p.currency)} / bulan
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kebutuhan internet" htmlFor="as-need">
          <select id="as-need" value={need} onChange={(e) => setNeed(e.target.value as InterestSubmission['connectivity_need'])} className={inputClass}>
            {CONNECTIVITY_NEEDS.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <AddressFields value={address} onChange={setAddress} idPrefix="as" />
      <fieldset className="space-y-2 p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
        <legend className="font-bold text-[#102F60] dark:text-white">Persetujuan warga (pemberitahuan privasi v{notice.data.version})</legend>
        <p className="text-[#5B6474] dark:text-slate-300">Bacakan pemberitahuan privasi kepada warga dan centang hanya yang mereka setujui.</p>
        {purposes.map((p) => (
          <label key={p.purpose_code} className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={Boolean(consents[p.purpose_code])}
              onChange={(e) => setConsents((prev) => ({ ...prev, [p.purpose_code]: e.target.checked }))}
              className="mt-0.5"
            />
            <span>
              <span className="font-semibold">{p.name}</span>
              {p.required ? ' (wajib)' : ' (opsional)'} · {p.description}
            </span>
          </label>
        ))}
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5" />
          <span>Warga memahami bahwa minat ini bukan langganan dan bukan jaminan pemasangan.</span>
        </label>
      </fieldset>
      <FormError message={localError ?? action.error} />
      <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>
        Simpan Minat Warga
      </button>
    </form>
  );
}
