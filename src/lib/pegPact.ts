import { useEffect, useState } from "react";
import { activeFirmIdOrMain } from "@/lib/featureFlags";

// PEG/PACT licence: Global Templates are only available to firms that subscribe. The setting is saved with the firm's
// details (Settings › My Account › Firm Info, localStorage "firmDetails-<firmId>", field pegPact = "Yes" | "No").
// A firm whose details were never saved counts as subscribed, matching the form's "Yes" default.
export function readPegPactSubscribed(firmId?: string): boolean {
  try {
    const id = firmId ?? activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    const details = JSON.parse(localStorage.getItem(`firmDetails-${id}`) || "null") as { pegPact?: string } | null;
    return details?.pegPact !== "No";
  } catch {
    return true;
  }
}

// Live value for components: re-reads when Firm Info is saved or the active firm changes.
export function usePegPactSubscribed(): boolean {
  const [subscribed, setSubscribed] = useState<boolean>(() => readPegPactSubscribed());
  useEffect(() => {
    const handler = () => setSubscribed(readPegPactSubscribed());
    window.addEventListener("firm-profiles-updated", handler);
    window.addEventListener("firmSwitched", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("firm-profiles-updated", handler);
      window.removeEventListener("firmSwitched", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return subscribed;
}

// Whether the Templates page's left panel is on a Global Templates tab. The Sidebar owns the tabs and publishes this;
// Layout reads it so the content area can show the licence message in place of the template, as prod does.
let templatesGlobalTabActive = false;
const globalTabListeners = new Set<(active: boolean) => void>();

export function setTemplatesGlobalTabActive(active: boolean) {
  if (templatesGlobalTabActive === active) return;
  templatesGlobalTabActive = active;
  globalTabListeners.forEach(listener => listener(active));
}

export function useTemplatesGlobalTabActive(): boolean {
  const [active, setActive] = useState(templatesGlobalTabActive);
  useEffect(() => {
    globalTabListeners.add(setActive);
    setActive(templatesGlobalTabActive);
    return () => { globalTabListeners.delete(setActive); };
  }, []);
  return active;
}

// Opens Settings › My Account › Firm Info (handled in GlobalHeader).
export function openPegPactSettings() {
  window.dispatchEvent(new CustomEvent("open-settings-firm-info"));
}
