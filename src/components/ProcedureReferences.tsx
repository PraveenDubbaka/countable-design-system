import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronDown, FileSpreadsheet, FileText, Info, Trash2, X } from 'lucide-react';

/**
 * Procedures > Actions > Add Reference (matches prod) and the Ref-column attachments.
 * References point at a document id, so replacing a document (same id, same number) keeps every reference.
 */

export interface RefDocument { id: string; name: string; path: string; nodeId: string }
export type RowRefs = Record<string, string[]>; // `${procedureId}:${rowId}` -> left-section document ids
export interface RefRowMeta { accNo: string; description: string }

type NodeDocs = Record<string, { id: string; name: string; type?: 'note' }[]>;

const read = <T,>(key: string, fallback: T): T => {
 try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };

/** Storage keys shared with the left panel (Sidebar) so Replace there keeps the lead sheet references. */
export const refKeys = (engagementId: string | undefined) => ({
 nodeDocs: `engagement-node-docs-${engagementId}`,
 refs: `engagement-proc-refs-${engagementId}`,
 rows: `engagement-proc-ref-rows-${engagementId}`,
});

/** Rows (Acc No. + description) that reference a left-section document, for the Replace modal. */
export function referencesForDoc(engagementId: string | undefined, docId: string): RefRowMeta[] {
 const k = refKeys(engagementId);
 const refs = read<RowRefs>(k.refs, {});
 const rows = read<Record<string, RefRowMeta>>(k.rows, {});
 return Object.entries(refs).filter(([, ids]) => ids.includes(docId)).map(([key]) => rows[key]).filter((r): r is RefRowMeta => !!r);
}

/**
 * Left-section documents (from the left panel) and lead sheet row references.
 * References point at the document id, so a replaced document (same id and number) keeps every reference.
 */
export function useProcedureRefs(engagementId: string | undefined, currentNodeId?: string, currentPath?: string) {
 const k = refKeys(engagementId);
 const toDocs = (nd: NodeDocs): RefDocument[] => Object.entries(nd).flatMap(([nodeId, list]) => (list ?? [])
 .filter(d => d.type !== 'note')
 .map(d => ({ id: d.id, name: d.name, nodeId, path: nodeId === currentNodeId && currentPath ? currentPath : 'Left section documents' })));
 const [docs, setDocs] = useState<RefDocument[]>(() => toDocs(read<NodeDocs>(k.nodeDocs, {})));
 const [refs, setRefs] = useState<RowRefs>(() => read(k.refs, {}));

 useEffect(() => {
 const load = () => { setDocs(toDocs(read<NodeDocs>(k.nodeDocs, {}))); setRefs(read(k.refs, {})); };
 load();
 window.addEventListener('node-docs-updated', load);
 return () => window.removeEventListener('node-docs-updated', load);
 }, [k.nodeDocs, k.refs, currentNodeId, currentPath]); // eslint-disable-line react-hooks/exhaustive-deps

 const saveRefs = (next: RowRefs) => { setRefs(next); write(k.refs, next); };

 return {
 docs,
 refsFor: (rowKey: string) => (refs[rowKey] ?? []).map(id => docs.find(d => d.id === id)).filter((d): d is RefDocument => !!d),
 setRowRefs: (rowKey: string, ids: string[], meta: RefRowMeta) => {
 saveRefs({ ...refs, [rowKey]: ids });
 write(k.rows, { ...read<Record<string, RefRowMeta>>(k.rows, {}), [rowKey]: meta });
 },
 removeRef: (rowKey: string, docId: string) => saveRefs({ ...refs, [rowKey]: (refs[rowKey] ?? []).filter(id => id !== docId) }),
 };
}

/** "AI -2-Bank Statements to TB_1.xlsx" -> "AI -2" */
export const docCode = (name: string) => name.match(/^(.+?-\d+)-/)?.[1] ?? name;

export function fileIcon(name: string) {
 const ext = name.split('.').pop()?.toLowerCase() ?? '';
 if (['xlsx', 'xls', 'csv'].includes(ext)) return <FileSpreadsheet className="h-4 w-4 flex-shrink-0 text-green-600" />;
 if (ext === 'pdf') return <FileText className="h-4 w-4 flex-shrink-0 text-red-600" />;
 return <FileText className="h-4 w-4 flex-shrink-0 text-muted-foreground" />;
}

/* ---------- Ref column: code link(s) -> popover with the attachment and remove (as prod) ---------- */
export function RefCell({ docs, onRemove }: {
 docs: RefDocument[];
 onRemove: (docId: string) => void;
}) {
 if (docs.length === 0) return <span className="text-muted-foreground">-</span>;
 return (
 <Popover>
 <PopoverTrigger asChild>
 <button className="text-primary font-medium underline underline-offset-2 truncate max-w-full">
 {docs.map(d => docCode(d.name)).join(', ')}
 </button>
 </PopoverTrigger>
 <PopoverContent align="start" className="w-[300px] p-1.5 rounded-xl">
 {docs.map(d => (
 <div key={d.id} className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-muted/50 text-sm min-w-0">
 <span className="truncate flex-1 min-w-0 text-foreground" title={d.name}>{d.name}</span>
 <button title="Remove reference" aria-label={`Remove reference ${d.name}`} onClick={() => onRemove(d.id)} className="p-1 rounded text-primary hover:bg-primary/10 flex-shrink-0">
 <Trash2 className="h-4 w-4" />
 </button>
 </div>
 ))}
 </PopoverContent>
 </Popover>
 );
}

/* ---------- Add References modal (prod layout) ---------- */
export interface RefRowSummary { accNo: string; description: string; original: string; adj: string; final: string; py1: string; change: string }

export function AddReferencesDialog({ row, docs, initialIds, onClose, onAdd }: {
 row: RefRowSummary | null;
 docs: RefDocument[];
 initialIds: string[];
 onClose: () => void;
 onAdd: (ids: string[]) => void;
}) {
 const [selected, setSelected] = useState<string[]>([]);
 const [query, setQuery] = useState('');
 const [listOpen, setListOpen] = useState(false);
 const boxRef = useRef<HTMLDivElement>(null);

 useEffect(() => { if (row) { setSelected(initialIds); setQuery(''); setListOpen(false); } }, [row]); // eslint-disable-line react-hooks/exhaustive-deps

 // Close the document list on any click outside the field and its list
 useEffect(() => {
 if (!listOpen) return;
 const onDown = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setListOpen(false); };
 document.addEventListener('mousedown', onDown);
 return () => document.removeEventListener('mousedown', onDown);
 }, [listOpen]);

 const options = useMemo(() => docs.filter(d => d.name.toLowerCase().includes(query.toLowerCase())), [docs, query]);
 const toggle = (id: string) => setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
 const allSelected = options.length > 0 && options.every(o => selected.includes(o.id));

 if (!row) return null;
 const chosen = selected.map(id => docs.find(d => d.id === id)).filter((d): d is RefDocument => !!d);

 return (
 <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
 <DialogContent className="sm:max-w-[900px] grid-cols-1">
 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
 <Info className="h-5 w-5 text-primary" />
 </div>
 <DialogHeader className="space-y-0 text-left">
 <DialogTitle className="text-base font-semibold">Add References</DialogTitle>
 <p className="text-sm text-foreground">Search and Add References</p>
 </DialogHeader>

 <div className="border border-border rounded-lg overflow-x-auto">
 <table className="w-full text-sm min-w-[640px]">
 <thead className="bg-muted text-left">
 <tr>{['Acc No.', 'Description', 'Original', 'Adj', 'Final', 'PY1', 'Change($)', 'Ticks', 'References'].map(h => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr>
 </thead>
 <tbody>
 <tr>
 <td className="px-3 py-2">{row.accNo || '-'}</td>
 <td className="px-3 py-2 max-w-[120px] truncate" title={row.description}>{row.description}</td>
 <td className="px-3 py-2">{row.original}</td>
 <td className="px-3 py-2">{row.adj}</td>
 <td className="px-3 py-2">{row.final}</td>
 <td className="px-3 py-2">{row.py1}</td>
 <td className="px-3 py-2">{row.change}</td>
 <td className="px-3 py-2">-</td>
 <td className="px-3 py-2">{initialIds.length ? initialIds.map(id => docCode(docs.find(d => d.id === id)?.name ?? '')).join(', ') : '-'}</td>
 </tr>
 </tbody>
 </table>
 </div>

 <div className="flex flex-col gap-2">
 <span className="text-sm font-medium">Choose Section Type</span>
 <div className="flex flex-wrap gap-6 text-sm">
 <label className="flex items-center gap-2"><input type="radio" checked readOnly className="accent-primary" /> Left Section Documents</label>
 <label className="flex items-center gap-2 text-muted-foreground"><input type="radio" disabled /> Right Section Documents (Under Available)</label>
 </div>
 </div>

 <div className="flex flex-col gap-1.5 relative" ref={boxRef}>
 <span className="text-sm font-medium">Select or Search Documents to be added<span className="text-destructive">*</span></span>
 <div
 className="flex items-center gap-1.5 min-h-10 px-2 py-1 rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring cursor-text"
 onClick={() => setListOpen(true)}
 >
 <div className="flex flex-wrap items-center gap-1 flex-1 min-w-0">
 {chosen.map(d => (
 <span key={d.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-xs text-primary font-medium">
 {docCode(d.name)}…
 <button aria-label={`Remove ${d.name}`} onClick={e => { e.stopPropagation(); toggle(d.id); }}><X className="h-3 w-3 text-destructive" /></button>
 </span>
 ))}
 <input value={query} onChange={e => { setQuery(e.target.value); setListOpen(true); }} onFocus={() => setListOpen(true)} placeholder={chosen.length ? '' : 'Search here'} className="flex-1 min-w-[80px] bg-transparent outline-none text-sm py-1" />
 </div>
 {chosen.length > 0 && <button aria-label="Clear selection" onClick={e => { e.stopPropagation(); setSelected([]); }}><X className="h-4 w-4 text-muted-foreground" /></button>}
 <button aria-label="Toggle list" onClick={e => { e.stopPropagation(); setListOpen(o => !o); }}><ChevronDown className="h-4 w-4" /></button>
 </div>
 {listOpen && (
 <div className="absolute top-full left-0 right-0 mt-1 z-50 rounded-lg border border-border bg-popover shadow-lg max-h-64 overflow-auto">
 <div className="flex items-center justify-between px-3 py-2 border-b border-border text-sm">
 <label className="flex items-center gap-2 cursor-pointer">
 <Checkbox checked={allSelected} onCheckedChange={() => setSelected(allSelected ? selected.filter(id => !options.some(o => o.id === id)) : Array.from(new Set([...selected, ...options.map(o => o.id)])))} /> Select All
 </label>
 <button className="text-primary font-medium" onClick={() => setSelected([])}>Clear All</button>
 </div>
 {options.length === 0 ? <p className="px-3 py-3 text-sm text-muted-foreground">No documents found.</p> : options.map(d => (
 <label key={d.id} className="flex items-start gap-2 mx-1.5 my-1 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer">
 <Checkbox checked={selected.includes(d.id)} onCheckedChange={() => toggle(d.id)} className="mt-0.5" />
 <span className="min-w-0"><span className="block text-sm font-medium truncate">{d.name}</span><span className="block text-xs text-muted-foreground truncate">{d.path}</span></span>
 </label>
 ))}
 </div>
 )}
 </div>

 <div className="flex flex-col gap-1.5" onClick={() => setListOpen(false)}>
 <span className="text-sm font-medium">Selected References</span>
 {chosen.length === 0 ? (
 <div className="px-3 py-2.5 rounded-md border border-border text-sm">Selected documents will be visible here</div>
 ) : (
 <div className="flex flex-col gap-1.5">
 {chosen.map(d => (
 <div key={d.id} className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border min-w-0">
 <span className="min-w-0 flex-1"><span className="block text-xs font-semibold truncate">{d.name}</span><span className="block text-[11px] text-muted-foreground truncate">{d.path}</span></span>
 <button aria-label={`Remove ${d.name}`} onClick={() => toggle(d.id)} className="text-primary hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
 </div>
 ))}
 </div>
 )}
 </div>

 <div className="grid grid-cols-2 gap-3" onClick={() => setListOpen(false)}>
 <Button variant="outline" onClick={onClose}>Cancel</Button>
 <Button disabled={chosen.length === 0 && initialIds.length === 0} onClick={() => { onAdd(selected); onClose(); }}>Add</Button>
 </div>
 </DialogContent>
 </Dialog>
 );
}
