import type { PlacedBlock } from "@/components/letterhead/LetterheadPreview";
import { activeFirmIdOrMain } from "@/lib/featureFlags";

/** A header or footer saved in Settings → Letterhead & Signature. */
export interface FirmLetterheadItem extends PlacedBlock {
  id: string;
  name: string;
  isDefault: boolean;
}

export type LetterheadShowOn = "all" | "first" | "none";

export const SHOW_ON_LABELS: Record<LetterheadShowOn, string> = {
  all: "All pages",
  first: "First page only",
  none: "None",
};

/**
 * One letter's header and footer, set inside the document (Shilpi, Dec 15: visibility and
 * edge to edge move to the document's settings; the header itself is not resized there).
 */
export interface DocLetterhead {
  /** null uses the firm's default header. */
  headerId: string | null;
  footerId: string | null;
  showHeader: LetterheadShowOn;
  showFooter: LetterheadShowOn;
  edgeToEdge: boolean;
}

export const DEFAULT_DOC_LETTERHEAD: DocLetterhead = {
  headerId: null,
  footerId: null,
  showHeader: "all",
  showFooter: "all",
  edgeToEdge: false,
};

const FALLBACK = {
  headers: [{ id: "h1", name: "Header", isDefault: true, alignment: "left" as const }],
  footers: [{ id: "f1", name: "Footer", isDefault: true, alignment: "center" as const }],
};

/** The active firm's headers and footers, as saved in Settings. */
export function readFirmLetterheads(): { headers: FirmLetterheadItem[]; footers: FirmLetterheadItem[] } {
  try {
    const firmId = activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    const raw = localStorage.getItem(`letterhead-${firmId}`);
    if (!raw) return FALLBACK;
    const parsed = JSON.parse(raw) as { headers?: FirmLetterheadItem[]; footers?: FirmLetterheadItem[] };
    return { headers: parsed.headers ?? [], footers: parsed.footers ?? [] };
  } catch {
    return FALLBACK;
  }
}

export function pickItem(items: FirmLetterheadItem[], id: string | null): FirmLetterheadItem | undefined {
  return (id ? items.find(i => i.id === id) : undefined) ?? items.find(i => i.isDefault) ?? items[0];
}

export function normalizeDocLetterhead(value: unknown): DocLetterhead {
  if (!value || typeof value !== "object") return { ...DEFAULT_DOC_LETTERHEAD };
  const v = value as Partial<DocLetterhead>;
  const showOn = (x: unknown): LetterheadShowOn => (x === "first" || x === "none" ? x : "all");
  return {
    headerId: typeof v.headerId === "string" ? v.headerId : null,
    footerId: typeof v.footerId === "string" ? v.footerId : null,
    showHeader: showOn(v.showHeader),
    showFooter: showOn(v.showFooter),
    edgeToEdge: v.edgeToEdge === true,
  };
}
