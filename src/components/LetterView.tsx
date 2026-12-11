import React, { useEffect, useRef, useState } from "react";
import { Checklist } from "@/types/checklist";
import { Button } from "@/components/ui/button";
import { Pencil, Eye, Check, X, Plus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AddToMyTemplatesDialog } from "@/components/AddToMyTemplatesDialog";
import signatureImg from "@/assets/letter-signature.png";
import receivedStamp from "@/assets/letter-received-stamp.png";
import { LETTER_MARGIN_PX, type LetterMargin } from "@/lib/letterMargins";
import { entityLinesFor, formatEntityName, resolveEntityName } from "@/lib/entityName";
import { resolveLetterNameElements, type LetterNames } from "@/lib/letterNameElements";
import { activeFirmLetterhead, readDocHeader, writeDocHeader, readDocSignature, writeDocSignature, type LetterheadItem } from "@/lib/letterhead";
import { LetterheadArea, SignaturePreview, useLetterheadVersion } from "@/components/letterhead/LetterheadArea";
import { DocHeaderPanel, SelectSignatureDialog } from "@/components/letterhead/LetterheadDocument";
import { toast } from "sonner";

interface LetterViewProps {
 checklist: Checklist;
 onUpdate: (updated: Checklist) => void;
 /** "letter" (default) shows firm letterhead + signature block.
 * "report" shows a clean document with no header/footer/stamp. */
 variant?: "letter" | "report";
 /** Lift editing state up so parent can render Edit/Save/Cancel in its own toolbar */
 isEditing?: boolean;
 onEditStart?: () => void;
 onSaveEdits?: () => void;
 onCancelEdits?: () => void;
 /** Parent passes a ref — LetterView stores its save handler here so parent can call it */
 saveRef?: React.MutableRefObject<(() => void) | null>;
 /** When provided, replaces the default template client name with this value in the rendered letter */
 clientName?: string;
 /** The client's legal name (the engagement's client). With it, a viewed letter shows the real name for its Client Name / Client + Operating Name /
 * Operating Name elements; while the letter is edited they stay chips. Without it every element stays a chip. */
 legalName?: string;
 /** The engagement's "Name on deliverables" choice as lines, for an old "Entity Name" chip alone on its line: the legal name, then "Operating as <Operating>" when
 * the choice is Both (Legal or Operating: one line). Inside a sentence such a chip shows `clientName`. Without it the chip alone on its line shows `clientName`. */
 entityLines?: { line1: string; line2?: string };
 /** Left/right page margin, applied while editing: default (1in), narrow (0.5in) or wide (1.5in). View mode keeps its own padding. */
 margin?: LetterMargin;
}

/**
 * Renders an Engagement-style letter (e.g. Engagement Letter, Management
 * Responsibility & Acknowledgement) instead of a checklist.
 *
 * The letter HTML is stored on `checklist.sections[0].questions[0].text`
 * (existing schema, no migration needed). Edit mode toggles a
 * contentEditable surface; Save persists the new HTML back to the checklist.
 */
export function LetterView({ checklist, onUpdate, variant = "letter", isEditing: isEditingProp, onEditStart, onSaveEdits, onCancelEdits, saveRef, clientName, legalName, entityLines, margin }: LetterViewProps) {
 const isReport = variant === "report";
 const [showAddDialog, setShowAddDialog] = useState(false);
 const [isEditingLocal, setIsEditingLocal] = useState(false);
 // Use lifted state if provided, otherwise use local state
 const isEditing = isEditingProp !== undefined ? isEditingProp : isEditingLocal;
 const editorRef = useRef<HTMLDivElement | null>(null);

 // Letterhead: the firm's default header (Settings › Letterhead & Signature), or this document's own header when one was applied here.
 const docId = checklist.id;
 const lhVersion = useLetterheadVersion();
 const firmLh = React.useMemo(() => activeFirmLetterhead(), [lhVersion]); // eslint-disable-line react-hooks/exhaustive-deps
 const firmHeader = firmLh.headers.find(h => h.isDefault) ?? firmLh.headers[0] ?? null;
 const [docHeader, setDocHeader] = useState<LetterheadItem | null>(() => readDocHeader(docId));
 useEffect(() => { setDocHeader(readDocHeader(docId)); }, [docId]);
 const appliedHeader = docHeader ?? firmHeader;
 const [headerPanelOpen, setHeaderPanelOpen] = useState(false);
 const [headerDraft, setHeaderDraft] = useState<LetterheadItem | null>(null);
 const shownHeader = headerPanelOpen && headerDraft ? headerDraft : appliedHeader;
 const openHeaderPanel = () => { if (!appliedHeader) return; setHeaderDraft(appliedHeader); setHeaderPanelOpen(true); };
 const closeHeaderPanel = () => { setHeaderPanelOpen(false); setHeaderDraft(null); };
 const applyDocHeader = () => {
  if (!headerDraft) return;
  if (!writeDocHeader(docId, headerDraft)) { toast.error("Couldn't save the header for this document."); return; }
  setDocHeader(headerDraft);
  closeHeaderPanel();
  toast.success("Header applied to this document only.");
 };
 const resetDocHeader = () => {
  writeDocHeader(docId, null);
  setDocHeader(null);
  closeHeaderPanel();
  toast.success("This document uses your firm's header again.");
 };
 // Leaving edit mode closes the header panel without applying it.
 useEffect(() => { if (!isEditing) closeHeaderPanel(); }, [isEditing]);

 // Signature: the one picked for this document, else the stock signature image.
 const [sigId, setSigId] = useState<string | null>(() => readDocSignature(docId));
 const [sigDialogOpen, setSigDialogOpen] = useState(false);
 const sigIndex = sigId ? firmLh.signatures.findIndex(s => s.id === sigId) : -1;
 const pickedSig = sigIndex >= 0 ? firmLh.signatures[sigIndex] : null;

 const rawLetterHtml = checklist.sections?.[0]?.questions?.[0]?.text ?? "";
 // (?!, operating as ) leaves a name that is already written "<Legal>, operating as <Operating>" (a saved letter) alone, so it is not expanded twice
 const namedHtml = clientName
   ? rawLetterHtml.replaceAll(/Shipping Line Inc\.(?!, operating as )/g, clientName)
   : rawLetterHtml;
 // The name chips are resolved AFTER the plain-text name above, so the name they write is never expanded a second time. The three elements follow the one
 // the user picked, not the engagement's "Name on deliverables" choice (that choice still decides the plain-text name above); an old "Entity Name" chip follows it.
 const names = legalName ? letterNamesFor(legalName, clientName, entityLines) : undefined;
 const letterHtml = names ? resolveLetterNameElements(namedHtml, names) : namedHtml;

 // The editor's HTML as it was seeded, read back from the DOM (the browser normalises it), so Save can tell whether anything was changed.
 const seededHtmlRef = useRef<string | null>(null);

 // When entering edit mode, seed the editor with the current HTML. Every chip stays a chip so it can be moved or deleted; an old "Entity Name" chip keeps
 // its label, so it can be told apart from the three elements.
 useEffect(() => {
 if (isEditing && editorRef.current) {
 editorRef.current.innerHTML = namedHtml;
 seededHtmlRef.current = editorRef.current.innerHTML;
 }
 }, [isEditing, namedHtml]);

 const handleSave = () => {
 if (!editorRef.current) return;
 const newHtml = editorRef.current.innerHTML;
 // A letter whose text was changed is flagged so the stored copy is kept on the next load instead of being replaced by the seeded letter; a Save with no
 // change is not flagged, so an untouched letter keeps following the template. An unknown seed counts as changed: keeping a copy loses nothing.
 const edited = seededHtmlRef.current === null || newHtml !== seededHtmlRef.current;
 const sections = checklist.sections.map((s, sIdx) =>
 sIdx === 0
 ? {
...s,
 questions: s.questions.map((q, qIdx) =>
 qIdx === 0 ? {...q, text: newHtml } : q
 ),
 }
 : s
 );
 onUpdate({...checklist, sections, ...(edited ? { letterEdited: true } : {}), updatedAt: new Date() });
 if (onSaveEdits) onSaveEdits(); else setIsEditingLocal(false);
 };

 const handleCancel = () => {
 if (onCancelEdits) onCancelEdits(); else setIsEditingLocal(false);
 };

 // Expose save handler via ref so parent can call it
 if (saveRef) saveRef.current = handleSave;

 return (
 <div className="flex-1 flex flex-col h-full overflow-hidden bg-background">

 {/* Scrollable body */}
 <div className="flex-1 overflow-y-auto px-6 py-6 bg-background">

 {/* Letter / Report sheet */}
 <div className="max-w-3xl mx-auto bg-card border border-border rounded-2xl shadow-sm relative overflow-hidden">
 {/* Header — firm logo for letters, placeholder for reports */}
 {isReport ? (
 <div className="px-12 py-10 flex items-center justify-center border-b border-border/60 min-h-[100px]">
 <span className="text-sm text-muted-foreground/50 select-none">Header goes here</span>
 </div>
 ) : shownHeader ? (
 <div className="pt-6">
 {isEditing ? (
 // While the letter is edited the header can be picked: click it to open its panel, then drag it on the page.
 <div
  role="button"
  tabIndex={0}
  aria-label="Edit the header for this document"
  onClick={() => { if (!headerPanelOpen) openHeaderPanel(); }}
  onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && !headerPanelOpen) { e.preventDefault(); openHeaderPanel(); } }}
  className={headerPanelOpen ? "mt-5" : "mt-5 cursor-pointer rounded hover:outline hover:outline-2 hover:outline-primary/40"}
 >
  <LetterheadArea
   item={shownHeader}
   kind="header"
   edgeToEdge={!!firmLh.edgeToEdge}
   marginPx={48}
   editable={headerPanelOpen}
   onChange={setHeaderDraft}
   badge={docHeader || (headerDraft && headerDraft !== appliedHeader) ? "Header · edited for this document" : "Header · firm default"}
  />
 </div>
 ) : (
 <LetterheadArea item={shownHeader} kind="header" edgeToEdge={!!firmLh.edgeToEdge} marginPx={48} />
 )}
 </div>
 ) : (
 <div className="pt-12 pb-6 flex flex-col items-center">
 <FirmLogoSVG />
 </div>
 )}

 {/* Body */}
 <div
 className={`${isEditing && margin ? "" : "px-12 "}pb-16 letter-body pt-10`}
 style={isEditing && margin ? { paddingLeft: LETTER_MARGIN_PX[margin], paddingRight: LETTER_MARGIN_PX[margin] } : undefined}
 >
 {isEditing ? (
 <div
 ref={editorRef}
 contentEditable
 suppressContentEditableWarning
 className="outline-none focus:ring-2 focus:ring-primary/40 rounded-md p-2 min-h-[200px]"
 />
 ) : (
 <div dangerouslySetInnerHTML={{ __html: letterHtml }} />
 )}

 {/* Signature block — letters only */}
 {!isReport && !isEditing && (
 <div className="mt-6">
 {pickedSig ? (
 <SignaturePreview name={pickedSig.name} index={sigIndex} className="w-56 h-14 -ml-1 border-0 bg-transparent justify-start px-0" />
 ) : (
 <img
 src={signatureImg}
 alt="Authorized signature"
 width={140}
 height={56}
 loading="lazy"
 className="h-14 w-auto -ml-1 dark:[mix-blend-mode:screen]"
 />
 )}
 <button
 type="button"
 onClick={() => setSigDialogOpen(true)}
 className="mt-1 inline-flex items-center px-2.5 py-1 rounded-md bg-emerald-600 dark:bg-emerald-700 hover:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-medium transition-colors"
 >
 Change signature
 </button>
 <p className="mt-1 text-sm text-foreground">(Signature)</p>

 <p className="mt-6 text-sm text-foreground">
 {new Date().toLocaleDateString("en-US", {
 month: "long",
 day: "2-digit",
 year: "numeric",
 })}
 <br />
 <span>(Date)</span>
 </p>

 <p className="mt-6 text-sm text-foreground uppercase tracking-wide">
 Acknowledged and agreed on behalf of the management of{" "}
 {names ? names.client : <FieldChip>Client Name</FieldChip>}
 </p>

 <div className="mt-3 flex flex-col gap-2">
 <FieldChip variant="client">Client Signature</FieldChip>
 <p className="text-sm text-foreground">(Signature)</p>
 </div>

 <div className="mt-4 flex flex-col gap-2">
 <FieldChip variant="client">Client Signed Date</FieldChip>
 <p className="text-sm text-foreground">(Date)</p>
 </div>
 </div>
 )}
 </div>

 {/* Footer — placeholder for reports, stamp for letters */}
 {isReport ? (
 <div className="px-12 py-6 flex items-center justify-center border-t border-border/60 min-h-[60px]">
 <span className="text-sm text-muted-foreground/50 select-none">Footer goes here</span>
 </div>
 ) : (
 !isEditing && (
 <img
 src={receivedStamp}
 alt=""
 aria-hidden="true"
 width={160}
 height={80}
 loading="lazy"
 className="absolute bottom-6 right-6 h-16 w-auto opacity-90 dark:opacity-50 dark:[mix-blend-mode:screen] pointer-events-none select-none"
 />
 )
 )}
 </div>
 </div>

 {/* Header for this document only */}
 {!isReport && headerDraft && (
 <DocHeaderPanel
  open={headerPanelOpen}
  onClose={closeHeaderPanel}
  draft={headerDraft}
  onDraftChange={setHeaderDraft}
  firmHeaders={firmLh.headers}
  edgeToEdge={!!firmLh.edgeToEdge}
  isOverridden={!!docHeader}
  onApply={applyDocHeader}
  onReset={resetDocHeader}
 />
 )}

 {/* Change signature */}
 <SelectSignatureDialog
 open={sigDialogOpen}
 onOpenChange={setSigDialogOpen}
 signatures={firmLh.signatures}
 selectedId={sigId}
 onSign={id => { writeDocSignature(docId, id); setSigId(id); setSigDialogOpen(false); }}
 />

 {/* Add to My Templates dialog */}
 <AddToMyTemplatesDialog
 open={showAddDialog}
 onOpenChange={setShowAddDialog}
 checklist={checklist}
 checklistName={checklist.title}
 />
 </div>
 );
}

/* ---------- helpers ---------- */

// What the name elements show for a client. Each of the three fixes its own form (legal / operating / both), so the engagement's choice is not read for them.
// `chosen` is that choice, for an old "Entity Name" chip: clientName is it inside a sentence (the engagement's name, as the page works it out), entityLines is it
// on a line of its own. Neither passed: the legal name.
function letterNamesFor(legalName: string, clientName: string | undefined, entityLines: { line1: string; line2?: string } | undefined): LetterNames {
 const { legal, operating } = resolveEntityName(legalName);
 const { line1, line2 } = entityLinesFor(legalName, undefined, "both");
 const inline = clientName || legalName;
 return {
 client: formatEntityName(legal, operating, "legal", "inline"),
 operating: formatEntityName(legal, operating, "operating", "inline"),
 inline: formatEntityName(legal, operating, "both", "inline"),
 line1,
 line2,
 chosen: { inline, ...(entityLines ?? { line1: inline }) },
 };
}

function FieldChip({
 children,
 variant = "default",
}: {
 children: React.ReactNode;
 variant?: "default" | "client";
}) {
 const base =
 "inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit";
 const styles =
 variant === "client"
 ? "border-emerald-500/60 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-900/20"
 : "border-primary/40 text-primary bg-primary/5";
 return <span className={`${base} ${styles}`}>{children}</span>;
}

function FirmLogoSVG() {
 return (
 <div className="flex flex-col items-center">
 {/* Decorative crest mark */}
 <div className="flex items-center justify-center gap-2 mb-2">
 <span className="block h-px w-10 bg-[#C2764B]" />
 <svg viewBox="0 0 24 24" className="h-5 w-5" fill="#C2764B" aria-hidden="true">
 <path d="M12 2 L14 9 L21 9 L15.5 13.5 L17.5 21 L12 16.5 L6.5 21 L8.5 13.5 L3 9 L10 9 Z" />
 </svg>
 <span className="block h-px w-10 bg-[#C2764B]" />
 </div>
 <h2
 className="mt-3 text-2xl font-extrabold tracking-wide text-foreground"
 style={{ letterSpacing: "0.02em" }}
 >
 MAPLE GROVE ACCOUNTING
 </h2>
 <div className="mt-1 text-[11px] tracking-[0.18em] text-muted-foreground font-semibold">
 PROFESSIONAL CORPORATION
 </div>
 <div className="text-[11px] tracking-[0.18em] text-muted-foreground font-semibold">
 CHARTERED PROFESSIONAL ACCOUNTANT
 </div>
 </div>
 );
}
