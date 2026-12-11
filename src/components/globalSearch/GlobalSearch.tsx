import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, Search, X } from "lucide-react";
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
const QUICK_PER_GROUP = 2;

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

const QUICK_GROUPS: { label: string; kinds: SearchKind[] }[] = [
  { label: "Clients & engagements", kinds: ["client", "engagement"] },
  { label: "Documents", kinds: ["document"] },
  { label: "Inside engagements", kinds: ["tb", "comment", "issue"] },
  { label: "Templates & team", kinds: ["template", "team"] },
];

/**
 * Global search in the header: a search icon after the Luka button. Clicking it slides open the search bar with quick results under it;
 * "See all results" opens the full results in a panel that slides in from the right like the Luka panel. Every result opens in a new tab.
 */
export function GlobalSearch() {
  const [barOpen, setBarOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const { results, rolling, total } = useRollingSearch(query);

  useEffect(() => { if (barOpen) setTimeout(() => inputRef.current?.focus(), 180); }, [barOpen]);

  // Clicking outside the bar closes it while nothing is typed; with a query it only hides the quick results.
  const [quickOpen, setQuickOpen] = useState(false);
  useEffect(() => {
    if (!barOpen) return;
    const down = (e: MouseEvent) => {
      if (boxRef.current?.contains(e.target as Node)) return;
      setQuickOpen(false);
      if (!query.trim()) setBarOpen(false);
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [barOpen, query]);

  const close = () => { setBarOpen(false); setQuickOpen(false); setQuery(""); };
  const showQuick = barOpen && quickOpen && !!query.trim() && !panelOpen;

  return (
    <div ref={boxRef} className="relative flex items-center">
      <AnimatePresence initial={false} mode="wait">
        {!barOpen ? (
          <motion.div key="icon" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="Search"
                  onClick={() => setBarOpen(true)}
                  className="flex items-center justify-center w-9 h-9 rounded-xl text-white hover:bg-white/10 transition-colors"
                >
                  <Search className="h-5 w-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Search</TooltipContent>
            </Tooltip>
          </motion.div>
        ) : (
          <motion.label
            key="bar"
            initial={{ width: 36, opacity: 0.6 }}
            animate={{ width: 360, opacity: 1 }}
            exit={{ width: 36, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="flex items-center gap-2 h-9 rounded-xl bg-white text-foreground px-2.5 overflow-hidden ring-2 ring-[#7FA6E3]"
          >
            <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <input
              ref={inputRef}
              aria-label="Search clients, engagements, documents and more"
              placeholder="Search clients, engagements, documents…"
              value={query}
              onChange={e => { setQuery(e.target.value); setQuickOpen(true); }}
              onFocus={() => setQuickOpen(true)}
              onKeyDown={e => {
                if (e.key === "Escape") close();
                if (e.key === "Enter" && query.trim()) { setPanelOpen(true); setQuickOpen(false); }
              }}
              className="flex-1 min-w-0 bg-transparent outline-none text-sm text-[#1f2937] placeholder:text-gray-500"
            />
            <button type="button" aria-label="Close search" onClick={close} className="h-6 w-6 flex items-center justify-center rounded text-gray-500 hover:bg-gray-100 flex-shrink-0">
              <X className="h-4 w-4" />
            </button>
          </motion.label>
        )}
      </AnimatePresence>

      {showQuick && (
        <div role="listbox" aria-label="Quick results" className="absolute right-0 top-11 w-[580px] max-w-[90vw] z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border text-[13px]">
            <strong>Results for “{query.trim()}”</strong>
            <span className="text-muted-foreground">Opens in a new tab</span>
          </div>
          <div className="max-h-[420px] overflow-y-auto py-1">
            {results.length === 0 && !rolling && (
              <p className="px-4 py-6 text-sm text-muted-foreground text-center">No results. Not every page can be searched yet.</p>
            )}
            {QUICK_GROUPS.map(g => {
              const items = results.filter(r => g.kinds.includes(r.kind)).slice(0, QUICK_PER_GROUP);
              if (!items.length) return null;
              return (
                <div key={g.label} className="px-2 py-1">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                  {items.map(r => (
                    <button
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => openResult(r)}
                      className="w-full flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-muted/60"
                    >
                      <KindTag kind={r.kind} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm truncate"><Highlight text={r.title} query={query} /></span>
                        <span className="block text-xs text-muted-foreground truncate">
                          {r.engagementId && r.kind !== "engagement" ? `${r.client} · ${r.engagementId} · ` : ""}{r.where}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-border text-[13px] text-muted-foreground">
            <span className="flex items-center gap-2">
              {rolling ? (<><span className="h-3 w-3 rounded-full border-2 border-muted border-t-primary animate-spin" /> Still searching documents…</>) : `${total} result${total === 1 ? "" : "s"}`}
            </span>
            <button type="button" onClick={() => { setPanelOpen(true); setQuickOpen(false); }} className="font-semibold text-primary hover:underline">
              See all results →
            </button>
          </div>
        </div>
      )}

      {createPortal(
        <SearchResultsPanel open={panelOpen} onClose={() => setPanelOpen(false)} query={query} onQueryChange={setQuery} />,
        document.body,
      )}
    </div>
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
