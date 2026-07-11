"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "mv-install-dismissed";

/**
 * Custom "Add to Home Screen" banner. Captures the browser's
 * beforeinstallprompt event and surfaces our own styled prompt, so the
 * install offer fits the app instead of relying on the browser's mini-infobar.
 * Remembers dismissal so it doesn't nag on every visit.
 */
const InstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY)) return;

    const handler = (e: Event) => {
      // stop the default mini-infobar; we present our own prompt
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const dismiss = () => {
    setVisible(false);
    setDeferredPrompt(null);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors (private mode etc.)
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    // whatever the choice, don't show it again this session
    dismiss();
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-sm">
      <div
        style={{ background: "linear-gradient(20deg, #222, #222 70%, #444)" }}
        className="flex items-center gap-3 rounded-xl border border-gray-600 p-3 shadow-lg"
      >
        <Image
          src="/icons/icon-192.png"
          alt="Movie Vault"
          width={40}
          height={40}
          className="w-10 h-10 rounded-lg"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">Install Movie Vault</p>
          <p className="text-xs text-gray-300 truncate">
            Add it to your home screen for quick access.
          </p>
        </div>
        <button
          onClick={handleInstall}
          className="bg-gray-200 text-black rounded-full px-3 py-1.5 text-sm hover:bg-[#444] hover:text-white transition-colors whitespace-nowrap"
        >
          Install
        </button>
        <button
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="text-gray-400 hover:text-gray-200 text-xl leading-none px-1"
        >
          &times;
        </button>
      </div>
    </div>
  );
};

export default InstallPrompt;
