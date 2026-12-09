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
  textareaClass,
} from '@/components/portal/Controls';
import { MOSQUE_TYPE_LABELS, formatDate, formatDateTime } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { DOCUMENT_REVIEW, DOCUMENT_SCAN, DOCUMENT_TYPE_LABELS, MOSQUE_VERIFICATION } from '@/lib/api/reviewLabels';
import { useAction } from '@/lib/api/useAction';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { useApp } from '@/lib/store/AppContext';
import {
  assignMosqueRegion,
  decideMosque,
  getMosqueDocumentLink,
  listAdminMosques,
  listMosqueDocuments,
  listPublishedRegions,
  reviewMosqueDocument,
  type AdminMosqueView,
  type MosqueDecision,
  type MosqueDocumentView,
  type MosqueVerificationStatus,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Building2, Download, MapPin, Search } from 'lucide-react';
import React, { useState } from 'react';

type Decision = MosqueDecision['decision'];

const DECISIONS: Record<string, { decision: Decision; label: string; tone: 'success' | 'danger' | 'primary' }[]> = {
  submitted: [{ decision: 'under_review', label: 'Mulai Peninjauan', tone: 'primary' }],
  under_review: [
    { decision: 'verified', label: 'Verifikasi Masjid', tone: 'success' },
    { decision: 'rejected', label: 'Tolak Pengajuan', tone: 'danger' },
  ],
  verified: [{ decision: 'suspended', label: 'Tangguhkan', tone: 'danger' }],
  suspended: [{ decision: 'verified', label: 'Pulihkan Verifikasi', tone: 'success' }],
};

const STATUS_FILTERS: { id: '' | MosqueVerificationStatus; label: string }[] = [
  { id: '', label: 'Semua status' },
  { id: 'submitted', label: 'Diajukan' },
  { id: 'under_review', label: 'Dalam Peninjauan' },
  { id: 'verified', label: 'Terverifikasi' },
  { id: 'rejected', label: 'Ditolak' },
  { id: 'suspended', label: 'Ditangguhkan' },
  { id: 'draft', label: 'Draf' },
];

function areaText(m: AdminMosqueView): string {
  return [m.village_name && `Kel. ${m.village_name}`, m.district_name && `Kec. ${m.district_name}`, m.city_name, m.province_name]
    .filter(Boolean)
    .join(', ');
}

export function MosqueReview({ caps }: { caps: Set<string> }) {
  const [status, setStatus] = useState<'' | MosqueVerificationStatus>('submitted');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const list = useResource(
    (signal) => listAdminMosques({ status: status || undefined, q: q.length >= 2 ? q : undefined }, signal),
    [status, q],
  );
  const [selected, setSelected] = useState<AdminMosqueView | null>(null);

  const onChanged = (next: AdminMosqueView) => {
    setSelected(next);
    list.reload();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6474]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama masjid, lembaga, atau kota"
            aria-label="Cari masjid"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | MosqueVerificationStatus)}
          aria-label="Filter status verifikasi"
          className={`${inputClass} sm:w-56`}
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada masjid pada filter ini." />
      ) : (
        <div className="space-y-2">
          {list.data.map((m) => {
            const s = MOSQUE_VERIFICATION[m.verification_status];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelected(m)}
                className={`${cardClass} w-full text-left flex items-start gap-3 hover:border-[#15803D]`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white truncate">{m.name}</p>
                    <Badge tone={s.tone}>{s.label}</Badge>
                  </div>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{m.organization_legal_name}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {m.city_name ?? 'Alamat belum lengkap'} · {m.region ? `Wilayah ${m.region.name}` : 'Belum ada wilayah operasional'}
                  </p>
                  {m.submitted_at && (
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Diajukan {formatDateTime(m.submitted_at)}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected?.organization_legal_name}
        maxWidthClass="max-w-2xl"
      >
        {selected && <MosqueDetail key={selected.id} mosque={selected} caps={caps} onChanged={onChanged} />}
      </ModalCard>
    </div>
  );
}

function MosqueDetail({
  mosque,
  caps,
  onChanged,
}: {
  mosque: AdminMosqueView;
  caps: Set<string>;
  onChanged: (m: AdminMosqueView) => void;
}) {
  const action = useAction();
  const [note, setNote] = useState('');
  const [noteMissing, setNoteMissing] = useState(false);
  const canVerify = caps.has('mosque.verify');
  const canAssign = caps.has('mosque.update_scoped');
  const canReviewDocs = caps.has('mosque.document.review');
  const status = MOSQUE_VERIFICATION[mosque.verification_status];
  const decisions = canVerify ? DECISIONS[mosque.verification_status] ?? [] : [];

  const decide = (decision: Decision) => {
    const trimmed = note.trim();
    const missing = (decision === 'rejected' || decision === 'suspended') && trimmed.length < 3;
    setNoteMissing(missing);
    if (missing) return;
    void action.run(
      async () => onChanged(await decideMosque(mosque.id, { decision, note: trimmed || null })),
      'Status verifikasi masjid diperbarui.',
      () => setNote(''),
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Info label="Status verifikasi">
          <Badge tone={status.tone}>{status.label}</Badge>
        </Info>
        <Info label="Status organisasi">{mosque.organization_status === 'approved' ? 'Disetujui' : mosque.organization_status === 'pending' ? 'Menunggu' : mosque.organization_status === 'rejected' ? 'Ditolak' : 'Ditangguhkan'}</Info>
        <Info label="Jenis">{mosque.mosque_type ? MOSQUE_TYPE_LABELS[mosque.mosque_type] ?? mosque.mosque_type : '-'}</Info>
        <Info label="Nomor registrasi">{mosque.registration_number ?? '-'}</Info>
        <Info label="Alamat">{[mosque.address_line, areaText(mosque)].filter(Boolean).join(', ') || '-'}</Info>
        <Info label="Kampanye / dokumen">
          {mosque.campaign_count} kampanye · {mosque.document_count} dokumen
        </Info>
        <Info label="Diajukan">{formatDate(mosque.submitted_at) || '-'}</Info>
        <Info label="Terverifikasi">{formatDate(mosque.verified_at) || '-'}</Info>
      </div>
      {mosque.verification_note && (
        <p className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A]">
          <span className="font-bold">Catatan verifikasi terakhir:</span> {mosque.verification_note}
        </p>
      )}

      {canAssign && <RegionAssign mosque={mosque} onChanged={onChanged} />}
      {canReviewDocs && <DocumentList mosqueId={mosque.id} />}

      {decisions.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Keputusan Verifikasi</h3>
          <Field label="Catatan (wajib untuk menolak atau menangguhkan)" htmlFor="verification-note">
            <textarea
              id="verification-note"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={textareaClass}
            />
          </Field>
          {mosque.verification_status === 'under_review' && !mosque.region && (
            <p className="text-[11px] text-[#B45309]">Tetapkan wilayah operasional sebelum memverifikasi masjid.</p>
          )}
          <FormError message={noteMissing ? 'Catatan minimal 3 karakter wajib diisi untuk keputusan ini.' : action.error} />
          <div className="flex flex-wrap gap-2">
            {decisions.map((d) => (
              <button
                key={d.decision}
                type="button"
                disabled={action.busy}
                onClick={() => decide(d.decision)}
                className={d.tone === 'success' ? successButton : d.tone === 'danger' ? dangerButton : primaryButton}
              >
                {d.label}
              </button>
            ))}
          </div>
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

function RegionAssign({ mosque, onChanged }: { mosque: AdminMosqueView; onChanged: (m: AdminMosqueView) => void }) {
  const regions = useResource((signal) => listPublishedRegions(signal), []);
  const action = useAction();
  const [regionId, setRegionId] = useState(mosque.region?.id ?? mosque.suggested_region?.id ?? '');

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Wilayah Operasional</h3>
      {regions.error ? (
        <ApiErrorPanel error={regions.error} onRetry={regions.reload} />
      ) : !regions.data ? (
        <p className="text-[#5B6474]">Memuat wilayah...</p>
      ) : regions.data.length === 0 ? (
        <p className="text-[#5B6474] dark:text-slate-300">Belum ada wilayah operasional aktif. Buat dan aktifkan wilayah di tab Wilayah Operasional.</p>
      ) : (
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!regionId) return;
            void action.run(async () => onChanged(await assignMosqueRegion(mosque.id, regionId)), 'Wilayah operasional masjid disimpan.');
          }}
        >
          <select
            value={regionId}
            onChange={(e) => setRegionId(e.target.value)}
            aria-label="Wilayah operasional"
            className={`${inputClass} flex-1`}
          >
            <option value="">Pilih wilayah</option>
            {regions.data.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {mosque.suggested_region?.id === r.id ? ' (sesuai alamat)' : ''}
              </option>
            ))}
          </select>
          <button type="submit" disabled={action.busy || !regionId || regionId === mosque.region?.id} className={secondaryButton}>
            Simpan Wilayah
          </button>
        </form>
      )}
      <FormError message={action.error} />
    </section>
  );
}

function DocumentList({ mosqueId }: { mosqueId: string }) {
  const docs = useResource((signal) => listMosqueDocuments(mosqueId, signal), [mosqueId]);
  const { showToast } = useApp();
  const action = useAction();
  const [rejecting, setRejecting] = useState<MosqueDocumentView | null>(null);
  const [note, setNote] = useState('');

  const open = async (doc: MosqueDocumentView) => {
    try {
      const link = await getMosqueDocumentLink(mosqueId, doc.id);
      window.open(link.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      showToast(apiErrorMessage(error, 'Tautan dokumen gagal dibuat.'));
    }
  };

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-extrabold text-[#102F60] dark:text-white">Dokumen Verifikasi</h3>
      {docs.error ? (
        <ApiErrorPanel error={docs.error} onRetry={docs.reload} />
      ) : !docs.data ? (
        <p className="text-[#5B6474]">Memuat dokumen...</p>
      ) : docs.data.length === 0 ? (
        <p className="text-[#5B6474] dark:text-slate-300">Pengurus belum mengunggah dokumen.</p>
      ) : (
        <div className="space-y-2">
          {docs.data.map((doc) => (
            <div key={doc.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-[#102F60] dark:text-white">{DOCUMENT_TYPE_LABELS[doc.document_type]}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">
                    {doc.original_filename} · {formatDate(doc.created_at)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={DOCUMENT_REVIEW[doc.review_status].tone}>{DOCUMENT_REVIEW[doc.review_status].label}</Badge>
                  <Badge tone={DOCUMENT_SCAN[doc.scan_status].tone}>{DOCUMENT_SCAN[doc.scan_status].label}</Badge>
                </div>
              </div>
              {doc.review_note && <p className="text-[11px]">Catatan: {doc.review_note}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void open(doc)} className={secondaryButton}>
                  <Download className="w-4 h-4" />
                  Lihat
                </button>
                {doc.review_status === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={action.busy || doc.scan_status !== 'clean'}
                      title={doc.scan_status !== 'clean' ? 'Dokumen baru bisa disetujui setelah lolos pemindaian.' : undefined}
                      onClick={() =>
                        void action.run(
                          () => reviewMosqueDocument(mosqueId, doc.id, { decision: 'approved', note: null }),
                          'Dokumen disetujui.',
                          docs.reload,
                        )
                      }
                      className={successButton}
                    >
                      Setujui
                    </button>
                    <button type="button" disabled={action.busy} onClick={() => setRejecting(doc)} className={dangerButton}>
                      Tolak
                    </button>
                  </>
                )}
              </div>
              {rejecting?.id === doc.id && (
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void action.run(
                      () => reviewMosqueDocument(mosqueId, doc.id, { decision: 'rejected', note: note.trim() }),
                      'Dokumen ditolak.',
                      () => {
                        setRejecting(null);
                        setNote('');
                        docs.reload();
                      },
                    );
                  }}
                >
                  <textarea
                    rows={2}
                    required
                    minLength={3}
                    maxLength={1000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Alasan penolakan dokumen"
                    aria-label="Alasan penolakan dokumen"
                    className={textareaClass}
                  />
                  <div className="flex gap-2">
                    <button type="submit" disabled={action.busy} className={dangerButton}>
                      Kirim Penolakan
                    </button>
                    <button type="button" onClick={() => setRejecting(null)} className={secondaryButton}>
                      Batal
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
      <FormError message={action.error} />
    </section>
  );
}
