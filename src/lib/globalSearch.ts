// Global search (portal): one search across clients, engagements, documents, content inside engagements, templates and team.
// Prototype only: clients, engagements and team come from the app's own stores; documents and engagement content (TB lines,
// comments, issues) come from a small demo index below, since the prototype has no search service. Results are limited to
// what the user can access; in the prototype that is everything.

import { loadEngagements } from "@/store/engagementsStore";
import { loadClients } from "@/data/clientsData";
import { loadMembers } from "@/data/teamMembersData";

export type SearchKind = "client" | "engagement" | "document" | "tb" | "comment" | "issue" | "template" | "team";

export interface SearchResult {
  id: string;
  kind: SearchKind;
  /** The text shown and matched. */
  title: string;
  /** Where it is, e.g. "Documents · Source docs". */
  where: string;
  /** The engagement it belongs to, for grouping; none for clients, templates and team. */
  engagementId?: string;
  client?: string;
  status?: string;
  yearEnd?: string;
  /** Opened in a new tab. */
  href: string;
}

export const KIND_LABEL: Record<SearchKind, string> = {
  client: "Clients",
  engagement: "Engagements",
  document: "Documents",
  tb: "Trial balance",
  comment: "Comments",
  issue: "Issues",
  template: "Templates",
  team: "Team",
};

export const KIND_TAG: Record<SearchKind, string> = {
  client: "CLI", engagement: "ENG", document: "DOC", tb: "TB", comment: "CMT", issue: "ISS", template: "TPL", team: "TM",
};

/** Kinds found in the database right away; documents and engagement content come in a moment later ("keeps rolling"). */
export const FAST_KINDS: SearchKind[] = ["client", "engagement", "template", "team"];

type DemoItem = Omit<SearchResult, "id" | "client" | "status" | "yearEnd">;

// Demo content inside the seed engagements.
const DEMO_CONTENT: DemoItem[] = [
  { kind: "document", title: "Office lease agreement 2024.pdf", where: "Documents · Source docs", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
  { kind: "document", title: "AR aging Mar 31 2024.xlsx", where: "Documents · Source docs", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
  { kind: "document", title: "Bank confirmation - RBC.pdf", where: "Documents · Confirmations", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
  { kind: "document", title: "Vehicle lease schedule.xlsx", where: "Documents · Source docs", engagementId: "AUD-US-Dec312024", href: "/engagements/AUD-US-Dec312024" },
  { kind: "document", title: "Engagement letter signed.pdf", where: "Documents · Client onboarding", engagementId: "AUD-US-Dec312024", href: "/engagements/AUD-US-Dec312024" },
  { kind: "tb", title: "1200 Accounts receivable", where: "Trial balance · Lead sheet A", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024/trial-balance" },
  { kind: "tb", title: "2610 Lease liability", where: "Trial balance · Lead sheet BB", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024/trial-balance" },
  { kind: "tb", title: "1000 Cash - operating account", where: "Trial balance · Lead sheet A", engagementId: "AUD-US-Dec312024", href: "/engagements/AUD-US-Dec312024/trial-balance" },
  { kind: "tb", title: "5100 Freight revenue", where: "Trial balance · Lead sheet 20", engagementId: "AUD-US-Dec312024", href: "/engagements/AUD-US-Dec312024/trial-balance" },
  { kind: "comment", title: "Agree lease payments to the signed lease agreement", where: "Procedure 545 · Comment by R. Chandra", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
  { kind: "comment", title: "Confirm receivable balances over $10k with customers", where: "Procedure 520 · Comment by Praveen D.", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
  { kind: "issue", title: "Missing lease agreement for second vehicle", where: "Issue on Lead sheet BB · Open", engagementId: "AUD-US-Dec312024", href: "/engagements/AUD-US-Dec312024" },
  { kind: "issue", title: "Unreconciled receivable difference of $2,140", where: "Issue on Lead sheet A · Open", engagementId: "AUD-SL-Mar312024", href: "/engagements/AUD-SL-Mar312024" },
];

const DEMO_TEMPLATES: DemoItem[] = [
  { kind: "template", title: "Leases worksheet (ASPE 3065)", where: "Firm templates · Audit", href: "/engagement-templates" },
  { kind: "template", title: "Receivables confirmation procedure", where: "Firm templates · Audit", href: "/engagement-templates" },
  { kind: "template", title: "Engagement letter - Compilation", where: "Global templates · Compilation", href: "/engagement-templates" },
  { kind: "template", title: "Balance sheet - ASPE", where: "Financial statement templates", href: "/financial-statement-templates" },
];

/** Builds the searchable list from the app's current data. */
export function buildSearchIndex(): SearchResult[] {
  const engagements = loadEngagements();
  const engById = new Map(engagements.map(e => [e.id, e]));
  const out: SearchResult[] = [];

  for (const c of loadClients()) {
    out.push({ id: `client-${c.id}`, kind: "client", title: c.entityName, where: `Client${c.clientCode ? ` · ${c.clientCode}` : ""}${c.groupName ? ` · ${c.groupName}` : ""}`, href: `/clients/${c.id}` });
  }
  for (const e of engagements) {
    out.push({ id: `eng-${e.id}`, kind: "engagement", title: `${e.client} · ${e.id}`, where: `${e.type} · Year end ${e.yearEnd}`, engagementId: e.id, client: e.client, status: e.status, yearEnd: e.yearEnd, href: `/engagements/${e.id}` });
  }
  DEMO_CONTENT.forEach((d, i) => {
    const e = d.engagementId ? engById.get(d.engagementId) : undefined;
    if (d.engagementId && !e) return; // the engagement was deleted: no access to its content
    out.push({ ...d, id: `content-${i}`, client: e?.client, status: e?.status, yearEnd: e?.yearEnd });
  });
  DEMO_TEMPLATES.forEach((d, i) => out.push({ ...d, id: `tpl-${i}` }));
  for (const m of loadMembers()) {
    if (!m.name || m.name === "-") continue;
    out.push({ id: `team-${m.key}`, kind: "team", title: m.name, where: `Team · ${m.category}${m.title && m.title !== "-" ? ` · ${m.title}` : ""}`, href: `/teams/${m.key}/edit` });
  }
  return out;
}

/** Results whose text or location contains every word of the query (case-insensitive). */
export function runSearch(index: SearchResult[], query: string): SearchResult[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return index.filter(r => {
    const hay = `${r.title} ${r.where} ${r.client ?? ""} ${r.engagementId ?? ""}`.toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

/** Splits text into plain and matching parts, for highlighting. */
export function highlightParts(text: string, query: string): { text: string; hit: boolean }[] {
  const words = query.trim().split(/\s+/).filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return [{ text, hit: false }];
  const split = new RegExp(`(${words.join("|")})`, "i");
  const whole = new RegExp(`^(${words.join("|")})$`, "i");
  return text.split(split).filter(Boolean).map(part => ({ text: part, hit: whole.test(part) }));
}

/** Opens a result in a new tab. */
export function openResult(r: SearchResult) {
  window.open(r.href, "_blank", "noopener");
}
