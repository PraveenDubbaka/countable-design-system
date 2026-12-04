import { createElement, Fragment, type ReactNode } from "react";
import { loadClients, type Client } from "@/data/clientsData";
import { getEngagementMeta } from "@/store/engagementsStore";

// "Name on deliverables" (Add Client / Create Engagement): which of a client's two names a page shows.
// Screens stack both names (legal on line 1, operating below it in muted text); documents and header bars write them on one line:
// "<Legal> operating as <Operating>".
export type NameChoice = "legal" | "operating" | "both";
export type NameVariant = "inline" | "stacked";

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

/**
 * legal -> the legal name; operating -> the operating name; both -> inline "<Legal> operating as <Operating>" or stacked (legal on line 1,
 * operating on line 2 in text-xs text-muted-foreground/70). Without an operating name the legal name is always shown.
 * `renderLine` wraps each stacked line (search highlight); it is ignored for the inline variant.
 */
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: "inline"): string;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: "stacked", renderLine?: (text: string) => ReactNode): ReactNode;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: NameVariant, renderLine?: (text: string) => ReactNode): ReactNode;
export function formatEntityName(legal: string, operating: string | null | undefined, choice: NameChoice, variant: NameVariant, renderLine?: (text: string) => ReactNode): ReactNode {
  const operatingName = clean(operating);
  const line = (text: string): ReactNode => (variant === "stacked" && renderLine ? renderLine(text) : text);
  if (!operatingName || choice === "legal") return line(legal);
  if (choice === "operating") return line(operatingName);
  if (variant === "inline") return `${legal} operating as ${operatingName}`;
  return createElement(Fragment, null, line(legal), createElement("span", { className: "block truncate text-xs text-muted-foreground/70" }, line(operatingName)));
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
export function entityNameFor(clientName: string, engagementId: string | null | undefined, variant: "stacked", renderLine?: (text: string) => ReactNode): ReactNode;
export function entityNameFor(clientName: string, engagementId: string | null | undefined, variant: NameVariant, renderLine?: (text: string) => ReactNode): ReactNode {
  const { legal, operating, choice } = resolveEntityName(clientName, engagementId);
  return formatEntityName(legal, operating, choice, variant, renderLine);
}
