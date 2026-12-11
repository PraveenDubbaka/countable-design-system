import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  LH_MAX_HEIGHT, LH_MIN_HEIGHT, PAGE_MARGIN_PX, PAGE_WIDTH_PX,
  type LetterheadItem, type LhKind,
} from "@/lib/letterhead";

/** The artwork itself: an uploaded image, or one of the built-in demo letterheads. Always keeps its proportions inside its box. */
export function LetterheadArt({ item, kind }: { item: LetterheadItem; kind: LhKind }) {
  if (item.art === "image" && item.imageSrc) {
    return (
      <img
        src={item.imageSrc}
        alt={item.name || `${kind} image`}
        draggable={false}
        className="block w-full h-full select-none"
        style={{ objectFit: item.position === "fill" ? "cover" : "contain" }}
      />
    );
  }
  if (item.art === "banner") {
    return (
      <div className="w-full h-full overflow-hidden flex items-center bg-[#0f3d7a]">
        <div className="flex-1 px-6 min-w-0">
          <p className="text-white font-semibold text-lg truncate">A Smarter Year-End Experience</p>
          <p className="text-blue-200 text-sm mt-0.5 truncate">Seamless year-end workflows powered by Countable</p>
        </div>
        <div className="w-24 h-full bg-[#1C63A6] flex items-center justify-center flex-shrink-0">
          <span className="text-white text-xs font-bold tracking-wide">LOGO</span>
        </div>
      </div>
    );
  }
  if (item.art === "footer") {
    return (
      <div className="w-full h-full overflow-hidden border-t-2 border-[#1C63A6] flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 text-[11px] whitespace-nowrap">Confidential | 123 Main St, Toronto ON M5V 3C6 | +1 (416) 555-0100</p>
      </div>
    );
  }
  if (item.art === "crest") {
    // The firm crest letters have shown so far, drawn to fit the box height.
    return (
      <svg viewBox="0 0 420 110" className="block w-full h-full" preserveAspectRatio="xMidYMid meet" role="img" aria-label={item.name || "Firm letterhead"}>
        <line x1="150" y1="14" x2="188" y2="14" stroke="#C2764B" strokeWidth="1.5" />
        <path transform="translate(198,3) scale(1)" d="M12 2 L14 9 L21 9 L15.5 13.5 L17.5 21 L12 16.5 L6.5 21 L8.5 13.5 L3 9 L10 9 Z" fill="#C2764B" />
        <line x1="232" y1="14" x2="270" y2="14" stroke="#C2764B" strokeWidth="1.5" />
        <text x="210" y="62" textAnchor="middle" fontSize="30" fontWeight="800" letterSpacing="0.6" fill="currentColor" fontFamily="inherit">MAPLE GROVE ACCOUNTING</text>
        <text x="210" y="84" textAnchor="middle" fontSize="10.5" fontWeight="600" letterSpacing="2" fill="#6B7280" fontFamily="inherit">PROFESSIONAL CORPORATION</text>
        <text x="210" y="100" textAnchor="middle" fontSize="10.5" fontWeight="600" letterSpacing="2" fill="#6B7280" fontFamily="inherit">CHARTERED PROFESSIONAL ACCOUNTANT</text>
      </svg>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground border border-dashed rounded">
      No image
    </div>
  );
}

interface AreaProps {
  item: LetterheadItem;
  kind: LhKind;
  /** Firm-wide edge-to-edge: the area spans the whole page width; otherwise it sits inside the page margins. */
  edgeToEdge: boolean;
  /** Drawn on a full-width page (816px): margins are 96px. Pass a smaller value when the page is drawn at its natural width elsewhere. */
  marginPx?: number;
  /** Shows the selection outline, the corner handles and the bottom-edge height handle, and lets them be dragged. */
  editable?: boolean;
  onChange?: (next: LetterheadItem) => void;
  /** Tag shown on the area's top-left corner while editable. */
  badge?: string;
  className?: string;
}

const JUSTIFY: Record<string, string> = { left: "flex-start", center: "center", right: "flex-end", fill: "stretch" };

/**
 * The header/footer area of a page: full page width, a set height (dragged at its bottom edge, up to the kind's max),
 * with the image placed inside it by position and resized from its corners. The image never leaves the area.
 */
export function LetterheadArea({ item, kind, edgeToEdge, marginPx = PAGE_MARGIN_PX, editable, onChange, badge, className }: AreaProps) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const max = LH_MAX_HEIGHT[kind];
  const fill = item.position === "fill";
  const inset = edgeToEdge ? 0 : marginPx;

  const startHeightDrag = (e: React.PointerEvent) => {
    if (!onChange) return;
    e.preventDefault();
    const startY = e.clientY;
    const startH = item.height;
    const move = (ev: PointerEvent) => {
      const scale = areaScale(areaRef.current);
      const next = Math.round(Math.min(max, Math.max(LH_MIN_HEIGHT, startH + (ev.clientY - startY) / scale)));
      onChange({ ...item, height: next });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // Dragging a corner changes the image's width (its share of the area); its proportions are kept by the artwork.
  const startCornerDrag = (e: React.PointerEvent, side: "left" | "right") => {
    if (!onChange || !areaRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startScale = fill ? 100 : item.imageScale;
    const inner = areaRef.current.getBoundingClientRect().width - inset * 2 * areaScale(areaRef.current);
    // Centered images grow on both sides, so each px of drag counts twice.
    const factor = item.position === "center" ? 2 : 1;
    const dir = side === "right" ? 1 : -1;
    const move = (ev: PointerEvent) => {
      const delta = ((ev.clientX - startX) * dir * factor / inner) * 100;
      const next = Math.round(Math.min(100, Math.max(15, startScale + delta)));
      onChange({ ...item, position: fill && next < 100 ? (side === "right" ? "left" : "right") : item.position, imageScale: next });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const handle = "absolute w-2.5 h-2.5 bg-white border-2 border-primary rounded-[2px]";

  return (
    <div
      ref={areaRef}
      className={cn("relative w-full", editable && "outline outline-2 outline-primary -outline-offset-2", className)}
      style={{ height: item.height }}
    >
      <div
        className="absolute inset-y-0 flex items-center"
        style={{ left: inset, right: inset, justifyContent: JUSTIFY[item.position], padding: fill ? 0 : "8px 0" }}
      >
        <div
          className={cn("relative h-full", editable && !fill && "outline outline-2 outline-blue-500 outline-offset-2")}
          style={{ width: fill ? "100%" : `${item.imageScale}%` }}
        >
          <LetterheadArt item={item} kind={kind} />
          {editable && (
            <>
              <span aria-hidden="true" className={cn(handle, "-top-1.5 -left-1.5 cursor-nwse-resize")} onPointerDown={e => startCornerDrag(e, "left")} />
              <span aria-hidden="true" className={cn(handle, "-top-1.5 -right-1.5 cursor-nesw-resize")} onPointerDown={e => startCornerDrag(e, "right")} />
              <span aria-hidden="true" className={cn(handle, "-bottom-1.5 -left-1.5 cursor-nesw-resize")} onPointerDown={e => startCornerDrag(e, "left")} />
              <span aria-hidden="true" className={cn(handle, "-bottom-1.5 -right-1.5 cursor-nwse-resize")} onPointerDown={e => startCornerDrag(e, "right")} />
            </>
          )}
        </div>
      </div>
      {editable && !edgeToEdge && (
        <>
          <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-primary/40" style={{ left: inset }} />
          <span aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-primary/40" style={{ right: inset }} />
        </>
      )}
      {editable && badge && (
        <span className="absolute top-0 left-0 -translate-y-full bg-primary text-primary-foreground text-[11px] font-semibold rounded-t px-2 py-0.5 whitespace-nowrap">
          {badge}
        </span>
      )}
      {editable && (
        <button
          type="button"
          aria-label={`Drag to change ${kind} height`}
          onPointerDown={startHeightDrag}
          className="absolute left-1/2 bottom-0 translate-y-1/2 -translate-x-1/2 cursor-ns-resize bg-primary text-primary-foreground text-[11px] font-semibold rounded-full px-3 py-1 whitespace-nowrap shadow touch-none"
        >
          ⇕ {item.height} px
        </button>
      )}
    </div>
  );
}

/** The CSS scale applied to the area by a ScaledPage around it (1 when drawn at full size). */
function areaScale(el: HTMLElement | null): number {
  if (!el) return 1;
  const rect = el.getBoundingClientRect();
  return el.offsetWidth ? rect.width / el.offsetWidth : 1;
}

/** Draws a full-width page (816px) scaled down to the width it is given. */
export function ScaledPage({ children, className, minHeight }: { children: React.ReactNode; className?: string; minHeight?: number }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const update = () => {
      setScale(Math.min(1, box.clientWidth / PAGE_WIDTH_PX));
      setHeight(innerRef.current?.offsetHeight ?? 0);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(box);
    if (innerRef.current) ro.observe(innerRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} className={cn("w-full overflow-hidden", className)} style={{ height: Math.max(height * scale, minHeight ?? 0) }}>
      <div ref={innerRef} style={{ width: PAGE_WIDTH_PX, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}

// ── Signatures ──

const SIG_STYLES = [
  { color: "#1a1a4e", size: "1.7rem", skew: "-4deg" },
  { color: "#1a3a6e", size: "1.5rem", skew: "-2deg" },
  { color: "#0f2a5a", size: "1.6rem", skew: "-5deg" },
  { color: "#2c3e7d", size: "1.4rem", skew: "-3deg" },
  { color: "#1a2e6e", size: "1.55rem", skew: "-4deg" },
  { color: "#2a1a5e", size: "1.45rem", skew: "-6deg" },
];

export function SignaturePreview({ name, index, className }: { name: string; index: number; className?: string }) {
  const s = SIG_STYLES[index % SIG_STYLES.length];
  const display = name.toLowerCase().startsWith("signature") ? "signature" : name;
  return (
    <div className={cn("w-full h-14 bg-white rounded border border-border flex items-center justify-center px-3 overflow-hidden", className)}>
      <span
        style={{
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: s.size,
          fontStyle: "italic",
          color: s.color,
          display: "inline-block",
          transform: `skewX(${s.skew})`,
          letterSpacing: "-0.03em",
          whiteSpace: "nowrap",
        }}
      >
        {display}
      </span>
    </div>
  );
}

/** Re-renders when the firm's letterhead is saved in Settings. */
export function useLetterheadVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV(n => n + 1);
    window.addEventListener("letterhead-updated", bump);
    window.addEventListener("firm-profiles-updated", bump);
    return () => { window.removeEventListener("letterhead-updated", bump); window.removeEventListener("firm-profiles-updated", bump); };
  }, []);
  return v;
}
