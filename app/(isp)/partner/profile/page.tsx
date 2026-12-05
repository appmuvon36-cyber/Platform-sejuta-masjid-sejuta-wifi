'use client';

import { IspShell } from '@/components/isp/IspShell';
import { useApp } from '@/lib/store/AppContext';
import type { IspDocument } from '@/packages/schemas';
import { IspVerificationBadge } from '@/packages/ui/StatusBadge';
import { Building2, CheckCircle2, FileText, Save, UploadCloud, X } from 'lucide-react';
import { useState } from 'react';

export default function IspProfilePage() {
  const { ispPartners, ispSession, updateIspPartnerProfile, updateIspDocument } = useApp();
  const activeIsp = ispPartners.find((p) => p.id === ispSession.ispId) || ispPartners[0];

  const [companyName, setCompanyName] = useState(activeIsp.companyName);
  const [phone, setPhone] = useState(activeIsp.phone);
  const [email, setEmail] = useState(activeIsp.email);
  const [capacity, setCapacity] = useState(activeIsp.monthlyCapacityLabel);
  const [editingDoc, setEditingDoc] = useState<IspDocument | null>(null);
  const [newFileName, setNewFileName] = useState('');
  const [newFileSize, setNewFileSize] = useState('1.5 MB');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateIspPartnerProfile(activeIsp.id, {
      companyName: companyName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      monthlyCapacityLabel: capacity,
    });
  };

  return (
    <IspShell title="Profil Perusahaan ISP" showBack backHref="/partner/account">
      <div className="max-w-2xl mx-auto space-y-5">
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Building2 className="w-6 h-6 text-[#15803D]" />
              <div>
                <h1 className="font-extrabold text-base text-[#102F60] dark:text-white">
                  {activeIsp.companyName}
                </h1>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">
                  NIB: {activeIsp.nibNumber} • {activeIsp.businessType}
                </p>
              </div>
            </div>
            <IspVerificationBadge status={activeIsp.verificationStatus} />
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-bold block">Nama Perusahaan ISP</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold block">Email Resmi</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">No. Telepon NOC / CS</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold block">Kapasitas Pemasangan Bulanan</label>
              <input
                type="text"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[46px] px-5 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Simpan Perubahan Profil
            </button>
          </form>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-3 shadow-xs">
          <h2 className="font-bold text-sm text-[#102F60] dark:text-white">Dokumen Legalitas Terverifikasi</h2>
          <div className="space-y-2.5">
            {activeIsp.documents.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setEditingDoc(doc);
                  setNewFileName(doc.fileName || `${doc.title.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
                  setNewFileSize(doc.fileSize !== '-' ? doc.fileSize : '1.5 MB');
                }}
                className="w-full text-left p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] hover:border-[#15803D] transition flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[#15803D] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-[#102F60] dark:text-white truncate">{doc.title}</p>
                    <p className="text-[#5B6474] dark:text-slate-400 truncate">
                      {doc.uploaded ? `${doc.fileName} (${doc.fileSize})` : 'Opsional (belum diunggah)'}
                    </p>
                  </div>
                </div>
                {doc.verified ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Valid
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-[#1769C2] dark:text-[#56B8E8] shrink-0">
                    Perbarui
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Modal Perbarui Dokumen Legalitas */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-[#102F60] dark:text-white">
                  Perbarui Dokumen Legalitas
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">{editingDoc.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="w-full min-h-[46px] rounded-xl border-2 border-dashed border-[#15803D] bg-[#ECFDF5]/60 dark:bg-emerald-950/30 text-[#15803D] dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer px-4">
              <UploadCloud className="w-4 h-4" />
              <span>Pilih Berkas PDF Pengganti</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setNewFileName(file.name);
                  setNewFileSize(`${Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)} MB`);
                }}
              />
            </label>

            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Nama Berkas Tersimpan</label>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (!newFileName.trim()) return;
                updateIspDocument(activeIsp.id, editingDoc.id, {
                  uploaded: true,
                  fileName: newFileName.trim(),
                  fileSize: newFileSize,
                  verified: false,
                });
                setEditingDoc(null);
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold"
            >
              Simpan Pembaruan Dokumen
            </button>
          </div>
        </div>
      )}
    </IspShell>
  );
}
