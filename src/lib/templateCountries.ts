import { activeFirmIdOrMain } from "@/lib/featureFlags";

// "Template countries": which countries' global templates a firm sees in the Global Templates tab. It is saved with the firm's
// details (Settings › My Account › Firm Info, localStorage "firmDetails-<firmId>", field templateCountries), one value per firm.
// Until someone picks one it follows the firm's country: a Canadian firm sees Canada, a US firm the United States.
export type TemplateCountries = "Canada" | "United States" | "Both";

export const TEMPLATE_COUNTRIES_OPTIONS: TemplateCountries[] = ["Canada", "United States", "Both"];

const isTemplateCountries = (value: unknown): value is TemplateCountries => TEMPLATE_COUNTRIES_OPTIONS.includes(value as TemplateCountries);

// What the setting is until someone picks one, from the firm's country.
export const defaultTemplateCountries = (firmCountry: string): TemplateCountries => (firmCountry === "United States" ? "United States" : "Canada");

// Does a template of this country show under the setting?
export const showsCountry = (setting: TemplateCountries, country: string): boolean => setting === "Both" || setting === country;

// The setting of the active firm (or of the firm with this id), as Settings saved it. With none picked, it comes from the
// firm's country: the saved Country once the firm's details were saved, else the region the firm was registered in.
export function readTemplateCountries(firmId?: string): TemplateCountries {
  try {
    const id = firmId ?? activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    const details = JSON.parse(localStorage.getItem(`firmDetails-${id}`) || "null") as { firmName?: string; country?: string; templateCountries?: unknown } | null;
    if (isTemplateCountries(details?.templateCountries)) return details.templateCountries;
    if (details?.firmName && details.country) return defaultTemplateCountries(details.country);
    const profiles = JSON.parse(localStorage.getItem("firmProfiles") || "[]") as { id: string; region?: string }[];
    const region = profiles.find(firm => firm.id === id)?.region;
    return defaultTemplateCountries(region === "us" ? "United States" : "Canada");
  } catch {
    return "Canada";
  }
}

// Saves the active firm's setting (a super admin's Edit Member page › Template settings, or the first-US-client popup in Add Client)
// without touching the rest of the firm's details, then tells the Global Templates tab and Create Engagement to re-read it.
export function writeTemplateCountries(value: TemplateCountries, firmId?: string): void {
  try {
    const id = firmId ?? activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    const key = `firmDetails-${id}`;
    const details = JSON.parse(localStorage.getItem(key) || "{}") || {};
    localStorage.setItem(key, JSON.stringify({ ...details, templateCountries: value }));
    window.dispatchEvent(new CustomEvent("firm-profiles-updated"));
  } catch { /* storage unavailable */ }
}

// Countries whose templates are offered: what the firm's setting shows, plus the client's own country.
export const countriesShown = (setting: TemplateCountries): ("ca" | "us")[] =>
  setting === "Both" ? ["ca", "us"] : setting === "United States" ? ["us"] : ["ca"];
