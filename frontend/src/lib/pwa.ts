import { writable } from 'svelte/store';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
export const pwaState = writable({ secure: false, installed: false, canInstall: false, failed: false, updateReady: false });
let promptEvent: InstallPrompt | undefined;
let started = false;

// Called before mounting either dashboard; the install prompt survives login.
export function startPwa() {
  if (started) return;
  started = true;
  const display = window.matchMedia('(display-mode: standalone)');
  const installed = () => display.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
  pwaState.update(state => ({ ...state, secure: window.isSecureContext, installed: installed() }));
  display.addEventListener('change', () => pwaState.update(state => ({ ...state, installed: installed() })));
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); promptEvent = event as InstallPrompt;
    pwaState.update(state => ({ ...state, canInstall: true }));
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    pwaState.update(state => ({ ...state, installed: true, canInstall: false }));
  });
  // Vite development must never take control of the origin with a service worker.
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(registration => {
    const check = () => pwaState.update(state => ({ ...state, updateReady: !!registration.waiting }));
    check();
    registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check));
  }).catch(() => pwaState.update(state => ({ ...state, failed: true })));
}

export async function installPwa(): Promise<boolean> {
  const event = promptEvent;
  if (!event) return false;
  promptEvent = undefined;
  pwaState.update(state => ({ ...state, canInstall: false }));
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}
