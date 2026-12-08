import { createElement, Fragment, type ReactNode } from "react";
import { loadClients, type Client } from "@/data/clientsData";
import { getEngagementMeta } from "@/store/engagementsStore";

// "Name on deliverables" (Add Client / Create Engagement): which of a client's two names a page shows, and how (Atin, Dec 4).
// The legal name stays on its own line and the operating name is a separate second line, so every heading, label and screen STACKS both names:
// line 1 = the legal name, line 2 = "Operating as <Operating>" (muted on a screen; a document or a header bar passes its own line-2 class).
// Only a name inside a sentence is INLINE: "<Legal>, operating as <Operating>".
export type NameChoice = "legal" | "operating" | "both";
export type NameVariant = "inline" | "stacked";

const OPERATING_AS = "Operating as";
/** Line 2 of a stacked name on a screen. */
const SCREEN_LINE2 = "block truncate text-xs text-muted-foreground/70";
/** Line 2 of a stacked name in the dark engagement header bar: small and muted on the bar, regular weight under the medium-weight name. */
export const HEADER_BAR_LINE2 = "block truncate text-[11px] leading-[14px] font-normal text-sidebar-foreground/60";

const clean = (value?: string | null) => (value ?? "").trim();
const sameName = (a?: string | null, b?: string | null) => clean(a).toLowerCase() === clean(b).toLowerCase();

/** "legal" | "operating" | "both" (a client's nameOnDeliverables) or "Legal name" | "Operating name" | "Both" (an engagement's saved deliverableName). */
export function parseNameChoice(value?: string | null): NameChoice | undefined {
  const v = clean(value).toLowerCase();
  if (v === "legal" || v === "legal name") return "legal";
  if (v === "operating" || v === "operating name") return "operating";
  if (v === "both") return "both";
  return undefined;
}

/** The names a page shows: `main` always (the legal name, or the operating name alone), plus `second` (the operating name) when both are shown. */
function nameLines(legal: string, operating: string | null | undefined, choice: NameChoice): { main: string; second?: string } {
  const operatingName = clean(operating);
  if (!operatingName || choice === "legal") return { main: legal };
  if (choice === "operating") return { main: operatingName };
  return { main: legal, second: operatingName };
}

/**
 * legal -> the legal name; operating -> the operating name; both -> stacked (legal on line 1, "Operating as <Operating>" on line 2) or, inside a sentence
 * only, inline "<Legal>, operating as <Operating>". Without an operating name the legal name is always shown.
 * `renderLine` wraps each name of a stacked line (search highlight; the "Operating as" label stays plain); it is ignored for the inline variant.
 * `line2Class` replaces the screen's line-2 classes (text-xs, muted) for a document or a header bar.
 */
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: "inline"): string;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: "stacked", renderLine?: (text: string) => ReactNode, line2Class?: string): ReactNode;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: NameVariant, renderLine?: (text: string) => ReactNode, line2Class?: string): ReactNode;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: NameVariant, renderLine?: (text: string) => ReactNode, line2Class: string = SCREEN_LINE2): ReactNode {
  const { main, second } = nameLines(legal, operating, choice);
  const line = (text: string): ReactNode => (variant === "stacked" && renderLine ? renderLine(text) : text);
  if (!second) return line(main);
  if (variant === "inline") return `${main}, operating as ${second}`;
  return createElement(Fragment, null, line(main), createElement("span", { className: line2Class }, `${OPERATING_AS} `, line(second)));
}

/** A client's own choice: its saved nameOnDeliverables, else "both" when it has an operating name (DBA) and "legal" when not (the fallback Create Engagement uses). */
export function clientNameChoice(client?: Pick<Client, "nameOnDeliverables" | "dbaName"> | null): NameChoice {
  return client?.nameOnDeliverables ?? (clean(client?.dbaName) ? "both" : "legal");
}

/** The stored client whose entity name or legal name is the given name (case-insensitive): how Create Engagement and the client-source lookup find a client from an engagement's client name. */
export function findClientByName(name?: string | null, clients: Client[] = loadClients()): Client | undefined {
  if (!clean(name)) return undefined;
  return clients.find(c => sameName(c.entityName, name) || sameName(c.legalEntityName, name));
}

/**
 * What a page about one engagement shows for its client. `legal` is the name the page already has, `operating` is the DBA of the stored client
 * with that name, and the choice is the engagement's saved deliverableName, else the client's own (clientNameChoice).
 */
export function resolveEntityName(clientName: string, engagementId?: string | null, clients?: Client[]): { legal: string; operating: string; choice: NameChoice } {
  const client = findClientByName(clientName, clients);
  const saved = engagementId ? parseNameChoice(getEngagementMeta(engagementId).deliverableName) : undefined;
  return { legal: clientName, operating: clean(client?.dbaName), choice: saved ?? clientNameChoice(client) };
}

/** formatEntityName for a client name shown on an engagement page (or a row of an engagement table). */
export function entityNameFor(clientName: string, engagementId: string | null | undefined, variant: "inline"): string;
export function entityNameFor(clientName: string, engagementId: string | null | undefined, variant: "stacked", renderLine?: (text: string) => ReactNode, line2Class?: string): ReactNode;
export function entityNameFor(clientName: string, engagementId: string | null | undefined, variant: NameVariant, renderLine?: (text: string) => ReactNode, line2Class?: string): ReactNode {
  const { legal, operating, choice } = resolveEntityName(clientName, engagementId);
  return formatEntityName(legal, operating, choice, variant, renderLine, line2Class);
}

/**
 * The stacked name of an engagement page as two plain strings, for a heading that holds its first line in an editable field (the live cover and
 * statement headers): `line1` is the name, `line2` is "Operating as <Operating>" and only exists when both names are shown.
 * `choice` replaces the engagement's / client's own choice, for an element that fixes the form itself (the letter's "Client + Operating Name").
 */
export function entityLinesFor(clientName: string, engagementId: string | null | undefined, choice?: NameChoice): { line1: string; line2?: string } {
  const resolved = resolveEntityName(clientName, engagementId);
  const { main, second } = nameLines(resolved.legal, resolved.operating, choice ?? resolved.choice);
  return second ? { line1: main, line2: `${OPERATING_AS} ${second}` } : { line1: main };
}
