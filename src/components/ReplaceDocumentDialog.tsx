import { useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowLeftRight, Lock, Trash2, Upload } from 'lucide-react';

/**
 * Replace Document (CR, Kaushal / Atin 24 Nov 2026): overrides a referenced document in place so its number
 * (e.g. AI -2) and every reference to it are kept, instead of Delete + Add, which removes the references.
 * Step 1 picks the new file; step 2 is the warning before replacing, laid out like prod's Delete modal.
 * No versioning: the current file is removed once replaced.
 */

export interface ReplaceDocRef { accNo: string; description: string }

interface ReplaceDocumentDialogProps {
 /** Full document name, e.g. "AI -2-Bank Statements to TB_1.xlsx". Null closes the dialog. */
 documentName: string | null;
 /** Rows that reference this document; they stay linked after replacing. */
 references: ReplaceDocRef[];
 onOpenChange: (open: boolean) => void;
 /** Called with the new full name (same number prefix and file type). */
 onReplace: (newName: string) => void;
 renderFileIcon: (filename: string) => ReactNode;
}

/** Splits "AI -2-Bank Statements.xlsx" into the locked number prefix ("AI -2-") and locked extension ("xlsx"). */
function splitDocName(full: string) {
 const m = full.match(/^(.+?-\d+-)(.*)$/);
 const rest = m ? m[2] : full;
 const dot = rest.lastIndexOf('.');
 return { prefix: m ? m[1] : '', ext: dot > 0 ? rest.slice(dot + 1).toLowerCase() : '' };
}
const stem = (f: string) => (f.lastIndexOf('.') > 0 ? f.slice(0, f.lastIndexOf('.')) : f);
const extOf = (f: string) => (f.lastIndexOf('.') > 0 ? f.slice(f.lastIndexOf('.') + 1).toLowerCase() : '');

/** Document name with the number prefix and file type greyed and locked, since they never change (Atin, 24 Nov: "A-2 and .pdf must be greyed out/ disabled"). */
function LockedName({ prefix, middle, ext, bold }: { prefix: string; middle: string; ext: string; bold?: boolean }) {
 const full = `${prefix}${middle}${ext ? `.${ext}` : ''}`;
 return (
 <span className="flex items-center flex-1 min-w-0" title={full}>
 {prefix && <span className="inline-flex items-center gap-0.5 text-muted-foreground flex-shrink-0" title="Document number can't be changed"><Lock className="h-3 w-3" />{prefix}</span>}
 <span className={`truncate min-w-0 ${bold ? 'font-medium' : ''}`}>{middle}</span>
 {ext && <span className="inline-flex items-center gap-0.5 text-muted-foreground flex-shrink-0" title="File type can't be changed">.{ext}<Lock className="h-3 w-3" /></span>}
 </span>
 );
}

function ReferenceList({ references }: { references: ReplaceDocRef[] }) {
 if (references.length === 0) return <div className="px-3 py-2 rounded-lg border border-border text-sm text-muted-foreground">No references</div>;
 return (
 <div className="rounded-lg border border-border divide-y divide-border max-h-32 overflow-auto">
 {references.map((r, i) => (
 <div key={i} className="flex items-center gap-3 px-3 py-2 text-sm min-w-0">
 <span className="font-semibold tabular-nums">{r.accNo || '-'}</span>
 <span className="truncate min-w-0">{r.description}</span>
 </div>
 ))}
 </div>
 );
}

export function ReplaceDocumentDialog({ documentName, references, onOpenChange, onReplace, renderFileIcon }: ReplaceDocumentDialogProps) {
 const [step, setStep] = useState<'select' | 'confirm'>('select');
 const [file, setFile] = useState<{ name: string } | null>(null);
 const [name, setName] = useState('');
 const [error, setError] = useState('');

 useEffect(() => { setStep('select'); setFile(null); setName(''); setError(''); }, [documentName]);

 if (!documentName) return null;

 const { prefix, ext } = splitDocName(documentName);
 // Name comes from the uploaded file; the document number stays (CPT-16121, Shilpi 18 Dec: no name edit)
 const currentMiddle = stem(documentName).slice(prefix.length);
 const newFullName = `${prefix}${name}${ext ? `.${ext}` : ''}`;
 const close = () => onOpenChange(false);

 const takeFile = (picked: File | undefined) => {
 if (!picked) return;
 if (extOf(picked.name) !== ext) {
 setError(ext ? `Upload a .${ext} file. The file type can't be changed.` : 'Upload a file of the same type.');
 return;
 }
 setError('');
 setFile({ name: picked.name });
 setName(stem(picked.name));
 };

 return (
 <Dialog open onOpenChange={open => { if (!open) close(); }}>
 {step === 'select' ? (
 <DialogContent className="sm:max-w-[440px] grid-cols-1">
 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
 <ArrowLeftRight className="h-5 w-5 text-primary" />
 </div>
 <DialogHeader className="space-y-1 text-left">
 <DialogTitle className="text-base font-semibold">Replace Document</DialogTitle>
 <p className="text-sm text-muted-foreground">Upload a new file to replace this document. All existing references will stay linked.</p>
 </DialogHeader>

 <div className="flex flex-col gap-3 min-w-0">
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Current document</span>
 <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/40 text-sm min-w-0">
 {renderFileIcon(documentName)}
 <LockedName prefix={prefix} middle={currentMiddle} ext={ext} />
 </div>
 </div>

 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">New document<span className="text-destructive">*</span></span>
 {file ? (
 <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm min-w-0">
 {renderFileIcon(file.name)}
 <LockedName prefix={prefix} middle={name} ext={ext} bold />
 <button aria-label="Remove file" className="text-primary hover:text-destructive flex-shrink-0" onClick={() => { setFile(null); setName(''); }}>
 <Trash2 className="h-4 w-4" />
 </button>
 </div>
 ) : (
 <label
 className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-border rounded-xl py-6 px-4 cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors"
 onDragOver={e => e.preventDefault()}
 onDrop={e => { e.preventDefault(); takeFile(e.dataTransfer.files?.[0]); }}
 >
 <Upload className="h-5 w-5 text-muted-foreground" />
 <span className="text-sm text-muted-foreground"><span className="text-primary font-medium">Click to upload</span> or drag and drop</span>
 <input type="file" accept={ext ? `.${ext}` : undefined} className="hidden" onChange={e => { takeFile(e.target.files?.[0]); e.target.value = ''; }} />
 </label>
 )}
 {error && <span className="text-xs text-destructive">{error}</span>}
 </div>

 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Existing References</span>
 <ReferenceList references={references} />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-3 pt-1">
 <Button variant="outline" onClick={close}>Cancel</Button>
 <Button disabled={!file} onClick={() => setStep('confirm')}>Replace</Button>
 </div>
 </DialogContent>
 ) : (
 /* Warning before replacing, laid out like prod's Delete modal */
 <DialogContent className="sm:max-w-[400px] grid-cols-1">
 <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
 <AlertTriangle className="h-5 w-5 text-destructive" />
 </div>
 <DialogHeader className="space-y-1 text-left">
 <DialogTitle className="text-base font-semibold">Replace Document</DialogTitle>
 <p className="text-sm text-muted-foreground">
 {references.length ? 'You are trying to replace an already referenced document. ' : 'You are trying to replace an existing document. '}The current file will be permanently removed and can't be restored.{references.length ? ' All existing references will stay linked.' : ''}
 </p>
 </DialogHeader>
 <div className="flex flex-col gap-3 min-w-0">
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Current document</span>
 <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/40 text-sm min-w-0">
 {renderFileIcon(documentName)}
 <LockedName prefix={prefix} middle={currentMiddle} ext={ext} />
 </div>
 </div>
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Replace with</span>
 <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm min-w-0">
 {renderFileIcon(newFullName)}
 <LockedName prefix={prefix} middle={name} ext={ext} />
 </div>
 </div>
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Existing References</span>
 <ReferenceList references={references} />
 </div>
 <p className="text-sm">Would you like to proceed?</p>
 </div>
 <div className="grid grid-cols-2 gap-3">
 <Button variant="outline" onClick={() => setStep('select')}>Cancel</Button>
 <Button variant="destructive" onClick={() => { onReplace(newFullName); close(); }}>Replace</Button>
 </div>
 </DialogContent>
 )}
 </Dialog>
 );
}
