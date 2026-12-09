import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Check, ChevronDown, RefreshCw, X } from 'lucide-react';

/**
 * Replace Document (CR, Kaushal / Atin 24 Nov 2026): swap a referenced document for another left-section
 * document without deleting and re-adding, so every reference is kept.
 * The new document is picked with the same Select or Search picker as Add References (single select).
 * Step 2 is the warning before replacing, laid out like prod's Delete modal. No versioning.
 */

export interface ReplaceDocOption { id: string; name: string; path: string }
export interface ReplaceDocRef { accNo: string; description: string }

interface ReplaceDocumentDialogProps {
 /** Document being replaced. Null closes the dialog. */
 current: ReplaceDocOption | null;
 /** Left-section documents to pick from (the current one is left out). */
 options: ReplaceDocOption[];
 /** Rows that reference the current document; they move to the new one. */
 references: ReplaceDocRef[];
 onOpenChange: (open: boolean) => void;
 onReplace: (newDocId: string) => void;
 renderFileIcon: (filename: string) => ReactNode;
}

function ReferenceList({ references }: { references: ReplaceDocRef[] }) {
 if (references.length === 0) return <div className="px-3 py-2 rounded-md border border-border text-sm text-muted-foreground">No references</div>;
 return (
 <div className="rounded-md border border-border divide-y divide-border max-h-32 overflow-auto">
 {references.map((r, i) => (
 <div key={i} className="flex items-center gap-3 px-3 py-2 text-sm min-w-0">
 <span className="font-semibold tabular-nums">{r.accNo || '-'}</span>
 <span className="truncate min-w-0">{r.description}</span>
 </div>
 ))}
 </div>
 );
}

function DocBox({ doc, renderFileIcon, muted }: { doc: ReplaceDocOption; renderFileIcon: (f: string) => ReactNode; muted?: boolean }) {
 return (
 <div className={`flex items-center gap-2 px-3 py-2 rounded-md border border-border text-sm min-w-0 ${muted ? 'bg-muted/60 text-muted-foreground' : ''}`}>
 {renderFileIcon(doc.name)}
 <span className="min-w-0 flex-1">
 <span className="block truncate font-medium" title={doc.name}>{doc.name}</span>
 <span className="block truncate text-xs text-muted-foreground">{doc.path}</span>
 </span>
 </div>
 );
}

export function ReplaceDocumentDialog({ current, options, references, onOpenChange, onReplace, renderFileIcon }: ReplaceDocumentDialogProps) {
 const [step, setStep] = useState<'select' | 'confirm'>('select');
 const [pickedId, setPickedId] = useState<string | null>(null);
 const [query, setQuery] = useState('');
 const [listOpen, setListOpen] = useState(false);
 const boxRef = useRef<HTMLDivElement>(null);

 useEffect(() => { setStep('select'); setPickedId(null); setQuery(''); setListOpen(false); }, [current?.id]);

 // Close the list on any click outside the field and its list
 useEffect(() => {
 if (!listOpen) return;
 const onDown = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setListOpen(false); };
 document.addEventListener('mousedown', onDown);
 return () => document.removeEventListener('mousedown', onDown);
 }, [listOpen]);

 const filtered = useMemo(() => options.filter(o => o.name.toLowerCase().includes(query.toLowerCase())), [options, query]);

 if (!current) return null;
 const picked = options.find(o => o.id === pickedId) ?? null;
 const close = () => onOpenChange(false);

 return (
 <Dialog open onOpenChange={open => { if (!open) close(); }}>
 {step === 'select' ? (
 <DialogContent className="sm:max-w-[480px] grid-cols-1">
 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
 <RefreshCw className="h-5 w-5 text-primary" />
 </div>
 <DialogHeader className="space-y-0 text-left">
 <DialogTitle className="text-base font-semibold">Replace Document</DialogTitle>
 <p className="text-sm text-foreground">Select a document to replace the current one. All existing references will stay linked.</p>
 </DialogHeader>

 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Current document</span>
 <DocBox doc={current} renderFileIcon={renderFileIcon} muted />
 </div>

 <div className="flex flex-col gap-1.5 relative min-w-0" ref={boxRef}>
 <span className="text-sm font-medium">Select or Search Document to replace with<span className="text-destructive">*</span></span>
 <div className="flex items-center gap-1.5 min-h-10 px-2 py-1 rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring cursor-text" onClick={() => setListOpen(true)}>
 {picked && !listOpen ? (
 <span className="flex-1 min-w-0 truncate text-sm px-1" title={picked.name}>{picked.name}</span>
 ) : (
 <input value={query} onChange={e => { setQuery(e.target.value); setListOpen(true); }} onFocus={() => setListOpen(true)} placeholder="Search here" className="flex-1 min-w-0 bg-transparent outline-none text-sm py-1" />
 )}
 {picked && <button aria-label="Clear selection" onClick={e => { e.stopPropagation(); setPickedId(null); }}><X className="h-4 w-4 text-muted-foreground" /></button>}
 <button aria-label="Toggle list" onClick={e => { e.stopPropagation(); setListOpen(o => !o); }}><ChevronDown className="h-4 w-4" /></button>
 </div>
 {listOpen && (
 <div className="absolute top-full left-0 right-0 mt-1 z-50 rounded-lg border border-border bg-popover shadow-lg max-h-56 overflow-auto py-1">
 {filtered.length === 0 ? <p className="px-3 py-3 text-sm text-muted-foreground">No documents found.</p> : filtered.map(o => (
 <button key={o.id} onClick={() => { setPickedId(o.id); setQuery(''); setListOpen(false); }}
 className={`w-[calc(100%-12px)] mx-1.5 my-0.5 flex items-start gap-2 px-2 py-1.5 rounded-md text-left hover:bg-muted ${pickedId === o.id ? 'bg-primary/10' : ''}`}>
 <span className="min-w-0 flex-1"><span className="block text-sm font-medium truncate">{o.name}</span><span className="block text-xs text-muted-foreground truncate">{o.path}</span></span>
 {pickedId === o.id && <Check className="h-4 w-4 text-primary mt-0.5" />}
 </button>
 ))}
 </div>
 )}
 </div>

 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Existing References</span>
 <ReferenceList references={references} />
 </div>

 <div className="grid grid-cols-2 gap-3 pt-1">
 <Button variant="outline" onClick={close}>Cancel</Button>
 <Button disabled={!picked} onClick={() => setStep('confirm')}>Replace</Button>
 </div>
 </DialogContent>
 ) : (
 /* Warning before replacing, laid out like prod's Delete modal */
 <DialogContent className="sm:max-w-[420px] grid-cols-1">
 <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
 <AlertTriangle className="h-5 w-5 text-destructive" />
 </div>
 <DialogHeader className="space-y-1 text-left">
 <DialogTitle className="text-base font-semibold">Replace Document</DialogTitle>
 <p className="text-sm text-muted-foreground">
 You are trying to replace an already referenced document. All existing references mentioned below will be linked to the selected document.
 </p>
 </DialogHeader>
 <div className="flex flex-col gap-3 min-w-0">
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Current document</span>
 <DocBox doc={current} renderFileIcon={renderFileIcon} muted />
 </div>
 {picked && (
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Replace with</span>
 <DocBox doc={picked} renderFileIcon={renderFileIcon} />
 </div>
 )}
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Existing References</span>
 <ReferenceList references={references} />
 </div>
 <p className="text-sm">Would you like to proceed?</p>
 </div>
 <div className="grid grid-cols-2 gap-3">
 <Button variant="outline" onClick={() => setStep('select')}>Cancel</Button>
 <Button variant="destructive" onClick={() => { if (picked) onReplace(picked.id); close(); }}>Replace</Button>
 </div>
 </DialogContent>
 )}
 </Dialog>
 );
}
