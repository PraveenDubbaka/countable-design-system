import { useEffect, useState } from "react";
import { activeFirmIdOrMain } from "@/lib/featureFlags";

// PEG/PACT licence: Global Templates for checklists, letters, notes and reports are only available to firms with a
// current licence. Saved with the firm's details (Settings › My Account › Firm Info, localStorage "firmDetails-<firmId>":
// pegPact = "Yes" | "No", expiryDate = "YYYY-MM-DD"). Blocked when Subscriber is "No" or the expiry date has passed.
// A firm whose details were never saved counts as subscribed, matching the form's "Yes" default. A blank expiry date is
// not treated as expired (not specified in the Dec 15 2026 CR discussion).
function isExpired(expiryDate?: string): boolean {
  if (!expiryDate) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiryDate);
  if (!m) return false;
  const endOfExpiryDay = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
  return endOfExpiryDay.getTime() < Date.now();
}

export function readPegPactSubscribed(firmId?: string): boolean {
  try {
    const id = firmId ?? activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    const details = JSON.parse(localStorage.getItem(`firmDetails-${id}`) || "null") as { pegPact?: string; expiryDate?: string } | null;
    if (!details) return true;
    return details.pegPact !== "No" && !isExpired(details.expiryDate);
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

// Opens Settings › My Account › Firm Info (handled in GlobalHeader). Pages outside the app shell, like the Workbook
// window, open the app in a new tab with ?settings=firm-info instead.
export function openPegPactSettings(inNewWindow = false) {
  if (inNewWindow) {
    window.open(`${import.meta.env.BASE_URL}dashboard?settings=firm-info`, "_blank");
    return;
  }
  window.dispatchEvent(new CustomEvent("open-settings-firm-info"));
}
