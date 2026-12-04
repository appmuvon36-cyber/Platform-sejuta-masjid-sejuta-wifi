'use client';

import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
];

let cachedAccessToken: string | null = null;
let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let loadedConfig: FirebaseOptions | null = null;
let configAttempted = false;

export async function loadFirebaseConfig(): Promise<FirebaseOptions | null> {
  if (loadedConfig) return loadedConfig;
  if (configAttempted) return null;
  configAttempted = true;
  try {
    const res = await fetch('/api/workspace/firebase-config');
    if (!res.ok) return null;
    const data = (await res.json()) as { configured?: boolean; config?: FirebaseOptions | null };
    if (data.configured && data.config) {
      loadedConfig = data.config;
      return loadedConfig;
    }
  } catch {
    // Graceful fallback when Workspace config is not yet provisioned
  }
  return null;
}

export async function isWorkspaceConfigured(): Promise<boolean> {
  const cfg = await loadFirebaseConfig();
  return Boolean(cfg);
}

export async function initWorkspaceAuth(): Promise<Auth | null> {
  if (typeof window === 'undefined') return null;
  if (firebaseAuth) return firebaseAuth;
  const cfg = await loadFirebaseConfig();
  if (!cfg) return null;
  firebaseApp = getApps().length ? getApp() : initializeApp(cfg);
  firebaseAuth = getAuth(firebaseApp);
  return firebaseAuth;
}

export async function signInWithWorkspace(): Promise<{ user: User; accessToken: string }> {
  const auth = await initWorkspaceAuth();
  if (!auth) {
    throw new Error(
      'Konfigurasi Google Workspace OAuth belum aktif pada proyek ini. Selesaikan persetujuan OAuth di AI Studio terlebih dahulu.'
    );
  }
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({ prompt: 'consent' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Token akses Google Workspace tidak diterima dari proses autentikasi.');
  }
  cachedAccessToken = credential.accessToken;
  return { user: result.user, accessToken: credential.accessToken };
}

export function getWorkspaceAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutWorkspace(): Promise<void> {
  clearWorkspaceAccessToken();
  const auth = await initWorkspaceAuth();
  if (auth) {
    await signOut(auth);
  }
}

export function subscribeWorkspaceUser(callback: (user: User | null) => void): () => void {
  let unsubscribe: (() => void) | null = null;
  let cancelled = false;
  void initWorkspaceAuth().then((auth) => {
    if (cancelled || !auth) {
      if (!cancelled) callback(null);
      return;
    }
    unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        cachedAccessToken = null;
      }
      callback(user);
    });
  });
  return () => {
    cancelled = true;
    if (unsubscribe) unsubscribe();
  };
}
