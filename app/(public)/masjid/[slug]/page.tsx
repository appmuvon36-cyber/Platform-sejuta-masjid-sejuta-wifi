'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { useApp } from '@/lib/store/AppContext';
import { CampaignProgress } from '@/packages/ui/CampaignProgress';
import { CampaignStatusBadge, MosqueVerificationBadge } from '@/packages/ui/StatusBadge';
import {
  Accessibility,
  Building2,
  Calendar,
  Car,
  Check,
  Copy,
  Droplets,
  Heart,
  MapPin,
  Navigation,
  Phone,
  Share2,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

export default function MosqueDetailPage() {
  const params = useParams<{ slug: string }>();
  const { mosques, campaigns, favoriteMosqueIds, toggleFavoriteMosque, showToast } = useApp();
  const [tab, setTab] = useState<'tentang' | 'fasilitas' | 'program'>('tentang');
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const mosque = mosques.find((m) => m.slug === params.slug) || mosques[0];
  const campaign = campaigns.find((c) => c.mosqueId === mosque.id);
  const isFav = favoriteMosqueIds.includes(mosque.id);

  const facilityIcon = (name: string) => {
    switch (name) {
      case 'car':
        return <Car className="w-4 h-4 text-[#15803D]" />;
      case 'droplets':
        return <Droplets className="w-4 h-4 text-[#1769C2]" />;
      case 'users':
        return <Users className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8]" />;
      case 'accessibility':
        return <Accessibility className="w-4 h-4 text-[#15803D]" />;
      case 'wifi':
        return <Wifi className="w-4 h-4 text-[#15803D]" />;
      default:
        return <Building2 className="w-4 h-4 text-[#102F60] dark:text-[#56B8E8]" />;
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      showToast('Tautan profil masjid disalin ke papan klip.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <PublicShell title="Detail Masjid" showBack backHref="/direktori">
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* Hero Image + Identity Card */}
        <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="relative h-52 sm:h-72 bg-slate-200">
            <img
              src={mosque.imageUrl}
              alt={mosque.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label="Bagikan masjid"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/95 text-[#102F60] flex items-center justify-center shadow-md"
              >
                <Share2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleFavoriteMosque(mosque.id)}
                aria-label="Favoritkan masjid"
                className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shadow-md ${
                  isFav ? 'bg-[#15803D] text-white' : 'bg-white/95 text-[#102F60]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
              </button>
            </div>
            <div className="absolute -bottom-7 left-5 w-16 h-16 rounded-full bg-white dark:bg-[#142646] border-2 border-white dark:border-[#1E3A5F] shadow-md flex items-center justify-center p-1.5">
              <img
                src="/logo-icon.png"
                alt="Identitas Masjid"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          <div className="p-4 sm:p-6 pt-10 sm:pt-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <MosqueVerificationBadge status={mosque.verificationStatus} />
              {campaign && <CampaignStatusBadge status={campaign.status} />}
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
                {mosque.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 mt-1 flex items-start gap-1.5">
                <MapPin className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                <span>
                  {mosque.address}, Kec. {mosque.district}, {mosque.city}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[#5B6474] dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#1769C2]" />
                  {mosque.phone}
                </span>
                <Link href="/peta" className="font-bold text-[#1769C2] hover:underline inline-flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" />
                  Lihat di Peta ({mosque.distanceKm} km)
                </Link>
              </div>
            </div>

            {/* 3 Tabs matching Screens 04, 05, 06 */}
            <div className="grid grid-cols-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
              {[
                { key: 'tentang', label: 'Tentang' },
                { key: 'fasilitas', label: 'Fasilitas' },
                { key: 'program', label: 'Program' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key as 'tentang' | 'fasilitas' | 'program')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold transition ${
                    tab === item.key
                      ? 'bg-[#102F60] text-white shadow-xs'
                      : 'text-[#5B6474] dark:text-slate-300 hover:text-[#102F60]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'tentang' && (
              <div className="space-y-4 pt-1">
                <div>
                  <h2 className="text-sm font-bold text-[#102F60] dark:text-white">Tentang Masjid</h2>
                  <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 mt-1 leading-relaxed">
                    {mosque.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> Tahun Berdiri
                    </p>
                    <p className="text-sm font-bold text-[#172033] dark:text-white mt-0.5 tabular-nums">
                      {mosque.establishedYear}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Kapasitas Jamaah
                    </p>
                    <p className="text-sm font-bold text-[#172033] dark:text-white mt-0.5 tabular-nums">
                      ± {mosque.capacity.toLocaleString('id-ID')} orang
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-3 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" /> Pengelola
                    </p>
                    <p className="text-sm font-bold text-[#172033] dark:text-white mt-0.5 truncate">
                      {mosque.managerName}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {tab === 'fasilitas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {mosque.facilities.map((fac) => (
                  <div
                    key={fac.id}
                    className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 flex items-start gap-3"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#142646] flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                      {facilityIcon(fac.iconName)}
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#172033] dark:text-white">
                        {fac.label}
                      </p>
                      <p className="text-xs text-[#5B6474] dark:text-slate-300">{fac.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'program' && campaign && (
              <div className="space-y-4 pt-1">
                <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
                  <h2 className="text-sm font-bold text-[#102F60] dark:text-white">
                    Program Sejuta Masjid, Sejuta WiFi
                  </h2>
                  <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
                    Program kolaborasi penyediaan WiFi gratis di masjid selama 12 bulan setelah 25 minat rumah tangga terverifikasi, cakupan ISP resmi lolos validasi, dan aktivasi layanan masjid selesai.
                  </p>

                  <CampaignProgress
                    validCount={campaign.validInterestsCount}
                    target={campaign.targetValidInterests}
                    rawCount={campaign.rawSubmissionsCount}
                  />

                  <div className="space-y-2 pt-2 text-xs">
                    {[
                      { label: '1. Masjid Terdaftar & Disetujui', done: true },
                      { label: `2. Pengumpulan Target 25 Minat Valid (${campaign.validInterestsCount}/25)`, done: campaign.validInterestsCount >= 25 },
                      { label: '3. Validasi Cakupan ISP Mitra & Penugasan', done: ['ISP_VALIDATION', 'CUSTOMER_CONFIRMATION', 'INSTALLATION', 'ACTIVE'].includes(campaign.status) },
                      { label: '4. Aktivasi Free WiFi Masjid (12 Bulan)', done: campaign.status === 'ACTIVE' },
                    ].map((step) => (
                      <div key={step.label} className="flex items-center gap-2">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            step.done
                              ? 'bg-[#15803D] text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474] dark:text-slate-300'
                          }`}
                        >
                          {step.done ? <Check className="w-3 h-3" /> : '•'}
                        </span>
                        <span className="font-semibold text-[#172033] dark:text-slate-200">{step.label}</span>
                      </div>
                    ))}
                  </div>

                  {campaign.sponsorDisclosure && (
                    <p className="text-[11px] bg-white dark:bg-[#142646] p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] text-[#5B6474] dark:text-slate-300">
                      <strong>Keterangan Mitra/Sponsor:</strong> {campaign.sponsorDisclosure}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href={`/daftar-minat?mosque=${mosque.id}`}
                className="flex-1 min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                Dukung Program — Daftar Minat Rumah Tangga
              </Link>
              <Link
                href="/peta"
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold text-[#102F60] dark:text-white flex items-center justify-center gap-1.5"
              >
                <Navigation className="w-4 h-4" />
                Petunjuk Arah
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Share Modal */}
      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#102F60] dark:text-white">Bagikan Kampanye Masjid</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Ajak warga di sekitar {mosque.name} berpartisipasi agar target 25 minat rumah tangga segera tercapai.
            </p>
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tautan Tersalin' : 'Salin Tautan Masjid'}
            </button>
          </div>
        </div>
      )}
    </PublicShell>
  );
}
