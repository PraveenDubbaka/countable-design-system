import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { readJsonFromLocalStorage, writeJsonToLocalStorage } from "@/lib/safeJson";
import { engagementsData } from "@/data/engagementsData";
import {
  getMergeGroupsForEngagement,
  type DuplicateAccountRow,
  type DuplicateGroup,
  type MergeDecision,
} from "@/data/mergeAccountsData";
import { CornerDownLeft, EyeOff, Trash2, Info, Save, AlertTriangle, Minus, Maximize2, Undo2 } from "lucide-react";

const RESOLVED_KEY = (engId: string) => `merge-accounts-resolved-${engId}`;
// The one shared note that explains every disabled Merge button (see MergeAccounts).
const MERGE_NOTE_ID = "merge-blocked-note";
const XERO_LOGO_URL = "https://upload.wikimedia.org/wikipedia/en/9/9f/Xero_software_logo.svg";

const fmt = (n: number) => {
  const v = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `(${v.replace("-", "")})` : v;
};

// A staged (not-yet-saved) decision for one duplicate group. "delete" is the
// only action scoped to a single row — up/down/ignore always act on the pair.
interface StagedDecision {
  action: MergeDecision;
  rowIndex?: 0 | 1;
}

// Merge collapses the pair into one green result row, Ignore greys both rows
// (both kept) and Delete greys only the specific row that was removed — so a
// glance at the pending list shows exactly what a staged decision will do.
function rowTintClass(action: MergeDecision | undefined, actionRowIndex: 0 | 1 | undefined, targetRow: 0 | 1): string {
  if (!action) return "bg-card";
  switch (action) {
    case "up":
    case "down":
      return "bg-[#12B76A]/10";
    case "ignore":
      return "bg-muted";
    case "delete":
      return actionRowIndex === targetRow ? "bg-muted" : "bg-card";
    default:
      return "bg-card";
  }
}

// Merge is only possible when at least one row is the "stub" left over from a
// split import — signaled by an Original of 0. Two rows that both carry a real
// non-zero Original can never be auto-merged (there's no safe stub to discard),
// whether or not the two Originals agree.
const isMergeBlocked = (group: DuplicateGroup) => group.rows[0].original !== 0 && group.rows[1].original !== 0;

// Merge Up keeps rows[0], Merge Down keeps rows[1] (see `decide`). The kept row's
// account number and description stay and the merged-away row's amounts are added
// in, so the pair collapses into the one row that Save will leave behind.
const addAmounts = (a: number, b: number) => Math.round((a + b) * 100) / 100;
function mergedRow(group: DuplicateGroup, action: "up" | "down"): DuplicateAccountRow {
  const [kept, merged] = action === "up" ? [group.rows[0], group.rows[1]] : [group.rows[1], group.rows[0]];
  return {
    ...kept,
    original: addAmounts(kept.original, merged.original),
    adj: addAmounts(kept.adj, merged.adj),
    final: addAmounts(kept.final, merged.final),
    py1: addAmounts(kept.py1, merged.py1),
    py2: addAmounts(kept.py2, merged.py2),
  };
}

function XeroSourceBadge() {
  return (
    <span
      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white border border-border overflow-hidden shrink-0"
      title="Synced from Xero"
    >
      <img src={XERO_LOGO_URL} alt="Xero" className="w-6 h-6 object-cover scale-150" />
    </span>
  );
}

// Icon-only: the action name shows as a tooltip on hover and keyboard focus
// (UAT 48), so a button never grows to reveal its label inside the row. A
// disabled action is fully greyed, inert (no hover state, not clickable) and
// aria-disabled; the reason is the one shared note above the groups, which the
// button points at through aria-describedby. It gets no tooltip of its own.
function MergeActionButton({
  icon,
  label,
  onClick,
  disabled,
  describedBy,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: (viaKeyboard: boolean) => void;
  disabled?: boolean;
  describedBy?: string;
  tone: "success" | "warning" | "destructive";
}) {
  const toneClasses = disabled
    ? "bg-muted text-muted-foreground opacity-60 pointer-events-none"
    : tone === "success"
      ? "bg-[#12B76A] hover:bg-[#0e9c5a] text-white"
      : tone === "warning"
        ? "bg-amber-500 hover:bg-amber-600 text-white"
        : "bg-destructive hover:bg-destructive/90 text-destructive-foreground";
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      aria-describedby={disabled ? describedBy : undefined}
      disabled={disabled}
      onClick={(e) => onClick(e.detail === 0)}
      className={`h-9 shrink-0 rounded-md flex items-center justify-center px-2 ${toneClasses}`}
    >
      {icon}
    </button>
  );
  if (disabled) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function MergeUpIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      <path
        d="M7.50016 3.33331L3.3335 7.49998L7.50016 11.6666M3.3335 7.49998H8.66683C11.4671 7.49998 12.8672 7.49998 13.9368 8.04495C14.8776 8.52431 15.6425 9.28922 16.1219 10.23C16.6668 11.2996 16.6668 12.6997 16.6668 15.5V16.6666"
        stroke="currentColor"
        strokeWidth="1.66667"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MergeConflictIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} xmlns="http://www.w3.org/2000/svg">
      <path
        d="M9 8H7a1 1 0 0 0-1 1v2M6 15v2a1 1 0 0 0 1 1h2M9 12h2l-1.5 2M15 8h2a1 1 0 0 1 1 1v2M18 15v2a1 1 0 0 1-1 1h-2M15 12h-2l1.5-2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// actions is fixed so the header and every row reserve identical space —
// otherwise the flex-1 Description column resolves to a different width on
// each (the header's plain "Actions" label is narrower than a row's button
// toolbar), throwing every column after it out of alignment. The width is
// sized to fit the widest content (a status label plus Undo), so a decided row
// never overlaps or shifts neighboring cells.
const colWidths = { acc: "w-16", desc: "flex-1 min-w-0", num: "w-20 text-right", actions: "w-[200px]" };

interface MergeAccountsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  engagementId?: string;
}

export default function MergeAccounts({ open, onOpenChange, engagementId }: MergeAccountsProps) {
  const engId = engagementId ?? "default";
  const engagement = engagementId ? engagementsData[engagementId] : undefined;

  const [groups, setGroups] = useState<DuplicateGroup[]>(() => {
    const all = getMergeGroupsForEngagement(engagementId);
    const resolved = readJsonFromLocalStorage<string[]>(RESOLVED_KEY(engId), []);
    return all.filter((g) => !resolved.includes(g.id));
  });
  const [decisions, setDecisions] = useState<Record<string, StagedDecision>>({});
  const [warningOpen, setWarningOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  // Minimizing closes the dialog but leaves this component — and every staged
  // decision — mounted, so restoring brings back exactly what was on screen.
  const [minimized, setMinimized] = useState(false);
  const restoreBarRef = useRef<HTMLButtonElement>(null);

  const decidedCount = Object.keys(decisions).length;
  const unresolvedCount = groups.length - decidedCount;

  // Opening from the toolbar's Actions menu while minimized restores the dialog.
  useEffect(() => {
    if (open) setMinimized(false);
  }, [open]);

  const handleMinimize = () => {
    setMinimized(true);
    onOpenChange(false);
  };

  const handleRestore = () => {
    setMinimized(false);
    onOpenChange(true);
  };

  // A decision swaps the button that was just pressed for Undo, and Undo swaps
  // the toolbar back, so a keyboard user would be dropped onto the dialog frame.
  // Hand focus to the first live control the pair now shows. Pointer clicks are
  // left alone (they'd only gain a stray focus ring / tooltip).
  const refocusGroup = (groupId: string, viaKeyboard: boolean) => {
    if (!viaKeyboard) return;
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`[data-merge-group="${groupId}"] button:not(:disabled)`)?.focus(),
    );
  };

  // Undo drops this pair's staged decision, which brings both original rows
  // back with every action available.
  const handleUndo = (groupId: string, viaKeyboard: boolean) => {
    setDecisions((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== groupId)));
    refocusGroup(groupId, viaKeyboard);
  };

  // Cancel discards any staged (not-yet-saved) decisions — confirm first so a
  // stray click can't silently lose in-progress work on the pending list.
  const handleCancelClick = () => {
    if (decidedCount > 0) {
      setCancelConfirmOpen(true);
    } else {
      onOpenChange(false);
    }
  };

  const handleConfirmDiscard = () => {
    setDecisions({});
    setCancelConfirmOpen(false);
    onOpenChange(false);
  };

  // The row being dropped is the only one whose adjusting entries matter —
  // Merge Up drops rows[1], Merge Down drops rows[0], Delete drops whichever
  // row's own trash icon was clicked. The row that's kept is unaffected.
  const decide = (groupId: string, action: MergeDecision, rowIndex: 0 | 1 | undefined, viaKeyboard: boolean) => {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;

    const droppedRow =
      action === "up" ? group.rows[1] : action === "down" ? group.rows[0] : action === "delete" ? group.rows[rowIndex!] : undefined;
    if (droppedRow && droppedRow.adj !== 0) {
      setWarningOpen(true);
      return;
    }

    setDecisions((prev) => ({ ...prev, [groupId]: { action, rowIndex } }));
    refocusGroup(groupId, viaKeyboard);
  };

  const handleSave = () => {
    const resolvedIds = Object.keys(decisions);
    if (resolvedIds.length === 0) return;

    const prevResolved = readJsonFromLocalStorage<string[]>(RESOLVED_KEY(engId), []);
    writeJsonToLocalStorage(RESOLVED_KEY(engId), [...prevResolved, ...resolvedIds]);

    const remaining = groups.filter((g) => !resolvedIds.includes(g.id));
    setGroups(remaining);
    setDecisions({});

    // AC-specified copy applies only when an actual merge happened — CPT-17271
    // flagged the real app showing this same message for a pure Ignore+Save,
    // which is exactly the bug we don't want to reproduce here.
    const mergedCount = resolvedIds.filter((id) => decisions[id].action === "up" || decisions[id].action === "down").length;
    const otherCount = resolvedIds.length - mergedCount;
    if (mergedCount > 0 && otherCount === 0) {
      toast.success("Trial Balance duplicate accounts merged successfully.");
    } else if (mergedCount > 0) {
      toast.success(`${mergedCount} account${mergedCount === 1 ? "" : "s"} merged, ${otherCount} updated.`);
    } else {
      toast.success(`${otherCount} record${otherCount === 1 ? "" : "s"} updated.`);
    }

    // Everything is resolved, so there is nothing left to show: Save closes the
    // dialog. With items remaining it stays open on just those.
    if (remaining.length === 0) onOpenChange(false);
  };

  const yearEndLabel = engagement?.yearEnd ?? "Dec 31, 2024";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          // Route every dismiss path (Escape, overlay click, the built-in ×)
          // through the same discard guard as the Cancel button — otherwise
          // they'd silently drop staged decisions the button now protects.
          if (!next) handleCancelClick();
          else onOpenChange(next);
        }}
      >
        <DialogContent
          className="p-0 gap-0 max-w-6xl w-[95vw] max-h-[88vh] overflow-hidden flex flex-col rounded-lg border-2 border-border shadow-2xl"
          onCloseAutoFocus={(e) => {
            // Minimizing hands focus to the restore bar instead of back to the page.
            if (minimized) {
              e.preventDefault();
              restoreBarRef.current?.focus();
            }
          }}
        >
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        {/* Engagement sub-header */}
        <div className="w-full bg-primary text-primary-foreground px-6 py-2.5 flex items-center justify-between text-sm">
          <span className="font-semibold font-mono">{engagementId ?? "Unknown"}</span>
          <span>Year End Date: {yearEndLabel}</span>
        </div>

        {/* Title row */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <DialogTitle asChild>
              <h1 className="text-xl font-semibold text-foreground">Resolve duplicate accounts</h1>
            </DialogTitle>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent>
                These accounts appear more than once in your trial balance. Choose which record to keep, or mark as
                not a duplicate.
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex items-center gap-3">
            {decidedCount > 0 && (
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#12B76A]">
                <Save className="h-4 w-4" />
                Accounts selected to resolve: {decidedCount} of {groups.length}
              </span>
            )}
            <Button variant="outline" onClick={handleCancelClick}>
              Cancel
            </Button>
            <Button disabled={decidedCount === 0} onClick={handleSave} className="gap-1.5">
              <Save className="h-4 w-4" />
              Save
            </Button>
            {/* Window control, so it sits last — and Cancel, not this tooltip
                button, keeps the dialog's initial focus. */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Minimize" onClick={handleMinimize}>
                  <Minus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Minimize</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-col gap-4">
            {/* One shared explanation for every disabled Merge button, shown only
                while a pair that is still undecided is blocked. */}
            {groups.some((group) => isMergeBlocked(group) && !decisions[group.id]) && (
              <p id={MERGE_NOTE_ID} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Info className="h-4 w-4 shrink-0" />
                Merge isn't available when both accounts have an Original balance. Delete or ignore one of them instead.
              </p>
            )}
            {groups.length === 0 && (
              <div className="text-sm text-muted-foreground px-2 py-8 text-center">
                No matching duplicates remaining.
              </div>
            )}
            {groups.map((group) => {
              const decision = decisions[group.id];
              // A merge collapses the pair into the single row it will leave behind.
              const mergedAction = decision?.action === "up" || decision?.action === "down" ? decision.action : undefined;
              const shownRows = mergedAction ? [mergedRow(group, mergedAction)] : group.rows;
              const disableDown = group.rows[0].source === "xero";
              const rowTint = (rowIndex: 0 | 1) => rowTintClass(decision?.action, decision?.rowIndex, rowIndex);
              // Only Merge is ever blocked (see isMergeBlocked) — no support ticket
              // needed either way, per today's discussion: Delete/Ignore stay
              // available with no warning banner regardless.
              const mergeBlocked = isMergeBlocked(group);
              // Purely a visual flag — highlights the Original cells when they
              // genuinely conflict, so it's easy to spot before choosing Delete.
              const originalsConflict = mergeBlocked && group.rows[0].original !== group.rows[1].original;

              return (
                <div key={group.id} data-merge-group={group.id} className="rounded-lg border border-border">
                  {/* Column header */}
                  <div className="flex items-center gap-4 px-4 py-2 rounded-t-lg bg-muted/60 text-xs font-medium text-muted-foreground">
                    <div className={colWidths.acc}>Acc No.</div>
                    <div className={colWidths.desc}>Description</div>
                    <div className={colWidths.num}>Original</div>
                    <div className={colWidths.num}>ADJ</div>
                    <div className={colWidths.num}>Final</div>
                    <div className={colWidths.num}>PY1</div>
                    <div className={colWidths.num}>PY2</div>
                    <div className={`${colWidths.actions} text-right pr-1`}>Actions</div>
                  </div>

                  {/* Rows — each undecided row carries its own inline action toolbar,
                      revealed on hover/focus so it doesn't compete with the data at
                      rest. A decided row swaps it for a status label and Undo. */}
                  {shownRows.map((row, i) => {
                    const rowIndex = i as 0 | 1;
                    // Ignore greys both rows, Delete only the one that was removed.
                    const greyed =
                      decision?.action === "ignore" || (decision?.action === "delete" && decision.rowIndex === rowIndex);
                    return (
                      <div
                        key={i}
                        className={`group/row flex items-center gap-4 px-4 py-3 transition-colors ${
                          i < shownRows.length - 1 ? "border-b border-border/60" : "rounded-b-lg"
                        } ${rowTint(rowIndex)} ${
                          // Dim the data cells only (the last cell holds the label + Undo, which stay
                          // at full strength). opacity-60 is the greyed convention used elsewhere.
                          greyed ? "[&>div:not(:last-child)]:!text-muted-foreground [&>div:not(:last-child)]:opacity-60" : ""
                        }`}
                      >
                        <div className={`${colWidths.acc} font-semibold text-foreground`}>{row.accNo}</div>
                        <div className={`${colWidths.desc} flex items-center gap-2 text-link truncate`}>
                          <span className="truncate">{row.description}</span>
                          {row.source === "xero" && <XeroSourceBadge />}
                        </div>
                        <div className={`${colWidths.num} ${originalsConflict ? "font-semibold text-amber-700" : "text-foreground"}`}>
                          {fmt(row.original)}
                        </div>
                        <div className={`${colWidths.num} ${row.adj !== 0 ? "font-semibold text-amber-700" : "text-foreground"}`}>
                          {fmt(row.adj)}
                        </div>
                        <div className={`${colWidths.num} text-foreground`}>{fmt(row.final)}</div>
                        <div className={`${colWidths.num} text-foreground`}>{fmt(row.py1)}</div>
                        <div className={`${colWidths.num} text-foreground`}>{fmt(row.py2)}</div>

                        {!decision ? (
                          <div
                            className={`${colWidths.actions} shrink-0 flex items-center justify-end gap-1.5 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity`}
                          >
                            {rowIndex === 0 ? (
                              <MergeActionButton
                                tone="success"
                                icon={<CornerDownLeft className="h-4 w-4" />}
                                label="Merge Down"
                                disabled={disableDown || mergeBlocked}
                                describedBy={mergeBlocked ? MERGE_NOTE_ID : undefined}
                                onClick={(viaKeyboard) => decide(group.id, "down", undefined, viaKeyboard)}
                              />
                            ) : (
                              <MergeActionButton
                                tone="success"
                                icon={<MergeUpIcon className="h-4 w-4" />}
                                label="Merge Up"
                                disabled={mergeBlocked}
                                describedBy={mergeBlocked ? MERGE_NOTE_ID : undefined}
                                onClick={(viaKeyboard) => decide(group.id, "up", undefined, viaKeyboard)}
                              />
                            )}
                            <MergeActionButton
                              tone="destructive"
                              icon={<Trash2 className="h-4 w-4" />}
                              label="Delete"
                              onClick={(viaKeyboard) => decide(group.id, "delete", rowIndex, viaKeyboard)}
                            />
                            <MergeActionButton
                              tone="warning"
                              icon={<EyeOff className="h-4 w-4" />}
                              label="Ignore"
                              onClick={(viaKeyboard) => decide(group.id, "ignore", undefined, viaKeyboard)}
                            />
                          </div>
                        ) : (
                          // Decided: only a merged result row or a greyed row has Undo. The
                          // row that survives a Delete shows no actions at all.
                          <div className={`${colWidths.actions} shrink-0 flex items-center justify-end gap-2`}>
                            {(mergedAction || greyed) && (
                              <>
                                {greyed && (
                                  <span className="text-xs font-semibold text-foreground">
                                    {decision.action === "ignore" ? "Ignored" : "Deleted"}
                                  </span>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 gap-1.5"
                                  onClick={(e) => handleUndo(group.id, e.detail === 0)}
                                >
                                  <Undo2 className="h-3.5 w-3.5" />
                                  Undo
                                </Button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
        </DialogContent>
      </Dialog>

      {/* Minimized: a small bar docked to the bottom edge (like the Ask Luka panel
          when minimized). Clicking it restores the dialog with its decisions. */}
      {minimized && !open && (
        <button
          ref={restoreBarRef}
          type="button"
          onClick={handleRestore}
          aria-label={`Restore Resolve duplicate accounts, ${unresolvedCount} unresolved`}
          className="fixed bottom-0 right-6 z-50 flex h-11 items-center gap-3 rounded-t-lg bg-primary px-4 text-sm text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="font-semibold">Resolve duplicate accounts</span>
          <span className="text-primary-foreground/80">· {unresolvedCount} unresolved</span>
          <Maximize2 className="h-4 w-4" />
        </button>
      )}

      <AlertDialog open={warningOpen} onOpenChange={setWarningOpen}>
        <AlertDialogContent className="max-w-[400px] rounded-xl">
          <AlertDialogHeader className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
              <MergeConflictIcon className="w-6 h-6 text-destructive" />
            </div>
            <AlertDialogTitle className="text-base font-semibold">Merge Warning</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground leading-relaxed">
              This action cannot be performed as there are adjusting entries in the row which will be deleted.
              <br />
              <br />
              Please remove the adjusting entry and then perform the merge action
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="w-full" onClick={() => setWarningOpen(false)}>
              Ok
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent className="max-w-[400px] rounded-xl">
          <AlertDialogHeader className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <AlertDialogTitle className="text-base font-semibold">
              Discard {decidedCount} unsaved change{decidedCount === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground leading-relaxed">
              You've made decisions on {decidedCount} duplicate{decidedCount === 1 ? "" : "s"} that haven't been
              saved. Closing now will discard {decidedCount === 1 ? "it" : "them"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCancelConfirmOpen(false)}>Keep editing</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={handleConfirmDiscard}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
