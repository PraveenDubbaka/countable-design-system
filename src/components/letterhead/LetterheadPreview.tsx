import React, { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Check, ChevronDown, ImageUp, Square, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type LhAlign = "left" | "center" | "right";
export type LhBorder = "none" | "bottom" | "top" | "box";

/** What the preview can change on a header, footer or signature: its width (as a % of the page's text width), alignment, border and image. */
export interface PlacedBlock {
  /** Width as a % of the page's text width. Stretch to Fit fills it. */
  width?: number;
  alignment?: LhAlign;
  stretchToFit?: boolean;
  border?: LhBorder;
  /** Uploaded with Replace image; without one the block shows its demo artwork. */
  imageSrc?: string;
}

export const BORDER_LABEL: Record<LhBorder, string> = { none: "No border", bottom: "Bottom line", top: "Top line", box: "Box" };

const BORDER_STYLE: Record<LhBorder, React.CSSProperties> = {
  none: {},
  bottom: { borderBottom: "1px solid #9CA3AF", paddingBottom: 6 },
  top: { borderTop: "1px solid #9CA3AF", paddingTop: 6 },
  box: { border: "1px solid #9CA3AF", padding: 6 },
};

const JUSTIFY: Record<LhAlign, string> = { left: "flex-start", center: "center", right: "flex-end" };

/** Reads an uploaded image as a data URL (SVG, PNG or JPG, under 5 MB). */
function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!["image/svg+xml", "image/png", "image/jpeg"].includes(file.type)) return reject(new Error("Upload an SVG, PNG or JPG."));
    if (file.size > 5 * 1024 * 1024) return reject(new Error("The image must be under 5 MB."));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Couldn't read the image."));
    r.readAsDataURL(file);
  });
}

interface ResizableProps {
  block: PlacedBlock;
  defaultWidth: number;
  label: string;
  /** Demo artwork shown when no image was uploaded. */
  fallback: React.ReactNode;
  onChange: (patch: PlacedBlock) => void;
  onError: (message: string) => void;
}

/**
 * A header, footer or signature in the preview, highlighted with a resize handle. Clicking it (or the handle) selects it: then its corners resize it and a
 * small toolbar replaces the image, sets the alignment and the border. Clicking elsewhere or Done deselects it.
 */
export function ResizableBlock({ block, defaultWidth, label, fallback, onChange, onError }: ResizableProps) {
  const [active, setActive] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const alignment = block.alignment ?? "left";
  const border = block.border ?? "none";
  const width = block.stretchToFit ? 100 : (block.width ?? defaultWidth);

  // Clicking outside the block deselects it; clicks in its menus (rendered in a portal) don't.
  useEffect(() => {
    if (!active) return;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (rootRef.current?.contains(t) || t.closest("[data-lh-toolbar-menu]")) return;
      setActive(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [active]);

  const startResize = (e: React.PointerEvent, side: "left" | "right") => {
    e.preventDefault();
    e.stopPropagation();
    setActive(true);
    const row = rootRef.current;
    if (!row) return;
    const rowWidth = row.getBoundingClientRect().width;
    const startX = e.clientX;
    const start = width;
    // A centered block grows on both sides, so each px of drag counts twice.
    const factor = alignment === "center" ? 2 : 1;
    const dir = side === "right" ? 1 : -1;
    const move = (ev: PointerEvent) => {
      const next = Math.round(Math.min(100, Math.max(15, start + ((ev.clientX - startX) * dir * factor / rowWidth) * 100)));
      onChange({ width: next, stretchToFit: false });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const replace = async (file?: File) => {
    if (!file) return;
    try { onChange({ imageSrc: await readImage(file) }); } catch (err) { onError((err as Error).message); }
  };

  const handle = "absolute w-3 h-3 bg-white border-2 border-primary rounded-[2px] touch-none";
  const toolBtn = "h-8 w-8 rounded flex items-center justify-center text-foreground hover:bg-muted";

  return (
    <div ref={rootRef} className="relative w-full flex" style={{ justifyContent: JUSTIFY[alignment] }}>
      <div
        role="button"
        tabIndex={0}
        aria-label={`${label}: click to resize or change`}
        aria-pressed={active}
        onClick={() => setActive(true)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(true); } if (e.key === "Escape") setActive(false); }}
        className={cn(
          "relative cursor-pointer outline-2 outline-offset-4 rounded-sm",
          active ? "outline outline-primary" : "outline outline-dashed outline-primary/60 hover:outline-primary",
        )}
        style={{ width: `${width}%`, ...BORDER_STYLE[border] }}
      >
        {block.imageSrc ? <img src={block.imageSrc} alt={label} draggable={false} className="block w-full h-auto select-none" /> : fallback}

        {/* The resize handle: one corner while highlighted, all four once selected. */}
        <span aria-hidden="true" className={cn(handle, "-bottom-[11px] -right-[11px] cursor-nwse-resize")} onPointerDown={e => startResize(e, "right")} />
        {active && (
          <>
            <span aria-hidden="true" className={cn(handle, "-top-[11px] -left-[11px] cursor-nwse-resize")} onPointerDown={e => startResize(e, "left")} />
            <span aria-hidden="true" className={cn(handle, "-top-[11px] -right-[11px] cursor-nesw-resize")} onPointerDown={e => startResize(e, "right")} />
            <span aria-hidden="true" className={cn(handle, "-bottom-[11px] -left-[11px] cursor-nesw-resize")} onPointerDown={e => startResize(e, "left")} />
          </>
        )}
      </div>

      {active && (
        <div
          role="toolbar"
          aria-label={`${label} options`}
          onClick={e => e.stopPropagation()}
          className="absolute z-20 -top-12 flex items-center gap-0.5 rounded-lg border border-border bg-popover text-popover-foreground shadow-md px-1 py-1"
          style={alignment === "right" ? { right: 0 } : alignment === "center" ? { left: "50%", transform: "translateX(-50%)" } : { left: 0 }}
        >
          <button type="button" className="h-8 px-2 rounded flex items-center gap-1.5 text-sm hover:bg-muted" onClick={() => fileRef.current?.click()}>
            <ImageUp className="h-4 w-4" /> {block.imageSrc ? "Change image" : "Replace image"}
          </button>
          <span className="w-px h-5 bg-border mx-1" />
          {(["left", "center", "right"] as const).map(a => (
            <button
              key={a}
              type="button"
              aria-label={`Align ${a}`}
              aria-pressed={alignment === a}
              title={`Align ${a}`}
              className={cn(toolBtn, alignment === a && "bg-muted")}
              onClick={() => onChange({ alignment: a })}
            >
              {a === "left" && <AlignLeft className="h-4 w-4" />}
              {a === "center" && <AlignCenter className="h-4 w-4" />}
              {a === "right" && <AlignRight className="h-4 w-4" />}
            </button>
          ))}
          <span className="w-px h-5 bg-border mx-1" />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button" className="h-8 px-2 rounded flex items-center gap-1.5 text-sm hover:bg-muted" aria-label={`Border: ${BORDER_LABEL[border]}`}>
                <Square className="h-4 w-4" /> Border <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent data-lh-toolbar-menu align="start" className="w-40">
              {(Object.keys(BORDER_LABEL) as LhBorder[]).map(b => (
                <DropdownMenuItem key={b} onSelect={() => onChange({ border: b })} className="flex justify-between">
                  {BORDER_LABEL[b]} {border === b && <Check className="h-4 w-4" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="w-px h-5 bg-border mx-1" />
          <span className="text-xs text-muted-foreground px-1 tabular-nums">{width}%</span>
          <button type="button" aria-label="Done" title="Done" className={toolBtn} onClick={() => setActive(false)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/svg+xml,image/png,image/jpeg" className="hidden" onChange={e => { replace(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

/** A header, footer or signature drawn in the preview as it will appear, without the highlight (the parts not being edited). */
export function PlacedStatic({ block, defaultWidth, label, fallback }: { block: PlacedBlock; defaultWidth: number; label: string; fallback: React.ReactNode }) {
  const width = block.stretchToFit ? 100 : (block.width ?? defaultWidth);
  return (
    <div className="w-full flex" style={{ justifyContent: JUSTIFY[block.alignment ?? "left"] }}>
      <div style={{ width: `${width}%`, ...BORDER_STYLE[block.border ?? "none"] }}>
        {block.imageSrc ? <img src={block.imageSrc} alt={label} className="block w-full h-auto" /> : fallback}
      </div>
    </div>
  );
}

interface LetterPreviewProps {
  /** Which part the preview lets the user resize and change. */
  focus: "header" | "footer" | "signature";
  header: React.ReactNode;
  footer: React.ReactNode;
  signature: React.ReactNode;
  onClose: () => void;
  title: string;
}

/** The letter preview shown beside the list when a header, footer or signature is clicked. */
export function LetterPreview({ focus, header, footer, signature, onClose, title }: LetterPreviewProps) {
  return (
    <aside aria-label="Letter preview" className="flex flex-col min-w-0 h-full border-l border-border bg-muted/30">
      <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-border bg-background">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Preview</p>
          <p className="text-sm font-semibold truncate">{title}</p>
        </div>
        <button type="button" aria-label="Close preview" onClick={onClose} className="h-8 w-8 rounded flex items-center justify-center text-muted-foreground hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="px-5 pt-3 text-xs text-muted-foreground">
        Click the highlighted {focus} to resize it, change its image, alignment or border.
      </p>
      <div className="flex-1 overflow-auto p-5 pt-14">
        <div className="bg-white text-[#1f2937] shadow-sm border border-border rounded-sm px-10 py-8 flex flex-col gap-6 min-h-[640px]">
          {header}
          <div className="flex flex-col gap-3 text-[13px] leading-relaxed">
            <span>22 - 12 - 2022</span>
            <span>Arthur Conrad<br />Xero Inc.<br />Vienna Virginia</span>
            <strong>Subject: Compiled financial information for Xero Inc.</strong>
            <span>Dear Arthur Conrad</span>
            <span>You have requested that, on the basis of information that you will provide, we assist you in the preparation of the compiled financial information of Xero Inc.</span>
            <span>We are pleased to confirm our acceptance and our understanding of this compilation engagement by means of this letter.</span>
            <span className="mt-2">Yours truly,</span>
          </div>
          <div className="pt-6">{signature}</div>
          <div className="mt-auto pt-6">{footer}</div>
        </div>
      </div>
    </aside>
  );
}
