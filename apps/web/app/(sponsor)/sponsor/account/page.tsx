'use client';

import { ApiErrorPanel, LoadingPanel } from '@/components/portal/ApiStates';
import { Badge, Field, FormError, inputClass, successButton } from '@/components/portal/Controls';
import { SponsorShell } from '@/components/sponsor/SponsorShell';
import { ORGANIZATION_KIND, SPONSOR_VERIFICATION } from '@/lib/api/sponsorLabels';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { useSponsorMember } from '@/lib/auth/usePortalMember';
import { useAuth } from '@/lib/auth/AuthContext';
import { useApp } from '@/lib/store/AppContext';
import { getSponsorOrganization, updateSponsorOrganization, type OwnSponsorView } from '@sejuta/api-client';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import { ModalCard } from '@sejuta/ui/ModalCard';
import {
  Bell,
  Building2,
  ChevronRight,
  Globe,
  Info,
  LogOut,
  Palette,
  Shield,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function SponsorAccountPage() {
  const router = useRouter();
  const { theme, toggleTheme, showToast } = useApp();
  const { logout, me } = useAuth();
  const member = useSponsorMember();
  const organization = useResource((signal) => getSponsorOrganization(signal), [], member);
  const [modalKey, setModalKey] = useState<'PROFIL' | 'KEAMANAN' | 'TENTANG' | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const org = organization.data;
  const verification = org ? SPONSOR_VERIFICATION[org.verification_status] : undefined;

  return (
    <SponsorShell title="Akun & Pengaturan" showBack backHref="/sponsor/dashboard">
      <div className="space-y-4">
        {organization.error ? (
          <ApiErrorPanel error={organization.error} onRetry={organization.reload} />
        ) : !org ? (
          <LoadingPanel />
        ) : (
          <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-base font-extrabold text-[#102F60] dark:text-white truncate">{org.display_name}</p>
              <p className="text-xs text-[#5B6474] dark:text-slate-300">{ORGANIZATION_KIND[org.organization_kind] ?? org.organization_kind}</p>
              {verification && <Badge tone={verification.tone}>{verification.label}</Badge>}
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] divide-y divide-[#E2E8F0] dark:divide-[#1E3A5F]">
          {[
            { label: 'Profil & Publikasi', icon: Building2, onClick: () => setModalKey('PROFIL') },
            {
              label: 'Preferensi Notifikasi',
              icon: Bell,
              onClick: () => router.push('/sponsor/notifications'),
            },
            {
              label: 'Bahasa',
              value: 'Indonesia',
              icon: Globe,
              onClick: () => showToast('Bahasa aktif: Bahasa Indonesia'),
            },
            {
              label: 'Tema',
              value: theme === 'dark' ? 'Gelap' : 'Terang',
              icon: Palette,
              onClick: toggleTheme,
            },
            { label: 'Keamanan Akun', icon: Shield, onClick: () => setModalKey('KEAMANAN') },
            { label: 'Tentang Aplikasi', icon: Info, onClick: () => setModalKey('TENTANG') },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className="w-full min-h-[52px] px-4 flex items-center justify-between gap-3 hover:bg-[#F5F7FA] dark:hover:bg-[#0F1F3A] text-left"
              >
                <span className="inline-flex items-center gap-3 text-xs font-bold text-[#102F60] dark:text-white">
                  <Icon className="w-4 h-4 text-[#15803D]" />
                  {row.label}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#5B6474] dark:text-slate-300">
                  {row.value && <span>{row.value}</span>}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="w-full min-h-[48px] rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#142646] text-[#B91C1C] dark:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      <ModalCard
        open={modalKey !== null}
        onClose={() => setModalKey(null)}
        title={
          modalKey === 'PROFIL'
            ? 'Profil & Publikasi Sponsor'
            : modalKey === 'KEAMANAN'
            ? 'Keamanan Akun & 2FA'
            : 'Tentang Aplikasi Sponsorship & CSR'
        }
      >
        {modalKey === 'PROFIL' && org && (
          <ProfileForm
            org={org}
            onSaved={() => {
              organization.reload();
              setModalKey(null);
            }}
          />
        )}
        {modalKey === 'KEAMANAN' && (
          <p className="text-xs leading-relaxed">
            {me?.mfa.satisfied
              ? 'Sesi ini sudah terverifikasi dengan autentikasi dua faktor (MFA).'
              : 'Sesi ini belum terverifikasi MFA. Aksi sensitif akan meminta kode dari aplikasi autentikator Anda.'}
          </p>
        )}
        {modalKey === 'TENTANG' && (
          <p className="text-xs leading-relaxed">
            Portal Sponsorship &amp; CSR Sejuta Masjid, Sejuta WiFi menampilkan perjanjian, alokasi, dan laporan dampak yang tercatat oleh tim platform resmi.
          </p>
        )}
      </ModalCard>

      <ConfirmDialog
        open={logoutOpen}
        title="Keluar dari Portal Sponsorship & CSR?"
        description="Anda akan diarahkan ke halaman masuk portal sponsor."
        confirmLabel="Ya, Keluar"
        destructive
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => {
          void logout().finally(() => router.push('/sponsor/login'));
          setLogoutOpen(false);
        }}
      />
    </SponsorShell>
  );
}

function ProfileForm({ org, onSaved }: { org: OwnSponsorView; onSaved: () => void }) {
  const action = useAction();
  const [email, setEmail] = useState(org.contact_email);
  const [phone, setPhone] = useState(org.contact_phone);
  const [publicAck, setPublicAck] = useState(org.public_acknowledgement);
  const [publicName, setPublicName] = useState(org.public_name ?? org.display_name);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void action.run(
      () =>
        updateSponsorOrganization({
          contact_email: email.trim(),
          contact_phone: phone.replace(/\D/g, ''),
          public_acknowledgement: publicAck,
          public_name: publicAck ? publicName.trim() : null,
        }),
      'Profil sponsor diperbarui',
      onSaved,
    );
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Email Resmi" htmlFor="sp-email">
        <input id="sp-email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Field label="No. Kontak" htmlFor="sp-phone" hint="Angka saja, 8–15 digit.">
        <input id="sp-phone" inputMode="numeric" required pattern="[0-9]{8,15}" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
      </Field>
      <label className="flex items-start gap-2 text-xs cursor-pointer">
        <input type="checkbox" checked={publicAck} onChange={(e) => setPublicAck(e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#15803D]" />
        <span>Tampilkan nama organisasi sebagai sponsor di portal publik.</span>
      </label>
      {publicAck && (
        <Field label="Nama Publik" htmlFor="sp-public">
          <input id="sp-public" required minLength={2} maxLength={120} value={publicName} onChange={(e) => setPublicName(e.target.value)} className={inputClass} />
        </Field>
      )}
      <FormError message={action.error} />
      <button type="submit" disabled={action.busy} className={`${successButton} w-full`}>
        Simpan Perubahan
      </button>
    </form>
  );
}
