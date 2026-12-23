import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Prod template picker: a right-side overlay panel that slides in over a dimmed page (full height, over the header),
// with a title + close, My Templates / Global Templates tabs, search, the list, and an optional footer.
// Used for Select a checklist, Select letter template, Select report template and Add notes.
interface TemplatePickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  tab: "my" | "global";
  onTabChange: (tab: "my" | "global") => void;
  /** Leave out to hide the search box. */
  search?: string;
  onSearchChange?: (value: string) => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function TemplatePickerSheet({
  open, onOpenChange, title, tab, onTabChange, search, onSearchChange, footer, children,
}: TemplatePickerSheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          onOpenAutoFocus={e => e.preventDefault()}
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex h-full w-[360px] max-w-[90vw] flex-col overflow-hidden rounded-l-2xl bg-card shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=closed]:duration-200 data-[state=open]:duration-300"
        >
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <DialogPrimitive.Title className="text-lg font-semibold text-foreground">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="h-7 w-7 rounded-full flex items-center justify-center text-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex border-b border-border">
            {(["my", "global"] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => onTabChange(t)}
                className={cn(
                  "flex-1 py-2.5 text-[15px] text-center whitespace-nowrap border-b-[3px] -mb-px transition-colors focus:outline-none",
                  tab === t ? "border-[#0F2A4A] text-[#0F2A4A] font-medium dark:border-white dark:text-white" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t === "my" ? "My Templates" : "Global Templates"}
              </button>
            ))}
          </div>

          {onSearchChange && (
            <div className="px-3 pt-3 pb-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search" value={search ?? ""} onChange={e => onSearchChange(e.target.value)} className="h-9 pl-9" />
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">{children}</div>

          {footer && <div className="flex gap-3 px-4 py-3 border-t border-border">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
