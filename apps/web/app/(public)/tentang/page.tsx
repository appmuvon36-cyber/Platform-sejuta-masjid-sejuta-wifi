'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { Award, ChevronRight, Mail, ShieldCheck, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function TentangKamiPage() {
  const [modalTopic, setModalTopic] = useState<'visi' | 'nilai' | 'mitra' | null>(null);

  return (
    <PublicShell title="Tentang Kami" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <img
            src="/images/hero_mosque_bogor.jpg"
            alt="Sejuta Masjid Sejuta WiFi"
            referrerPolicy="no-referrer"
            className="w-full h-48 sm:h-52 object-cover"
          />
          <div className="p-5 sm:p-6 space-y-3">
            <span className="text-xs font-bold text-[#15803D] dark:text-emerald-400 uppercase tracking-wide">
              Dari Umat, Untuk Umat
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
              Sejuta Masjid, Sejuta WiFi
            </h1>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Gerakan kolaboratif untuk menghadirkan konektivitas digital di masjid dan memperluas akses internet rumah tangga yang transparan, aman, serta berkelanjutan bagi masyarakat Indonesia.
            </p>
          </div>
        </section>

        {/* Interactive rows matching Screen 15 mockup */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setModalTopic('visi')}
            className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#1769C2] transition shadow-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white">Visi &amp; Misi</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                  Menghubungkan masjid dan rumah tangga Indonesia secara gotong royong
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setModalTopic('nilai')}
            className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#1769C2] transition shadow-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#1769C2] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white">Nilai Program &amp; Tata Kelola</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                  Transparan, bukan donasi uang, bukan ISP ilegal, jaga privasi warga
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setModalTopic('mitra')}
            className="w-full text-left rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center justify-between gap-3 hover:border-[#1769C2] transition shadow-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#102F60] dark:text-white">Tim &amp; Mitra Resmi</h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300 truncate">
                  Pengurus DKM, penyelenggara ISP berizin, dan sponsor CSR terverifikasi
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#5B6474] shrink-0" />
          </button>

          <Link
            href="/hubungi"
            className="w-full rounded-2xl bg-[#102F60] text-white p-4 flex items-center justify-between gap-3 hover:bg-[#133E82] transition shadow-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 text-[#56B8E8] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold">Kontak Kami</h2>
                <p className="text-xs text-slate-200 truncate">
                  Ingin berkolaborasi sebagai DKM Masjid, Mitra ISP, atau Sponsor CSR?
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white shrink-0" />
          </Link>
        </div>
      </div>

      {/* Detail Modal Card for Visi / Nilai / Tim & Mitra */}
      {modalTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">
                {modalTopic === 'visi'
                  ? 'Visi & Misi Program'
                  : modalTopic === 'nilai'
                  ? 'Nilai & Tata Kelola Platform'
                  : 'Tim & Mitra Ekosistem'}
              </h3>
              <button
                type="button"
                onClick={() => setModalTopic(null)}
                aria-label="Tutup dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalTopic === 'visi' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                <p>
                  <strong>Visi:</strong> Mewujudkan masjid sebagai pusat ibadah sekaligus pusat literasi digital umat yang terhubung di seluruh Indonesia.
                </p>
                <p>
                  <strong>Misi:</strong> Menghubungkan 20+ rumah tangga sekitar masjid dengan penyelenggara ISP resmi sehingga tercipta kelayakan jaringan yang membuka akses Free WiFi 12 bulan untuk masjid.
                </p>
              </div>
            )}

            {modalTopic === 'nilai' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                <p>• <strong>Bukan Penggalangan Donasi:</strong> Tidak ada pengumpulan dana masyarakat atau komitmen pembelian di formulir awal.</p>
                <p>• <strong>Perlindungan Data Pribadi:</strong> Minimisasi data tanpa KTP/KK serta penyamaran identitas warga di portal pengurus DKM.</p>
                <p>• <strong>Bukti Aktivasi Terverifikasi:</strong> Status WiFi masjid hanya aktif setelah bukti instalasi ISP diverifikasi oleh platform.</p>
              </div>
            )}

            {modalTopic === 'mitra' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                <p>• <strong>Pengurus DKM Masjid:</strong> Mengelola profil resmi masjid, dokumentasi kegiatan, serta sosialisasi kampanye kepada jamaah sekitar.</p>
                <p>• <strong>Mitra ISP Berizin Resmi:</strong> Melakukan cek coverage, memberikan penawaran paket transparan, dan memasang layanan WiFi.</p>
                <p>• <strong>Sponsor &amp; Program CSR:</strong> Mendukung pendanaan layanan WiFi masjid 12 bulan tanpa mengakses data pribadi warga.</p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setModalTopic(null)}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
