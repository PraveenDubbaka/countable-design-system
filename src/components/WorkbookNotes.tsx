import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Minimize2, RefreshCw, Search, Trash2, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PegPactLicenseMessage } from "@/components/PegPactLicenseMessage";
import { usePegPactSubscribed } from "@/lib/pegPact";
import { GLOBAL_NOTE_TEMPLATES, MY_NOTE_TEMPLATES, type NoteTemplate } from "@/lib/globalNotes";
import { readJsonFromLocalStorage } from "@/lib/safeJson";
import { cn } from "@/lib/utils";

// Workbook › Notes to Financial Information (prod: platform.countable.co/trial-balance-working-sheet/<id>/fs-notes).
// Add notes › From My Templates / From Global Templates / Create new category. Global Templates need a PEG/PACT licence;
// without one the Global tab of the Add notes panel shows the licence message.
interface WorkbookNote {
  id: string;
  name: string;
  body: string;
}

const DEFAULT_NOTES: WorkbookNote[] = [
  { id: "wn-ppe", name: "Property, Plant & Equipment", body: "Property, plant and equipment are recorded at cost less accumulated amortization." },
  { id: "wn-basis", name: "Basis of accounting – Note 4", body: "The financial information is prepared using the basis of accounting agreed with management." },
];

interface WorkbookNotesProps {
  engagementId: string;
  clientName: React.ReactNode;
  yearEndLabel: string;
  sidebarToggle?: React.ReactNode;
}

export function WorkbookNotes({ engagementId, clientName, yearEndLabel, sidebarToggle }: WorkbookNotesProps) {
  const storageKey = `workbook-notes-${engagementId}`;
  const [notes, setNotes] = useState<WorkbookNote[]>(() => readJsonFromLocalStorage<WorkbookNote[]>(storageKey, DEFAULT_NOTES));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [panelTab, setPanelTab] = useState<"my" | "global" | null>(null);
  const [panelPicked, setPanelPicked] = useState<Set<string>>(new Set());
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const pegPactSubscribed = usePegPactSubscribed();

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(notes)); } catch { /* storage full or blocked */ }
  }, [notes, storageKey]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? notes.filter(n => n.name.toLowerCase().includes(q)) : notes;
  }, [notes, search]);

  const allSelected = visible.length > 0 && visible.every(n => selected.has(n.id));
  const toggle = (set: Set<string>, id: string) => { const next = new Set(set); next.has(id) ? next.delete(id) : next.add(id); return next; };

  const openPanel = (tab: "my" | "global") => { setPanelPicked(new Set()); setPanelTab(tab); };
  const closePanel = () => setPanelTab(null);

  const addFromTemplates = () => {
    const source: NoteTemplate[] = panelTab === "global" ? GLOBAL_NOTE_TEMPLATES : MY_NOTE_TEMPLATES;
    const added = source.filter(t => panelPicked.has(t.id)).map(t => ({ id: `${t.id}-${Date.now()}`, name: t.name, body: t.body }));
    setNotes(prev => [...prev, ...added]);
    closePanel();
  };

  const deleteSelected = () => {
    setNotes(prev => prev.filter(n => !selected.has(n.id)));
    setSelected(new Set());
  };

  const panelTemplates = panelTab === "global" ? GLOBAL_NOTE_TEMPLATES : MY_NOTE_TEMPLATES;
  const panelBlocked = panelTab === "global" && !pegPactSubscribed;

  return (
    <div className="relative h-full flex flex-col">
      <div className="px-8 pt-6 pb-4 border-b border-border">
        <div className="flex items-center gap-2">
          {sidebarToggle}
          <button className="h-9 w-9 rounded-md flex items-center justify-center border border-border bg-card hover:bg-muted text-foreground" aria-label="Minimize">
            <Minimize2 className="h-4 w-4" />
          </button>
          <button className="h-9 w-9 rounded-md flex items-center justify-center border border-border bg-card hover:bg-muted text-foreground" aria-label="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
        <div className="text-center -mt-6">
          <div className="text-2xl font-bold text-foreground">{clientName}</div>
          <h1 className="text-2xl font-bold text-foreground">Notes to Financial Information</h1>
          <p className="text-sm text-foreground mt-1">For the year ended {yearEndLabel}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 px-6 py-3">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <Checkbox
              checked={allSelected}
              onCheckedChange={v => setSelected(v ? new Set(visible.map(n => n.id)) : new Set())}
            />
            Select all
          </label>
          <Button variant="outline" size="sm" disabled={selected.size === 0} onClick={deleteSelected} className="gap-1.5 text-destructive hover:text-destructive">
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-9" />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="gap-1.5 h-9">Add notes <ChevronDown className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => openPanel("my")}>From My Templates</DropdownMenuItem>
              <DropdownMenuItem onClick={() => openPanel("global")}>From Global Templates</DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setCategoryName(""); setCategoryOpen(true); }}>Create new category</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Notes list */}
      <div className="flex-1 min-h-0 overflow-auto px-6 pb-6">
        <div className="rounded-lg border border-border min-h-full">
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-10">No notes added yet. Use Add notes to add one.</p>
          ) : visible.map((n, i) => (
            <div key={n.id} className="border-b border-border last:border-b-0">
              <div className="flex items-center gap-3 px-4 py-2.5">
                <Checkbox checked={selected.has(n.id)} onCheckedChange={() => setSelected(s => toggle(s, n.id))} />
                <button className="flex items-center gap-2 flex-1 min-w-0 text-left" onClick={() => setExpanded(s => toggle(s, n.id))}>
                  {expanded.has(n.id) ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                  <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-sm text-foreground truncate">{i + 1}.{n.name}</span>
                </button>
              </div>
              {expanded.has(n.id) && (
                <p className="px-14 pb-3 text-sm text-muted-foreground">{n.body || "No content yet."}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add notes panel */}
      {panelTab && (
        <>
          <div className="absolute inset-0 bg-black/20 z-10" onClick={closePanel} />
          <aside className="absolute right-0 top-0 bottom-0 w-[350px] bg-card border-l border-border shadow-xl z-20 flex flex-col animate-in slide-in-from-right-5 duration-200">
            <div className="flex items-center justify-between px-5 py-3">
              <h3 className="font-semibold text-base text-foreground">Add notes</h3>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={closePanel} aria-label="Close"><X className="h-4 w-4" /></Button>
            </div>
            <div className="flex border-b border-border">
              {(["my", "global"] as const).map(t => (
                <button
                  key={t}
                  onClick={() => { setPanelTab(t); setPanelPicked(new Set()); }}
                  className={cn("flex-1 py-2.5 text-sm font-medium text-center border-b-2 -mb-px transition-colors",
                    panelTab === t ? "text-primary border-primary" : "text-muted-foreground border-transparent hover:text-foreground")}
                >
                  {t === "my" ? "My Templates" : "Global Templates"}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto">
              {panelBlocked ? (
                <PegPactLicenseMessage size="panel" className="h-full" openSettingsInNewWindow />
              ) : (
                <div className="p-2">
                  {panelTemplates.map(t => (
                    <label key={t.id} className="flex items-center gap-2 px-2 py-2 rounded-md hover:bg-muted text-sm cursor-pointer">
                      <Checkbox checked={panelPicked.has(t.id)} onCheckedChange={() => setPanelPicked(s => toggle(s, t.id))} />
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="truncate">{t.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            {!panelBlocked && (
              <div className="flex gap-3 p-4 border-t border-border">
                <Button variant="outline" className="flex-1" onClick={closePanel}>Cancel</Button>
                <Button className="flex-1" disabled={panelPicked.size === 0} onClick={addFromTemplates}>Add notes</Button>
              </div>
            )}
          </aside>
        </>
      )}

      {/* Create new category */}
      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader><DialogTitle>Create new category</DialogTitle></DialogHeader>
          <Input autoFocus placeholder="Category name" value={categoryName} onChange={e => setCategoryName(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCategoryOpen(false)}>Cancel</Button>
            <Button
              disabled={!categoryName.trim()}
              onClick={() => { setNotes(prev => [...prev, { id: `wn-${Date.now()}`, name: categoryName.trim(), body: "" }]); setCategoryOpen(false); }}
            >Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
