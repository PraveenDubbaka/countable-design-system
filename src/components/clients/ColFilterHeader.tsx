import React from "react";
import { ListFilter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// Column header with a filter icon: the icon opens a popover with the filter options, `active` highlights it.
// Shared by the Clients grid and the Client Team table.
export function ColFilterHeader({ label, active, children }: { label: React.ReactNode; active: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span>{label}</span>
      <Popover>
        <PopoverTrigger asChild>
          <button
            onClick={e => e.stopPropagation()}
            className={cn(
              "p-0.5 rounded transition-colors",
              active ? "text-primary bg-primary/10" : "text-muted-foreground hover:bg-black/10"
            )}
          >
            <ListFilter className="h-3.5 w-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-1 bg-card min-w-max" align="start" side="bottom">
          {children}
        </PopoverContent>
      </Popover>
    </div>
  );
}
