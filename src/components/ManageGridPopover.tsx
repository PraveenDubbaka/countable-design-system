import { useRef, useState, type RefObject } from "react";
import { Columns3, GripVertical, Lock } from "lucide-react";
import { Anchor as PopoverAnchor } from "@radix-ui/react-popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ExpandableIconButton } from "@/components/ui/expandable-icon-button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ColumnLayout } from "@/hooks/useColumnLayout";

/**
 * "Manage grid" panel shared by every list table: show or hide columns and drag rows to reorder them.
 * Edits stay in a draft and are applied with one layout.applyLayout call on Save; Cancel, Escape or a click
 * outside discards them. Locked columns (the unique-ID column) are always shown and cannot be unticked.
 *
 * By default it owns its open state and renders its own trigger button. To open it from somewhere else (a menu
 * item), control it with `open` / `onOpenChange` and pass `anchorRef`: the trigger is then not rendered and the
 * panel is positioned against that element, which also gets the focus back when the panel closes.
 */
export function ManageGridPopover({
  layout, columns, lockedIds, label = "Manage grid", open: openProp, onOpenChange: onOpenChangeProp, anchorRef,
}: {
  layout: ColumnLayout; columns: { id: string; label: string }[]; lockedIds: string[]; label?: string;
  open?: boolean; onOpenChange?: (open: boolean) => void; anchorRef?: RefObject<HTMLElement>;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const [wasOpen, setWasOpen] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; side: "above" | "below" } | null>(null);

  const endDrag = () => { setDragId(null); setDrop(null); };

  // A fresh draft from the saved layout every time the panel opens, whoever opens it (its own trigger or the
  // `open` prop); a locked column is never hidden.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOrder(layout.columnOrder);
      setHidden(new Set([...layout.hiddenColumns].filter(id => !lockedIds.includes(id))));
    }
  }

  const onOpenChange = (next: boolean) => {
    endDrag();
    setOpenState(next);
    onOpenChangeProp?.(next);
  };

  const toggle = (id: string) => setHidden(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // Same placement rule as layout.moveTo, applied to the draft (above / below instead of left / right).
  const moveTo = (from: string, target: string, side: "above" | "below") => setOrder(prev => {
    if (from === target) return prev;
    const without = prev.filter(id => id !== from);
    const at = without.indexOf(target);
    if (at < 0) return prev;
    without.splice(side === "above" ? at : at + 1, 0, from);
    return without;
  });

  const save = () => { layout.applyLayout(order, hidden); onOpenChange(false); };

  // With no trigger of its own there is nothing for Radix to hand the focus back to, so it goes to the anchor when
  // the panel closes, except after a click outside, which keeps the focus where the user clicked.
  const clickedOutside = useRef(false);
  const anchored = anchorRef ? {
    onInteractOutside: () => { clickedOutside.current = true; },
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      if (!clickedOutside.current) anchorRef.current?.focus();
      clickedOutside.current = false;
    },
  } : {};

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {anchorRef ? (
        <PopoverAnchor virtualRef={anchorRef} />
      ) : (
        <PopoverTrigger asChild>
          <ExpandableIconButton variant="secondary" icon={<Columns3 className="h-4 w-4" />} label={label} />
        </PopoverTrigger>
      )}
      <PopoverContent className="p-0 bg-card min-w-max max-h-[min(70vh,var(--radix-popover-content-available-height))] flex flex-col" align="end" {...anchored}>
        <div className="min-h-0 overflow-y-auto p-1">
          {order.map(id => {
            const col = columns.find(c => c.id === id);
            if (!col) return null;
            const locked = lockedIds.includes(id);
            const showAbove = drop?.id === id && drop.side === "above" && dragId !== id;
            const showBelow = drop?.id === id && drop.side === "below" && dragId !== id;
            return (
              <div
                key={id}
                draggable
                onDragStart={e => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); setDragId(id); }}
                onDragOver={e => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  const r = e.currentTarget.getBoundingClientRect();
                  const side = e.clientY < r.top + r.height / 2 ? "above" : "below";
                  if (drop?.id !== id || drop.side !== side) setDrop({ id, side });
                }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null); }}
                onDrop={e => { e.preventDefault(); if (dragId && drop) moveTo(dragId, drop.id, drop.side); endDrag(); }}
                onDragEnd={endDrag}
                className={`relative flex items-center gap-2 px-2.5 py-1.5 text-xs rounded hover:bg-muted transition-colors select-none ${dragId === id ? "opacity-50" : ""}`}
              >
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground cursor-grab active:cursor-grabbing" />
                <label className={`flex flex-1 items-center gap-2 whitespace-nowrap text-foreground ${locked ? "cursor-default" : "cursor-pointer"}`}>
                  <Checkbox checked={locked || !hidden.has(id)} disabled={locked} onCheckedChange={() => toggle(id)} />
                  {col.label}
                  {locked && <Lock className="h-3 w-3 shrink-0 text-muted-foreground" />}
                </label>
                {showAbove && <span className="pointer-events-none absolute left-0 right-0 top-0 h-0.5 bg-primary" />}
                {showBelow && <span className="pointer-events-none absolute left-0 right-0 bottom-0 h-0.5 bg-primary" />}
              </div>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border p-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" onClick={save}>Save</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
