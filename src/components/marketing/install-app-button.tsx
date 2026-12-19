"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function getInstalledSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches
    || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function subscribeToInstalledChanges(onChange: () => void) {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", onChange);
  window.addEventListener("appinstalled", onChange);
  window.addEventListener("pageshow", onChange);
  return () => {
    displayMode.removeEventListener("change", onChange);
    window.removeEventListener("appinstalled", onChange);
    window.removeEventListener("pageshow", onChange);
  };
}

export function InstallAppButton() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const installed = useSyncExternalStore(subscribeToInstalledChanges, getInstalledSnapshot, () => false);

  useEffect(() => {
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      setHelpOpen(false);
    };
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) {
      setHelpOpen((open) => !open);
      return;
    }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setPromptEvent(null);
    if (choice.outcome !== "accepted") setHelpOpen(false);
  }

  if (installed) return <span className="install-installed" role="status">App installed</span>;

  return <div className="install-control">
    <button type="button" className="install-app-button" onClick={install} aria-expanded={helpOpen} aria-controls="install-help"><Download size={15} /> Add to Home Screen</button>
    {helpOpen && <div className="install-help" id="install-help" role="status"><button type="button" className="install-help-close" onClick={() => setHelpOpen(false)} aria-label="Close install instructions"><X size={15} /></button><strong>Install Frugalite</strong><p><b>Chrome (Android):</b> Tap the <b>⋮</b> menu at the top-right, then tap <b>&quot;Add to Home screen&quot;</b> or <b>&quot;Install app&quot;</b>.</p><p><b>Samsung Internet:</b> Tap the <b>☰</b> menu, then <b>&quot;Add page to&quot; → &quot;Home screen&quot;</b>.</p><p><b>iPhone (Safari):</b> Tap the <b>Share</b> icon, scroll down and tap <b>&quot;Add to Home Screen&quot;</b>.</p></div>}
  </div>;
}
