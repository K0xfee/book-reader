const DISMISS_KEY = "books.pwaInstallDismissed";

export const DISMISS_DAYS = 14;

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type BannerMode = "hidden" | "install" | "ios-guide";

export function isStandalone(): boolean {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    if (window.matchMedia("(display-mode: standalone)").matches) {
      return true;
    }
  }
  const nav =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { standalone?: boolean })
      : undefined;
  return nav?.standalone === true;
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent;
  const isAppleMobile = /iphone|ipad|ipod/i.test(ua);
  // iPadOS 13+ masquerades as macOS Safari; a touch-capable Mac is an iPad.
  const isIpadOs = /macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadOs;
}

function readDismissedAt(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function isInstallDismissed(now: number = Date.now()): boolean {
  const raw = readDismissedAt();
  if (raw === null) {
    return false;
  }
  const ts = Number(raw);
  if (Number.isNaN(ts)) {
    return false;
  }
  return now - ts < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function dismissInstall(now: number = Date.now()): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(now));
  } catch {
    // Storage may be unavailable (private mode / opaque origin); dismissal is best-effort.
  }
}

export function resolveBannerMode(state: {
  standalone: boolean;
  dismissed: boolean;
  canPrompt: boolean;
  ios: boolean;
}): BannerMode {
  if (state.standalone || state.dismissed) {
    return "hidden";
  }
  if (state.canPrompt) {
    return "install";
  }
  if (state.ios) {
    return "ios-guide";
  }
  return "hidden";
}

type Listener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function canPromptInstall(): boolean {
  return deferredPrompt !== null;
}

export function subscribeInstall(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initInstallPrompt(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const onBeforeInstall = (event: Event): void => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emit();
  };
  const onInstalled = (): void => {
    deferredPrompt = null;
    emit();
  };
  window.addEventListener("beforeinstallprompt", onBeforeInstall);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

export async function promptInstall(): Promise<boolean> {
  if (deferredPrompt === null) {
    return false;
  }
  const event = deferredPrompt;
  await event.prompt();
  const choice = await event.userChoice;
  deferredPrompt = null;
  emit();
  return choice.outcome === "accepted";
}
