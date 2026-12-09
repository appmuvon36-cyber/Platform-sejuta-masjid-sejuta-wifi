'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useMyPartner } from '@/components/isp/useMyPartner';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, cardClass, secondaryButton } from '@/components/portal/Controls';
import { formatDate, formatDateTime } from '@/lib/api/labels';
import { DOCUMENT_REVIEW, DOCUMENT_SCAN, PARTNER_APPLICATION_STATUS, PARTNER_DOCUMENT_TYPE } from '@/lib/api/ispLabels';
import { useResource } from '@/lib/api/useResource';
import { listIspPartnerDocuments } from '@sejuta/api-client';
import { Building2, FileText, UploadCloud } from 'lucide-react';
import Link from 'next/link';

export default function IspProfilePage() {
  const mine = useMyPartner();
  const partner = mine.partner;
  const documents = useResource((signal) => listIspPartnerDocuments(partner?.id ?? '', signal), [partner?.id ?? ''], Boolean(partner));
  const canResubmit = partner?.application_status === 'draft' || partner?.application_status === 'changes_required';

  return (
    <IspShell title="Profil Perusahaan ISP" showBack backHref="/partner/account">
      <div className="max-w-2xl mx-auto space-y-5">
        {mine.error ? (
          <ApiErrorPanel error={mine.error} onRetry={mine.reload} />
        ) : !mine.data ? (
          <LoadingPanel />
        ) : !partner ? (
          <EmptyPanel title="Belum ada data mitra ISP">
            <Link href="/partner/register" className="font-bold text-[#15803D]">
              Daftar sebagai mitra ISP →
            </Link>
          </EmptyPanel>
        ) : (
          <>
            <section className={`${cardClass} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <Building2 className="w-6 h-6 text-[#15803D] shrink-0" />
                  <div className="min-w-0">
                    <h1 className="font-extrabold text-base text-[#102F60] dark:text-white truncate">{partner.organization_name}</h1>
                    <p className="text-xs text-[#5B6474] dark:text-slate-400">Terdaftar {formatDate(partner.created_at)}</p>
                  </div>
                </div>
                <Badge tone={partner.application_status === 'approved' ? 'green' : 'amber'}>
                  {PARTNER_APPLICATION_STATUS[partner.application_status]}
                </Badge>
              </div>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                Perubahan data legal perusahaan diajukan melalui tiket dukungan agar dapat diverifikasi ulang oleh platform.
              </p>
              <div className="flex flex-wrap gap-2">
                {canResubmit && (
                  <Link href="/partner/register" className={secondaryButton}>
                    <UploadCloud className="w-4 h-4" /> Lengkapi Dokumen
                  </Link>
                )}
                <Link href="/support/tickets/new?category=isp_job" className={secondaryButton}>
                  Ajukan Perubahan Data
                </Link>
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Dokumen Legal</h2>
              {documents.error ? (
                <ApiErrorPanel error={documents.error} onRetry={documents.reload} />
              ) : !documents.data ? (
                <LoadingPanel />
              ) : documents.data.length === 0 ? (
                <EmptyPanel title="Belum ada dokumen yang diunggah" />
              ) : (
                documents.data.map((d) => (
                  <div key={d.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-2`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-5 h-5 text-[#1769C2] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#102F60] dark:text-white">{PARTNER_DOCUMENT_TYPE[d.document_type] ?? d.document_type}</p>
                        <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">
                          {d.original_filename} • {formatDateTime(d.created_at)}
                          {d.valid_until ? ` • berlaku s.d. ${formatDate(d.valid_until)}` : ''}
                        </p>
                        {d.review_note && <p className="text-[11px] text-[#5B6474] dark:text-slate-400">Catatan: {d.review_note}</p>}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <Badge tone={d.scan_status === 'clean' ? 'green' : d.scan_status === 'pending' ? 'amber' : 'red'}>
                        {DOCUMENT_SCAN[d.scan_status] ?? d.scan_status}
                      </Badge>
                      <Badge tone={d.review_status === 'approved' ? 'green' : d.review_status === 'pending' ? 'amber' : 'red'}>
                        {DOCUMENT_REVIEW[d.review_status] ?? d.review_status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </IspShell>
  );
}
