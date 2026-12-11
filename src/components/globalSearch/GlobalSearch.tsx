import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Briefcase, Building2, ExternalLink, FileText, LayoutTemplate, MessageSquare, Plus, Search, Table2, User, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  FAST_KINDS, KIND_LABEL, KIND_TAG, buildSearchIndex, highlightParts, openResult, runSearch,
  type SearchKind, type SearchResult,
} from "@/lib/globalSearch";

/** Documents and engagement content "keep rolling" in a moment after the fast results (Shilpi, Nov 27). */
const ROLLING_DELAY_MS = 900;

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((p, i) =>
        p.hit ? <mark key={i} className="bg-[#D6E6FF] text-inherit rounded-[2px] px-[1px]">{p.text}</mark> : <span key={i}>{p.text}</span>,
      )}
    </>
  );
}

function KindTag({ kind }: { kind: SearchKind }) {
  return (
    <span className="text-[11px] font-bold text-primary bg-muted rounded-md py-1 w-10 text-center flex-shrink-0">{KIND_TAG[kind]}</span>
  );
}

/** Searches the index; content results arrive after a short delay, as the real document search would. */
function useRollingSearch(query: string) {
  const index = useMemo(() => buildSearchIndex(), []);
  const [rolledFor, setRolledFor] = useState("");
  const q = query.trim();
  useEffect(() => {
    if (!q) return;
    const t = setTimeout(() => setRolledFor(q), ROLLING_DELAY_MS);
    return () => clearTimeout(t);
  }, [q]);
  const all = useMemo(() => runSearch(index, q), [index, q]);
  const rolling = !!q && rolledFor !== q;
  const results = rolling ? all.filter(r => FAST_KINDS.includes(r.kind)) : all;
  return { results, rolling, total: all.length };
}

type TabId = "all" | "clients" | "engagements" | "documents" | "inside" | "templates" | "team";
const TABS: { id: TabId; label: string; kinds: SearchKind[] }[] = [
  { id: "all", label: "All", kinds: ["client", "engagement", "document", "tb", "comment", "issue", "template", "team"] },
  { id: "clients", label: "Clients", kinds: ["client"] },
  { id: "engagements", label: "Engagements", kinds: ["engagement"] },
  { id: "documents", label: "Documents", kinds: ["document"] },
  { id: "inside", label: "Inside engagements", kinds: ["tb", "comment", "issue"] },
  { id: "templates", label: "Templates", kinds: ["template"] },
  { id: "team", label: "Team", kinds: ["team"] },
];

const KIND_ICON: Record<SearchKind, typeof Search> = {
  client: Building2, engagement: Briefcase, document: FileText, tb: Table2, comment: MessageSquare, issue: AlertCircle, template: LayoutTemplate, team: User,
};

const RECENT_KEY = "global-search-recent";
function readRecent(): SearchResult[] {
  try { const s = localStorage.getItem(RECENT_KEY); return s ? JSON.parse(s) : []; } catch { return []; }
}
function pushRecent(r: SearchResult) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([r, ...readRecent().filter(x => x.id !== r.id)].slice(0, 6))); } catch { /* ignore */ }
}

const ACTIONS: { id: string; label: string; href: string; icon: typeof Search }[] = [
  { id: "new-client", label: "Add client", href: "/clients/add-new", icon: Plus },
  { id: "new-engagement", label: "Create engagement", href: "/engagements/create-new", icon: Plus },
];

type Row = { key: string; kind: "result" | "action"; result?: SearchResult; action?: (typeof ACTIONS)[number] };

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded border border-border bg-muted/60 text-[11px] font-medium text-muted-foreground">{children}</kbd>;
}

/**
 * Global search in the header: a search icon after the Luka button opens a search window in the middle of the screen (like the search in the
 * Claude app): a search field, type tabs, Recents and Actions before typing, results grouped by type as you type. Every result opens in a new tab;
 * "See all results" opens the full results panel.
 */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<TabId>("all");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const { results, rolling, total } = useRollingSearch(query);
  const [recent, setRecent] = useState<SearchResult[]>([]);

  useEffect(() => {
    if (!open) return;
    setRecent(readRecent());
    setActive(0);
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => { setActive(0); }, [query, tab]);

  const close = () => { setOpen(false); setQuery(""); setTab("all"); };
  const tabKinds = TABS.find(t => t.id === tab)!.kinds;
  const q = query.trim();

  // The rows in the order shown, for arrow keys.
  const sections: { label: string; rows: Row[] }[] = [];
  if (!q) {
    const rec = recent.filter(r => tabKinds.includes(r.kind));
    if (rec.length) sections.push({ label: "Recents", rows: rec.map(r => ({ key: `rec-${r.id}`, kind: "result", result: r })) });
    if (tab === "all") sections.push({ label: "Actions", rows: ACTIONS.map(a => ({ key: a.id, kind: "action", action: a })) });
  } else {
    for (const k of tabKinds) {
      const items = results.filter(r => r.kind === k).slice(0, tab === "all" ? 3 : 20);
      if (items.length) sections.push({ label: KIND_LABEL[k], rows: items.map(r => ({ key: r.id, kind: "result", result: r })) });
    }
  }
  const rows = sections.flatMap(s => s.rows);

  const openRow = (row?: Row) => {
    if (!row) return;
    if (row.result) { pushRecent(row.result); openResult(row.result); }
    if (row.action) window.open(row.action.href, "_blank", "noopener");
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => Math.min(rows.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && (!query || (e.target as HTMLInputElement).selectionStart === (e.key === "ArrowRight" ? query.length : 0))) {
      e.preventDefault();
      const i = TABS.findIndex(t => t.id === tab);
      setTab(TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length].id);
    }
    else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && q) { e.preventDefault(); setOpen(false); setPanelOpen(true); }
    else if (e.key === "Enter") { e.preventDefault(); openRow(rows[active]); }
  };

  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-row="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  let rowIndex = -1;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Search"
            onClick={() => setOpen(true)}
            className="flex items-center justify-center w-9 h-9 rounded-xl text-white hover:bg-white/10 transition-colors"
          >
            <Search className="h-5 w-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>Search</TooltipContent>
      </Tooltip>

      {createPortal(
        <AnimatePresence>
          {open && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                className="fixed inset-0 bg-black/50" style={{ zIndex: 55 }} onClick={close}
              />
              <div className="fixed inset-0 flex items-start justify-center pt-[16vh] px-4 pointer-events-none" style={{ zIndex: 56 }}>
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Search"
                  initial={{ opacity: 0, scale: 0.96, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: -6 }}
                  transition={{ type: "spring", damping: 30, stiffness: 380, mass: 0.7 }}
                  onKeyDown={onKey}
                  className="pointer-events-auto w-full max-w-[680px] rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl flex flex-col overflow-hidden"
                >
                  <div className="flex items-center gap-3 px-6 pt-5 pb-3">
                    <input
                      ref={inputRef}
                      aria-label="Search clients, engagements, documents and more"
                      placeholder="Search"
                      value={query}
                      onChange={e => setQuery(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent outline-none text-[17px] placeholder:text-muted-foreground"
                    />
                    <button type="button" aria-label="Close search" onClick={close} className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted">
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div role="tablist" aria-label="Type" className="flex gap-1 px-5 pb-3 border-b border-border overflow-x-auto">
                    {TABS.map(t => (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={tab === t.id}
                        onClick={() => { setTab(t.id); inputRef.current?.focus(); }}
                        className={cn(
                          "h-8 px-3 rounded-lg text-sm whitespace-nowrap transition-colors",
                          tab === t.id ? "bg-muted text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div ref={listRef} role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto px-3 py-3">
                    {q && !rolling && rows.length === 0 && (
                      <p className="px-3 py-8 text-sm text-muted-foreground text-center">No results. Not every page can be searched yet.</p>
                    )}
                    {!q && rows.length === 0 && (
                      <p className="px-3 py-8 text-sm text-muted-foreground text-center">Search clients, engagements, documents, comments, trial balance lines, templates and team.</p>
                    )}
                    {sections.map(s => (
                      <div key={s.label} className="mb-2">
                        <p className="px-3 pt-1 pb-1.5 text-[13px] text-muted-foreground">{s.label}</p>
                        {s.rows.map(row => {
                          rowIndex += 1;
                          const i = rowIndex;
                          const Icon = row.result ? KIND_ICON[row.result.kind] : row.action!.icon;
                          const r = row.result;
                          return (
                            <button
                              key={row.key}
                              type="button"
                              role="option"
                              data-row={i}
                              aria-selected={active === i}
                              onMouseMove={() => setActive(i)}
                              onClick={() => openRow(row)}
                              className={cn("w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left", active === i && "bg-muted")}
                            >
                              <Icon className="h-[18px] w-[18px] text-muted-foreground flex-shrink-0" />
                              <span className="flex-1 min-w-0 truncate text-[15px]">
                                {r ? <Highlight text={r.title} query={q} /> : row.action!.label}
                                {r && (
                                  <span className="text-muted-foreground">
                                    {" · "}{r.engagementId && r.kind !== "engagement" ? `${r.client} · ${r.engagementId} · ` : ""}{r.where}
                                  </span>
                                )}
                              </span>
                              {active === i && r && <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" aria-label="Opens in a new tab" />}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                    {q && rolling && (
                      <p role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                        <span className="h-3.5 w-3.5 rounded-full border-2 border-muted border-t-primary animate-spin" />
                        Still searching documents and engagement content…
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-5 px-6 py-3 border-t border-border text-[13px] text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1.5">Close <Kbd>Esc</Kbd></span>
                    <span className="flex items-center gap-1.5">Change type <Kbd>←</Kbd><Kbd>→</Kbd></span>
                    <span className="flex items-center gap-1.5">Open in new tab <Kbd>↵</Kbd></span>
                    {q && (
                      <button type="button" onClick={() => { setOpen(false); setPanelOpen(true); }} className="ml-auto flex items-center gap-1.5 hover:text-foreground">
                        See all {total} results <Kbd>⌘</Kbd><Kbd>↵</Kbd>
                      </button>
                    )}
                  </div>
                </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {createPortal(
        <SearchResultsPanel open={panelOpen} onClose={() => { setPanelOpen(false); setQuery(""); setTab("all"); }} query={query} onQueryChange={setQuery} />,
        document.body,
      )}
    </>
  );
}

const PANEL_KINDS: SearchKind[] = ["client", "engagement", "document", "comment", "issue", "tb", "template", "team"];

/** All results, in a panel that slides in from the right over the page (same size and motion as the Luka panel). */
function SearchResultsPanel({ open, onClose, query, onQueryChange }: { open: boolean; onClose: () => void; query: string; onQueryChange: (q: string) => void }) {
  const { results, rolling, total } = useRollingSearch(query);
  const [off, setOff] = useState<SearchKind[]>([]);
  const [client, setClient] = useState("all");
  const [yearEnd, setYearEnd] = useState("all");
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open, onClose]);

  const clients = Array.from(new Set(results.map(r => r.client).filter(Boolean))) as string[];
  const years = Array.from(new Set(results.map(r => r.yearEnd?.slice(-4)).filter(Boolean))) as string[];
  const shown = results.filter(r =>
    !off.includes(r.kind) &&
    (client === "all" || r.client === client) &&
    (yearEnd === "all" || r.yearEnd?.endsWith(yearEnd)),
  );

  // Grouped by engagement (engagement ID first, then what was found in it); results outside engagements go in their own groups.
  const groups: { key: string; title: string; sub?: string; status?: string; items: SearchResult[] }[] = [];
  const byKey = new Map<string, (typeof groups)[number]>();
  for (const r of shown) {
    const key = r.engagementId ?? `kind-${r.kind}`;
    let g = byKey.get(key);
    if (!g) {
      g = r.engagementId
        ? { key, title: r.client ?? "", sub: r.engagementId, status: r.status, items: [] }
        : { key, title: KIND_LABEL[r.kind], items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.items.push(r);
  }
  const counts = (k: SearchKind) => results.filter(r => r.kind === k).length;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50" style={{ zIndex: 45 }} onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-label="Search results"
            initial={{ x: "100%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.6 }}
            transition={{ type: "spring", damping: 32, stiffness: 280, mass: 0.85 }}
            className="fixed top-0 right-0 z-50 h-full w-[909px] rounded-l-2xl overflow-hidden bg-background text-foreground shadow-2xl flex flex-col"
            style={{ maxWidth: "98vw" }}
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
              <span className="text-lg font-semibold flex-shrink-0">Search</span>
              <label className="flex-1 flex items-center gap-2 h-10 rounded-lg border border-input px-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  aria-label="Search everything"
                  value={query}
                  onChange={e => onQueryChange(e.target.value)}
                  placeholder="Search clients, engagements, documents…"
                  className="flex-1 min-w-0 bg-transparent outline-none text-[15px]"
                />
              </label>
              <button type="button" aria-label="Close search results" onClick={onClose} className="h-10 w-10 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 flex">
              <aside aria-label="Filters" className="w-[210px] flex-shrink-0 border-r border-border px-4 py-4 flex flex-col gap-5 overflow-y-auto text-sm">
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Type</p>
                  {PANEL_KINDS.map(k => (
                    <label key={k} className="flex items-center gap-2 min-h-7 cursor-pointer">
                      <Checkbox checked={!off.includes(k)} onCheckedChange={v => setOff(o => (v ? o.filter(x => x !== k) : [...o, k]))} />
                      <span className="flex-1">{KIND_LABEL[k]}</span>
                      <span className="text-muted-foreground">{counts(k)}</span>
                    </label>
                  ))}
                </div>
                <div className="flex flex-col gap-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Client</p>
                  <Select value={client} onValueChange={setClient}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent className="z-[60]">
                      <SelectItem value="all">All clients</SelectItem>
                      {clients.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Year end</p>
                  <Select value={yearEnd} onValueChange={setYearEnd}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent className="z-[60]">
                      <SelectItem value="all">Any</SelectItem>
                      {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </aside>

              <div className="flex-1 min-w-0 overflow-y-auto px-5 py-4 flex flex-col gap-3.5">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <p className="text-base font-semibold">{query.trim() ? `${total} result${total === 1 ? "" : "s"} for “${query.trim()}”` : "Type to search"}</p>
                  <p className="text-xs text-muted-foreground">Only clients and engagements you can access · results open in a new tab</p>
                </div>
                {query.trim() && !rolling && shown.length === 0 && (
                  <p className="text-sm text-muted-foreground py-10 text-center">No results. Not every page can be searched yet.</p>
                )}
                {groups.map(g => (
                  <section key={g.key} className="border border-border rounded-xl overflow-hidden">
                    <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-muted/40 border-b border-border flex-wrap">
                      <span className="text-sm font-semibold">{g.title}</span>
                      {g.sub && <span className="text-sm font-medium text-primary">{g.sub}</span>}
                      {g.status && <span className="text-[11px] font-semibold bg-primary/10 text-primary rounded-full px-2 py-0.5">{g.status}</span>}
                      <span className="ml-auto text-xs text-muted-foreground">{g.items.length} match{g.items.length === 1 ? "" : "es"}</span>
                    </div>
                    {g.items.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => openResult(r)}
                        title="Opens in a new tab"
                        className="w-full flex items-start gap-3 px-3.5 py-2.5 text-left border-b border-border/60 last:border-b-0 hover:bg-muted/40"
                      >
                        <KindTag kind={r.kind} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs text-muted-foreground">{r.where}</span>
                          <span className="block text-sm"><Highlight text={r.title} query={query} /></span>
                        </span>
                        <ExternalLink className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-label="Opens in a new tab" />
                      </button>
                    ))}
                  </section>
                ))}
                {rolling && (
                  <p role="status" className={cn("flex items-center gap-2 text-sm text-muted-foreground")}>
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-muted border-t-primary animate-spin" />
                    Searching documents and engagement content — results will keep appearing
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
