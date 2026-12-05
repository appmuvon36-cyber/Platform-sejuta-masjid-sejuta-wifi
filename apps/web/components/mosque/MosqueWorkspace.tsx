'use client';

import { useAuth } from '@/lib/auth/AuthContext';
import { useResource } from '@/lib/api/useResource';
import { getMyMosques, type MosqueMembershipView, type MosqueProfile } from '@sejuta/api-client';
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
 * Render `children` with the active mosque, or a prompt to register one when
 * the actor's organization has no mosque profile yet.
 */
export function WithMosque({
  children,
}: {
  children: (mosque: MosqueProfile, workspace: MosqueWorkspaceValue) => React.ReactNode;
}) {
  const workspace = useMosqueWorkspace();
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
