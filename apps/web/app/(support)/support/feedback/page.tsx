'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { CheckCircle2, Star } from 'lucide-react';
import React, { useState } from 'react';

export default function SupportFeedbackPage() {
  const { supportFeedbacks, submitPlatformFeedback, showToast } = useApp();
  const [category, setCategory] = useState('Saran & Rekomendasi');
  const [message, setMessage] = useState(
    'Mohon ditambahkan fitur pengingat jadwal instalasi di aplikasi.'
  );
  const [rating, setRating] = useState(4);
  const [submittedJustNow, setSubmittedJustNow] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      showToast('Pesan masukan wajib diisi.');
      return;
    }
    submitPlatformFeedback({ category, message: message.trim(), rating });
    setSubmittedJustNow(true);
    setMessage('');
  };

  return (
    <SupportShell title="Kirim Masukan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        {submittedJustNow && (
          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 flex items-start gap-3 text-xs">
            <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-[#15803D] dark:text-emerald-300">
                Masukan Anda Berhasil Diterima
              </p>
              <p className="text-[#5B6474] dark:text-slate-300 mt-0.5">
                Tim produk &amp; dukungan akan meninjau saran Anda untuk peningkatan kualitas layanan platform.
              </p>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs"
        >
          <div>
            <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Jenis Masukan <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs font-semibold"
            >
              <option value="Saran & Rekomendasi">Saran &amp; Rekomendasi</option>
              <option value="Peningkatan Fitur">Peningkatan Fitur</option>
              <option value="Pengalaman Layanan ISP">Pengalaman Layanan ISP</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#102F60] dark:text-white mb-1.5">
              Pesan / Masukan <span className="text-[#B91C1C]">*</span>
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan saran atau pengalaman Anda..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              required
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#102F60] dark:text-white">Rating Layanan</p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  aria-label={`Beri rating ${num} bintang`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-amber-50 dark:hover:bg-amber-950/30"
                >
                  <Star
                    className={`w-7 h-7 ${
                      num <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-[#5B6474] dark:text-slate-300 ml-1 tabular-nums">
                ({rating}/5)
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm"
          >
            Kirim Masukan
          </button>
        </form>

        {supportFeedbacks.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2.5 text-xs">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Riwayat Masukan Anda ({supportFeedbacks.length})
            </h2>
            <div className="space-y-2">
              {supportFeedbacks.map((fb) => (
                <div key={fb.id} className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#102F60] dark:text-white">{fb.category}</span>
                    <span className="font-bold text-[#B45309] tabular-nums">★ {fb.rating}/5</span>
                  </div>
                  <p className="text-[#5B6474] dark:text-slate-300">{fb.message}</p>
                  <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{fb.createdAt}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </SupportShell>
  );
}
