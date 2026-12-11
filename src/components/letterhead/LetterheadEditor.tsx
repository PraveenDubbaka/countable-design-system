import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import {
  LH_MAX_HEIGHT, LH_MIN_HEIGHT, POSITION_LABEL, printQuality,
  type LetterheadItem, type LhKind, type LhPosition,
} from "@/lib/letterhead";
import { LetterheadArea, ScaledPage } from "./LetterheadArea";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/svg+xml,image/png,image/jpeg";

/** Left / Center / Right / Fill width buttons. */
export function PositionPicker({ value, onChange, compact }: { value: LhPosition; onChange: (p: LhPosition) => void; compact?: boolean }) {
  return (
    <div role="group" aria-label="Image position" className="flex gap-1 p-1 border border-border rounded-lg w-fit">
      {(["left", "center", "right", "fill"] as const).map(p => (
        <button
          key={p}
          type="button"
          aria-pressed={value === p}
          onClick={() => onChange(p)}
          className={cn(
            "h-8 px-3 rounded-md text-sm font-medium transition-colors",
            value === p ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
          )}
        >
          {compact && p === "fill" ? "Fill" : POSITION_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

export function HeightControl({ item, kind, onChange }: { item: LetterheadItem; kind: LhKind; onChange: (h: number) => void }) {
  const max = LH_MAX_HEIGHT[kind];
  return (
    <div className="flex flex-col gap-2 min-w-[200px] flex-1">
      <Label className="text-sm font-medium">{kind === "header" ? "Header" : "Footer"} height · {item.height} px <span className="text-muted-foreground font-normal">(max {max})</span></Label>
      <Slider min={LH_MIN_HEIGHT} max={max} step={5} value={[item.height]} onValueChange={([v]) => onChange(v)} aria-label={`${kind} height`} />
    </div>
  );
}

export function QualityNote({ item, edgeToEdge }: { item: LetterheadItem; edgeToEdge: boolean }) {
  const q = printQuality(item, edgeToEdge);
  if (!q.detail) return null;
  return (
    <div role="status" className={cn("flex gap-3 rounded-lg px-4 py-3 text-sm", q.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300" : "bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-200")}>
      {q.ok ? <CheckCircle2 className="h-5 w-5 flex-shrink-0" /> : <AlertTriangle className="h-5 w-5 flex-shrink-0" />}
      <div className="flex flex-col gap-0.5">
        <strong>{q.ok ? "Sharp in print" : "May print blurry at this size"}</strong>
        <span>{q.detail}</span>
      </div>
    </div>
  );
}

export function QualityChip({ item, edgeToEdge }: { item: LetterheadItem; edgeToEdge: boolean }) {
  const q = printQuality(item, edgeToEdge);
  return (
    <span className={cn("text-xs font-semibold rounded-full px-2 py-0.5", q.ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300" : "bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200")}>
      {q.label}
    </span>
  );
}

export function itemMeta(item: LetterheadItem): string {
  const file = item.art !== "image"
    ? "Built-in"
    : item.fileType === "image/svg+xml"
      ? "SVG"
      : item.fileWidth ? `${item.fileWidth}×${item.fileHeight} ${item.fileType === "image/png" ? "PNG" : "JPG"}` : "Image";
  return `${POSITION_LABEL[item.position]} · ${item.height} px tall · ${file}`;
}

/** Reads an uploaded file into an item: data URL, type and pixel size. Rejects types other than SVG/PNG/JPG and files over 5 MB. */
export function readImageFile(file: File): Promise<Partial<LetterheadItem>> {
  return new Promise((resolve, reject) => {
    if (!["image/svg+xml", "image/png", "image/jpeg"].includes(file.type)) return reject(new Error("Upload an SVG, PNG or JPG."));
    if (file.size > MAX_FILE_BYTES) return reject(new Error("The file must be under 5 MB."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read the file."));
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onload = () => resolve({ art: "image", imageSrc: src, fileName: file.name, fileType: file.type, fileWidth: img.naturalWidth, fileHeight: img.naturalHeight });
      img.onerror = () => resolve({ art: "image", imageSrc: src, fileName: file.name, fileType: file.type });
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

/** A small page with the area drawn on it, as the document will show it. */
export function PagePreview({ item, kind, edgeToEdge }: { item: LetterheadItem; kind: LhKind; edgeToEdge: boolean }) {
  const lines = (
    <div className="px-24 py-10 flex flex-col gap-4">
      {[30, 45, 0, 92, 88, 95, 70, 90, 60].map((w, i) => (w ? <span key={i} className="h-2.5 bg-muted rounded" style={{ width: `${w}%` }} /> : <span key={i} className="h-3" />))}
    </div>
  );
  return (
    <ScaledPage className="rounded bg-white shadow-sm border border-border">
      <div className="bg-white text-foreground">
        {kind === "header" && <LetterheadArea item={item} kind={kind} edgeToEdge={edgeToEdge} />}
        {lines}
        {kind === "footer" && <LetterheadArea item={item} kind={kind} edgeToEdge={edgeToEdge} />}
      </div>
    </ScaledPage>
  );
}

interface EditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: LhKind;
  /** The item to edit; a new item (no image yet) for Add. */
  initial: LetterheadItem;
  isNew: boolean;
  edgeToEdge: boolean;
  onSave: (item: LetterheadItem) => void;
}

/** Add / Edit header or footer: name, the area on a full-width page (drag height and corners), position, height, image and its print check, live preview. */
export function LetterheadEditorDialog({ open, onOpenChange, kind, initial, isNew, edgeToEdge, onSave }: EditorDialogProps) {
  const [draft, setDraft] = useState<LetterheadItem>(initial);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const label = kind === "header" ? "header" : "footer";
  const hasImage = draft.art !== "image" || !!draft.imageSrc;

  useEffect(() => { if (open) { setDraft(initial); setError(null); setTouched(false); } }, [open, initial]);

  const pickFile = async (file?: File) => {
    if (!file) return;
    try {
      const patch = await readImageFile(file);
      setDraft(d => ({ ...d, ...patch, name: d.name || file.name.replace(/\.[^.]+$/, "") }));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const save = () => {
    setTouched(true);
    if (!draft.name.trim() || !hasImage) return;
    onSave({ ...draft, name: draft.name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[1100px] w-[95vw] max-h-[92vh] overflow-y-auto p-0 gap-0">
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
          <DialogTitle>{isNew ? "Add" : "Edit"} {label}</DialogTitle>
          <DialogDescription>
            Place and size the image inside the {label} area. Drag the area's bottom edge to set its height and the image's corners to resize it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-6 p-6">
          <div className="flex-[999_1_560px] min-w-0 flex flex-col gap-5">
            <div className="flex flex-col gap-1.5 max-w-sm">
              <Label htmlFor="lh-name">{kind === "header" ? "Header" : "Footer"} name <span className="text-destructive">*</span></Label>
              <Input id="lh-name" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder={`e.g. Firm ${label}`} />
              {touched && !draft.name.trim() && <span className="text-xs text-destructive">Enter a name.</span>}
            </div>

            {hasImage ? (
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-baseline gap-3 flex-wrap">
                  <span className="text-sm font-semibold capitalize">{label} area</span>
                  <span className="text-xs text-muted-foreground">Full page width · max {LH_MAX_HEIGHT[kind]} px tall{edgeToEdge ? " · edge-to-edge" : " · dashed lines are the page margins"}</span>
                </div>
                <div className="bg-muted/60 rounded-lg p-5 pb-7">
                  <ScaledPage className="bg-white shadow-sm">
                    <div className="bg-white text-foreground">
                      {kind === "footer" && <div className="h-16" />}
                      <LetterheadArea item={draft} kind={kind} edgeToEdge={edgeToEdge} editable onChange={setDraft} />
                      {kind === "header" && <div className="h-16" />}
                    </div>
                  </ScaledPage>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0]); }}
                className={cn("flex flex-col items-center justify-center gap-2 h-44 rounded-lg border-2 border-dashed text-sm", touched ? "border-destructive" : "border-border hover:border-primary")}
              >
                <Upload className="h-6 w-6 text-muted-foreground" />
                <span><span className="text-primary font-medium">Click to upload</span> or drag and drop</span>
                <span className="text-xs text-muted-foreground">SVG, PNG or JPG · under 5 MB</span>
              </button>
            )}

            {hasImage && (
              <div className="flex flex-wrap gap-6 items-end">
                <div className="flex flex-col gap-2">
                  <Label className="text-sm font-medium">Position</Label>
                  <PositionPicker value={draft.position} onChange={p => setDraft({ ...draft, position: p })} />
                </div>
                <HeightControl item={draft} kind={kind} onChange={h => setDraft({ ...draft, height: h })} />
              </div>
            )}

            {hasImage && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-border rounded-lg px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{draft.art === "image" ? draft.fileName ?? "Uploaded image" : "Built-in demo artwork"}</p>
                  <p className="text-xs text-muted-foreground">{itemMeta(draft)}</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Replace image</Button>
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setDraft({ ...draft, art: "image", imageSrc: undefined, fileName: undefined, fileType: undefined, fileWidth: undefined, fileHeight: undefined })}>
                    <X className="h-3.5 w-3.5 mr-1" /> Remove
                  </Button>
                </div>
              </div>
            )}

            <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={e => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            {touched && !hasImage && <p className="text-sm text-destructive">Upload an image.</p>}
            {hasImage && <QualityNote item={draft} edgeToEdge={edgeToEdge} />}
            <p className="text-xs text-muted-foreground">
              SVG, PNG or JPG · under 5 MB. SVG stays sharp at any size. For a full-width {label}, upload at least {edgeToEdge ? 1275 : 975} px wide.
            </p>
          </div>

          <aside aria-label="Preview" className="flex-[1_1_300px] max-w-[380px] flex flex-col gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Previewing</p>
              <p className="text-sm font-semibold">{draft.name.trim() || `Untitled ${label}`}{isNew ? "" : " · unsaved changes"}</p>
            </div>
            <div className="bg-muted/60 rounded-lg p-4">
              {hasImage ? <PagePreview item={draft} kind={kind} edgeToEdge={edgeToEdge} /> : <div className="aspect-[8.5/11] bg-white rounded border border-border" />}
            </div>
            <p className="text-xs text-muted-foreground">
              Edge-to-edge is {edgeToEdge ? "on" : "off"} for your firm{edgeToEdge ? ", so the area runs to the page edges" : ", so the image stays inside the page margins"}. Change it in Letterhead &amp; Signature.
            </p>
          </aside>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save}>Save {label}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
