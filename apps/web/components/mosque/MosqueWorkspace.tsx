'use client';

import { ProfilePhoneForm } from '@/components/auth/ProfilePhoneForm';
import { useAuth } from '@/lib/auth/AuthContext';
import { useResource } from '@/lib/api/useResource';
import { getMyMosques, type MosqueMembershipView, type MosqueProfile } from '@sejuta/api-client';
import { Phone } from 'lucide-react';
import Link from 'next/link';
import React, { createContext, useContext, useMemo } from 'react';

interface MosqueWorkspaceValue {
  /** All mosque organizations the actor belongs to (GET /mosque/me). */
  memberships: MosqueMembershipView[];
  /** The membership the portal operates on: the first one that has a mosque. */
  active: MosqueMembershipView | null;
  mosque: MosqueProfile | null;
  loading: boolean;
  error: unknown;
  reload: () => void;
}

const MosqueWorkspaceContext = createContext<MosqueWorkspaceValue | null>(null);

/** Loads the signed-in actor's mosque memberships once for every mosque portal page. */
export function MosqueWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { status, me } = useAuth();
  const signedIn = status === 'authenticated';
  const resource = useResource((signal) => getMyMosques(signal), [me?.actor.id], signedIn);

  const value = useMemo<MosqueWorkspaceValue>(() => {
    const memberships = resource.data ?? [];
    const active = memberships.find((m) => m.mosque !== null) ?? memberships[0] ?? null;
    return {
      memberships,
      active,
      mosque: active?.mosque ?? null,
      loading: signedIn && (resource.loading || resource.data === null) && !resource.error,
      error: resource.error,
      reload: resource.reload,
    };
  }, [resource.data, resource.loading, resource.error, resource.reload, signedIn]);

  return <MosqueWorkspaceContext.Provider value={value}>{children}</MosqueWorkspaceContext.Provider>;
}

export function useMosqueWorkspace(): MosqueWorkspaceValue {
  const value = useContext(MosqueWorkspaceContext);
  if (!value) throw new Error('useMosqueWorkspace must be used inside MosqueWorkspaceProvider');
  return value;
}

/**
 * Onboarding after registration: a mosque manager must put a phone number on
 * the account before using the portal, so the official team can follow up
 * the registration, campaign and installation (owner decision 2026-12-12).
 */
function ManagerPhoneStep() {
  return (
    <div className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 sm:p-6 space-y-4 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] flex items-center justify-center shrink-0">
          <Phone className="w-5 h-5" />
        </div>
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">Lengkapi Nomor Telepon Pengurus</h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 leading-relaxed">
            Wajib diisi sekali. Team Official Sejuta Masjid Sejuta Wifi akan menghubungi nomor ini untuk menindaklanjuti pendaftaran masjid,
            kampanye, dan pemasangan WiFi.
          </p>
        </div>
      </div>
      <ProfilePhoneForm submitLabel="Simpan & Lanjutkan" />
    </div>
  );
}

/**
 * Render `children` with the active mosque, a prompt to register one when
 * the actor's organization has no mosque profile yet, or the phone step when
 * the manager's account has no phone number.
 */
export function WithMosque({
  children,
}: {
  children: (mosque: MosqueProfile, workspace: MosqueWorkspaceValue) => React.ReactNode;
}) {
  const workspace = useMosqueWorkspace();
  const { me } = useAuth();
  if (workspace.mosque && me && !me.actor.phone_number) {
    return <ManagerPhoneStep />;
  }
  if (!workspace.mosque) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-8 text-center space-y-3">
        <p className="font-bold text-sm text-[#102F60] dark:text-white">Belum ada profil masjid untuk akun ini.</p>
        <Link
          href="/mosque/register"
          className="inline-flex min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-bold items-center justify-center"
        >
          Daftarkan Masjid
        </Link>
      </div>
    );
  }
  return <>{children(workspace.mosque, workspace)}</>;
}
