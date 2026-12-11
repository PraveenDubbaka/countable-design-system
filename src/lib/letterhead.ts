// Firm letterhead (header, footer, signature) data, shared by Settings › Letterhead & Signature and the letters that show it.
// Stored per firm in localStorage under `letterhead-<firmId>`; a document's own header (edited inside the document) under `letterhead-doc-<docId>`.

import { activeFirmIdOrMain } from "@/lib/featureFlags";

export type LhKind = "header" | "footer";
export type LhPosition = "left" | "center" | "right" | "fill";
/** Built-in demo artwork, or an uploaded image. */
export type LhArt = "crest" | "banner" | "footer" | "image";

export interface LetterheadItem {
  id: string;
  name: string;
  isDefault: boolean;
  position: LhPosition;
  /** Height of the header/footer area on the page, in px (max 200 for a header). */
  height: number;
  /** Width of the image as a % of the area's width, when position is not "fill". */
  imageScale: number;
  art: LhArt;
  imageSrc?: string;
  fileName?: string;
  fileType?: string;
  /** Pixel size of the uploaded file (raster only), used for the print-quality check. */
  fileWidth?: number;
  fileHeight?: number;
  /** Old fields from before the canvas editor; read once to migrate. */
  alignment?: "left" | "center" | "right";
  stretchToFit?: boolean;
}

export interface SignatureItem {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface FirmLetterheadData {
  headers: LetterheadItem[];
  footers: LetterheadItem[];
  signatures: SignatureItem[];
  /** Firm-wide: headers and footers run to the page edges and ignore page margins. */
  edgeToEdge?: boolean;
}

/** Max height of the area. Header: 200 px (confirmed). Footer: 90 px, taken from prod's upload guidance (720×90) - to be confirmed. */
export const LH_MAX_HEIGHT: Record<LhKind, number> = { header: 200, footer: 90 };
export const LH_MIN_HEIGHT = 40;
/** Page width used to draw a page at full size (8.5in at 96 px/in) and its side margin (1in, the letter's default margin). */
export const PAGE_WIDTH_PX = 816;
export const PAGE_MARGIN_PX = 96;
const PRINT_DPI = 150;

export const POSITION_LABEL: Record<LhPosition, string> = { left: "Left", center: "Center", right: "Right", fill: "Fill width" };

export function newLetterheadItem(kind: LhKind): LetterheadItem {
  return {
    id: `${kind === "header" ? "h" : "f"}${Date.now()}`,
    name: "",
    isDefault: false,
    position: kind === "header" ? "left" : "center",
    height: kind === "header" ? 120 : 60,
    imageScale: 50,
    art: "image",
  };
}

/** Fills fields an older saved item doesn't have (alignment + Stretch to Fit become a position). */
export function normalizeItem(item: LetterheadItem, kind: LhKind): LetterheadItem {
  const max = LH_MAX_HEIGHT[kind];
  const position: LhPosition = item.position ?? (item.stretchToFit ? "fill" : item.alignment ?? (kind === "header" ? "left" : "center"));
  const art: LhArt = item.art ?? (kind === "header" ? "crest" : "footer");
  return {
    ...item,
    position,
    art,
    height: Math.min(max, Math.max(LH_MIN_HEIGHT, item.height ?? (kind === "header" ? 140 : 60))),
    imageScale: Math.min(100, Math.max(15, item.imageScale ?? (art === "crest" ? 60 : 50))),
  };
}

export function defaultLetterheadData(firmName: string): FirmLetterheadData {
  const short = (firmName || "Firm").split(" ")[0];
  return {
    edgeToEdge: false,
    headers: [
      { id: "h1", name: "Firm letterhead", isDefault: true, position: "center", height: 140, imageScale: 60, art: "crest" },
      { id: "h2", name: "Year-end banner", isDefault: false, position: "fill", height: 110, imageScale: 100, art: "banner" },
    ],
    footers: [
      { id: "f1", name: "Footer", isDefault: true, position: "center", height: 60, imageScale: 80, art: "footer" },
    ],
    signatures: [
      { id: "s1", name: "Signature 144", isDefault: true },
      { id: "s2", name: "Signature 145", isDefault: false },
      { id: "s3", name: "Signature 146", isDefault: false },
      { id: "s4", name: "Signature 147", isDefault: false },
      { id: "s5", name: "Signature", isDefault: false },
      { id: "s6", name: `${short} Sign`, isDefault: false },
    ],
  };
}

export function readLetterheadData(firmId: string, firmName: string): FirmLetterheadData {
  try {
    const s = localStorage.getItem(`letterhead-${firmId}`);
    const data: FirmLetterheadData = s ? JSON.parse(s) : defaultLetterheadData(firmName);
    return {
      ...data,
      edgeToEdge: data.edgeToEdge ?? false,
      headers: data.headers.map(h => normalizeItem(h, "header")),
      footers: data.footers.map(f => normalizeItem(f, "footer")),
    };
  } catch {
    return defaultLetterheadData(firmName);
  }
}

/** Returns false when the browser refused to store it (an uploaded image can be too large for localStorage). */
export function writeLetterheadData(firmId: string, data: FirmLetterheadData): boolean {
  try {
    localStorage.setItem(`letterhead-${firmId}`, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent("letterhead-updated"));
    return true;
  } catch {
    return false;
  }
}

export function activeFirmLetterhead(): FirmLetterheadData {
  const id = activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
  return readLetterheadData(id, "");
}

// ── A document's own header (this document only) ──

export function readDocHeader(docId: string): LetterheadItem | null {
  try {
    const s = localStorage.getItem(`letterhead-doc-${docId}`);
    return s ? normalizeItem(JSON.parse(s), "header") : null;
  } catch {
    return null;
  }
}

export function writeDocHeader(docId: string, item: LetterheadItem | null): boolean {
  try {
    if (item) localStorage.setItem(`letterhead-doc-${docId}`, JSON.stringify(item));
    else localStorage.removeItem(`letterhead-doc-${docId}`);
    return true;
  } catch {
    return false;
  }
}

export function readDocSignature(docId: string): string | null {
  try { return localStorage.getItem(`letter-signature-${docId}`); } catch { return null; }
}

export function writeDocSignature(docId: string, sigId: string) {
  try { localStorage.setItem(`letter-signature-${docId}`, sigId); } catch { /* ignore */ }
}

// ── Print quality ──

export interface PrintQuality {
  ok: boolean;
  label: string;
  detail: string;
  /** Effective DPI at the placed size (raster only). */
  dpi?: number;
  neededWidth?: number;
}

/** Placed width in inches: the full page (8.5in) edge-to-edge, else inside 1in margins (6.5in), times the image's share of the area. */
export function placedWidthInches(item: LetterheadItem, edgeToEdge: boolean): number {
  const area = edgeToEdge ? 8.5 : 6.5;
  return area * (item.position === "fill" ? 1 : item.imageScale / 100);
}

export function printQuality(item: LetterheadItem, edgeToEdge: boolean): PrintQuality {
  if (item.art !== "image" || item.fileType === "image/svg+xml") {
    return { ok: true, label: "Print-ready", detail: "Vector image - stays sharp at any size and zoom level." };
  }
  if (!item.fileWidth) return { ok: true, label: "Print-ready", detail: "" };
  const inches = placedWidthInches(item, edgeToEdge);
  const dpi = Math.round(item.fileWidth / inches);
  const neededWidth = Math.ceil(inches * PRINT_DPI);
  if (dpi >= PRINT_DPI) {
    return { ok: true, label: "Print-ready", detail: `Prints at about ${dpi} DPI at this size.`, dpi, neededWidth };
  }
  return {
    ok: false,
    label: "Low resolution - may print blurry",
    detail: `This image is ${item.fileWidth} px wide. At this size it prints at about ${dpi} DPI; ${PRINT_DPI} DPI needs at least ${neededWidth} px. Upload a larger PNG/JPG or an SVG.`,
    dpi,
    neededWidth,
  };
}
