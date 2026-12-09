'use client';

import {
  listIspPartnerDocuments,
  listMyIspApplications,
  submitIspApplication,
  submitMyIspApplicationForReview,
  uploadIspPartnerDocument,
  type PartnerApplicationReceipt,
  type PartnerDocumentType,
} from '@sejuta/api-client';
import { AccountStep } from '@/components/auth/AccountStep';
import { apiErrorMessage } from '@/lib/api/messages';
import { useAuth } from '@/lib/auth/AuthContext';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, FileText, Loader2, UploadCloud } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const REQUIRED_DOCUMENTS: Array<{
  type: PartnerDocumentType;
  title: string;
  description: string;
}> = [
  { type: 'business_license', title: 'NIB / Izin Usaha', description: 'Dokumen legalitas usaha' },
  { type: 'deed_of_establishment', title: 'Akta Pendirian', description: 'Akta pendirian badan usaha' },
  { type: 'telecom_license', title: 'Izin Penyelenggaraan Telekomunikasi', description: 'Izin sesuai layanan ISP' },
];

/** A required legal document was not chosen; its message is shown as is. */
class MissingDocument extends Error {}

export default function IspRegisterPage() {
  const router = useRouter();
  const { status } = useAuth();
  const [application, setApplication] = useState<PartnerApplicationReceipt | null>(null);
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [licenseReference, setLicenseReference] = useState('');
  const [primaryContact, setPrimaryContact] = useState('');
  const [supportContact, setSupportContact] = useState('');
  const [files, setFiles] = useState<Partial<Record<PartnerDocumentType, File>>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const controller = new AbortController();
    listMyIspApplications(controller.signal)
      .then((items) => {
        const inReview = items.find((item) =>
          item.application_status === 'submitted' || item.application_status === 'under_review'
        );
        if (inReview) {
          router.replace('/partner/verification');
          return;
        }
        const resumable = items.find((item) =>
          item.application_status === 'draft' || item.application_status === 'changes_required'
        );
        if (resumable) setApplication(resumable);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(apiErrorMessage(cause));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [router, status]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      let current = application;
      if (!current) {
        current = await submitIspApplication({
          legal_name: legalName.trim(),
          display_name: displayName.trim(),
          registration_number: registrationNumber.trim(),
          license_reference: licenseReference.trim(),
          primary_contact: primaryContact.trim(),
          support_contact: supportContact.trim() || null,
        });
        setApplication(current);
      }

      const existing = await listIspPartnerDocuments(current.id);
      for (const document of REQUIRED_DOCUMENTS) {
        const alreadyUploaded = existing.some((item) => item.document_type === document.type);
        const file = files[document.type];
        if (!alreadyUploaded && file) {
          await uploadIspPartnerDocument(current.id, document.type, file);
        }
        if (!alreadyUploaded && !file) {
          throw new MissingDocument(`Dokumen ${document.title} belum dipilih.`);
        }
      }

      await submitMyIspApplicationForReview(current.id);
      router.push('/partner/verification');
    } catch (cause) {
      setError(cause instanceof MissingDocument ? cause.message : apiErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 py-6 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/partner/login" className="inline-flex items-center gap-2 text-sm font-bold text-[#102F60] dark:text-white">
            <ArrowLeft className="w-4 h-4" /> Registrasi Mitra ISP
          </Link>
          <span className="text-xs font-semibold text-[#5B6474] dark:text-slate-400">Pendaftaran resmi</span>
        </div>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Building2 className="w-6 h-6 text-[#1769C2]" />
            <div>
              <h1 className="text-base font-extrabold text-[#102F60] dark:text-white">Data Perusahaan ISP</h1>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">Data dikirim ke platform untuk proses verifikasi.</p>
            </div>
          </div>

          {status === 'anonymous' ? (
            <>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">
                Buat akun atau masuk terlebih dahulu. Aplikasi kemitraan dikaitkan dengan akun Anda agar statusnya dapat dipantau.
              </p>
              <AccountStep
                redirectTo="/partner/register"
                emailLabel="Email Penanggung Jawab *"
                createLabel="Buat Akun Mitra ISP"
                continueHint="melanjutkan pendaftaran mitra"
              />
            </>
          ) : status === 'unavailable' ? (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300">
              Layanan sedang tidak dapat dihubungi. Coba lagi sebentar lagi.
            </div>
          ) : loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-[#5B6474]"><Loader2 className="w-4 h-4 animate-spin" /> Memuat aplikasi Anda…</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {application && (
                <div className="rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-3 text-xs">
                  Aplikasi {application.organization_name} ditemukan dengan status {application.application_status}. Anda dapat melanjutkan dokumen yang belum diunggah.
                </div>
              )}

              {!application && (
                <>
                  {[
                    { label: 'Nama Legal Perusahaan', value: legalName, set: setLegalName, required: true },
                    { label: 'Nama Perusahaan / Brand', value: displayName, set: setDisplayName, required: true },
                    { label: 'NIB / Nomor Registrasi', value: registrationNumber, set: setRegistrationNumber, required: true },
                    { label: 'Referensi Izin Telekomunikasi', value: licenseReference, set: setLicenseReference, required: true },
                    { label: 'Kontak Utama (email / telepon)', value: primaryContact, set: setPrimaryContact, required: true },
                    { label: 'Kontak NOC / Dukungan (opsional)', value: supportContact, set: setSupportContact, required: false },
                  ].map((field) => (
                    <label key={field.label} className="block space-y-1.5">
                      <span className="text-xs font-bold">{field.label}{field.required ? ' *' : ''}</span>
                      <input
                        value={field.value}
                        onChange={(event) => field.set(event.target.value)}
                        required={field.required}
                        maxLength={200}
                        className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                      />
                    </label>
                  ))}
                </>
              )}

              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Dokumen Legalitas</h2>
                  <p className="text-xs text-[#5B6474] dark:text-slate-400">PDF, JPEG atau PNG. Maksimal 10 MB per dokumen.</p>
                </div>
                {REQUIRED_DOCUMENTS.map((document) => (
                  <label key={document.type} className="block rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 space-y-2">
                    <span className="flex items-center gap-2 text-xs font-bold"><FileText className="w-4 h-4 text-[#1769C2]" />{document.title} *</span>
                    <span className="block text-[11px] text-[#5B6474] dark:text-slate-400">{document.description}</span>
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#1769C2]">
                      <UploadCloud className="w-4 h-4" /> {files[document.type]?.name ?? 'Pilih dokumen'}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      required={!application}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) setFiles((current) => ({ ...current, [document.type]: file }));
                      }}
                      className="block w-full text-xs"
                    />
                  </label>
                ))}
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-3 flex gap-2 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || loading}
                className="w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {submitting ? 'Mengirim aplikasi…' : 'Kirim untuk Verifikasi'}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
