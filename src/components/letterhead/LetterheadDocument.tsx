import React, { useState } from "react";
import { Info, Search } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { LetterheadItem, SignatureItem } from "@/lib/letterhead";
import { HeightControl, PositionPicker, QualityNote } from "./LetterheadEditor";
import { SignaturePreview } from "./LetterheadArea";

interface DocHeaderPanelProps {
  open: boolean;
  onClose: () => void;
  /** The header being edited for this document (drawn and dragged on the page itself). */
  draft: LetterheadItem;
  onDraftChange: (item: LetterheadItem) => void;
  /** The firm's headers, to start from another one. */
  firmHeaders: LetterheadItem[];
  edgeToEdge: boolean;
  /** True when this document already has its own header. */
  isOverridden: boolean;
  onApply: () => void;
  onReset: () => void;
}

/** Side panel for the header inside a document. Changes apply to this document only; the firm's saved header stays the same. */
export function DocHeaderPanel({ open, onClose, draft, onDraftChange, firmHeaders, edgeToEdge, isOverridden, onApply, onReset }: DocHeaderPanelProps) {
  // Starting from another firm header keeps nothing of the current draft but its id.
  const startFrom = (id: string) => {
    const h = firmHeaders.find(x => x.id === id);
    if (h) onDraftChange({ ...h, isDefault: false });
  };
  return (
    <Sheet open={open} onOpenChange={o => { if (!o) onClose(); }} modal={false}>
      <SheetContent side="right" className="w-[380px] sm:max-w-[380px] flex flex-col gap-5 overflow-y-auto" onInteractOutside={e => e.preventDefault()}>
        <SheetHeader>
          <SheetTitle>Header for this document</SheetTitle>
          <SheetDescription className="sr-only">Edit the header of this document only.</SheetDescription>
        </SheetHeader>

        <div role="note" className="flex gap-2.5 rounded-lg bg-primary/10 text-foreground px-3.5 py-3 text-sm">
          <Info className="h-4 w-4 mt-0.5 flex-shrink-0 text-primary" />
          <span>Changes apply only to this document. Your firm's saved header stays the same.</span>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Start from</Label>
          <Select value={firmHeaders.some(h => h.id === draft.id) ? draft.id : undefined} onValueChange={startFrom}>
            <SelectTrigger><SelectValue placeholder="Custom for this document" /></SelectTrigger>
            <SelectContent>
              {firmHeaders.map(h => (
                <SelectItem key={h.id} value={h.id}>{h.name}{h.isDefault ? " (default)" : ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Position</Label>
          <PositionPicker compact value={draft.position} onChange={p => onDraftChange({ ...draft, position: p })} />
        </div>

        <HeightControl item={draft} kind="header" onChange={h => onDraftChange({ ...draft, height: h })} />

        <p className="text-xs text-muted-foreground">Drag the image's corners on the page to resize it, and the area's bottom edge to change its height. Edge-to-edge follows your firm setting.</p>

        <QualityNote item={draft} edgeToEdge={edgeToEdge} />

        <div className="mt-auto flex flex-col gap-2 pt-2">
          <Button variant="outline" onClick={onReset} disabled={!isOverridden}>Reset to firm header</Button>
          <Button onClick={onApply}>Apply to this document</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

interface SelectSignatureProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  signatures: SignatureItem[];
  selectedId: string | null;
  onSign: (id: string) => void;
}

/** "Change signature": pick a signature by its preview, not just its name. */
export function SelectSignatureDialog({ open, onOpenChange, signatures, selectedId, onSign }: SelectSignatureProps) {
  const [picked, setPicked] = useState<string | null>(selectedId);
  const [q, setQ] = useState("");
  React.useEffect(() => { if (open) { setPicked(selectedId ?? signatures.find(s => s.isDefault)?.id ?? null); setQ(""); } }, [open, selectedId, signatures]);
  const shown = signatures.map((s, i) => ({ s, i })).filter(({ s }) => s.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Select signature</DialogTitle>
          <DialogDescription>Pick the signature to place on this letter.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Search signatures" placeholder="Search signatures" value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
        </div>
        <div role="radiogroup" aria-label="Signatures" className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
          {shown.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">No signatures match.</p>}
          {shown.map(({ s, i }) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={picked === s.id}
              onClick={() => setPicked(s.id)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                picked === s.id ? "border-2 border-primary bg-primary/5" : "border border-border hover:bg-muted/50",
              )}
            >
              <SignaturePreview name={s.name} index={i} className="w-40 h-12 flex-shrink-0" />
              <span className="flex flex-col min-w-0">
                <span className="text-sm font-semibold truncate">{s.name}</span>
                {s.isDefault && <Badge variant="secondary" className="w-fit text-[11px] mt-1">Default</Badge>}
              </span>
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!picked} onClick={() => picked && onSign(picked)}>Sign letter</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
