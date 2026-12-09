'use client';

import { AreaCascadeSelect, EMPTY_AREA, type AreaSelection } from '@/components/forms/AreaCascadeSelect';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { PublicShell } from '@/components/portal/PublicShell';
import { CONNECTIVITY_NEEDS, CONTACT_CHANNELS } from '@/lib/api/householdLabels';
import type { LatLngPoint } from '@/lib/maps/geo';
import { areaLabel, formatRupiah } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useDebounced } from '@/lib/api/useDebounced';
import { useResource } from '@/lib/api/useResource';
import { RECEIPT_STORAGE_KEY } from '@/lib/api/receipt';
import {
  ApiError,
  getCurrentPrivacyNotice,
  getPublicCampaign,
  getPublicMosque,
  listProgramPackages,
  listPublicCampaigns,
  submitHouseholdInterest,
  type InterestSubmission,
} from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { AlertCircle, CheckCircle2, Info, ShieldCheck, Wifi } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm';
const SELECT_CLASS =
  'w-full max-w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3 text-xs font-semibold';
const LABEL_CLASS = 'block text-xs font-bold text-[#102F60] dark:text-white mb-1.5';

/** The commitment a household accepts by sending the form (owner wording, 2026-12-09). */
const SUBMIT_AGREEMENT =
  'Dengan mengisi formulir ini, Anda bersedia dihubungi oleh Team Official Sejuta Masjid Sejuta Wifi dan bersedia diproses pemasangan WiFi berbayar di rumah Anda sesuai PAKET BERBAYAR yang dipilih, untuk mendukung masjid mendapatkan Free WiFi.';
const SUBMIT_AGREEMENT_POINTS = [
  'Tidak ada transaksi pembayaran di platform ini. Pilihan paket, biaya, dan pemasangan diproses bersama Team Official di luar platform.',
  'Data Anda hanya dikelola Team Official Sejuta Masjid Sejuta Wifi dan tidak diteruskan langsung ke ISP maupun vendor.',
  'Setiap rumah yang terpasang membantu masjid pilihan Anda mencapai target 20 rumah untuk Free WiFi.',
];

function DaftarMinatFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedCampaign = searchParams.get('campaign') ?? '';
  const requestedMosque = searchParams.get('mosque') ?? '';

  const [area, setArea] = useState<AreaSelection>(EMPTY_AREA);
  const [campaignRef, setCampaignRef] = useState(requestedCampaign);
  const [householdName, setHouseholdName] = useState('');
  const [phone, setPhone] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [homeLocation, setHomeLocation] = useState<LatLngPoint | null>(null);
  const [connectivityNeed, setConnectivityNeed] = useState<InterestSubmission['connectivity_need']>('home_internet');
  const [contactChannel, setContactChannel] = useState<InterestSubmission['preferred_contact_channel']>('whatsapp');
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [termsAcknowledged, setTermsAcknowledged] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [packageCode, setPackageCode] = useState('');

  const notice = useResource((signal) => getCurrentPrivacyNotice(signal), []);
  const packages = useResource((signal) => listProgramPackages(signal), []);
  const selectedPackage = packages.data?.find((p) => p.code === packageCode);
  // Any household in Indonesia may support any open campaign: the list is
  // searched by mosque or campaign name, never filtered by the home address.
  const [campaignSearch, setCampaignSearch] = useState('');
  const searchTerm = useDebounced(campaignSearch.trim());
  const campaigns = useResource(
    (signal) =>
      listPublicCampaigns({ acceptingOnly: true, q: searchTerm.length >= 2 ? searchTerm : undefined, limit: 100 }, signal),
    [searchTerm.length >= 2 ? searchTerm : ''],
  );
  // A link from a mosque page names the mosque: pick its open campaign.
  const mosqueFromLink = useResource(
    (signal) => getPublicMosque(requestedMosque, signal),
    [requestedMosque],
    Boolean(requestedMosque) && !requestedCampaign,
  );
  const linkedCampaignId = mosqueFromLink.data?.campaigns.find((c) => c.accepting_interest)?.id ?? '';
  const selectedRef = campaignRef || linkedCampaignId;

  const campaign = useResource((signal) => getPublicCampaign(selectedRef, signal), [selectedRef], Boolean(selectedRef));
  const mosque = useResource(
    (signal) => getPublicMosque(campaign.data?.mosque_id ?? '', signal),
    [campaign.data?.mosque_id],
    Boolean(campaign.data?.mosque_id),
  );

  const mosqueLocation = mosque.data?.location
    ? { lat: mosque.data.location.latitude, lng: mosque.data.location.longitude }
    : undefined;

  const campaignOptions = campaigns.data?.items ?? [];
  const selectedInList = campaignOptions.some((c) => c.id === campaign.data?.id);

  /** Check the form, then ask the household to accept the agreement before sending. */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!campaign.data) {
      setErrorMsg('Pilih kampanye masjid yang ingin Anda dukung.');
      return;
    }
    if (!notice.data) {
      setErrorMsg(apiErrorMessage(notice.error, 'Pemberitahuan privasi belum tersedia.'));
      return;
    }
    if (!/^[0-9]{8,15}$/.test(phone)) {
      setErrorMsg('Nomor telepon harus berupa angka saja, 8 sampai 15 digit.');
      return;
    }
    if (!area.village_code) {
      setErrorMsg('Pilih wilayah sampai tingkat kelurahan/desa.');
      return;
    }
    if (!homeLocation) {
      setErrorMsg('Wajib menentukan titik lokasi rumah pada peta.');
      return;
    }
    if (!selectedPackage) {
      setErrorMsg('Pilih paket internet berbayar yang Anda minati.');
      return;
    }
    const missing = notice.data.purposes.filter((p) => p.required && !consents[p.purpose_code]);
    if (missing.length > 0 || !termsAcknowledged) {
      setErrorMsg('Anda wajib menyetujui semua persetujuan bertanda (Wajib).');
      return;
    }
    setConfirmOpen(true);
  };

  const sendInterest = async () => {
    if (!campaign.data || !notice.data || !homeLocation || !selectedPackage) return;
    setSubmitting(true);
    try {
      const receipt = await submitHouseholdInterest(campaign.data.id, {
        household_name: householdName.trim(),
        phone,
        address: {
          ...area,
          postal_code: postalCode || null,
          address_line: addressLine.trim(),
          latitude: homeLocation.lat.toFixed(6),
          longitude: homeLocation.lng.toFixed(6),
        },
        connectivity_need: connectivityNeed,
        preferred_contact_channel: contactChannel,
        privacy_notice_version: notice.data.version,
        consents: Object.fromEntries(notice.data.purposes.map((p) => [p.purpose_code, Boolean(consents[p.purpose_code])])),
        campaign_terms_acknowledged: termsAcknowledged,
        program_package_code: selectedPackage.code,
      });
      // The reference is a bearer secret: keep it out of the URL and browser history.
      sessionStorage.setItem(
        RECEIPT_STORAGE_KEY,
        JSON.stringify({
          reference: receipt.public_reference,
          status: receipt.status,
          campaignTitle: campaign.data.title,
          mosqueName: campaign.data.mosque_name,
        }),
      );
      router.push('/konfirmasi');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'NOTICE_VERSION_INVALID') notice.reload();
      setErrorMsg(apiErrorMessage(error));
      setSubmitting(false);
      setConfirmOpen(false);
    }
  };

  return (
    <PublicShell title="Daftar Minat Internet Rumah" showBack>
      <div className="max-w-2xl mx-auto space-y-5 min-w-0">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#102F60] dark:text-white">
            Daftar Minat Internet Rumah
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300">
            Sampaikan minat berlangganan internet rumah berbayar untuk mendukung masjid pilihan Anda, dari mana pun Anda tinggal di Indonesia. Tidak ada transaksi di platform web ini—setelah mendaftar, Anda akan dihubungi Team Official Sejuta Masjid Sejuta Wifi untuk proses pemasangan WiFi berbayar di luar platform guna mendukung masjid menerima Free WiFi.
          </p>
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Skema Gotong Royong (Tanpa Transaksi di Platform Web):</strong> Kami hanya mengumpulkan data minimum formulir keminatan (tanpa KTP/KK). Layanan internet rumah untuk warga bersifat <strong>berbayar sesuai paket langganan yang dipilih</strong>; setelah formulir dikirim, Team Official Sejuta Masjid Sejuta Wifi akan menghubungi Anda untuk proses pemasangan WiFi berbayar di luar platform agar masjid memperoleh Free WiFi.
          </div>
        </div>

        {Boolean(notice.error) && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{apiErrorMessage(notice.error, 'Pemberitahuan privasi gagal dimuat.')}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-6 space-y-4 shadow-xs min-w-0"
        >
          {errorMsg && (
            <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <fieldset className="space-y-3 min-w-0">
            <legend className="text-xs font-extrabold text-[#15803D] dark:text-emerald-400 uppercase tracking-wide mb-1">
              Wilayah Rumah (Kode Resmi Kemendagri)
            </legend>
            <AreaCascadeSelect
              value={area}
              onChange={(next) => {
                setArea(next);
                setHomeLocation(null);
              }}
              required
              idPrefix="home"
            />
          </fieldset>

          <div className="min-w-0">
            <label htmlFor="campaign-select" className={LABEL_CLASS}>
              Kampanye Masjid yang Didukung *
            </label>
            <input
              type="search"
              aria-label="Cari kampanye masjid"
              maxLength={80}
              value={campaignSearch}
              onChange={(e) => setCampaignSearch(e.target.value)}
              placeholder="Cari nama masjid, kampanye, atau kota..."
              className={`${INPUT_CLASS} mb-2`}
            />
            <select
              id="campaign-select"
              value={selectedRef && campaign.data ? campaign.data.id : selectedRef}
              onChange={(e) => {
                setCampaignRef(e.target.value);
                setHomeLocation(null);
              }}
              required
              className={`${SELECT_CLASS} truncate`}
            >
              <option value="">
                {campaigns.loading ? 'Memuat kampanye...' : campaignOptions.length ? 'Pilih kampanye masjid' : 'Belum ada kampanye terbuka yang cocok'}
              </option>
              {campaign.data && !selectedInList && (
                <option value={campaign.data.id}>
                  {campaign.data.mosque_name} — {campaign.data.title}
                </option>
              )}
              {campaignOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.mosque_name} — {areaLabel(c.area, 'city')}
                </option>
              ))}
            </select>
            {Boolean(campaigns.error) && (
              <p className="text-[11px] text-red-700 dark:text-red-300 mt-1">{apiErrorMessage(campaigns.error)}</p>
            )}
            {campaign.data && (
              <div className="mt-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 text-[11px] text-[#5B6474] dark:text-slate-300 space-y-1">
                {campaign.data.photos.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {campaign.data.photos.map((photo) => (
                      // eslint-disable-next-line @next/next/no-img-element -- Storage images are served as-is
                      <img
                        key={photo.id}
                        src={photo.image_url}
                        alt={photo.title}
                        loading="lazy"
                        className="w-24 h-16 shrink-0 rounded-lg object-cover border border-[#E2E8F0] dark:border-[#1E3A5F]"
                      />
                    ))}
                  </div>
                )}
                <p className="font-bold text-[#102F60] dark:text-white text-xs">{campaign.data.title}</p>
                <p>{campaign.data.summary}</p>
                {campaign.data.description && <p className="whitespace-pre-line">{campaign.data.description}</p>}
                <p>Dukungan terbuka untuk warga di seluruh Indonesia.</p>
                {!campaign.data.accepting_interest && (
                  <p className="font-bold text-red-700 dark:text-red-300">Kampanye ini sedang tidak menerima pendaftaran.</p>
                )}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <label htmlFor="full-name" className={LABEL_CLASS}>
              Nama Kepala Keluarga / Pemohon *
            </label>
            <input
              id="full-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              placeholder="Masukkan nama lengkap"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <div className="min-w-0">
              <label htmlFor="phone-input" className={LABEL_CLASS}>
                Nomor Telepon / WhatsApp *
              </label>
              <input
                id="phone-input"
                type="text"
                inputMode="numeric"
                autoComplete="tel"
                required
                pattern="[0-9]{8,15}"
                maxLength={15}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="Contoh: 081234567890"
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">Hanya angka, 8–15 digit.</p>
            </div>
            <div className="min-w-0">
              <label htmlFor="contact-channel" className={LABEL_CLASS}>
                Cara Dihubungi
              </label>
              <select
                id="contact-channel"
                value={contactChannel}
                onChange={(e) => setContactChannel(e.target.value as InterestSubmission['preferred_contact_channel'])}
                className={SELECT_CLASS}
              >
                {CONTACT_CHANNELS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
            <div className="min-w-0 sm:col-span-2">
              <label htmlFor="address-input" className={LABEL_CLASS}>
                Alamat Pemasangan *
              </label>
              <textarea
                id="address-input"
                rows={2}
                required
                minLength={5}
                maxLength={300}
                autoComplete="street-address"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="Nama jalan, nomor rumah, RT/RW"
                className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="postal-code" className={LABEL_CLASS}>
                Kode Pos
              </label>
              <input
                id="postal-code"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                pattern="[0-9]{5}"
                maxLength={5}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                placeholder="5 digit"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="pt-1">
            <LocationPicker
              key={campaign.data?.id ?? 'none'}
              label="Titik Lokasi Rumah di Peta"
              helperText="Wajib ketuk peta, geser pin, cari nama jalan, atau gunakan GPS saat ini untuk menandai titik akurat rumah yang ingin dipasang internet."
              value={homeLocation}
              defaultCenter={mosqueLocation}
              referencePoint={mosqueLocation}
              referenceLabel={mosque.data?.name}
              onChange={setHomeLocation}
              required
            />
          </div>

          <fieldset className="min-w-0 space-y-2">
            <legend className={LABEL_CLASS}>Paket Internet Berbayar Pilihan *</legend>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400 -mt-1">
              Harga per bulan. Pembayaran dan pemasangan diproses bersama Team Official di luar platform.
            </p>
            {packages.loading && <p className="text-xs text-[#5B6474]">Memuat paket...</p>}
            {Boolean(packages.error) && (
              <p className="text-[11px] text-red-700 dark:text-red-300">{apiErrorMessage(packages.error)}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {packages.data?.map((pkg) => {
                const active = pkg.code === packageCode;
                return (
                  <label
                    key={pkg.code}
                    className={`relative flex items-center gap-3 rounded-2xl border p-3.5 cursor-pointer transition ${
                      active
                        ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-emerald-950/40 ring-1 ring-[#15803D]'
                        : 'border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] hover:border-[#1769C2]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="program-package"
                      value={pkg.code}
                      checked={active}
                      onChange={() => setPackageCode(pkg.code)}
                      required
                      className="sr-only"
                    />
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#15803D] text-white' : 'bg-white dark:bg-[#142646] text-[#1769C2]'
                      }`}
                    >
                      <Wifi className="w-5 h-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold text-[#102F60] dark:text-white tabular-nums">
                        {pkg.download_speed_mbps} Mbps
                      </span>
                      <span className="block text-xs font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">
                        {formatRupiah(pkg.monthly_price, pkg.currency)} / bulan
                      </span>
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-[#15803D] absolute top-3 right-3" />}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="min-w-0">
            <label htmlFor="connectivity-need" className={LABEL_CLASS}>
              Kebutuhan Utama Internet
            </label>
            <select
              id="connectivity-need"
              value={connectivityNeed}
              onChange={(e) => setConnectivityNeed(e.target.value as InterestSubmission['connectivity_need'])}
              className={SELECT_CLASS}
            >
              {CONNECTIVITY_NEEDS.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
            {notice.data && (
              <details className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3 text-xs">
                <summary className="font-bold text-[#102F60] dark:text-white cursor-pointer">
                  Baca Pemberitahuan Privasi (versi {notice.data.version})
                </summary>
                <div className="mt-2 whitespace-pre-line text-[#172033] dark:text-slate-200 leading-relaxed max-h-64 overflow-y-auto">
                  {notice.data.content}
                </div>
              </details>
            )}

            {notice.loading && <p className="text-xs text-[#5B6474]">Memuat persetujuan...</p>}

            {notice.data?.purposes.map((purpose) => (
              <label key={purpose.purpose_code} className="flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(consents[purpose.purpose_code])}
                  onChange={(e) => setConsents((prev) => ({ ...prev, [purpose.purpose_code]: e.target.checked }))}
                  className={`mt-0.5 w-4 h-4 shrink-0 ${purpose.required ? 'accent-[#15803D]' : 'accent-[#1769C2]'}`}
                />
                <span>
                  <strong>{purpose.required ? '(Wajib)' : '(Opsional)'}</strong> {purpose.name}. {purpose.description}
                </span>
              </label>
            ))}

            <label className="flex items-start gap-2.5 text-xs text-[#172033] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAcknowledged}
                onChange={(e) => setTermsAcknowledged(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#15803D] shrink-0"
              />
              <span>
                <strong>(Wajib)</strong> Saya memahami bahwa tidak ada transaksi pembayaran di platform ini, pendaftaran ini adalah pernyataan minat (bukan kontrak berlangganan), dan saya bersedia dihubungi untuk proses pemasangan internet rumah berbayar di luar platform.
              </span>
            </label>
          </div>

          <div className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 flex items-start gap-3 text-xs text-[#14532D] dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D] dark:text-emerald-400" />
            <p className="leading-relaxed">
              <strong>Penting sebelum mengirim:</strong> {SUBMIT_AGREEMENT}
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || !notice.data || !packages.data}
            className="w-full min-h-[48px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-extrabold shadow-sm transition"
          >
            {submitting ? 'Mengirim...' : 'Kirim Minat'}
          </button>

          <p className="text-[11px] text-center text-[#5B6474] dark:text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            Nama, nomor telepon, alamat, dan titik rumah disimpan terenkripsi dan tidak ditampilkan ke publik ataupun pengurus masjid.
          </p>
        </form>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi Pengiriman Formulir Minat"
        description={SUBMIT_AGREEMENT}
        confirmLabel="Saya Setuju & Kirim"
        cancelLabel="Periksa Lagi"
        loading={submitting}
        onConfirm={() => void sendInterest()}
        onCancel={() => setConfirmOpen(false)}
      >
        {selectedPackage && (
          <div className="mb-3 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 flex items-center gap-2.5">
            <Wifi className="w-4 h-4 text-[#15803D] shrink-0" />
            <p className="text-xs text-[#14532D] dark:text-emerald-200">
              Paket dipilih:{' '}
              <strong className="tabular-nums">
                {selectedPackage.download_speed_mbps} Mbps — {formatRupiah(selectedPackage.monthly_price, selectedPackage.currency)} / bulan
              </strong>
            </p>
          </div>
        )}
        <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#172033] dark:text-slate-200 leading-relaxed">
          {SUBMIT_AGREEMENT_POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </ConfirmDialog>
    </PublicShell>
  );
}

export default function DaftarMinatPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Memuat formulir minat...</div>}>
      <DaftarMinatFormContent />
    </Suspense>
  );
}
