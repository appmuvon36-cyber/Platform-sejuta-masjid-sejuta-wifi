'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useState } from 'react';

const SUPPORT_FAQS = [
  {
    id: 'sf-1',
    cat: 'Program',
    q: 'Apa itu program Sejuta Masjid, Sejuta WiFi?',
    a: 'Program gotong royong komunitas untuk menghubungkan masjid dan rumah tangga sekitar: 25 rumah tangga mengisi formulir minat berlangganan internet rumah berbayar (proses pemasangan berbayar dilakukan di luar platform setelah dihubungi Super Admin) agar masjid memperoleh fasilitas Free WiFi selama 12 bulan.',
  },
  {
    id: 'sf-2',
    cat: 'Program',
    q: 'Bagaimana cara mendaftarkan masjid?',
    a: 'Pengurus DKM dapat mendaftar melalui Portal Pengelolaan Masjid dengan melengkapi data profil masjid, SK Kepengurusan DKM, serta titik lokasi Google Maps.',
  },
  {
    id: 'sf-3',
    cat: 'Program',
    q: 'Apa syarat mendapatkan WiFi gratis untuk masjid?',
    a: 'Masjid terverifikasi oleh tim platform, memiliki ruang perangkat yang aman, serta kampanyenya mencapai minimal 25 minat rumah tangga tervalidasi dan terpasang oleh mitra ISP.',
  },
  {
    id: 'sf-4',
    cat: 'Teknis',
    q: 'Berapa target minat rumah tangga?',
    a: 'Target standar program adalah 25 rumah tangga dengan nomor WhatsApp terverifikasi di sekitar area masjid.',
  },
  {
    id: 'sf-5',
    cat: 'Teknis',
    q: 'Kapan WiFi masjid mulai aktif?',
    a: 'Layanan WiFi gratis 12 bulan aktif setelah target minat tercapai, survei & instalasi ISP selesai, dan bukti aktivasi disahkan oleh platform.',
  },
  {
    id: 'sf-6',
    cat: 'Akun',
    q: 'Apakah ada biaya untuk masjid?',
    a: 'Tidak ada biaya pendaftaran maupun iuran bagi pihak masjid selama masa layanan program Free WiFi 12 bulan. Sedangkan untuk rumah tangga warga sekitar, pemasangan WiFi rumah bersifat berbayar sesuai paket langganan yang dipilih dan diproses di luar platform setelah dihubungi tim Super Admin.',
  },
  {
    id: 'sf-7',
    cat: 'Dokumen',
    q: 'Dokumen apa yang wajib diunggah oleh pengurus DKM?',
    a: 'Pengurus wajib mengunggah SK Kepengurusan DKM atau surat mandat resmi pengurus masjid serta foto lokasi ruang perangkat.',
  },
  {
    id: 'sf-8',
    cat: 'Keuangan',
    q: 'Bagaimana transparansi dana CSR dan pembayaran mitra ISP?',
    a: 'Seluruh dana CSR dicatat sebagai dana terikat (restricted funds) dan payout mitra ISP hanya dapat dicairkan setelah bukti aktivasi terverifikasi serta melalui persetujuan dual-control.',
  },
];

type FaqCategory = 'ALL' | 'Program' | 'Teknis' | 'Akun' | 'Dokumen' | 'Keuangan';

function isFaqCategory(value: string | null): value is Exclude<FaqCategory, 'ALL'> {
  return (
    value === 'Program' ||
    value === 'Teknis' ||
    value === 'Akun' ||
    value === 'Dokumen' ||
    value === 'Keuangan'
  );
}

function SupportFaqInner({ initialCat }: { initialCat: string | null }) {
  const initialTab: FaqCategory = isFaqCategory(initialCat) ? initialCat : 'ALL';
  const [tab, setTab] = useState<FaqCategory>(initialTab);
  const [openId, setOpenId] = useState<string | null>(() => {
    if (isFaqCategory(initialCat)) {
      return SUPPORT_FAQS.find((f) => f.cat === initialCat)?.id ?? 'sf-1';
    }
    return 'sf-1';
  });

  const filtered = SUPPORT_FAQS.filter((f) => (tab === 'ALL' ? true : f.cat === tab));

  return (
    <SupportShell title="FAQ (Pertanyaan Umum)" showBack backHref="/support/help">
      <div className="space-y-4">
        <div className="flex flex-wrap rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1">
          {(['ALL', 'Program', 'Teknis', 'Akun', 'Dokumen', 'Keuangan'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-2 rounded-lg text-xs font-bold ${
                tab === t ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {t === 'ALL' ? 'Semua' : t}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {filtered.map((item) => {
            const expanded = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(expanded ? null : item.id)}
                  className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left"
                >
                  <span className="text-xs sm:text-sm font-bold text-[#102F60] dark:text-white">
                    {item.q}
                  </span>
                  {expanded ? (
                    <ChevronUp className="w-4 h-4 text-[#15803D] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#5B6474] shrink-0" />
                  )}
                </button>
                {expanded && (
                  <div className="px-4 pb-4 text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <Link
          href="/support/tickets/new"
          className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3 hover:border-[#15803D]"
        >
          <div className="w-10 h-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">Masih butuh bantuan?</p>
            <p className="text-sm font-extrabold text-[#15803D] dark:text-emerald-300">
              Buat tiket bantuan →
            </p>
          </div>
        </Link>
      </div>
    </SupportShell>
  );
}

function SupportFaqContent() {
  const searchParams = useSearchParams();
  const catParam = searchParams.get('cat');
  return <SupportFaqInner key={catParam || 'all'} initialCat={catParam} />;
}

export default function SupportFaqPage() {
  return (
    <Suspense
      fallback={
        <SupportShell title="FAQ (Pertanyaan Umum)" showBack backHref="/support/help">
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center text-xs text-[#5B6474]">
            Memuat daftar pertanyaan umum...
          </div>
        </SupportShell>
      }
    >
      <SupportFaqContent />
    </Suspense>
  );
}
