'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { Building2, ClipboardList, FileCheck2, Info, Settings, ShieldCheck, Wifi } from 'lucide-react';
import Link from 'next/link';

const MENU = [
  {
    href: '/tracking',
    icon: FileCheck2,
    tone: 'text-[#15803D]',
    title: 'Cek Status Pendaftaran',
    detail: 'Masukkan kode referensi dari bukti pendaftaran Anda.',
  },
  {
    href: '/daftar-minat',
    icon: ClipboardList,
    tone: 'text-[#1769C2]',
    title: 'Daftar Minat Internet Rumah',
    detail: 'Pilih kampanye masjid di sekitar rumah Anda.',
  },
  {
    href: '/pengaturan',
    icon: Settings,
    tone: 'text-[#102F60] dark:text-[#56B8E8]',
    title: 'Pengaturan & Privasi',
    detail: 'Tema tampilan, kebijakan privasi, dan syarat layanan.',
  },
] as const;

/** Residents take part without an account: everything is reached with the reference code. */
export default function PartisipasiWargaPage() {
  return (
    <PublicShell title="Partisipasi Saya" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <Wifi className="w-6 h-6" />
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-base sm:text-lg font-extrabold text-[#102F60] dark:text-white">Partisipasi Warga</h1>
            <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
              Warga tidak perlu membuat akun. Simpan kode referensi yang Anda terima setelah mendaftar minat, lalu pakai kode itu
              untuk melihat status pendaftaran kapan saja.
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {MENU.map(({ href, icon: Icon, tone, title, detail }) => (
            <Link
              key={href}
              href={href}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3 hover:border-[#1769C2]"
            >
              <Icon className={`w-5 h-5 shrink-0 ${tone}`} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#102F60] dark:text-white">{title}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-400">{detail}</p>
              </div>
            </Link>
          ))}
        </div>

        <section className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-3.5 flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
          <span>
            Data pendaftaran Anda hanya dikelola tim resmi platform dan tidak diteruskan ke ISP atau pihak lain. Tim platform akan
            menghubungi Anda di luar platform setelah target minat masjid tercapai.
          </span>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8]" />
            <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Pengurus Masjid atau Mitra?</h2>
          </div>
          <p className="text-xs text-[#5B6474] dark:text-slate-300">
            Pengurus masjid dan mitra resmi masuk melalui portal masing-masing dengan akun yang terverifikasi.
          </p>
          <Link
            href="/mosque/login"
            className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            Portal Masjid
          </Link>
        </section>
      </div>
    </PublicShell>
  );
}
