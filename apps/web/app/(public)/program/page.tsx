'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useResource } from '@/lib/api/useResource';
import { getPlatformStats, listPublicCampaigns } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { AlertCircle, ArrowRight, CheckCircle2, Info, ShieldCheck, Users, Wifi } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function ProgramPage() {
  const [tab, setTab] = useState<'overview' | 'cara' | 'manfaat'>('overview');
  const stats = useResource((signal) => getPlatformStats(signal), []);
  const featured = useResource((signal) => listPublicCampaigns({ acceptingOnly: true, limit: 1 }, signal), []);
  const sampleCampaign = featured.data?.items[0];

  return (
    <PublicShell title="Program" showBack>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Tabs matching Screen 07 */}
        <div className="grid grid-cols-3 rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1.5 shadow-xs">
          {[
            { key: 'overview', label: 'Overview' },
            { key: 'cara', label: 'Cara Ikut' },
            { key: 'manfaat', label: 'Manfaat' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as 'overview' | 'cara' | 'manfaat')}
              className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-bold transition ${
                tab === item.key
                  ? 'bg-[#102F60] text-white'
                  : 'text-[#5B6474] dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 space-y-5 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-8 space-y-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
                Program Sejuta Masjid, Sejuta WiFi
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
                Program kolaborasi gotong royong: 20 warga sekitar mendukung masjid memperoleh Free WiFi 12 bulan dengan mendaftarkan minat berlangganan internet rumah berbayar (transaksi &amp; pemasangan dilakukan di luar platform).
              </p>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <img
                src="/logo-full.webp"
                alt="Sejuta Masjid Sejuta WiFi"
                referrerPolicy="no-referrer"
                className="h-24 object-contain"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 text-center">
              <p className="text-lg sm:text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {stats.data ? stats.data.verified_mosques.toLocaleString('id-ID') : '-'}
              </p>
              <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400">Masjid Terverifikasi</p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 text-center">
              <p className="text-lg sm:text-2xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                20
              </p>
              <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400">Target Minat / Masjid</p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 text-center">
              <p className="text-lg sm:text-2xl font-extrabold text-[#1769C2] dark:text-[#56B8E8] tabular-nums">
                12
              </p>
              <p className="text-[11px] font-semibold text-[#5B6474] dark:text-slate-400">Bulan WiFi Gratis</p>
            </div>
          </div>

          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Penegasan Penting:</strong> Di dalam platform web ini tidak ada transaksi pembayaran dan bukan penggalangan donasi uang. Warga mengisi formulir minat untuk berlangganan internet rumah berbayar sesuai paket pilihan, lalu akan dihubungi Team Official Sejuta Masjid Sejuta Wifi untuk proses pemasangan WiFi berbayar di luar platform. Fasilitas Free WiFi 12 bulan diberikan khusus untuk masjid.
                </div>
              </div>

              {sampleCampaign && (
                <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#102F60] dark:text-white">
                      Kampanye Terbuka: {sampleCampaign.mosque_name}
                    </p>
                    <Link href={`/masjid/${sampleCampaign.mosque_slug}`} className="text-xs font-bold text-[#1769C2] hover:underline">
                      Lihat Profil →
                    </Link>
                  </div>
                  <CampaignProgress
                    validCount={sampleCampaign.progress.valid_interest_count}
                    target={sampleCampaign.progress.target_interest_count}
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'cara' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { step: '1. Daftar Minat', desc: 'Warga mengisi formulir minat berlangganan internet rumah berbayar (tanpa transaksi di web) dengan nomor WhatsApp aktif & titik lokasi rumah di peta.', icon: Users },
                { step: '2. Target 20 Tercapai', desc: 'Platform memvalidasi cakupan & menugaskan ISP mitra resmi.', icon: CheckCircle2 },
                { step: '3. Aktivasi WiFi', desc: 'Setelah bukti instalasi diverifikasi, WiFi masjid aktif 12 bulan.', icon: Wifi },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2">
                    <Icon className="w-6 h-6 text-[#15803D]" />
                    <p className="text-sm font-bold text-[#102F60] dark:text-white">{item.step}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'manfaat' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-1.5">
                <p className="font-bold text-[#102F60] dark:text-white">Bagi Masjid & Jamaah</p>
                <p className="text-[#5B6474] dark:text-slate-300">
                  Peluang fasilitas WiFi gratis selama 12 bulan untuk menunjang kegiatan belajar, administrasi DKM, dan kajian digital.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-4 border border-[#E2E8F0] dark:border-[#1E3A5F] space-y-1.5">
                <p className="font-bold text-[#102F60] dark:text-white">Bagi Rumah Tangga</p>
                <p className="text-[#5B6474] dark:text-slate-300">
                  Dihubungi langsung oleh Team Official Sejuta Masjid Sejuta Wifi untuk proses pemasangan WiFi rumah berbayar sesuai paket langganan yang dipilih di luar platform, sambil bergotong royong menghadirkan Free WiFi untuk masjid.
                </p>
              </div>
            </div>
          )}

          {/* Keterbukaan sponsor & dukungan program */}
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs text-[#5B6474] dark:text-slate-300">
            <Info className="w-4 h-4 text-[#1769C2] shrink-0 mt-0.5" />
            <div>
              <strong>Keterbukaan Sponsor &amp; Dukungan Program:</strong> Program ini dapat didukung oleh sponsor CSR dan mitra iklan kontekstual yang diverifikasi platform tanpa pernah menjual atau membagikan data pribadi warga untuk penargetan iklan.
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/daftar-minat"
              className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              Daftar Minat Rumah Tangga
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/cara-kerja"
              className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold text-[#102F60] dark:text-white flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Detail Cara Kerja
            </Link>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
