import React, { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Check, Crop, ImageUp, Square, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type LhAlign = "left" | "center" | "right";
export type LhBorder = "none" | "bottom" | "top" | "box";
/** Crop insets as fractions of the image (0-0.9 each side). */
export interface LhCrop { t: number; r: number; b: number; l: number }

/** What the preview can change on a header, footer or signature. */
export interface PlacedBlock {
  /** Width as a % of the page's text width. Stretch to Fit fills it. */
  width?: number;
  /** Height in px; without it the height follows the image's proportions. */
  height?: number;
  alignment?: LhAlign;
  stretchToFit?: boolean;
  /** Header or footer runs the full page width, past the margins. */
  edgeToEdge?: boolean;
  border?: LhBorder;
  crop?: LhCrop;
  /** Uploaded with Change image; without one the item shows its demo artwork. */
  imageSrc?: string;
}

export const BORDER_LABEL: Record<LhBorder, string> = { none: "No border", bottom: "Bottom line", top: "Top line", box: "Box" };
const BORDER_STYLE: Record<LhBorder, React.CSSProperties> = {
  none: {},
  bottom: { borderBottom: "1px solid #6B7280" },
  top: { borderTop: "1px solid #6B7280" },
  box: { border: "1px solid #6B7280" },
};
const JUSTIFY: Record<LhAlign, string> = { left: "flex-start", center: "center", right: "flex-end" };
const NO_CROP: LhCrop = { t: 0, r: 0, b: 0, l: 0 };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ── Demo artwork, as images, so it can be resized and cropped like an upload ──

const svgUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
export const DEMO_HEADER_SRC = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="150" viewBox="0 0 640 150"><rect width="640" height="150" fill="#0f3d7a"/><rect x="520" width="120" height="150" fill="#1C63A6"/><text x="32" y="68" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="600" fill="#fff">A Smarter Year-End Experience</text><text x="32" y="100" font-family="Inter,Arial,sans-serif" font-size="16" fill="#bfdbfe">Seamless year-end workflows powered by Countable</text><text x="580" y="80" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="15" font-weight="700" fill="#fff">LOGO</text></svg>`,
);
export const DEMO_FOOTER_SRC = svgUrl(
  `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="44" viewBox="0 0 700 44"><text x="350" y="27" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="14" fill="#374151">A Member of the Chartered Professional Accountants of British Columbia</text></svg>`,
);
export function demoSignatureSrc(name: string): string {
  const text = name.toLowerCase().startsWith("signature") ? "signature" : name;
  const safe = text.replace(/[<>&"]/g, "");
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="90" viewBox="0 0 320 90"><text x="10" y="60" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-size="44" fill="#1a1a4e" transform="skewX(-6)">${safe}</text></svg>`);
}

/** File types the letterhead upload takes: prod's JPG, PNG and GIF, plus SVG (Counting Cloud, Dec 15). */
export const LH_IMAGE_ACCEPT = "image/svg+xml,image/png,image/jpeg,image/gif";

/** Reads an uploaded image as a data URL (SVG, PNG, JPG or GIF, under 5 MB). */
export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!["image/svg+xml", "image/png", "image/jpeg", "image/gif"].includes(file.type)) return reject(new Error("Upload a JPG, PNG, GIF or SVG."));
    if (file.size > 5 * 1024 * 1024) return reject(new Error("The image must be under 5 MB."));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Couldn't read the image."));
    r.readAsDataURL(file);
  });
}

/** The image's own pixel size, once loaded. */
function useNaturalSize(src: string) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.onload = () => { if (live) setSize({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 }); };
    img.src = src;
    return () => { live = false; };
  }, [src]);
  return size;
}

/** The image cropped by `crop` and stretched to fill its frame. */
function CroppedImage({ src, crop, alt }: { src: string; crop: LhCrop; alt: string }) {
  const cw = 1 - crop.l - crop.r;
  const ch = 1 - crop.t - crop.b;
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className="absolute max-w-none select-none pointer-events-none"
      style={{ width: `${100 / cw}%`, height: `${100 / ch}%`, left: `${(-crop.l / cw) * 100}%`, top: `${(-crop.t / ch) * 100}%` }}
    />
  );
}

/** Frame size: width as a % of the row, height in px or from the image's (cropped) proportions. */
function frameStyle(block: PlacedBlock, defaultWidth: number, natural: { w: number; h: number } | null, crop: LhCrop): React.CSSProperties {
  const width = block.stretchToFit ? 100 : (block.width ?? defaultWidth);
  const ratio = natural ? (natural.w * (1 - crop.l - crop.r)) / (natural.h * (1 - crop.t - crop.b)) : 4;
  return block.height ? { width: `${width}%`, height: block.height } : { width: `${width}%`, aspectRatio: `${ratio}` };
}

/** A header, footer or signature in the preview, as it will print (no highlight): the parts not being edited. */
export function PlacedStatic({ block, defaultWidth, label, fallbackSrc }: { block: PlacedBlock; defaultWidth: number; label: string; fallbackSrc: string }) {
  const src = block.imageSrc ?? fallbackSrc;
  const natural = useNaturalSize(src);
  const crop = block.crop ?? NO_CROP;
  return (
    <div className="w-full flex" style={{ justifyContent: JUSTIFY[block.alignment ?? "left"] }}>
      <div className="relative overflow-hidden" style={{ ...frameStyle(block, defaultWidth, natural, crop), ...BORDER_STYLE[block.border ?? "none"] }}>
        <CroppedImage src={src} crop={crop} alt={label} />
      </div>
    </div>
  );
}

type Edge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
const HANDLES: { edge: Edge; cls: string; cursor: string }[] = [
  { edge: "nw", cls: "-top-[6px] -left-[6px]", cursor: "nwse-resize" },
  { edge: "n", cls: "-top-[6px] left-1/2 -translate-x-1/2", cursor: "ns-resize" },
  { edge: "ne", cls: "-top-[6px] -right-[6px]", cursor: "nesw-resize" },
  { edge: "e", cls: "top-1/2 -right-[6px] -translate-y-1/2", cursor: "ew-resize" },
  { edge: "se", cls: "-bottom-[6px] -right-[6px]", cursor: "nwse-resize" },
  { edge: "s", cls: "-bottom-[6px] left-1/2 -translate-x-1/2", cursor: "ns-resize" },
  { edge: "sw", cls: "-bottom-[6px] -left-[6px]", cursor: "nesw-resize" },
  { edge: "w", cls: "top-1/2 -left-[6px] -translate-y-1/2", cursor: "ew-resize" },
];

interface ResizableProps {
  block: PlacedBlock;
  defaultWidth: number;
  /** Largest height in px (header: 200). */
  maxHeight: number;
  label: string;
  fallbackSrc: string;
  onChange: (patch: PlacedBlock) => void;
  onError: (message: string) => void;
  /** Start selected (handles and toolbar showing), e.g. right after an upload. */
  initiallyActive?: boolean;
}

/**
 * The header, footer or signature being edited, highlighted in the preview. Clicking it selects it: side handles resize width or height only, corner handles
 * both (hold Shift to keep its proportions), and a small toolbar on it changes the image, crops it, sets the alignment and the border.
 */
export function ResizableBlock({ block, defaultWidth, maxHeight, label, fallbackSrc, onChange, onError, initiallyActive }: ResizableProps) {
  const [active, setActive] = useState(initiallyActive ?? false);
  const [cropDraft, setCropDraft] = useState<LhCrop | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const src = block.imageSrc ?? fallbackSrc;
  const natural = useNaturalSize(src);
  const alignment = block.alignment ?? "left";
  const border = block.border ?? "none";
  const crop = block.crop ?? NO_CROP;
  const cropping = cropDraft !== null;

  // Clicking outside deselects it (and cancels a crop); clicks in its border menu, rendered elsewhere, don't.
  useEffect(() => {
    if (!active) return;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (rowRef.current?.contains(t) || t.closest("[data-lh-toolbar-menu]")) return;
      setActive(false);
      setCropDraft(null);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [active]);

  const startResize = (e: React.PointerEvent, edge: Edge) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(true);
    const row = rowRef.current;
    const frame = frameRef.current;
    if (!row || !frame) return;
    const rowW = row.getBoundingClientRect().width;
    const rect = frame.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = rect.width;
    const startH = rect.height;
    const horiz = edge.includes("e") ? 1 : edge.includes("w") ? -1 : 0;
    const vert = edge.includes("s") ? 1 : edge.startsWith("n") ? -1 : 0;
    // A centered item grows on both sides, so each px of horizontal drag counts twice.
    const factor = alignment === "center" ? 2 : 1;
    const move = (ev: PointerEvent) => {
      const patch: PlacedBlock = {};
      let w = startW;
      if (horiz) {
        w = clamp(startW + (ev.clientX - startX) * horiz * factor, rowW * 0.1, rowW);
        patch.width = Math.round((w / rowW) * 100);
        patch.stretchToFit = false;
      }
      if (vert) {
        patch.height = Math.round(clamp(startH + (ev.clientY - startY) * vert, 16, maxHeight));
      } else if (horiz && ev.shiftKey) {
        patch.height = Math.round(clamp((startH * w) / startW, 16, maxHeight));
      } else if (horiz) {
        // Width only: keep the height it had.
        patch.height = Math.round(startH);
      }
      if (horiz && vert && ev.shiftKey) patch.height = Math.round(clamp((startH * w) / startW, 16, maxHeight));
      onChange(patch);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Crop: drag the crop box's handles; the parts outside it are dimmed until Apply.
  const startCropDrag = (e: React.PointerEvent, edge: Edge) => {
    e.preventDefault();
    e.stopPropagation();
    const frame = frameRef.current;
    if (!frame || !cropDraft) return;
    const rect = frame.getBoundingClientRect();
    const start = { ...cropDraft };
    const sx = e.clientX;
    const sy = e.clientY;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / rect.width;
      const dy = (ev.clientY - sy) / rect.height;
      const next = { ...start };
      if (edge.includes("w")) next.l = clamp(start.l + dx, 0, 0.9 - start.r);
      if (edge.includes("e")) next.r = clamp(start.r - dx, 0, 0.9 - start.l);
      if (edge.startsWith("n")) next.t = clamp(start.t + dy, 0, 0.9 - start.b);
      if (edge.includes("s")) next.b = clamp(start.b - dy, 0, 0.9 - start.t);
      setCropDraft(next);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const replace = async (file?: File) => {
    if (!file) return;
    try { onChange({ imageSrc: await readImage(file), crop: NO_CROP, height: undefined }); } catch (err) { onError((err as Error).message); }
  };

  // While cropping, the whole image is shown (uncropped) in a frame of its full proportions.
  const shownCrop = cropping ? NO_CROP : crop;
  const fStyle = cropping ? frameStyle({ ...block, height: undefined }, defaultWidth, natural, NO_CROP) : frameStyle(block, defaultWidth, natural, crop);

  const toolBtn = "h-7 w-7 rounded bg-white text-gray-800 flex items-center justify-center hover:bg-gray-100 shadow-sm";
  const handleCls = "absolute w-3 h-3 bg-white border-2 border-primary rounded-[2px] touch-none z-10";

  return (
    <div ref={rowRef} className="relative w-full flex" style={{ justifyContent: JUSTIFY[alignment] }}>
      <div
        ref={frameRef}
        role="button"
        tabIndex={0}
        aria-label={`${label}: click to resize, crop or change`}
        aria-pressed={active}
        onClick={() => setActive(true)}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(true); }
          if (e.key === "Escape") { setActive(false); setCropDraft(null); }
        }}
        className={cn("relative cursor-pointer outline-2 outline-offset-2", active ? "outline outline-primary" : "outline outline-dashed outline-primary/60 hover:outline-primary")}
        style={fStyle}
      >
        {/* The image, clipped to the frame; the border is drawn on the same box. */}
        <div className="absolute inset-0 overflow-hidden" style={cropping ? undefined : BORDER_STYLE[border]}>
          <CroppedImage src={src} crop={shownCrop} alt={label} />
        </div>

        {cropping && cropDraft && (
          <div
            className="absolute z-10 outline outline-2 outline-white"
            style={{
              left: `${cropDraft.l * 100}%`, right: `${cropDraft.r * 100}%`, top: `${cropDraft.t * 100}%`, bottom: `${cropDraft.b * 100}%`,
              boxShadow: "0 0 0 9999px rgba(17,24,39,0.5)",
            }}
          >
            {HANDLES.map(h => (
              <span key={h.edge} aria-hidden="true" className={cn(handleCls, h.cls)} style={{ cursor: h.cursor }} onPointerDown={e => startCropDrag(e, h.edge)} />
            ))}
          </div>
        )}

        {/* Resize handles: one corner while highlighted, all eight once selected. */}
        {!cropping && (active
          ? HANDLES.map(h => (
            <span key={h.edge} aria-hidden="true" className={cn(handleCls, h.cls)} style={{ cursor: h.cursor }} onPointerDown={e => startResize(e, h.edge)} />
          ))
          : <span aria-hidden="true" className={cn(handleCls, "-bottom-[6px] -right-[6px]")} style={{ cursor: "nwse-resize" }} onPointerDown={e => startResize(e, "se")} />
        )}

        {/* The toolbar sits on the image, like the image toolbar on the FS Cover Page. */}
        {active && (
          <div
            role="toolbar"
            aria-label={`${label} options`}
            onClick={e => e.stopPropagation()}
            onPointerDown={e => e.stopPropagation()}
            className="absolute z-20 top-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-md bg-gray-500/90 p-1 whitespace-nowrap"
          >
            {cropping ? (
              <>
                <button type="button" className="h-7 px-2.5 rounded bg-white text-gray-800 text-xs font-medium hover:bg-gray-100 shadow-sm" onClick={() => { onChange({ crop: cropDraft! }); setCropDraft(null); }}>
                  Apply crop
                </button>
                <button type="button" className="h-7 px-2.5 rounded bg-white text-gray-800 text-xs font-medium hover:bg-gray-100 shadow-sm" onClick={() => setCropDraft({ ...NO_CROP })}>
                  Reset
                </button>
                <button type="button" aria-label="Cancel crop" title="Cancel" className={toolBtn} onClick={() => setCropDraft(null)}>
                  <X className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button type="button" aria-label="Change image" title="Change image" className={toolBtn} onClick={() => fileRef.current?.click()}>
                  <ImageUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Crop" title="Crop" className={toolBtn} onClick={() => setCropDraft({ ...crop })}>
                  <Crop className="h-4 w-4" />
                </button>
                {(["left", "center", "right"] as const).map(a => (
                  <button
                    key={a}
                    type="button"
                    aria-label={`Align ${a}`}
                    aria-pressed={alignment === a}
                    title={`Align ${a}`}
                    className={cn(toolBtn, alignment === a && "ring-2 ring-primary")}
                    onClick={() => onChange({ alignment: a })}
                  >
                    {a === "left" && <AlignLeft className="h-4 w-4" />}
                    {a === "center" && <AlignCenter className="h-4 w-4" />}
                    {a === "right" && <AlignRight className="h-4 w-4" />}
                  </button>
                ))}
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={`Border: ${BORDER_LABEL[border]}`} title="Border" className={cn(toolBtn, border !== "none" && "ring-2 ring-primary")}>
                      <Square className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent data-lh-toolbar-menu align="center" className="w-36">
                    {(Object.keys(BORDER_LABEL) as LhBorder[]).map(b => (
                      <DropdownMenuItem key={b} onSelect={() => onChange({ border: b })} className="flex justify-between">
                        {BORDER_LABEL[b]} {border === b && <Check className="h-4 w-4" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <button type="button" aria-label="Done" title="Done" className={toolBtn} onClick={() => setActive(false)}>
                  <Check className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept={LH_IMAGE_ACCEPT} className="hidden" onChange={e => { replace(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
