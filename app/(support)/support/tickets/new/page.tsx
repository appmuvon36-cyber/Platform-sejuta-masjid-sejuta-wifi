'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import type { PortalSupportTicket } from '@/packages/schemas';
import { Image as ImageIcon, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SupportNewTicketPage() {
  const router = useRouter();
  const { createPortalSupportTicket, showToast } = useApp();
  const [category, setCategory] =
    useState<PortalSupportTicket['category']>('Instalasi & Jaringan');
  const [title, setTitle] = useState('Kendala jadwal instalasi');
  const [description, setDescription] = useState(
    'Mohon informasi ulang terkait jadwal instalasi WiFi di Masjid Al-Ikhlas.'
  );
  const [attachmentName, setAttachmentName] = useState<string | null>('foto-lokasi.jpg (2,4 MB)');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeMb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1).replace('.', ',');
    setAttachmentName(`${file.name} (${sizeMb} MB)`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showToast('Judul dan deskripsi permintaan wajib diisi.');
      return;
    }
    const created = createPortalSupportTicket({
      category,
      title: title.trim(),
      description: description.trim(),
      attachmentName,
    });
    router.push(`/support/tickets/${created.id}`);
  };

  return (
    <SupportShell title="Buat Tiket Bantuan" showBack backHref="/support/tickets">
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs"
      >
        <div>
          <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
            Kategori Permintaan <span className="text-[#B91C1C]">*</span>
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PortalSupportTicket['category'])}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold"
          >
            <option value="Instalasi & Jaringan">Instalasi &amp; Jaringan</option>
            <option value="Program & Kampanye">Program &amp; Kampanye</option>
            <option value="Akun & Akses">Akun &amp; Akses</option>
            <option value="Dokumen & Verifikasi">Dokumen &amp; Verifikasi</option>
            <option value="Keuangan & Sponsor">Keuangan &amp; Sponsor</option>
            <option value="Lainnya">Lainnya</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
            Judul Permintaan <span className="text-[#B91C1C]">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
            Deskripsi <span className="text-[#B91C1C]">*</span>
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-[#102F60] dark:text-white">
            Lampiran (Opsional)
          </label>
          {attachmentName && (
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-[#15803D] dark:text-emerald-300 truncate">
                <ImageIcon className="w-4 h-4 shrink-0" />
                {attachmentName}
              </span>
              <button
                type="button"
                onClick={() => setAttachmentName(null)}
                aria-label="Hapus lampiran"
                className="text-[#5B6474] hover:text-[#B91C1C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <label className="inline-flex items-center justify-center px-4 min-h-[40px] rounded-xl border border-dashed border-[#1769C2] text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] cursor-pointer hover:bg-[#EBF5FB] dark:hover:bg-[#0F1F3A]">
            Pilih File Lampiran
            <input type="file" onChange={handleFile} className="sr-only" />
          </label>
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm"
        >
          Kirim Tiket
        </button>
      </form>
    </SupportShell>
  );
}
