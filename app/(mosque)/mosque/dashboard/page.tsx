'use client';

import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useApp } from '@/lib/store/AppContext';
import { CampaignProgress } from '@/packages/ui/CampaignProgress';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import {
  BarChart3,
  Building2,
  FileText,
  LifeBuoy,
  Send,
  ShieldCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function MosqueDashboardPage() {
  const { mosques, campaigns, mosqueSession, requestFreeWifiCampaign, submitSupportTicket } = useApp();
  const mosque = mosques.find((m) => m.id === mosqueSession.mosqueId) || mosques[0];
  const campaign = campaigns.find((c) => c.mosqueId === mosque.id) || campaigns[0];

  const [wifiReqOpen, setWifiReqOpen] = useState(false);
  const [readinessNote, setReadinessNote] = useState('');
  const [mosquePin, setMosquePin] = useState<LatLngPoint | null>({
    lat: mosque.lat,
    lng: mosque.lng,
  });
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');

  const handleOpenWifiReq = () => {
    setMosquePin({ lat: mosque.lat, lng: mosque.lng });
    setWifiReqOpen(true);
  };

  const handleSubmitWifiReq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms || !mosquePin) return;
    requestFreeWifiCampaign(mosque.id, readinessNote.trim(), mosquePin);
    setWifiReqOpen(false);
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMsg.trim()) return;
    submitSupportTicket({
      name: `${mosqueSession.managerName} (${mosque.name})`,
      contact: mosque.phone,
      roleType: 'Pengurus Masjid',
      subject: ticketSubject.trim(),
      message: ticketMsg.trim(),
    });
    setTicketSubject('');
    setTicketMsg('');
    setTicketOpen(false);
  };

  return (
    <MosqueShell>
      <div className="space-y-5">
        {/* Welcome Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] text-white p-5 sm:p-6 shadow-md space-y-2">
          <p className="text-xs font-semibold text-emerald-200">Assalamu&apos;alaikum,</p>
          <h1 className="text-xl sm:text-2xl font-extrabold break-words">{mosque.name}</h1>
          <p className="text-xs text-slate-200">
            Pengelolaan Masjid • {mosque.district}, {mosque.city}
          </p>
        </section>

        {/* Status Kampanye Card */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#5B6474] dark:text-slate-400 font-semibold">Status Kampanye</p>
                <CampaignStatusBadge status={campaign.status} />
              </div>
            </div>
            <Link
              href="/mosque/services"
              className="text-xs font-bold text-[#1769C2] dark:text-[#56B8E8] hover:underline shrink-0"
            >
              Status Layanan WiFi →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                {campaign.validInterestsCount}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-1">
                Minat Rumah Tangga
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4">
              <p className="text-2xl sm:text-3xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {campaign.targetValidInterests}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#5B6474] dark:text-slate-300 mt-1">
                Target Kampanye
              </p>
            </div>
          </div>

          <CampaignProgress
            validCount={campaign.validInterestsCount}
            target={campaign.targetValidInterests}
            rawCount={campaign.rawSubmissionsCount}
          />

          {/* Aksi Pengajuan Free WiFi & Bantuan DKM */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenWifiReq}
              className="min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4 shrink-0" />
              Ajukan Permintaan Free WiFi
            </button>
            <button
              type="button"
              onClick={() => setTicketOpen(true)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LifeBuoy className="w-4 h-4 text-[#1769C2] shrink-0" />
              Tiket Bantuan / Pengaduan DKM
            </button>
          </div>
        </section>

        {/* 4 Menu Cepat */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { href: '/mosque/profile', label: 'Profil Masjid', icon: Building2 },
            { href: '/mosque/campaigns', label: 'Kampanye WiFi', icon: Wifi },
            { href: '/mosque/interests', label: 'Data Minat', icon: Users },
            { href: '/mosque/reports', label: 'Laporan', icon: BarChart3 },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.href}
                href={tile.href}
                className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#15803D] transition shadow-xs"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-[#102F60] dark:text-white">{tile.label}</span>
              </Link>
            );
          })}
        </section>

        {/* Tata Kelola & Privasi */}
        <section className="rounded-2xl bg-sky-50 dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 flex items-start gap-3 text-xs text-[#172033] dark:text-slate-200">
          <ShieldCheck className="w-5 h-5 text-[#1769C2] shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-bold text-[#102F60] dark:text-white">
              Kepatuhan Privasi &amp; Penugasan Mitra ISP
            </p>
            <p className="leading-relaxed">
              Pengurus masjid memantau capaian agregat dan status layanan masjid. Rincian kontak rumah tangga disamarkan untuk menjaga privasi dan hanya diproses oleh platform serta ISP mitra yang ditunjuk resmi.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <Link href="/mosque/documents" className="font-bold text-[#1769C2] hover:underline inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" /> Kelola Dokumen Masjid →
              </Link>
              <Link href="/mosque/pengurus" className="font-bold text-[#15803D] hover:underline inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Kelola Pengurus DKM →
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Modal Card: Ajukan Permintaan Free WiFi Masjid + Titik Google Maps */}
      {wifiReqOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSubmitWifiReq}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">
                Ajukan Permintaan Free WiFi Masjid
              </h2>
              <button
                type="button"
                onClick={() => setWifiReqOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Konfirmasikan titik lokasi akurat masjid di Google Maps serta kesiapan ruang perangkat untuk mengikuti kampanye 25 minat rumah tangga.
            </p>

            <GoogleMapsLocationPicker
              label="Konfirmasi Titik Lokasi Masjid di Google Maps"
              helperText="Pastikan pin tepat berada di bangunan masjid agar pengecekan cakupan jaringan oleh ISP mitra akurat."
              value={mosquePin}
              defaultCenter={{ lat: mosque.lat, lng: mosque.lng }}
              onChange={setMosquePin}
              required
            />

            <div>
              <label className="block text-xs font-bold mb-1">Catatan Kesiapan Lokasi Router &amp; Daya Listrik</label>
              <textarea
                rows={3}
                value={readinessNote}
                onChange={(e) => setReadinessNote(e.target.value)}
                placeholder="Masukkan keterangan lokasi penempatan router dan ketersediaan listrik masjid"
                className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#15803D] shrink-0"
              />
              <span>
                Saya menyatakan DKM menyetujui tata kelola program (tanpa penggalangan dana dan menjaga kerahasiaan data pribadi warga).
              </span>
            </label>
            <button
              type="submit"
              disabled={!agreeTerms || !mosquePin}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white text-sm font-bold disabled:opacity-50"
            >
              Kirim Pengajuan Free WiFi
            </button>
          </form>
        </div>
      )}

      {/* Modal Card: Tiket Bantuan DKM */}
      {ticketOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <form
            onSubmit={handleSubmitTicket}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#102F60] dark:text-white">
                Tiket Bantuan &amp; Pengaduan DKM
              </h2>
              <button
                type="button"
                onClick={() => setTicketOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Subjek Bantuan *</label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Masukkan topik bantuan atau pertanyaan pengurus"
                className="w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Detail Kendala *</label>
              <textarea
                rows={3}
                required
                value={ticketMsg}
                onChange={(e) => setTicketMsg(e.target.value)}
                placeholder="Tuliskan detail pertanyaan atau kendala yang dialami pengurus masjid"
                className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-sm font-bold">
              Kirim Tiket Bantuan
            </button>
          </form>
        </div>
      )}
    </MosqueShell>
  );
}
