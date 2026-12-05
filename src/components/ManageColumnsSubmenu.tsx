import { useState } from "react";
import { Columns3, Lock } from "lucide-react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import type { ColumnLayout } from "@/hooks/useColumnLayout";

/**
 * "Manage columns" as a second-level submenu of a list page's Actions menu: tick the columns to show, then Save.
 * There is no drag and drop here; columns are reordered on the table headers (DraggableTh).
 *
 * Ticking only changes a draft that is rebuilt from the saved layout every time the submenu opens (a locked column,
 * the unique-ID one, is always shown and cannot be unticked). Save applies it with one layout.applyLayout call and
 * Cancel drops it; both call `onClose` so the page can close the whole Actions menu (it controls that menu's open state).
 * Ticking a row does not close the menu (its onSelect is prevented). Cancel / Save are menu items too (asChild, so
 * they still render as the Buttons), which keeps them reachable with the arrow keys: Tab is blocked inside a menu.
 */
export function ManageColumnsSubmenu({
  layout, columns, lockedIds, onClose,
}: {
  layout: ColumnLayout; columns: { id: string; label: string }[]; lockedIds: string[]; onClose: () => void;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const toggle = (id: string) => setHidden(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const save = () => { layout.applyLayout(layout.columnOrder, hidden); onClose(); };

  return (
    <DropdownMenuSub
      onOpenChange={open => {
        if (open) setHidden(new Set([...layout.hiddenColumns].filter(id => !lockedIds.includes(id))));
      }}
    >
      <DropdownMenuSubTrigger className="cursor-pointer">
        <Columns3 className="h-4 w-4 mr-2 shrink-0" />Manage columns
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="p-0 min-w-max max-h-[min(70vh,var(--radix-dropdown-menu-content-available-height))] flex flex-col">
        <div className="min-h-0 overflow-y-auto p-1">
          {layout.columnOrder.map(id => {
            const col = columns.find(c => c.id === id);
            if (!col) return null;
            const locked = lockedIds.includes(id);
            return (
              <DropdownMenuItem
                key={id}
                className={`gap-2 px-2.5 py-1.5 text-xs ${locked ? "cursor-default" : ""}`}
                onSelect={e => { e.preventDefault(); if (!locked) toggle(id); }}
              >
                <Checkbox checked={locked || !hidden.has(id)} disabled={locked} className="pointer-events-none" />
                <span className="whitespace-nowrap">{col.label}</span>
                {locked && <Lock className="h-3 w-3 shrink-0" />}
              </DropdownMenuItem>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border p-2">
          <DropdownMenuPrimitive.Item asChild onSelect={onClose}>
            <Button variant="outline" size="sm">Cancel</Button>
          </DropdownMenuPrimitive.Item>
          <DropdownMenuPrimitive.Item asChild onSelect={save}>
            <Button size="sm">Save</Button>
          </DropdownMenuPrimitive.Item>
        </div>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
