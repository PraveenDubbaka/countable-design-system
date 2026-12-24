import { useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowLeftRight, Lock, Trash2, Upload } from 'lucide-react';

/**
 * Replace Document (CR, Kaushal / Atin 24 Nov 2026): overrides a referenced document in place so its number
 * (e.g. AI -2) and every reference to it are kept, instead of Delete + Add, which removes the references.
 * Two steps in one modal (Atin, Audit Connect 24 Dec): 1) upload, 2) choose Keep current name / Use new file name, then Replace.
 * Each piece of information is shown once; the box is wider so it isn't cluttered.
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
 const [step, setStep] = useState<'upload' | 'name'>('upload');
 const [file, setFile] = useState<{ name: string } | null>(null);
 const [name, setName] = useState('');
 const [error, setError] = useState('');
 // Atin (20 & 24 Dec): choose between the current name and the new file's name; no free-text rewrite in the modal.
 const [nameChoice, setNameChoice] = useState<'keep' | 'new'>('keep');

 useEffect(() => { setStep('upload'); setFile(null); setName(''); setError(''); setNameChoice('keep'); }, [documentName]);

 if (!documentName) return null;

 const { prefix, ext } = splitDocName(documentName);
 const currentMiddle = stem(documentName).slice(prefix.length);
 const finalMiddle = nameChoice === 'keep' ? currentMiddle : name;
 const newFullName = `${prefix}${finalMiddle}${ext ? `.${ext}` : ''}`;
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
 <DialogContent className="sm:max-w-[560px] grid-cols-1 gap-5 p-7">
 <div className="flex items-start gap-3">
 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
 <ArrowLeftRight className="h-5 w-5 text-primary" />
 </div>
 <DialogHeader className="space-y-1 text-left">
 <DialogTitle className="text-base font-semibold">Replace Document</DialogTitle>
 <p className="text-sm text-muted-foreground">
 {step === 'upload' ? 'Step 1 of 2 · Upload a new file to replace this document.' : 'Step 2 of 2 · Choose the document name.'}
 </p>
 </DialogHeader>
 </div>

 {step === 'upload' ? (
 <div className="flex flex-col gap-4 min-w-0">
 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">Current document</span>
 <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border bg-muted/40 text-sm min-w-0">
 {renderFileIcon(documentName)}
 <LockedName prefix={prefix} middle={currentMiddle} ext={ext} />
 </div>
 </div>

 <div className="flex flex-col gap-1.5 min-w-0">
 <span className="text-sm font-medium">New document<span className="text-destructive">*</span></span>
 {file ? (
 <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border text-sm min-w-0">
 {renderFileIcon(file.name)}
 <span className="truncate flex-1 min-w-0 font-medium" title={file.name}>{file.name}</span>
 <button aria-label="Remove file" className="text-primary hover:text-destructive flex-shrink-0" onClick={() => { setFile(null); setName(''); }}>
 <Trash2 className="h-4 w-4" />
 </button>
 </div>
 ) : (
 <label
 className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-border rounded-xl py-7 px-4 cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors"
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
 <span className="text-sm font-medium">Existing references</span>
 <ReferenceList references={references} />
 {references.length > 0 && <span className="text-xs text-muted-foreground">All existing references will stay linked.</span>}
 </div>
 </div>
 ) : (
 <div className="flex flex-col gap-4 min-w-0">
 <div className="flex flex-col gap-2 min-w-0">
 <span className="text-sm font-medium">Document name</span>
 <div role="tablist" aria-label="Document name" className="grid grid-cols-2 p-1 rounded-lg bg-muted">
 {([['keep', 'Keep current name'], ['new', 'Use new file name']] as const).map(([val, label]) => (
 <button key={val} role="tab" aria-selected={nameChoice === val} onClick={() => setNameChoice(val)}
 className={`h-9 rounded-md text-sm font-medium transition-colors ${nameChoice === val ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
 {label}
 </button>
 ))}
 </div>
 <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border text-sm min-w-0">
 {renderFileIcon(newFullName)}
 <LockedName prefix={prefix} middle={finalMiddle} ext={ext} bold />
 </div>
 <span className="text-xs text-muted-foreground">You can rename the document later from its ⋯ menu.</span>
 </div>
 <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-destructive/5 text-sm">
 <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
 <span>The current file will be permanently removed and can't be restored.</span>
 </div>
 </div>
 )}

 <div className="grid grid-cols-2 gap-3">
 {step === 'upload' ? (
 <>
 <Button variant="outline" onClick={close}>Cancel</Button>
 <Button disabled={!file} onClick={() => setStep('name')}>Continue</Button>
 </>
 ) : (
 <>
 <Button variant="outline" onClick={() => setStep('upload')}>Back</Button>
 <Button variant="destructive" onClick={() => { onReplace(newFullName); close(); }}>Replace</Button>
 </>
 )}
 </div>
 </DialogContent>
 </Dialog>
 );
}
