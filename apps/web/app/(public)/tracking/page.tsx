'use client';

import { PublicShell } from '@/components/portal/PublicShell';
import { formatDate, interestStatusLabel } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { REFERENCE_PATTERN, useStoredReceipt } from '@/lib/api/receipt';
import { getInterestStatus, getPublicCampaign, type PublicCampaignDetail, type InterestStatus } from '@sejuta/api-client';
import { CampaignProgress } from '@sejuta/ui/CampaignProgress';
import { AlertCircle, Check, Info, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const COUNTED = new Set(['valid', 'contacted', 'converted']);

export default function TrackingPage() {
  const { receipt } = useStoredReceipt();
  const [typed, setTyped] = useState<string | null>(null);
  const lookup = typed ?? receipt?.reference ?? '';
  const [result, setResult] = useState<InterestStatus | null>(null);
  const [campaign, setCampaign] = useState<PublicCampaignDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const reference = lookup.trim();
    setError(null);
    setResult(null);
    setCampaign(null);
    if (!REFERENCE_PATTERN.test(reference)) {
      setError('Format kode tidak valid. Kode diawali "HIF-" seperti yang ditampilkan setelah pendaftaran.');
      return;
    }
    setLoading(true);
    try {
      const status = await getInterestStatus(reference);
      setResult(status);
      try {
        setCampaign(await getPublicCampaign(status.campaign_slug));
      } catch {
        setCampaign(null);
      }
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Kode pendaftaran tidak ditemukan.'));
    } finally {
      setLoading(false);
    }
  };

  const counted = result ? COUNTED.has(result.status) : false;
  const targetReached = campaign ? campaign.progress.valid_interest_count >= campaign.progress.target_interest_count : false;
  const steps = result
    ? [
        { label: 'Minat Diterima', detail: formatDate(result.submitted_at), done: true },
        {
          label: 'Minat Valid & Terhitung',
          detail: counted ? 'Minat Anda dihitung dalam progres kampanye.' : interestStatusLabel(result.status),
          done: counted,
        },
        {
          label: 'Target Minat Masjid',
          detail: campaign
            ? `${campaign.progress.valid_interest_count} dari ${campaign.progress.target_interest_count} minat valid`
            : 'Progres kampanye belum tersedia.',
          done: targetReached,
        },
        {
          label: 'Dihubungi untuk Pemasangan',
          detail: 'Tim resmi platform akan menghubungi Anda di luar platform setelah target tercapai.',
          done: result.status === 'contacted' || result.status === 'converted',
        },
      ]
    : [];

  return (
    <PublicShell title="Status Pendaftaran" showBack>
      <div className="max-w-2xl mx-auto space-y-5 min-w-0">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">Tracking Status Minat</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Masukkan kode pendaftaran yang Anda terima setelah mengirim formulir minat untuk melihat perkembangannya.
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5B6474] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <label htmlFor="reference" className="sr-only">
              Kode pendaftaran
            </label>
            <input
              id="reference"
              type="text"
              value={lookup}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Contoh: HIF-xxxxxxxxxxxxxxxxxxxxxxxx"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-5 rounded-xl bg-[#102F60] hover:bg-[#133E82] disabled:opacity-60 text-white text-sm font-bold shrink-0"
          >
            {loading ? 'Mencari...' : 'Lacak'}
          </button>
        </form>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <section className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#1E3A5F] pb-3">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-[#102F60] dark:text-white break-words">
                  {result.mosque_name ?? 'Masjid'}
                </h2>
                <p className="text-xs text-[#5B6474] dark:text-slate-300">{result.campaign_title}</p>
              </div>
              <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-md border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                {interestStatusLabel(result.status)}
              </span>
            </div>

            <div className="space-y-3">
              {steps.map((step) => (
                <div key={step.label} className="flex items-start gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      step.done ? 'bg-[#15803D] text-white' : 'bg-slate-200 dark:bg-slate-700 text-[#5B6474] dark:text-slate-300'
                    }`}
                  >
                    {step.done ? <Check className="w-3.5 h-3.5" /> : <span className="w-2 h-2 rounded-full bg-current" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#172033] dark:text-white">{step.label}</p>
                    <p className="text-xs text-[#5B6474] dark:text-slate-300">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {campaign && (
              <div className="space-y-2">
                <CampaignProgress
                  validCount={campaign.progress.valid_interest_count}
                  target={campaign.progress.target_interest_count}
                  showClarification={false}
                />
                <Link href={`/masjid/${campaign.mosque_slug}`} className="text-xs font-bold text-[#1769C2] hover:underline">
                  Lihat halaman masjid →
                </Link>
              </div>
            )}

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Untuk mengubah data atau menarik minat Anda, hubungi Team Official Sejuta Masjid Sejuta Wifi melalui halaman{' '}
                <Link href="/hubungi" className="font-bold underline">
                  Hubungi Kami
                </Link>{' '}
                dengan menyertakan kode pendaftaran.
              </span>
            </div>
          </section>
        )}
      </div>
    </PublicShell>
  );
}
