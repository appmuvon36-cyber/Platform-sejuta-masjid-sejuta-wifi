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

type InstallWindow = Window & { __smswInstallPrompt?: BeforeInstallPromptEvent };

/**
 * Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once, early in
 * the page's life, often before this module has loaded. The root layout's
 * inline script keeps that early event on `window.__smswInstallPrompt`; later
 * events (the browser fires a new one after a dismissed dialog) arrive here.
 * Listening at module load (not when a button mounts) keeps the event for
 * every install button, including ones that render later.
 */
function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const win = window as InstallWindow;
  state = { deferredPrompt: win.__smswInstallPrompt ?? null, installed: detectStandalone() };
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setState({ deferredPrompt: event as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    win.__smswInstallPrompt = undefined;
    setState({ installed: true, deferredPrompt: null });
  });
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

export type InstallBrowser = 'ios' | 'in-app' | 'android' | 'desktop';

/** Which install steps fit this browser when no install dialog is available. */
function detectBrowser(): InstallBrowser {
  if (typeof window === 'undefined') return 'desktop';
  const ua = window.navigator.userAgent;
  // Chat and social apps open links in their own web view, which cannot install apps.
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|musical_ly|BytedanceWebview|; wv\)/i.test(ua)) return 'in-app';
  if (detectIOS()) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

export function usePWAInstall() {
  const current = useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const deferred = state.deferredPrompt;
    if (!deferred) return 'unavailable';
    // A prompt event can be used only once.
    (window as InstallWindow).__smswInstallPrompt = undefined;
    setState({ deferredPrompt: null });
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') setState({ installed: true });
    return outcome;
  };

  return {
    canPromptInstall: Boolean(current.deferredPrompt) && !current.installed,
    isInstalled: current.installed,
    browser: detectBrowser(),
    promptInstall,
  };
}
