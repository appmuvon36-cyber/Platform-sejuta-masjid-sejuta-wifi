'use client';

import { FaqList } from '@/components/content/FaqList';
import { PublicShell } from '@/components/portal/PublicShell';
import { BookOpen, ClipboardCheck, LifeBuoy } from 'lucide-react';
import Link from 'next/link';

const CHANNELS = [
  {
    href: '/support/login?next=/support/tickets/new',
    title: 'Tiket Bantuan',
    desc: 'Masuk dengan akun Anda, lalu kirim tiket. Balasan tim platform tercatat di tiket dan notifikasi akun.',
    icon: LifeBuoy,
  },
  {
    href: '/tracking',
    title: 'Cek Status Minat Warga',
    desc: 'Gunakan kode referensi pendaftaran minat untuk melihat status tanpa akun.',
    icon: ClipboardCheck,
  },
  {
    href: '/faq',
    title: 'Pertanyaan Umum',
    desc: 'Jawaban resmi tentang program, pendaftaran masjid, dan kemitraan.',
    icon: BookOpen,
  },
];

export default function HubungiPage() {
  return (
    <PublicShell title="Hubungi Kami" showBack>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Kontak &amp; Bantuan</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Butuh bantuan pendaftaran, kendala verifikasi, atau ingin menjalin kemitraan program?
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {CHANNELS.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.href}
                href={c.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1.5 hover:border-[#15803D]"
              >
                <Icon className="w-5 h-5 text-[#15803D]" />
                <p className="text-xs font-bold text-[#102F60] dark:text-white">{c.title}</p>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">{c.desc}</p>
              </Link>
            );
          })}
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white">Pertanyaan yang Sering Diajukan</h2>
          <FaqList limit={5} showTopics={false} />
        </section>
      </div>
    </PublicShell>
  );
}
