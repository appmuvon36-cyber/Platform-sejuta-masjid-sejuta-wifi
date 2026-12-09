'use client';

import { AccountStep } from '@/components/auth/AccountStep';
import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, inputClass, secondaryButton, successButton, textareaClass } from '@/components/portal/Controls';
import { formatDate, formatRupiah, parseRupiahInput } from '@/lib/api/labels';
import { APPLICATION_STATUS, ORGANIZATION_KIND, PROGRAM_TYPE } from '@/lib/api/sponsorLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { useAuth } from '@/lib/auth/AuthContext';
import {
  listMySponsorApplications,
  newIdempotencyKey,
  submitSponsorApplication,
  withdrawSponsorApplication,
  type ApplicationCreate,
  type ApplicationView,
} from '@sejuta/api-client';
import { ArrowLeft, HandHeart, Loader2 } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

export default function SponsorRegisterPage() {
  const { status } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] py-6 px-4">
      <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-7 shadow-xl space-y-5">
        <div className="flex items-center gap-3">
          <Link
            href="/sponsor/login"
            aria-label="Kembali"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#102F60] dark:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">Registrasi Sponsor/CSR</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Kemitraan Program WiFi Masjid</p>
          </div>
        </div>

        {status === 'loading' ? (
          <div className="flex items-center gap-2 py-6 text-sm text-[#5B6474]">
            <Loader2 className="w-4 h-4 animate-spin" /> Memeriksa sesi…
          </div>
        ) : status === 'unavailable' ? (
          <ApiErrorPanel error={new Error('Layanan sedang tidak dapat dihubungi. Coba lagi sebentar lagi.')} />
        ) : status === 'anonymous' ? (
          <>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Buat akun atau masuk terlebih dahulu. Pengajuan sponsor dikaitkan dengan akun Anda agar statusnya dapat
              dipantau.
            </p>
            <AccountStep
              redirectTo="/sponsor/register"
              emailLabel="Email Penanggung Jawab *"
              createLabel="Buat Akun Sponsor"
              continueHint="lanjutkan pengajuan sponsor"
            />
          </>
        ) : (
          <Applications />
        )}
      </div>
    </div>
  );
}

function Applications() {
  const applications = useResource((signal) => listMySponsorApplications(signal), []);
  const action = useAction();
  const open = applications.data?.find((a) => a.status === 'submitted' || a.status === 'under_review');

  if (applications.error) return <ApiErrorPanel error={applications.error} onRetry={applications.reload} />;
  if (!applications.data) return <LoadingPanel />;

  return (
    <div className="space-y-4">
      {applications.data.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Pengajuan Saya</h2>
          {applications.data.map((a) => (
            <ApplicationCard
              key={a.id}
              application={a}
              busy={action.busy}
              onWithdraw={() =>
                void action.run(() => withdrawSponsorApplication(a.id), 'Pengajuan ditarik', applications.reload)
              }
            />
          ))}
          <FormError message={action.error} />
        </section>
      )}
      {open ? (
        <p className="text-xs rounded-xl bg-[#EBF5FB] dark:bg-[#0F1F3A] p-3 text-[#102F60] dark:text-slate-200">
          Pengajuan {open.reference_number} sedang diproses tim platform. Anda akan menerima notifikasi setelah ditinjau.
        </p>
      ) : (
        <ApplicationForm onSubmitted={applications.reload} />
      )}
    </div>
  );
}

function ApplicationCard({ application, busy, onWithdraw }: { application: ApplicationView; busy: boolean; onWithdraw: () => void }) {
  const statusInfo = APPLICATION_STATUS[application.status];
  const pending = application.status === 'submitted' || application.status === 'under_review';
  return (
    <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 space-y-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-[#102F60] dark:text-white truncate">{application.organization_name}</p>
        <Badge tone={statusInfo?.tone ?? 'slate'}>{statusInfo?.label ?? application.status}</Badge>
      </div>
      <p className="text-[#5B6474] dark:text-slate-400">
        {application.reference_number} • {PROGRAM_TYPE[application.program_interest] ?? application.program_interest} •{' '}
        {formatDate(application.created_at)}
      </p>
      {application.review_note && <p>Catatan tim platform: {application.review_note}</p>}
      {application.status === 'accepted' && (
        <Link href="/sponsor/login" className="font-bold text-[#15803D]">
          Masuk ke Portal Sponsor →
        </Link>
      )}
      {pending && (
        <button type="button" disabled={busy} onClick={onWithdraw} className={`${secondaryButton} w-full`}>
          Tarik Pengajuan
        </button>
      )}
    </div>
  );
}

function ApplicationForm({ onSubmitted }: { onSubmitted: () => void }) {
  const action = useAction();
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [form, setForm] = useState({
    organization_name: '',
    organization_kind: 'company' as ApplicationCreate['organization_kind'],
    registration_number: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    program_interest: 'mosque_wifi' as ApplicationCreate['program_interest'],
    intended_amount: '',
    message: '',
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body: ApplicationCreate = {
      organization_name: form.organization_name.trim(),
      organization_kind: form.organization_kind,
      registration_number: form.registration_number.trim() || null,
      contact_name: form.contact_name.trim(),
      contact_email: form.contact_email.trim(),
      contact_phone: form.contact_phone.replace(/\D/g, ''),
      program_interest: form.program_interest,
      intended_amount: form.intended_amount || null,
      message: form.message.trim() || null,
    };
    void action.run(() => submitSponsorApplication(body, idempotencyKey), 'Pengajuan sponsor terkirim', onSubmitted);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-[#102F60] dark:text-white">
        <HandHeart className="w-4 h-4 text-[#15803D]" /> Data Organisasi
      </div>
      <Field label="Nama Organisasi *" htmlFor="org-name">
        <input id="org-name" required minLength={2} maxLength={200} value={form.organization_name} onChange={(e) => set('organization_name', e.target.value)} className={inputClass} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Jenis Organisasi *" htmlFor="org-kind">
          <select id="org-kind" value={form.organization_kind} onChange={(e) => set('organization_kind', e.target.value as ApplicationCreate['organization_kind'])} className={inputClass}>
            {Object.entries(ORGANIZATION_KIND).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="No. Registrasi (NIB/SK)" htmlFor="org-reg">
          <input id="org-reg" maxLength={100} value={form.registration_number} onChange={(e) => set('registration_number', e.target.value)} className={inputClass} />
        </Field>
      </div>
      <Field label="Nama Penanggung Jawab *" htmlFor="contact-name">
        <input id="contact-name" required minLength={2} maxLength={120} value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} className={inputClass} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Email Resmi *" htmlFor="contact-email">
          <input id="contact-email" type="email" required maxLength={254} value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} className={inputClass} />
        </Field>
        <Field label="No. Kontak *" htmlFor="contact-phone" hint="Angka saja, 8–15 digit.">
          <input id="contact-phone" inputMode="numeric" required pattern="[0-9]{8,15}" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} className={inputClass} />
        </Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Minat Program *" htmlFor="program">
          <select id="program" value={form.program_interest} onChange={(e) => set('program_interest', e.target.value as ApplicationCreate['program_interest'])} className={inputClass}>
            {Object.entries(PROGRAM_TYPE).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Perkiraan Dana (Rp)" htmlFor="amount" hint={form.intended_amount ? formatRupiah(form.intended_amount) : undefined}>
          <input id="amount" inputMode="numeric" value={form.intended_amount} onChange={(e) => set('intended_amount', parseRupiahInput(e.target.value))} className={inputClass} />
        </Field>
      </div>
      <Field label="Pesan untuk Tim Platform" htmlFor="message">
        <textarea id="message" rows={3} maxLength={2000} value={form.message} onChange={(e) => set('message', e.target.value)} className={textareaClass} />
      </Field>
      <FormError message={action.error} />
      <button type="submit" disabled={action.busy} className={`${successButton} w-full`}>
        Kirim Pengajuan
      </button>
      <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
        Tim platform meninjau pengajuan dan menghubungi penanggung jawab. Perjanjian kerja sama dibuat setelah pengajuan
        diterima.
      </p>
    </form>
  );
}
