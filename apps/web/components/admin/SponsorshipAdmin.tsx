'use client';

import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import {
  Badge,
  Field,
  FormError,
  Tabs,
  cardClass,
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  successButton,
  textareaClass,
} from '@/components/portal/Controls';
import { formatDate, formatDateTime, formatRupiah, parseRupiahInput, todayIso } from '@/lib/api/labels';
import {
  AGREEMENT_STATUS,
  ALLOCATION_PURPOSE,
  ALLOCATION_STATUS,
  APPLICATION_STATUS,
  ORGANIZATION_KIND,
  PAYMENT_STATUS,
  PROGRAM_TYPE,
  REPORT_STATUS,
  RISK_STATUS,
  SPONSOR_VERIFICATION,
} from '@/lib/api/sponsorLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import {
  activateAgreement,
  adminGetAgreement,
  adminListAgreements,
  adminListAllocations,
  adminListSponsorApplications,
  adminListSponsors,
  changeImpactReport,
  closeAgreement,
  createAgreement,
  createImpactReport,
  decideAllocation,
  decideSponsorApplication,
  listPublishedRegions,
  listSponsorshipOpportunities,
  newIdempotencyKey,
  proposeAllocation,
  releaseAllocation,
  updateAgreement,
  verifySponsor,
  type AgreementCreate,
  type AgreementView,
  type AllocationCreate,
  type AllocationView,
  type ApplicationView,
  type SponsorVerification,
  type SponsorView,
} from '@sejuta/api-client';
import { ModalCard } from '@sejuta/ui/ModalCard';
import { Plus } from 'lucide-react';
import React, { useState } from 'react';

type Tab = 'APLIKASI' | 'SPONSOR' | 'PERJANJIAN' | 'ALOKASI';

function StatusSelect({ value, onChange, labels, label }: { value: string; onChange: (v: string) => void; labels: Record<string, { label: string }>; label: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={`${inputClass} sm:w-56 font-bold`}>
      <option value="">Semua status</option>
      {Object.entries(labels).map(([k, v]) => (
        <option key={k} value={k}>{v.label}</option>
      ))}
    </select>
  );
}

export function SponsorshipAdmin({ caps }: { caps: Set<string> }) {
  const options: { id: Tab; label: string }[] = [
    ...(caps.has('sponsorship.application.review') ? [{ id: 'APLIKASI' as const, label: 'Aplikasi' }] : []),
    ...(caps.has('sponsorship.sponsor.read') ? [{ id: 'SPONSOR' as const, label: 'Sponsor' }] : []),
    ...(caps.has('sponsorship.agreement.read') ? [{ id: 'PERJANJIAN' as const, label: 'Perjanjian' }] : []),
    ...(caps.has('sponsorship.agreement.read') ? [{ id: 'ALOKASI' as const, label: 'Alokasi Dana' }] : []),
  ];
  const [tab, setTab] = useState<Tab>(options[0]?.id ?? 'APLIKASI');
  if (options.length === 0) return <EmptyPanel title="Akun Anda tidak memiliki izin modul sponsorship." />;
  return (
    <div className="space-y-4">
      <Tabs<Tab> value={tab} onChange={setTab} options={options} />
      {tab === 'APLIKASI' && <ApplicationsTab />}
      {tab === 'SPONSOR' && <SponsorsTab canVerify={caps.has('sponsorship.sponsor.verify')} />}
      {tab === 'PERJANJIAN' && <AgreementsTab canManage={caps.has('sponsorship.agreement.manage')} canActivate={caps.has('sponsorship.agreement.activate')} canAllocate={caps.has('sponsorship.allocation.create')} canPublish={caps.has('sponsorship.impact.publish')} />}
      {tab === 'ALOKASI' && <AllocationsTab canApprove={caps.has('sponsorship.allocation.approve')} canAllocate={caps.has('sponsorship.allocation.create')} />}
    </div>
  );
}

function ApplicationsTab() {
  const [status, setStatus] = useState('submitted');
  const list = useResource((signal) => adminListSponsorApplications(status || undefined, signal), [status]);
  const [deciding, setDeciding] = useState<{ app: ApplicationView; decision: 'review' | 'accept' | 'reject' } | null>(null);
  const [note, setNote] = useState('');
  const action = useAction();

  return (
    <>
      <StatusSelect value={status} onChange={setStatus} labels={APPLICATION_STATUS} label="Filter status aplikasi" />
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada aplikasi sponsor." />
      ) : (
        <div className="space-y-2">
          {list.data.map((a) => (
            <div key={a.id} className={`${cardClass} space-y-1.5 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#102F60] dark:text-white">{a.organization_name}</strong>
                <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">
                {a.reference_number} • {ORGANIZATION_KIND[a.organization_kind]} • minat {PROGRAM_TYPE[a.program_interest]}
                {a.intended_amount ? ` • rencana ${formatRupiah(a.intended_amount, a.currency)}` : ''}
              </p>
              <p className="text-[#5B6474] dark:text-slate-300">
                Kontak: {a.contact_name} • {a.contact_email} • {a.contact_phone}
                {a.registration_number ? ` • No. registrasi ${a.registration_number}` : ''}
              </p>
              {a.message && <p className="whitespace-pre-wrap">{a.message}</p>}
              {a.review_note && <p className="italic text-[#5B6474] dark:text-slate-300">Catatan peninjau: {a.review_note}</p>}
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Diajukan {formatDateTime(a.created_at)}</p>
              {(a.status === 'submitted' || a.status === 'under_review') && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {a.status === 'submitted' && (
                    <button type="button" onClick={() => setDeciding({ app: a, decision: 'review' })} className={secondaryButton}>Mulai Tinjau</button>
                  )}
                  <button type="button" onClick={() => setDeciding({ app: a, decision: 'accept' })} className={successButton}>Terima</button>
                  <button type="button" onClick={() => setDeciding({ app: a, decision: 'reject' })} className={dangerButton}>Tolak</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <ModalCard
        open={deciding !== null}
        onClose={() => setDeciding(null)}
        title={deciding?.decision === 'accept' ? 'Terima Aplikasi Sponsor' : deciding?.decision === 'reject' ? 'Tolak Aplikasi Sponsor' : 'Mulai Peninjauan'}
        subtitle={deciding?.app.organization_name}
      >
        {deciding && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(
                () => decideSponsorApplication(deciding.app.id, deciding.decision, note.trim() || null),
                'Keputusan aplikasi disimpan.',
                () => {
                  setDeciding(null);
                  setNote('');
                  list.reload();
                },
              );
            }}
          >
            {deciding.decision === 'accept' && (
              <p className="p-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-[11px]">
                Menerima aplikasi membuat organisasi sponsor berstatus menunggu verifikasi; verifikasi dilakukan di tab Sponsor.
              </p>
            )}
            <Field label={deciding.decision === 'reject' ? 'Alasan penolakan' : 'Catatan (opsional)'} htmlFor="app-note">
              <textarea id="app-note" rows={3} maxLength={1000} required={deciding.decision === 'reject'} minLength={deciding.decision === 'reject' ? 3 : undefined} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${deciding.decision === 'reject' ? dangerButton : successButton} w-full`}>Simpan Keputusan</button>
          </form>
        )}
      </ModalCard>
    </>
  );
}

function SponsorsTab({ canVerify }: { canVerify: boolean }) {
  const [status, setStatus] = useState('');
  const list = useResource((signal) => adminListSponsors(status || undefined, signal), [status]);
  const [target, setTarget] = useState<SponsorView | null>(null);
  const [form, setForm] = useState<SponsorVerification>({ decision: 'verified', risk_status: 'low', reason: null });
  const action = useAction();

  return (
    <>
      <StatusSelect value={status} onChange={setStatus} labels={SPONSOR_VERIFICATION} label="Filter status verifikasi" />
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Belum ada sponsor." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {list.data.map((s) => (
            <div key={s.id} className={`${cardClass} space-y-1.5 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[#102F60] dark:text-white">{s.display_name}</strong>
                <Badge tone={SPONSOR_VERIFICATION[s.verification_status].tone}>{SPONSOR_VERIFICATION[s.verification_status].label}</Badge>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">
                {ORGANIZATION_KIND[s.organization_kind]} • risiko {RISK_STATUS[s.risk_status]} • {s.active_agreement_count}/{s.agreement_count} perjanjian aktif
              </p>
              <p className="text-[#5B6474] dark:text-slate-300">{s.contact_email} • {s.contact_phone}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                Nama publik: {s.public_acknowledgement ? s.public_name ?? s.display_name : 'tidak ditampilkan'}
                {s.verified_at ? ` • diverifikasi ${formatDate(s.verified_at)}` : ''}
                {s.status_reason ? ` • ${s.status_reason}` : ''}
              </p>
              {canVerify && (
                <button
                  type="button"
                  onClick={() => {
                    setTarget(s);
                    setForm({ decision: s.verification_status === 'verified' ? 'suspended' : 'verified', risk_status: s.risk_status === 'unassessed' ? 'low' : s.risk_status, reason: null });
                  }}
                  className={secondaryButton}
                >
                  Ubah Verifikasi
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <ModalCard open={target !== null} onClose={() => setTarget(null)} title="Verifikasi Sponsor" subtitle={target?.display_name}>
        {target && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(() => verifySponsor(target.id, { ...form, reason: form.reason?.trim() || null }), 'Status sponsor diperbarui.', () => {
                setTarget(null);
                list.reload();
              });
            }}
          >
            <Field label="Keputusan" htmlFor="sponsor-decision">
              <select id="sponsor-decision" value={form.decision} onChange={(e) => setForm({ ...form, decision: e.target.value as SponsorVerification['decision'] })} className={inputClass}>
                <option value="verified">Verifikasi</option>
                <option value="rejected">Tolak</option>
                <option value="suspended">Tangguhkan</option>
              </select>
            </Field>
            <Field label="Penilaian risiko" htmlFor="sponsor-risk">
              <select id="sponsor-risk" value={form.risk_status} onChange={(e) => setForm({ ...form, risk_status: e.target.value as SponsorVerification['risk_status'] })} className={inputClass}>
                {Object.entries(RISK_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label={form.decision === 'verified' ? 'Catatan (opsional)' : 'Alasan'} htmlFor="sponsor-reason">
              <textarea id="sponsor-reason" rows={3} maxLength={1000} required={form.decision !== 'verified'} value={form.reason ?? ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={textareaClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan</button>
          </form>
        )}
      </ModalCard>
    </>
  );
}

const emptyAgreement = (): AgreementCreate => ({
  sponsor_id: '',
  agreement_number: '',
  title: '',
  program_type: 'mosque_wifi',
  committed_amount: '',
  currency: 'IDR',
  start_date: todayIso(),
  end_date: todayIso(),
  region_id: null,
  restrictions: null,
  agreement_document_reference: null,
});

function AgreementsTab({ canManage, canActivate, canAllocate, canPublish }: { canManage: boolean; canActivate: boolean; canAllocate: boolean; canPublish: boolean }) {
  const [status, setStatus] = useState('');
  const list = useResource((signal) => adminListAgreements({ status: status || undefined }, signal), [status]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusSelect value={status} onChange={setStatus} labels={AGREEMENT_STATUS} label="Filter status perjanjian" />
        {canManage && (
          <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
            <Plus className="w-4 h-4" /> Perjanjian Baru
          </button>
        )}
      </div>
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Belum ada perjanjian sponsorship." />
      ) : (
        <div className="space-y-2">
          {list.data.map((a) => (
            <AgreementCard key={a.id} agreement={a} onOpen={() => setOpenId(a.id)} />
          ))}
        </div>
      )}
      {creating && (
        <AgreementForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            list.reload();
          }}
        />
      )}
      {openId && <AgreementDialog agreementId={openId} canManage={canManage} canActivate={canActivate} canAllocate={canAllocate} canPublish={canPublish} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </>
  );
}

function AgreementCard({ agreement: a, onOpen }: { agreement: AgreementView; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`${cardClass} w-full text-left space-y-1.5 text-xs hover:border-[#15803D]`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[11px] text-[#5B6474] dark:text-slate-400">{a.agreement_number}</span>
        <Badge tone={AGREEMENT_STATUS[a.status].tone}>{AGREEMENT_STATUS[a.status].label}</Badge>
        <Badge tone={PAYMENT_STATUS[a.payment_status].tone}>{PAYMENT_STATUS[a.payment_status].label}</Badge>
      </div>
      <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{a.title}</p>
      <p className="text-[#5B6474] dark:text-slate-300">
        {a.sponsor_name} • {PROGRAM_TYPE[a.program_type]} • {formatDate(a.start_date)} – {formatDate(a.end_date)}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        {[
          ['Komitmen', a.committed_amount],
          ['Diterima', a.funded_amount],
          ['Dialokasikan', a.allocated_amount],
          ['Tersedia', a.available_amount],
        ].map(([label, value]) => (
          <div key={label} className="p-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <p className="text-[10px] text-[#5B6474] dark:text-slate-400">{label}</p>
            <p className="font-extrabold tabular-nums">{formatRupiah(value, a.currency)}</p>
          </div>
        ))}
      </div>
    </button>
  );
}

function AgreementForm({ existing, onClose, onSaved }: { existing?: AgreementView; onClose: () => void; onSaved: () => void }) {
  const sponsors = useResource((signal) => adminListSponsors('verified', signal), [], !existing);
  const regions = useResource((signal) => listPublishedRegions(signal), []);
  const [form, setForm] = useState<AgreementCreate>(() =>
    existing
      ? {
          sponsor_id: existing.sponsor_id,
          agreement_number: existing.agreement_number,
          title: existing.title,
          program_type: existing.program_type,
          committed_amount: existing.committed_amount,
          currency: existing.currency,
          start_date: existing.start_date,
          end_date: existing.end_date,
          region_id: existing.region_id,
          restrictions: existing.restrictions,
          agreement_document_reference: existing.agreement_document_reference,
        }
      : emptyAgreement(),
  );
  const [key] = useState(newIdempotencyKey);
  const action = useAction();
  const set = <K extends keyof AgreementCreate>(k: K, v: AgreementCreate[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      ...form,
      committed_amount: parseRupiahInput(String(form.committed_amount)),
      restrictions: form.restrictions?.trim() || null,
      agreement_document_reference: form.agreement_document_reference?.trim() || null,
    };
    void action.run(
      () => {
        if (!existing) return createAgreement(body, key);
        const { sponsor_id: _sponsor, currency: _currency, ...update } = body;
        return updateAgreement(existing.id, update);
      },
      existing ? 'Perjanjian diperbarui.' : 'Perjanjian dibuat sebagai draf.',
      onSaved,
    );
  };

  return (
    <ModalCard open onClose={onClose} title={existing ? 'Ubah Perjanjian' : 'Perjanjian Sponsorship Baru'} maxWidthClass="max-w-2xl">
      <form onSubmit={submit} className="space-y-3">
        {!existing && (
          <Field label="Sponsor terverifikasi" htmlFor="ag-sponsor">
            <select id="ag-sponsor" required value={form.sponsor_id} onChange={(e) => set('sponsor_id', e.target.value)} className={inputClass}>
              <option value="">Pilih sponsor</option>
              {(sponsors.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>{s.display_name}</option>
              ))}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Field label="Nomor perjanjian" htmlFor="ag-number">
            <input id="ag-number" required pattern="[A-Za-z0-9][A-Za-z0-9\/._\-]{2,63}" value={form.agreement_number} onChange={(e) => set('agreement_number', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Jenis program" htmlFor="ag-program">
            <select id="ag-program" value={form.program_type} onChange={(e) => set('program_type', e.target.value as AgreementCreate['program_type'])} className={inputClass}>
              {Object.entries(PROGRAM_TYPE).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Judul" htmlFor="ag-title">
          <input id="ag-title" required minLength={3} maxLength={160} value={form.title} onChange={(e) => set('title', e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Field label="Nilai komitmen (Rp)" htmlFor="ag-amount">
            <input id="ag-amount" required inputMode="decimal" value={String(form.committed_amount)} onChange={(e) => set('committed_amount', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Mulai" htmlFor="ag-start">
            <input id="ag-start" type="date" required value={form.start_date} onChange={(e) => set('start_date', e.target.value)} className={inputClass} />
          </Field>
          <Field label="Berakhir" htmlFor="ag-end">
            <input id="ag-end" type="date" required min={form.start_date} value={form.end_date} onChange={(e) => set('end_date', e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Wilayah program (opsional)" htmlFor="ag-region">
          <select id="ag-region" value={form.region_id ?? ''} onChange={(e) => set('region_id', e.target.value || null)} className={inputClass}>
            <option value="">Nasional / tanpa batas wilayah</option>
            {(regions.data ?? []).map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Batasan penggunaan dana (opsional)" htmlFor="ag-restrictions">
          <textarea id="ag-restrictions" rows={2} maxLength={2000} value={form.restrictions ?? ''} onChange={(e) => set('restrictions', e.target.value)} className={textareaClass} />
        </Field>
        <Field label="Referensi dokumen perjanjian (opsional)" htmlFor="ag-doc">
          <input id="ag-doc" maxLength={200} value={form.agreement_document_reference ?? ''} onChange={(e) => set('agreement_document_reference', e.target.value)} className={inputClass} />
        </Field>
        {sponsors.error ? <ApiErrorPanel error={sponsors.error} onRetry={sponsors.reload} /> : null}
        <FormError message={action.error} />
        <button type="submit" disabled={action.busy} className={`${primaryButton} w-full`}>Simpan</button>
      </form>
    </ModalCard>
  );
}

function AgreementDialog({
  agreementId,
  canManage,
  canActivate,
  canAllocate,
  canPublish,
  onClose,
  onChanged,
}: {
  agreementId: string;
  canManage: boolean;
  canActivate: boolean;
  canAllocate: boolean;
  canPublish: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useResource((signal) => adminGetAgreement(agreementId, signal), [agreementId]);
  const [mode, setMode] = useState<'view' | 'edit' | 'close' | 'allocate' | 'report'>('view');
  const action = useAction();
  const refresh = () => {
    setMode('view');
    detail.reload();
    onChanged();
  };

  const agreement = detail.data?.agreement;
  return (
    <>
      <ModalCard open={mode !== 'edit'} onClose={onClose} title={agreement?.title ?? 'Detail Perjanjian'} subtitle={agreement ? `${agreement.agreement_number} • ${agreement.sponsor_name}` : undefined} maxWidthClass="max-w-3xl">
        {detail.error ? (
          <ApiErrorPanel error={detail.error} onRetry={detail.reload} />
        ) : !detail.data || !agreement ? (
          <LoadingPanel />
        ) : (
          <div className="space-y-4 text-xs">
            <AgreementCard agreement={agreement} onOpen={() => undefined} />
            {agreement.restrictions && <p><strong>Batasan:</strong> {agreement.restrictions}</p>}
            {agreement.close_reason && <p><strong>Alasan penutupan:</strong> {agreement.close_reason}</p>}
            <FormError message={action.error} />
            {mode === 'view' && (
              <div className="flex flex-wrap gap-2">
                {canManage && agreement.status === 'draft' && (
                  <button type="button" onClick={() => setMode('edit')} className={secondaryButton}>Ubah</button>
                )}
                {canActivate && agreement.status === 'draft' && (
                  <button type="button" disabled={action.busy} onClick={() => void action.run(() => activateAgreement(agreement.id), 'Perjanjian diaktifkan.', refresh)} className={successButton}>
                      Aktifkan
                  </button>
                )}
                {canManage && agreement.status === 'active' && (
                  <button type="button" onClick={() => setMode('close')} className={dangerButton}>Tutup Perjanjian</button>
                )}
                {canAllocate && agreement.status === 'active' && (
                  <button type="button" onClick={() => setMode('allocate')} className={primaryButton}>Usulkan Alokasi</button>
                )}
                {canPublish && agreement.status !== 'draft' && (
                  <button type="button" onClick={() => setMode('report')} className={secondaryButton}>Buat Laporan Dampak</button>
                )}
              </div>
            )}
            {mode === 'close' && <CloseAgreementForm agreementId={agreement.id} onCancel={() => setMode('view')} onDone={refresh} />}
            {mode === 'allocate' && <AllocationForm agreementId={agreement.id} onCancel={() => setMode('view')} onDone={refresh} />}
            {mode === 'report' && <ImpactReportForm agreementId={agreement.id} onCancel={() => setMode('view')} onDone={refresh} />}

            <section className="space-y-2">
              <h3 className="font-extrabold text-[#102F60] dark:text-white">Alokasi</h3>
              {detail.data.allocations.length === 0 ? (
                <p className="text-[#5B6474] dark:text-slate-300">Belum ada alokasi.</p>
              ) : (
                detail.data.allocations.map((al) => <AllocationRow key={al.id} allocation={al} />)
              )}
            </section>

            <section className="space-y-2">
              <h3 className="font-extrabold text-[#102F60] dark:text-white">Laporan Dampak</h3>
              {detail.data.impact_reports.length === 0 ? (
                <p className="text-[#5B6474] dark:text-slate-300">Belum ada laporan dampak.</p>
              ) : (
                detail.data.impact_reports.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#102F60] dark:text-white">{r.title}</strong>
                      <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
                    </div>
                    <p className="text-[#5B6474] dark:text-slate-300">
                      {formatDate(r.period_start)} – {formatDate(r.period_end)} • {r.metrics.mosques_reached} masjid • {r.metrics.services_active} layanan aktif • dialokasikan {formatRupiah(r.metrics.allocated_amount)}
                    </p>
                    {canPublish && r.status !== 'withdrawn' && (
                      <button
                        type="button"
                        disabled={action.busy}
                        onClick={() => void action.run(() => changeImpactReport(r.id, r.status === 'draft' ? 'publish' : 'withdraw'), r.status === 'draft' ? 'Laporan diterbitkan.' : 'Laporan ditarik.', refresh)}
                        className="text-[11px] font-bold underline text-[#1769C2]"
                      >
                        {r.status === 'draft' ? 'Terbitkan ke sponsor' : 'Tarik laporan'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </ModalCard>
      {mode === 'edit' && agreement && <AgreementForm existing={agreement} onClose={() => setMode('view')} onSaved={refresh} />}
    </>
  );
}

function AllocationRow({ allocation: al, children }: { allocation: AllocationView; children?: React.ReactNode }) {
  return (
    <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-[#102F60] dark:text-white">
          {formatRupiah(al.allocated_amount, al.currency)} • {ALLOCATION_PURPOSE[al.purpose]}
        </strong>
        <Badge tone={ALLOCATION_STATUS[al.status].tone}>{ALLOCATION_STATUS[al.status].label}</Badge>
      </div>
      <p className="text-[#5B6474] dark:text-slate-300">
        {al.agreement_number} • {al.campaign_title ?? 'Layanan WiFi'}
        {al.mosque_name ? ` • ${al.mosque_name}` : ''}
      </p>
      {al.note && <p>{al.note}</p>}
      {al.decision_note && <p className="italic text-[#5B6474] dark:text-slate-300">Keputusan: {al.decision_note}</p>}
      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Diusulkan {formatDateTime(al.created_at)}</p>
      {children}
    </div>
  );
}

function CloseAgreementForm({ agreementId, onCancel, onDone }: { agreementId: string; onCancel: () => void; onDone: () => void }) {
  const [outcome, setOutcome] = useState<'completed' | 'terminated'>('completed');
  const [reason, setReason] = useState('');
  const action = useAction();
  return (
    <form
      className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(() => closeAgreement(agreementId, { outcome, reason: reason.trim() }), 'Perjanjian ditutup.', onDone);
      }}
    >
      <Field label="Hasil" htmlFor="close-outcome">
        <select id="close-outcome" value={outcome} onChange={(e) => setOutcome(e.target.value as 'completed' | 'terminated')} className={inputClass}>
          <option value="completed">Selesai sesuai perjanjian</option>
          <option value="terminated">Diakhiri lebih awal</option>
        </select>
      </Field>
      <Field label="Alasan" htmlFor="close-reason">
        <textarea id="close-reason" rows={3} required minLength={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className={textareaClass} />
      </Field>
      <FormError message={action.error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Batal</button>
        <button type="submit" disabled={action.busy} className={dangerButton}>Tutup Perjanjian</button>
      </div>
    </form>
  );
}

function AllocationForm({ agreementId, onCancel, onDone }: { agreementId: string; onCancel: () => void; onDone: () => void }) {
  const opportunities = useResource((signal) => listSponsorshipOpportunities(signal), []);
  const [target, setTarget] = useState('');
  const [form, setForm] = useState<AllocationCreate>({ allocated_amount: '', purpose: 'installation', campaign_id: null, service_id: null, note: null });
  const [key] = useState(newIdempotencyKey);
  const action = useAction();
  return (
    <form
      className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const [kind, targetId] = target.split(':');
        void action.run(
          () =>
            proposeAllocation(
              agreementId,
              {
                ...form,
                allocated_amount: parseRupiahInput(String(form.allocated_amount)),
                campaign_id: kind === 'campaign' ? targetId : null,
                service_id: kind === 'service' ? targetId : null,
                note: form.note?.trim() || null,
              },
              key,
            ),
          'Alokasi diusulkan dan menunggu persetujuan petugas lain.',
          onDone,
        );
      }}
    >
      <Field label="Sasaran" htmlFor="alloc-target" hint="Kampanye masjid yang terbit atau layanan WiFi yang berjalan.">
        <select id="alloc-target" required value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
          <option value="">Pilih sasaran</option>
          {(opportunities.data ?? []).map((o) => (
            <React.Fragment key={o.campaign_id}>
              <option value={`campaign:${o.campaign_id}`}>
                {o.mosque_name} – {o.campaign_title} ({o.valid_interest_count}/{o.target_interest_count} minat)
              </option>
              {o.service_id && <option value={`service:${o.service_id}`}>{o.mosque_name} – layanan WiFi ({o.service_status})</option>}
            </React.Fragment>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Field label="Nominal (Rp)" htmlFor="alloc-amount">
          <input id="alloc-amount" required inputMode="decimal" value={String(form.allocated_amount)} onChange={(e) => setForm({ ...form, allocated_amount: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Peruntukan" htmlFor="alloc-purpose">
          <select id="alloc-purpose" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value as AllocationCreate['purpose'] })} className={inputClass}>
            {Object.entries(ALLOCATION_PURPOSE).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Catatan (opsional)" htmlFor="alloc-note">
        <textarea id="alloc-note" rows={2} maxLength={1000} value={form.note ?? ''} onChange={(e) => setForm({ ...form, note: e.target.value })} className={textareaClass} />
      </Field>
      {opportunities.error ? <ApiErrorPanel error={opportunities.error} onRetry={opportunities.reload} /> : null}
      <FormError message={action.error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Batal</button>
        <button type="submit" disabled={action.busy} className={primaryButton}>Usulkan</button>
      </div>
    </form>
  );
}

function ImpactReportForm({ agreementId, onCancel, onDone }: { agreementId: string; onCancel: () => void; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState(todayIso());
  const [narrative, setNarrative] = useState('');
  const action = useAction();
  return (
    <form
      className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(
          () => createImpactReport(agreementId, { title: title.trim(), period_start: start, period_end: end, narrative: narrative.trim() || null }),
          'Laporan dampak dibuat sebagai draf. Metrik dihitung dari data platform.',
          onDone,
        );
      }}
    >
      <Field label="Judul laporan" htmlFor="rep-title">
        <input id="rep-title" required minLength={3} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Periode mulai" htmlFor="rep-start">
          <input id="rep-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Periode akhir" htmlFor="rep-end">
          <input id="rep-end" type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <Field label="Narasi (opsional)" htmlFor="rep-narrative">
        <textarea id="rep-narrative" rows={3} maxLength={4000} value={narrative} onChange={(e) => setNarrative(e.target.value)} className={textareaClass} />
      </Field>
      <FormError message={action.error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={secondaryButton}>Batal</button>
        <button type="submit" disabled={action.busy} className={primaryButton}>Buat Draf</button>
      </div>
    </form>
  );
}

function AllocationsTab({ canApprove, canAllocate }: { canApprove: boolean; canAllocate: boolean }) {
  const [status, setStatus] = useState('proposed');
  const list = useResource((signal) => adminListAllocations(status || undefined, signal), [status]);
  const [target, setTarget] = useState<{ allocation: AllocationView; mode: 'approved' | 'rejected' | 'release' } | null>(null);
  const [note, setNote] = useState('');
  const action = useAction();

  return (
    <>
      <StatusSelect value={status} onChange={setStatus} labels={ALLOCATION_STATUS} label="Filter status alokasi" />
      {list.error ? (
        <ApiErrorPanel error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingPanel />
      ) : list.data.length === 0 ? (
        <EmptyPanel title="Tidak ada alokasi." />
      ) : (
        <div className="space-y-2 text-xs">
          {list.data.map((al) => (
            <AllocationRow key={al.id} allocation={al}>
              <div className="flex flex-wrap gap-2 pt-1">
                {canApprove && al.status === 'proposed' && (
                  <>
                    <button type="button" onClick={() => setTarget({ allocation: al, mode: 'approved' })} className={successButton}>Setujui</button>
                    <button type="button" onClick={() => setTarget({ allocation: al, mode: 'rejected' })} className={secondaryButton}>Tolak</button>
                  </>
                )}
                {canAllocate && al.status === 'approved' && (
                  <button type="button" onClick={() => setTarget({ allocation: al, mode: 'release' })} className={secondaryButton}>Lepas Alokasi</button>
                )}
              </div>
            </AllocationRow>
          ))}
        </div>
      )}
      <ModalCard
        open={target !== null}
        onClose={() => setTarget(null)}
        title={target?.mode === 'approved' ? 'Setujui Alokasi' : target?.mode === 'rejected' ? 'Tolak Alokasi' : 'Lepas Alokasi'}
        subtitle={target ? `${formatRupiah(target.allocation.allocated_amount)} • ${target.allocation.agreement_number}` : undefined}
      >
        {target && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const text = note.trim();
              void action.run(
                () =>
                  target.mode === 'release'
                    ? releaseAllocation(target.allocation.id, text)
                    : decideAllocation(target.allocation.id, { decision: target.mode, note: text || null }),
                'Alokasi diperbarui.',
                () => {
                  setTarget(null);
                  setNote('');
                  list.reload();
                },
              );
            }}
          >
            {target.mode === 'approved' && (
              <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px]">
                Persetujuan harus diberikan oleh petugas selain pengusul (dual approval).
              </p>
            )}
            <Field label={target.mode === 'approved' ? 'Catatan (opsional)' : 'Alasan'} htmlFor="alloc-decision-note">
              <textarea id="alloc-decision-note" rows={3} maxLength={1000} required={target.mode !== 'approved'} minLength={target.mode !== 'approved' ? 3 : undefined} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
            </Field>
            <FormError message={action.error} />
            <button type="submit" disabled={action.busy} className={`${target.mode === 'approved' ? successButton : dangerButton} w-full`}>Simpan</button>
          </form>
        )}
      </ModalCard>
    </>
  );
}
