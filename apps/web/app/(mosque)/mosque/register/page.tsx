'use client';

import { AreaCascadeSelect, EMPTY_AREA, type AreaSelection } from '@/components/forms/AreaCascadeSelect';
import { GoogleMapsLocationPicker, type LatLngPoint } from '@/components/maps/GoogleMapsLocationPicker';
import { useMosqueWorkspace } from '@/components/mosque/MosqueWorkspace';
import { MOSQUE_TYPE_LABELS } from '@/lib/api/labels';
import { apiErrorMessage } from '@/lib/api/messages';
import { useAuth } from '@/lib/auth/AuthContext';
import { authErrorMessage } from '@/lib/auth/errors';
import { createAccount, registerMosque, type MosqueRegistrationRequest } from '@sejuta/api-client';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Geographic centre of Indonesia: the starting view before the pin is placed. */
const INDONESIA_CENTER: LatLngPoint = { lat: -2.548926, lng: 118.014863 };

const INPUT_CLASS =
  'w-full min-w-0 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm';
const LABEL_CLASS = 'block text-xs font-bold mb-1';

function ErrorBox({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}

/** Step 0: create an account (email confirmation) or sign in to an existing one. */
function AccountStep() {
  const { login } = useAuth();
  const [mode, setMode] = useState<'create' | 'login'>('create');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'create') {
        await createAccount({ email: email.trim(), password });
        setSent(true);
        setMode('login');
      } else {
        await login({ email: email.trim(), password, redirectTo: '/mosque/register' });
      }
      setPassword('');
    } catch (err) {
      setError(mode === 'create' ? apiErrorMessage(err) : authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
        {(
          [
            { key: 'create', label: 'Buat Akun' },
            { key: 'login', label: 'Sudah Punya Akun' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={mode === tab.key}
            onClick={() => {
              setMode(tab.key);
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-bold ${mode === tab.key ? 'bg-[#102F60] text-white' : 'text-[#5B6474]'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {sent && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Jika email dapat didaftarkan, tautan konfirmasi telah dikirim. Konfirmasi email Anda, lalu masuk di bawah ini untuk melanjutkan pendaftaran masjid.</span>
        </div>
      )}
      {error && <ErrorBox message={error} />}

      <div>
        <label htmlFor="account-email" className={LABEL_CLASS}>
          Email Pengurus *
        </label>
        <input
          id="account-email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor="account-password" className={LABEL_CLASS}>
          Kata Sandi *
        </label>
        <input
          id="account-password"
          type="password"
          required
          minLength={mode === 'create' ? 10 : 1}
          maxLength={128}
          autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={INPUT_CLASS}
        />
        {mode === 'create' && <p className="text-[11px] text-[#5B6474] mt-1">Minimal 10 karakter.</p>}
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {mode === 'create' ? 'Buat Akun Pengurus' : 'Masuk & Lanjutkan'}
      </button>
    </form>
  );
}

/** Steps 1–2: organization + mosque data, then address with a map pin. */
function MosqueStep() {
  const router = useRouter();
  const { reload: reloadAuth } = useAuth();
  const workspace = useMosqueWorkspace();
  const [step, setStep] = useState<1 | 2>(1);
  const [legalName, setLegalName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [name, setName] = useState('');
  const [mosqueType, setMosqueType] = useState('');
  const [capacity, setCapacity] = useState('');
  const [description, setDescription] = useState('');
  const [area, setArea] = useState<AreaSelection>(EMPTY_AREA);
  const [postalCode, setPostalCode] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [pin, setPin] = useState<LatLngPoint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = () => {
    setError(null);
    if (legalName.trim().length < 2 || name.trim().length < 3) {
      setError('Isi nama badan/organisasi pengelola dan nama masjid (minimal 3 karakter).');
      return;
    }
    setStep(2);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!area.village_code || addressLine.trim().length < 5 || !pin) {
      setError('Lengkapi wilayah sampai kelurahan, alamat, dan titik lokasi masjid di Google Maps.');
      return;
    }
    const body: MosqueRegistrationRequest = {
      organization_legal_name: legalName.trim(),
      registration_number: registrationNumber.trim() || null,
      name: name.trim(),
      description: description.trim() || null,
      mosque_type: (mosqueType || null) as MosqueRegistrationRequest['mosque_type'],
      capacity_estimate: capacity ? Number(capacity) : null,
      address: {
        ...area,
        postal_code: postalCode || null,
        address_line: addressLine.trim(),
        latitude: pin.lat.toFixed(6),
        longitude: pin.lng.toFixed(6),
      },
    };
    setBusy(true);
    try {
      await registerMosque(body);
      await reloadAuth();
      workspace.reload();
      router.push('/mosque/dashboard');
    } catch (err) {
      setError(apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 text-center text-xs font-bold">
        {[
          { num: 1, label: 'Data Masjid' },
          { num: 2, label: 'Alamat & Titik Maps' },
        ].map((s) => (
          <div key={s.num} className="space-y-1">
            <div
              className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center ${
                step >= s.num ? 'bg-[#15803D] text-white' : 'bg-slate-200 dark:bg-slate-800 text-[#5B6474]'
              }`}
            >
              {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
            </div>
            <p className={step === s.num ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#5B6474]'}>{s.label}</p>
          </div>
        ))}
      </div>

      {error && <ErrorBox message={error} />}

      {step === 1 && (
        <div className="space-y-3">
          <div>
            <label htmlFor="legal-name" className={LABEL_CLASS}>
              Nama Badan / Yayasan / DKM Pengelola *
            </label>
            <input id="legal-name" required minLength={2} maxLength={200} value={legalName} onChange={(e) => setLegalName(e.target.value)} className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="registration-number" className={LABEL_CLASS}>
              Nomor ID Masjid / Registrasi (Opsional)
            </label>
            <input id="registration-number" maxLength={100} value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="mosque-name" className={LABEL_CLASS}>
              Nama Masjid *
            </label>
            <input id="mosque-name" required minLength={3} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mosque-type" className={LABEL_CLASS}>
                Tipologi Masjid
              </label>
              <select id="mosque-type" value={mosqueType} onChange={(e) => setMosqueType(e.target.value)} className={INPUT_CLASS}>
                <option value="">Pilih tipologi</option>
                {Object.entries(MOSQUE_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="capacity" className={LABEL_CLASS}>
                Perkiraan Kapasitas Jamaah
              </label>
              <input
                id="capacity"
                type="number"
                min={1}
                max={1000000}
                inputMode="numeric"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>
          <div>
            <label htmlFor="description" className={LABEL_CLASS}>
              Deskripsi Singkat
            </label>
            <textarea
              id="description"
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={next}
            className="w-full min-h-[46px] rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            Lanjut ke Alamat
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <AreaCascadeSelect
            value={area}
            onChange={(nextArea) => {
              setArea(nextArea);
            }}
            required
            idPrefix="mosque"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="address-line" className={LABEL_CLASS}>
                Alamat Lengkap *
              </label>
              <input
                id="address-line"
                required
                minLength={5}
                maxLength={300}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="Nama jalan, nomor, RT/RW"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="postal" className={LABEL_CLASS}>
                Kode Pos
              </label>
              <input
                id="postal"
                inputMode="numeric"
                pattern="[0-9]{5}"
                maxLength={5}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>
          <GoogleMapsLocationPicker
            label="Titik Lokasi Masjid di Google Maps"
            helperText="Ketuk peta, geser pin, atau gunakan GPS untuk menandai lokasi masjid yang akurat."
            value={pin}
            defaultCenter={INDONESIA_CENTER}
            onChange={setPin}
            required
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-sm font-bold"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Daftarkan Masjid
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

export default function MosqueRegisterPage() {
  const { status } = useAuth();
  const workspace = useMosqueWorkspace();
  const hasMosque = workspace.mosque !== null;

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] py-6 sm:py-8 px-4">
      <div className="max-w-xl mx-auto rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href="/mosque/login"
            aria-label="Kembali ke halaman masuk"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-[#102F60] dark:text-white">Daftar Masjid</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300">
              Pendaftaran akun &amp; verifikasi masjid peserta program Sejuta Masjid, Sejuta WiFi
            </p>
          </div>
        </div>

        {status === 'loading' || (status === 'authenticated' && workspace.loading) ? (
          <div className="py-8 flex justify-center" role="status">
            <Loader2 className="w-6 h-6 animate-spin text-[#1769C2]" aria-hidden="true" />
            <span className="sr-only">Memeriksa sesi…</span>
          </div>
        ) : status === 'unavailable' ? (
          <ErrorBox message="Layanan sedang tidak dapat dihubungi. Coba lagi sebentar lagi." />
        ) : status !== 'authenticated' ? (
          <AccountStep />
        ) : workspace.error ? (
          <ErrorBox message={apiErrorMessage(workspace.error)} />
        ) : hasMosque ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-[#172033] dark:text-slate-200">Akun Anda sudah terhubung dengan {workspace.mosque?.name}.</p>
            <Link
              href="/mosque/dashboard"
              className="inline-flex min-h-[44px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold items-center justify-center"
            >
              Buka Dashboard Masjid
            </Link>
          </div>
        ) : (
          <MosqueStep />
        )}
      </div>
    </div>
  );
}
