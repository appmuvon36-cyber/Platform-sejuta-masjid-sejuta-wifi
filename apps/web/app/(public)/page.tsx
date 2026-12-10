'use client';

import { SmartDiscoveryPanel } from '@/components/integrations/SmartDiscoveryPanel';
import { ApiErrorPanel, EmptyPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { MosqueCard } from '@/components/portal/MosqueCard';
import { DuaManfaatSection } from '@/components/content/DuaManfaatSection';
import { LatestPosts } from '@/components/content/LatestPosts';
import { PublicShell } from '@/components/portal/PublicShell';
import { useResource } from '@/lib/api/useResource';
import { getPlatformStats, listProvinces, listPublicCampaigns, listPublicMosques } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { PWAInstallButton } from '@sejuta/ui/PWAInstallButton';
import {
  ArrowRight,
  Building2,
  Compass,
  FileCheck2,
  MapPin,
  Newspaper,
  Search,
  Send,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function HomePage() {
  const router = useRouter();
  const [provinceCode, setProvinceCode] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showDiscovery, setShowDiscovery] = useState(false);

  const provinces = useResource((signal) => listProvinces(signal), []);
  const stats = useResource((signal) => getPlatformStats(signal), []);
  const featured = useResource(
    (signal) => listPublicCampaigns({ acceptingOnly: true, provinceCode: provinceCode || undefined, limit: 1 }, signal),
    [provinceCode],
  );
  const mosques = useResource(
    (signal) => listPublicMosques({ provinceCode: provinceCode || undefined, limit: 8 }, signal),
    [provinceCode],
  );
  const featuredCampaign = featured.data?.items[0];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/direktori?q=${encodeURIComponent(searchInput.trim())}`);
  };

  return (
    <PublicShell>
      <div className="space-y-7">
        {/* Region Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-2 max-w-full bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl px-3 py-2 shadow-xs">
            <MapPin className="w-4 h-4 text-[#15803D] shrink-0" />
            <label htmlFor="region-select" className="sr-only">
              Pilih Wilayah
            </label>
            <select
              id="region-select"
              value={provinceCode}
              onChange={(e) => setProvinceCode(e.target.value)}
              className="bg-transparent max-w-[200px] sm:max-w-none truncate text-xs sm:text-sm font-semibold text-[#102F60] dark:text-white focus:outline-none"
            >
              <option value="" className="text-[#172033]">
                Seluruh Indonesia
              </option>
              {(provinces.data ?? []).map((p) => (
                <option key={p.code} value={p.code} className="text-[#172033]">
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowDiscovery((prev) => !prev)}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] inline-flex items-center gap-1.5 hover:bg-slate-50"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>{showDiscovery ? 'Tutup Pencarian Lokasi' : 'Cari Lokasi'}</span>
          </button>
        </div>

        {/* Hero Section */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] text-white p-6 sm:p-8 shadow-lg"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-[#56B8E8]">
                <Wifi className="w-4 h-4" />
                DARI UMAT, UNTUK UMAT
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                Bersama Wujudkan Sejuta Masjid, Sejuta WiFi
              </h1>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                Program gotong royong digital: rumah tangga di sekitar masjid mendaftarkan minat berlangganan internet rumah berbayar (diproses di luar platform) untuk membantu masjid mendapatkan fasilitas Free WiFi 12 bulan.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/daftar-minat"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-[#102F60] font-extrabold text-sm inline-flex items-center gap-2 shadow-md transition"
                >
                  Ayo Berpartisipasi
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/mosque/register"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#102F60] font-extrabold text-sm inline-flex items-center gap-2 shadow-md transition"
                >
                  <Building2 className="w-4 h-4" />
                  Daftarkan Masjidmu Sekarang
                </Link>
                <Link
                  href="/cara-kerja"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/20 text-white font-semibold text-sm inline-flex items-center gap-2 transition"
                >
                  Cara Kerja Program
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-xl aspect-[16/10]">
                <img
                  src="/images/hero_mosque_bogor.jpg"
                  alt="Masjid program Sejuta Masjid Sejuta WiFi"
                  referrerPolicy="no-referrer"
                  width={1376}
                  height={768}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent p-4">
                  <p className="text-xs font-bold text-emerald-300">Transparansi Program</p>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Tanpa transaksi di web — cukup isi formulir minat; pemasangan WiFi rumah berbayar diproses di luar platform.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {showDiscovery && <SmartDiscoveryPanel />}

        {stats.data && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Statistik program">
            {[
              { label: 'Masjid Terverifikasi', value: stats.data.verified_mosques },
              { label: 'Kampanye Terbuka', value: stats.data.open_campaigns },
              { label: 'Minat Rumah Tangga Valid', value: stats.data.valid_interests },
              { label: 'Layanan WiFi Aktif', value: stats.data.active_services },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 shadow-xs"
              >
                <p className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                  {item.value.toLocaleString('id-ID')}
                </p>
                <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.label}</p>
              </div>
            ))}
          </section>
        )}

        <DuaManfaatSection />

        {/* Search & Quick Actions */}
        <section className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama masjid, kelurahan, atau wilayah..."
                className="w-full min-w-0 min-h-[44px] pl-10 pr-3 sm:pr-4 rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm shadow-xs"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold shrink-0"
            >
              Cari
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { href: '/direktori', label: 'Direktori Masjid', desc: 'Cari masjid terdaftar', icon: Building2, tone: 'text-[#15803D] bg-emerald-50 dark:bg-emerald-950/60' },
              { href: '/kampanye', label: 'Kampanye Program', desc: 'Pantau target minat warga', icon: Send, tone: 'text-[#1769C2] bg-sky-50 dark:bg-sky-950/60' },
              { href: '/daftar-minat', label: 'Daftar Internet Rumah', desc: 'Isi formulir minat berlangganan', icon: FileCheck2, tone: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60' },
              { href: '/berita', label: 'Berita & Edukasi', desc: 'Kabar & panduan resmi', icon: Newspaper, tone: 'text-[#102F60] bg-slate-100 dark:bg-slate-800 dark:text-sky-300' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 hover:border-[#1769C2] transition flex flex-col gap-2 shadow-xs"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[#172033] dark:text-white">{item.label}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Featured Campaign Banner */}
        {featuredCampaign && (
          <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-4 rounded-xl overflow-hidden aspect-[16/10] bg-slate-100">
                <img
                  src="/images/community_mosque_study.jpg"
                  alt="Dukung masjid di wilayah Anda"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="md:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#15803D] dark:text-emerald-400 uppercase tracking-wide">
                    Kampanye Aktif di Sekitar Anda
                  </span>
                  <Link href="/peta" className="text-xs font-bold text-[#1769C2] hover:underline inline-flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" />
                    Lihat Peta Sebaran
                  </Link>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
                  Dukung {featuredCampaign.mosque_name} Mendapatkan Free WiFi
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">{featuredCampaign.summary}</p>
                <CampaignProgress
                  validCount={featuredCampaign.progress.valid_interest_count}
                  target={featuredCampaign.progress.target_interest_count}
                />
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/daftar-minat?campaign=${featuredCampaign.id}`}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                  >
                    Daftarkan Minat Sekarang
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/tracking"
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs sm:text-sm font-bold text-[#102F60] dark:text-white inline-flex items-center"
                  >
                    Lacak Status Pendaftaran
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Non-donation Transparency Banner */}
        <section className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#172033] dark:text-slate-200">
              <strong>Prinsip Transparansi Program:</strong> Platform web ini bukan penghimpun donasi dan tidak memproses transaksi pembayaran. Warga mengisi formulir minat untuk berlangganan WiFi rumah berbayar sesuai paket pilihan guna mendukung masjidnya menerima Free WiFi; selanjutnya Team Official Sejuta Masjid Sejuta Wifi akan menghubungi pendaftar untuk pemasangan di luar platform.
            </div>
          </div>
          <Link href="/program" className="text-xs font-bold text-[#102F60] dark:text-[#56B8E8] whitespace-nowrap hover:underline">
            Pelajari Selengkapnya →
          </Link>
        </section>

        {/* Nearby Mosques */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
                Masjid Terdekat & Kampanye Aktif
              </h2>
              <p className="text-xs text-[#5B6474] dark:text-slate-400">
                Hanya masjid terverifikasi yang ditampilkan beserta progres minat rumah tangga valid.
              </p>
            </div>
            <Link href="/direktori" className="text-xs sm:text-sm font-bold text-[#1769C2] hover:underline">
              Lihat Semua →
            </Link>
          </div>

          {mosques.error ? (
            <ApiErrorPanel error={mosques.error} onRetry={mosques.reload} />
          ) : mosques.loading ? (
            <LoadingPanel label="Memuat masjid..." />
          ) : (mosques.data?.items.length ?? 0) === 0 ? (
            <EmptyPanel title="Belum ada masjid terverifikasi di wilayah ini." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {mosques.data?.items.map((mosque) => <MosqueCard key={mosque.id} mosque={mosque} />)}
            </div>
          )}
        </section>

        {/* Latest News & PWA Install Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-[#102F60] dark:text-white">
                Artikel &amp; Kegiatan Terbaru
              </h2>
              <div className="flex items-center gap-3">
                <Link href="/artikel" className="text-xs font-bold text-[#15803D] dark:text-emerald-400 hover:underline">
                  Semua Artikel →
                </Link>
                <Link href="/berita" className="text-xs font-bold text-[#1769C2] hover:underline">
                  Berita →
                </Link>
              </div>
            </div>

            <LatestPosts />
          </section>

          <section className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#102F60] to-[#1769C2] text-white p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#56B8E8] uppercase">Aplikasi Mobile PWA</p>
              <h2 className="text-lg font-extrabold">Pasang Sejuta Masjid, Sejuta WiFi</h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                Akses lebih cepat dari layar utama ponsel Anda, ringan, hemat kuota, dan siap membantu koordinasi kampanye masjid.
              </p>
            </div>
            <div className="space-y-2">
              <PWAInstallButton className="w-full" />
              <Link
                href="/mosque/dashboard"
                className="min-h-[44px] w-full rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center"
              >
                Kelola Masjid Anda (Pengurus DKM) →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
