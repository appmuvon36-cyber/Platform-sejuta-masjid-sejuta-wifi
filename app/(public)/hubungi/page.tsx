'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, Clock, Mail, MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';

export default function HubungiPage() {
  const { submitSupportTicket, tickets } = useApp();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [roleType, setRoleType] = useState<'Warga / Rumah Tangga' | 'Pengurus Masjid' | 'Calon Sponsor / Mitra'>('Warga / Rumah Tangga');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !subject.trim() || !message.trim()) return;
    const t = submitSupportTicket({ name, contact, roleType, subject, message });
    setSubmittedCode(t.id);
    setSubject('');
    setMessage('');
  };

  return (
    <PublicShell title="Hubungi Kami" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Kontak & Bantuan
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Butuh bantuan pendaftaran, kendala verifikasi, atau ingin menjalin kemitraan program?
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5">
            <MessageSquare className="w-5 h-5 text-[#15803D]" />
            <p className="text-xs font-bold text-[#102F60] dark:text-white">WhatsApp Resmi</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">+62 812 3456 7890</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5 min-w-0">
            <Mail className="w-5 h-5 text-[#1769C2]" />
            <p className="text-xs font-bold text-[#102F60] dark:text-white">Email Dukungan</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 break-all">halo@sejutamasjidwifi.id</p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5">
            <Clock className="w-5 h-5 text-amber-600" />
            <p className="text-xs font-bold text-[#102F60] dark:text-white">Jam Layanan</p>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">Senin – Jumat, 08.00 – 17.00 WIB</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">Formulir Bantuan</h2>

          {submittedCode && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Tiket bantuan <strong>{submittedCode}</strong> berhasil dibuat. Tim kami akan merespons pada jam layanan.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masukkan nama lengkap Anda"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">No. WhatsApp / Email *</label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Masukkan nomor WhatsApp atau email aktif"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Peran Anda</label>
              <select
                value={roleType}
                onChange={(e) => setRoleType(e.target.value as typeof roleType)}
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              >
                <option>Warga / Rumah Tangga</option>
                <option>Pengurus Masjid</option>
                <option>Calon Sponsor / Mitra</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Topik / Subjek *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Masukkan topik pertanyaan atau keperluan"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Pesan Anda *</label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan pesan atau detail kendala Anda"
              className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            Kirim Pesan Bantuan
          </button>
        </form>

        {tickets.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2">
            <p className="text-xs font-bold text-[#102F60] dark:text-white">Riwayat Tiket Terkirim</p>
            {tickets.map((t) => (
              <div key={t.id} className="text-xs flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] pt-2">
                <span className="min-w-0 break-words">
                  <strong className="font-mono">{t.id}</strong> — {t.subject}
                </span>
                <span className="font-semibold text-[#15803D] shrink-0">{t.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
