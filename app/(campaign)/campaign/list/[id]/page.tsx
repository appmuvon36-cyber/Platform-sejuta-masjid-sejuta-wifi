'use client';

import { CampaignShell } from '@/components/campaign/CampaignShell';
import { useApp } from '@/lib/store/AppContext';
import type { CampaignStatus } from '@/packages/schemas';
import { CampaignStatusBadge } from '@/packages/ui/StatusBadge';
import {
  Calendar,
  Check,
  Copy,
  Edit3,
  FileText,
  History,
  MapPin,
  Router,
  Share2,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { campaigns, mosques, campaignAudits, updateCampaign, showToast } = useApp();

  const campaign = campaigns.find((c) => c.id === id) || campaigns[0];
  const mosque = mosques.find((m) => m.id === campaign?.mosqueId);
  const audits = campaignAudits.filter((a) => a.campaignId === campaign?.id);

  const [materialsModalOpen, setMaterialsModalOpen] = useState(false);
  const [newMaterialTitle, setNewMaterialTitle] = useState('');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [editTitle, setEditTitle] = useState(campaign?.title || '');
  const [editStart, setEditStart] = useState(campaign?.periodStart || '2026-10-01');
  const [editEnd, setEditEnd] = useState(campaign?.periodEnd || '2026-12-31');
  const [editStatus, setEditStatus] = useState<CampaignStatus>(campaign?.status || 'COLLECTING');
  const [editReason, setEditReason] = useState('');

  if (!campaign) {
    return (
      <CampaignShell title="Detail Kampanye" showBack backHref="/campaign/list">
        <div className="rounded-2xl bg-white dark:bg-[#142646] p-6 text-center text-sm">
          Kampanye tidak ditemukan.
        </div>
      </CampaignShell>
    );
  }

  const pct = Math.min(
    100,
    Math.round((campaign.validInterestsCount / Math.max(1, campaign.targetValidInterests)) * 100)
  );

  const handleCopyShare = () => {
    const shareText = `Dukung kampanye ${campaign.title} (${mosque?.name || 'Masjid'}) untuk akses Free WiFi masjid 12 bulan melalui gotong royong minat pemasangan internet rumah berbayar (diproses di luar platform setelah dihubungi Super Admin).`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(shareText);
    }
    setCopied(true);
    showToast('Tautan & teks ajakan kampanye disalin.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReason.trim()) return;
    updateCampaign(
      campaign.id,
      {
        title: editTitle.trim() || campaign.title,
        periodStart: editStart,
        periodEnd: editEnd,
        status: editStatus,
        wifiServiceStatus: editStatus === 'ACTIVE' ? 'ACTIVE' : campaign.wifiServiceStatus,
      },
      `Perubahan Kampanye (${editStatus})`,
      editReason.trim()
    );
    setEditReason('');
    setEditModalOpen(false);
  };

  return (
    <CampaignShell title="Detail Kampanye" showBack backHref="/campaign/list">
      <div className="space-y-5">
        {/* Hero Card (Screen 08) */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs">
          <div className="relative h-44 sm:h-52">
            <img
              src={campaign.bannerUrl || mosque?.imageUrl || '/images/mosque_al_ikhlas.jpg'}
              alt={campaign.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
            <div className="absolute top-3 right-3">
              <CampaignStatusBadge status={campaign.status} />
            </div>
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <h1 className="text-lg sm:text-xl font-extrabold leading-snug">{campaign.title}</h1>
              <p className="text-xs text-slate-200 mt-0.5">{mosque?.name}</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap gap-4 text-xs text-[#5B6474] dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#1769C2]" />
                {mosque ? `${mosque.district}, ${mosque.city}` : 'Wilayah Bogor'}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="w-4 h-4 text-[#15803D]" />
                {campaign.periodStart} s/d {campaign.periodEnd}
              </span>
            </div>

            {/* Progres Target */}
            <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#102F60] dark:text-white">Progres Target</span>
                <span className="text-sm font-extrabold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {pct}%
                </span>
              </div>
              <p className="text-xl font-extrabold text-[#102F60] dark:text-white tabular-nums">
                {campaign.validInterestsCount} / {campaign.targetValidInterests}{' '}
                <span className="text-xs font-semibold text-[#5B6474] dark:text-slate-400">
                  Minat Tervalidasi
                </span>
              </p>
              <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#142646] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#15803D] to-[#10B981]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                Total pengajuan mentah: {campaign.rawSubmissionsCount} formulir • ISP Mitra:{' '}
                {campaign.assignedIspName || 'Belum ditetapkan'}
              </p>
            </div>

            {/* 4 Action Tiles (Screen 08) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Link
                href={`/campaign/interests?campaignId=${campaign.id}`}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0F1F3A] p-3.5 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition"
              >
                <Users className="w-5 h-5 text-[#15803D]" />
                <span className="text-xs font-bold text-[#102F60] dark:text-white">Data Minat</span>
              </Link>

              <button
                type="button"
                onClick={() => setMaterialsModalOpen(true)}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0F1F3A] p-3.5 flex flex-col items-center text-center gap-2 hover:border-[#1769C2] transition"
              >
                <FileText className="w-5 h-5 text-[#1769C2]" />
                <span className="text-xs font-bold text-[#102F60] dark:text-white">Materi Promosi</span>
              </button>

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0F1F3A] p-3.5 flex flex-col items-center text-center gap-2 hover:border-[#15803D] transition"
              >
                <Share2 className="w-5 h-5 text-[#15803D]" />
                <span className="text-xs font-bold text-[#102F60] dark:text-white">Bagikan Kampanye</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditTitle(campaign.title);
                  setEditStart(campaign.periodStart);
                  setEditEnd(campaign.periodEnd);
                  setEditStatus(campaign.status);
                  setEditModalOpen(true);
                }}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#0F1F3A] p-3.5 flex flex-col items-center text-center gap-2 hover:border-[#102F60] transition"
              >
                <Edit3 className="w-5 h-5 text-[#102F60] dark:text-[#56B8E8]" />
                <span className="text-xs font-bold text-[#102F60] dark:text-white">Edit Kampanye</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href={`/campaign/isp-coordination?campaignId=${campaign.id}`}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <Router className="w-4 h-4 text-[#56B8E8]" />
                Koordinasi &amp; Tetapkan ISP
              </Link>
              <Link
                href={`/campaign/monitoring?campaignId=${campaign.id}`}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-bold inline-flex items-center gap-2"
              >
                Lihat Grafik Monitoring
              </Link>
            </div>
          </div>
        </section>

        {/* Riwayat Audit Perubahan */}
        <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3 shadow-xs">
          <h2 className="font-bold text-sm text-[#102F60] dark:text-white inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#1769C2]" />
            Riwayat Audit Kampanye
          </h2>
          {audits.length === 0 ? (
            <p className="text-xs text-[#5B6474] dark:text-slate-400">Belum ada catatan audit terbaru.</p>
          ) : (
            <div className="space-y-2.5">
              {audits.map((aud) => (
                <div
                  key={aud.id}
                  className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#102F60] dark:text-white">{aud.action}</span>
                    <span className="text-[11px] text-[#5B6474] dark:text-slate-400 tabular-nums">
                      {aud.createdAt}
                    </span>
                  </div>
                  <p className="text-[#5B6474] dark:text-slate-300">{aud.detail}</p>
                  <p className="text-[11px] text-[#15803D] dark:text-emerald-400 font-semibold">
                    Oleh: {aud.actor}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal Materi Promosi */}
      {materialsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#102F60] dark:text-white">Materi Promosi Kampanye</h3>
              <button
                type="button"
                onClick={() => setMaterialsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {(campaign.materials && campaign.materials.length > 0
                ? campaign.materials
                : ['Poster Digital Masjid (A4)', 'Flyer Sosialisasi Warga']
              ).map((mat) => (
                <div
                  key={mat}
                  className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[#172033] dark:text-slate-200">{mat}</span>
                  <button
                    type="button"
                    onClick={() => showToast(`Mengunduh materi: ${mat}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white font-bold shrink-0"
                  >
                    Unduh
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newMaterialTitle.trim();
                if (!trimmed) return;
                const existing =
                  campaign.materials && campaign.materials.length > 0
                    ? campaign.materials
                    : ['Poster Digital Masjid (A4)', 'Flyer Sosialisasi Warga'];
                updateCampaign(
                  campaign.id,
                  { materials: [...existing, trimmed] },
                  'Penambahan Materi Promosi',
                  `Menambahkan materi: ${trimmed}`
                );
                setNewMaterialTitle('');
              }}
              className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] flex gap-2"
            >
              <input
                type="text"
                value={newMaterialTitle}
                onChange={(e) => setNewMaterialTitle(e.target.value)}
                placeholder="Nama materi baru (mis. Banner Ramadhan)"
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-bold shrink-0"
              >
                + Tambah Materi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Bagikan Kampanye */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#102F60] dark:text-white">Bagikan Kampanye</h3>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
              Bagikan tautan publik kampanye kepada jamaah dan warga sekitar {mosque?.name}.
            </p>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-mono break-all">
              https://sejutamasjidwifi.id/masjid/{mosque?.slug || 'masjid-al-ikhlas'}
            </div>
            <button
              type="button"
              onClick={handleCopyShare}
              className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin!' : 'Salin Tautan & Ajakan WhatsApp'}
            </button>
          </div>
        </div>
      )}

      {/* Modal Edit Kampanye & Status Lifecycle */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#102F60] dark:text-white">Edit Kampanye &amp; Status</h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold block">Judul Kampanye</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold block">Mulai</label>
                  <input
                    type="date"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold block">Selesai</label>
                  <input
                    type="date"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Status Lifecycle Kampanye</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as CampaignStatus)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm"
                >
                  <option value="DRAFT">Draf</option>
                  <option value="UNDER_REVIEW">Dalam Tinjauan</option>
                  <option value="COLLECTING">Tahap Kampanye (Aktif Mengumpulkan)</option>
                  <option value="TARGET_REACHED">Target Tercapai (25)</option>
                  <option value="ISP_VALIDATION">Validasi ISP</option>
                  <option value="INSTALLATION">Tahap Instalasi</option>
                  <option value="ACTIVATION_PENDING">Siap Aktivasi</option>
                  <option value="ACTIVE">Free WiFi Aktif (Terverifikasi)</option>
                  <option value="PAUSED">Dijeda</option>
                  <option value="CANCELLED">Dibatalkan</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold block">Alasan Perubahan (Wajib Audit Log)</label>
                <textarea
                  rows={2}
                  required
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Contoh: Perpanjangan periode pengumpulan minat warga"
                  className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold"
              >
                Simpan Perubahan
              </button>
            </form>
          </div>
        </div>
      )}
    </CampaignShell>
  );
}
