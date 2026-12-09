'use client';

import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  installed: boolean;
}

const SERVER_STATE: InstallState = { deferredPrompt: null, installed: false };
let state: InstallState = SERVER_STATE;
const listeners = new Set<() => void>();
let started = false;

function setState(next: Partial<InstallState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function detectStandalone(): boolean {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isIosStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return isStandalone || isIosStandalone;
}

/**
 * Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once, early in
 * the page's life. Listening at module load (not when a button mounts) keeps
 * the event for every install button, including ones that render later, such
 * as the one in the navigation drawer.
 */
function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  state = { deferredPrompt: null, installed: detectStandalone() };
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setState({ deferredPrompt: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => setState({ installed: true, deferredPrompt: null }));
  if ('serviceWorker' in navigator && window.isSecureContext) {
    // The worker gives the app an offline page; a failed registration only
    // means the browser shows its own offline screen.
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  }
}

start();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  // iPadOS reports itself as Macintosh; touch support tells it apart.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1);
}

export function usePWAInstall() {
  const current = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const deferred = state.deferredPrompt;
    if (!deferred) return 'unavailable';
    // A prompt event can be used only once.
    setState({ deferredPrompt: null });
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') setState({ installed: true });
    return outcome;
  };

  return {
    canPromptInstall: Boolean(current.deferredPrompt) && !current.installed,
    isInstalled: current.installed,
    isIOS: detectIOS(),
    promptInstall,
  };
}
