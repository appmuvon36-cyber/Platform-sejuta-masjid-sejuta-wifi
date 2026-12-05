'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { useApp } from '@/lib/store/AppContext';
import type { AdminControlAuditLog } from '@/packages/schemas';
import { ModalCard } from '@/packages/ui/ModalCard';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Download,
  History,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

export default function AdminAuditPage() {
  const { adminAudits, dsrRequests, resolveDsrRequest, recordAdminAuditExport, showToast } =
    useApp();
  const [tab, setTab] = useState<'Audit' | 'Keamanan' | 'Kepatuhan'>('Audit');
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AdminControlAuditLog['severity']>(
    'ALL'
  );

  const [modalTitle, setModalTitle] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'CSV' | 'PDF'>('CSV');
  const [exportReason, setExportReason] = useState('');
  const [stepUpConfirmed, setStepUpConfirmed] = useState(false);

  const [dsrOpen, setDsrOpen] = useState(false);
  const [dsrReason, setDsrReason] = useState('Permintaan hak subjek data diverifikasi oleh DPO.');

  const cards = [
    {
      title: 'Log Aktivitas',
      sub: 'Riwayat semua aktivitas pengguna',
      domain: 'Audit' as const,
      icon: History,
    },
    {
      title: 'Akses & Keamanan',
      sub: '2FA, sesi, dan kebijakan akses',
      domain: 'Keamanan' as const,
      icon: Lock,
    },
    {
      title: 'Kepatuhan & Kebijakan',
      sub: 'Kebijakan privasi, data, dan regulasi',
      domain: 'Kepatuhan' as const,
      icon: ShieldCheck,
    },
    {
      title: 'Audit Sistem',
      sub: 'Pemeriksaan dan temuan berkala',
      domain: 'Audit' as const,
      icon: ClipboardCheck,
    },
  ];

  const tabAudits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adminAudits.filter((a) => {
      const matchTab = a.domain === tab;
      const matchSev = severityFilter === 'ALL' ? true : a.severity === severityFilter;
      const matchQ =
        !q ||
        a.action.toLowerCase().includes(q) ||
        a.actor.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q);
      return matchTab && matchSev && matchQ;
    });
  }, [adminAudits, tab, severityFilter, query]);

  const handleExportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportReason.trim() || !stepUpConfirmed) {
      showToast('Isi alasan ekspor dan konfirmasi persetujuan step-up keamanan.');
      return;
    }
    recordAdminAuditExport(`Domain ${tab}`, exportFormat, exportReason.trim());
    if (exportFormat === 'CSV' && typeof window !== 'undefined') {
      const rows = [
        ['Waktu', 'Domain', 'Aksi', 'Aktor', 'Tingkat', 'Alasan'].join(','),
        ...tabAudits.map((a) =>
          [a.timestamp, a.domain, `"${a.action}"`, a.actor, a.severity, `"${a.reason}"`].join(',')
        ),
      ].join('\n');
      const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit-log-${tab.toLowerCase()}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } else if (typeof window !== 'undefined') {
      window.print();
    }
    setExportReason('');
    setStepUpConfirmed(false);
    setExportOpen(false);
  };

  return (
    <AdminShell title="Audit & Keamanan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
            {(['Audit', 'Keamanan', 'Kepatuhan'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                  tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDsrOpen(true)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ShieldAlert className="w-4 h-4 text-[#B45309]" />
              Privasi DSR ({dsrRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="min-h-[40px] px-3 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Ekspor Log
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.title}
                type="button"
                onClick={() => {
                  setTab(c.domain);
                  setModalTitle(c.title);
                }}
                className="w-full rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 text-left hover:border-[#15803D]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#102F60] dark:text-white">{c.title}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">{c.sub}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
              </button>
            );
          })}
        </div>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5B6474] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari log aksi, aktor, atau alasan..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'ALL' | AdminControlAuditLog['severity'])
              }
              aria-label="Filter tingkat log audit"
              className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-bold"
            >
              <option value="ALL">Semua Tingkat</option>
              <option value="Info">Info</option>
              <option value="Peringatan">Peringatan</option>
              <option value="Sensitif">Sensitif</option>
            </select>
          </div>

          <div className="space-y-2 text-xs">
            {tabAudits.length === 0 ? (
              <p className="text-center py-4 text-[#5B6474] dark:text-slate-300">
                Tidak ada log pada filter saat ini.
              </p>
            ) : (
              tabAudits.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[#102F60] dark:text-white">{entry.action}</strong>
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold shrink-0">
                      {entry.severity}
                    </span>
                  </div>
                  <p className="text-[#5B6474] dark:text-slate-300">{entry.reason}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                    {entry.actor} • {entry.timestamp}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#5B6474] dark:text-slate-300">Status Kepatuhan</p>
            <p className="text-sm font-extrabold text-[#15803D] dark:text-emerald-300">
              Sesuai Ketentuan
            </p>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
              Terakhir diperbarui: 10 Okt 2026
            </p>
          </div>
        </div>
      </div>

      <ModalCard
        open={modalTitle !== null}
        onClose={() => setModalTitle(null)}
        title={modalTitle || 'Log Audit Control Plane'}
        subtitle={`Domain: ${tab}`}
      >
        <div className="space-y-2.5 text-xs">
          {tabAudits.map((entry) => (
            <div key={entry.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[#102F60] dark:text-white">{entry.action}</strong>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">
                  {entry.severity}
                </span>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">{entry.reason}</p>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400">
                {entry.actor} • {entry.timestamp}
              </p>
            </div>
          ))}
        </div>
      </ModalCard>

      <ModalCard
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Log Audit Terkendali (PRI-010)"
        subtitle={`Domain: ${tab} (${tabAudits.length} entri)`}
      >
        <form onSubmit={handleExportSubmit} className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] leading-relaxed">
            Setiap ekspor log keamanan &amp; audit wajib mencantumkan tujuan pemeriksaan resmi dan konfirmasi step-up otorisasi admin.
          </div>
          <div>
            <label className="block font-bold mb-1">Format File</label>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'CSV' | 'PDF')}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            >
              <option value="CSV">CSV (Dataset Audit Terstruktur)</option>
              <option value="PDF">PDF (Cetak Laporan Audit)</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">Alasan Ekspor Wajib *</label>
            <textarea
              rows={3}
              value={exportReason}
              onChange={(e) => setExportReason(e.target.value)}
              placeholder="Contoh: Pemeriksaan kepatuhan internal Triwulan IV..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
              required
            />
          </div>
          <label className="flex items-start gap-2 text-[11px] font-semibold">
            <input
              type="checkbox"
              checked={stepUpConfirmed}
              onChange={(e) => setStepUpConfirmed(e.target.checked)}
              className="mt-0.5 rounded accent-[#15803D]"
            />
            Saya mengonfirmasi otorisasi step-up admin dan menjaga kerahasiaan data hasil ekspor.
          </label>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white font-bold text-sm"
          >
            Sahkan &amp; Unduh Log Audit
          </button>
        </form>
      </ModalCard>

      <ModalCard
        open={dsrOpen}
        onClose={() => setDsrOpen(false)}
        title="Permintaan Privasi Subjek Data (DSR / ADM-012)"
        subtitle="Penarikan minat, pencabutan persetujuan & ekspor data warga"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Catatan Audit Penyelesaian</label>
            <input
              type="text"
              value={dsrReason}
              onChange={(e) => setDsrReason(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A]"
            />
          </div>
          {dsrRequests.map((req) => (
            <div
              key={req.id}
              className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[#102F60] dark:text-white">
                  {req.trackingCode} • {req.requestType}
                </strong>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    req.status === 'Selesai'
                      ? 'bg-emerald-50 text-[#15803D]'
                      : 'bg-amber-50 text-[#B45309]'
                  }`}
                >
                  {req.status}
                </span>
              </div>
              <p className="text-[#5B6474] dark:text-slate-300">{req.note}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#5B6474] dark:text-slate-400">
                  {req.submittedAt}
                </span>
                {req.status !== 'Selesai' && (
                  <button
                    type="button"
                    onClick={() => resolveDsrRequest(req.id, 'Selesai', dsrReason.trim() || 'Diselesaikan oleh Super Admin')}
                    className="min-h-[34px] px-3 rounded-lg bg-[#15803D] text-white text-[11px] font-bold"
                  >
                    Tandai Selesai
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </ModalCard>
    </AdminShell>
  );
}
