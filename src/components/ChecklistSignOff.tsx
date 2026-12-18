import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
 CheckCircle2, ChevronDown, ChevronRight, Clock, MoreVertical, PenLine, Trash2,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { RichTextToolbar } from "@/components/RichTextToolbar";
import { cn } from "@/lib/utils";
import type { Checklist } from "@/types/checklist";
import { useEngagementContext } from "@/hooks/useEngagementContext";
import { useRoles, findRoleByName } from "@/lib/rolesStore";
import { publishSignOff } from "@/lib/signOffExportStore";

// ── Constants ────────────────────────────────────────────────────────────────

const DEFAULT_TITLE = "Conclusion";

// One row per sign-off level; who can sign a row comes from Settings › Roles (each role's sign-off level).
const ROLES = [
 { id: "preparer", label: "Preparer", level: "Preparer" },
 { id: "reviewer-1", label: "1st Reviewer", level: "1st Reviewer" },
 { id: "reviewer-2", label: "2nd Reviewer", level: "2nd Reviewer" },
 { id: "admin", label: "Admin", level: "Admin" },
] as const;

// Sign-offs saved before levels existed used these row ids.
const LEGACY_ROLE_IDS: Record<string, string> = {
 "partner": "reviewer-2", "quality-reviewer": "reviewer-2", "admin-tax-reviewer": "reviewer-1",
};
const migrateRoleId = (id: string) => LEGACY_ROLE_IDS[id] ?? id;

type RoleId = typeof ROLES[number]["id"];

// ── Types ────────────────────────────────────────────────────────────────────

type SignEntry = {
 roleId: RoleId;
 signedBy: string;
 initials: string;
 signedAt: string;
 signedTitle?: string;
};

type ExtraRow = {
 id: string;
 roleId: RoleId;
 signedBy?: string;
 initials?: string;
 signedAt?: string;
 signedTitle?: string;
};

type SignOffData = {
 entries: SignEntry[];
 extraRows: ExtraRow[];
 title?: string;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const storageKey = (id: string) => `checklist-signoff-v2:${id}`;

function uid(): string {
 return Math.random().toString(36).slice(2, 9);
}

function getInitials(name: string): string {
 return name
.replace(/,.*$/, "")
.split(" ")
.filter(Boolean)
.map(w => w[0].toUpperCase())
.join("");
}

function formatDate(iso: string): string {
 try {
 return new Date(iso).toLocaleString(undefined, {
 year: "numeric", month: "short", day: "numeric",
 hour: "2-digit", minute: "2-digit",
 });
 } catch { return iso; }
}

function loadData(id: string): SignOffData {
 try {
 const raw = localStorage.getItem(storageKey(id));
 if (raw) {
 const parsed = JSON.parse(raw) as Partial<SignOffData>;
 const seen = new Set<string>();
 const entries = (parsed.entries ?? [])
 .map(e => ({ ...e, roleId: migrateRoleId(e.roleId) as RoleId }))
 .filter(e => (seen.has(e.roleId) ? false : (seen.add(e.roleId), true)));
 return {
 entries,
 extraRows: (parsed.extraRows ?? []).map(r => ({ ...r, roleId: migrateRoleId(r.roleId) as RoleId })),
 title: parsed.title,
 };
 }
 } catch { /* fallback */ }
 return { entries: [], extraRows: [] };
}

const AVATAR_COLORS = [
 "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
 "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
 "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
 "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
 "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
 "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300",
 "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
];

function getAvatarColor(name: string): string {
 let hash = 0;
 for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) & 0xfffffff;
 return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

// ── Component ────────────────────────────────────────────────────────────────

export function ChecklistSignOff({
 checklist,
 isPreviewMode = false,
 isEngagementMode = false,
 onDelete,
}: {
 checklist: Checklist;
 isPreviewMode?: boolean;
 isEngagementMode?: boolean;
 /** Template builder only: removes the Conclusion; Add section > Conclusion adds it back */
 onDelete?: () => void;
 numberingFormat?: string;
 showNumbering?: boolean;
}) {
 const ctx = useEngagementContext();
 const key = useMemo(() => storageKey(checklist.id), [checklist.id]);
 // A checklist can supply its own header HTML (conclusionTitle); every other checklist keeps the plain "Conclusion".
 const defaultTitle = checklist.conclusionTitle ?? DEFAULT_TITLE;

 const [data, setData] = useState<SignOffData>(() => loadData(checklist.id));
 const [isExpanded, setIsExpanded] = useState(true);
 const [isEditingTitle, setIsEditingTitle] = useState(false);

 const editorRef = useRef<HTMLDivElement>(null);
 const toolbarRef = useRef<HTMLDivElement>(null);
 const [toolbarPosition, setToolbarPosition] = useState({ x: 0, y: 0 });

 useEffect(() => {
 try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* noop */ }
 }, [data, key]);

 // Initialise editor content, focus, and position floating toolbar when editing starts
 useEffect(() => {
 if (!isEditingTitle || !editorRef.current) return;
 editorRef.current.innerHTML = data.title ?? defaultTitle;
 editorRef.current.focus();
 const range = document.createRange();
 const sel = window.getSelection();
 range.selectNodeContents(editorRef.current);
 range.collapse(false);
 sel?.removeAllRanges();
 sel?.addRange(range);

 // Float toolbar above the editor (same pattern as AITextarea)
 const rect = editorRef.current.getBoundingClientRect();
 const toolbarHeight = 40;
 let x = rect.left + rect.width / 2;
 let y = rect.top - toolbarHeight - 6;
 if (y < 10) y = rect.bottom + 6;
 setToolbarPosition({ x, y });
 }, [isEditingTitle]);

 // Commit on click outside (skip clicks inside the toolbar)
 const handleClickOutside = useCallback((e: MouseEvent) => {
 const target = e.target as Element;
 if (editorRef.current?.contains(target)) return;
 if (toolbarRef.current?.contains(target)) return;
 if (target.closest('[data-radix-menu-content]')) return;
 if (target.closest('[data-rich-text-toolbar]')) return;
 commitTitle();
 }, []);

 useEffect(() => {
 if (!isEditingTitle) return;
 document.addEventListener('mousedown', handleClickOutside);
 return () => document.removeEventListener('mousedown', handleClickOutside);
 }, [isEditingTitle, handleClickOutside]);

 const firmRoles = useRoles();
 const matchFor = useCallback((level: string) =>
 ctx.team?.find(m => findRoleByName(m.role, firmRoles)?.signoffLevel === level), [ctx.team, firmRoles]);

 const assigned = useMemo<Record<RoleId, string>>(() => {
 const result = {} as Record<RoleId, string>;
 for (const role of ROLES) result[role.id] = matchFor(role.level)?.name ?? "—";
 return result;
 }, [matchFor]);

 const assignedTitle = useMemo<Record<RoleId, string>>(() => {
 const result = {} as Record<RoleId, string>;
 for (const role of ROLES) {
 result[role.id] = matchFor(role.level)?.role ?? "";
 }
 return result;
 }, [matchFor]);

 function commitTitle() {
 const html = editorRef.current?.innerHTML ?? '';
 const t = html.trim() || defaultTitle;
 setData(d => ({...d, title: t === defaultTitle ? undefined : t }));
 setIsEditingTitle(false);
 }

 function handleTitleKeyDown(e: React.KeyboardEvent) {
 if (e.key === 'Escape') { setIsEditingTitle(false); }
 if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commitTitle(); }
 }

 function handleFormatAction(action: string, value?: string) {
 const editor = editorRef.current;
 if (!editor) return;
 editor.focus();
 switch (action) {
 case 'bold': document.execCommand('bold', false); break;
 case 'italic': document.execCommand('italic', false); break;
 case 'underline': document.execCommand('underline', false); break;
 case 'bulletList': document.execCommand('insertUnorderedList', false); break;
 case 'numberedList': document.execCommand('insertOrderedList', false); break;
 case 'alignLeft': document.execCommand('justifyLeft', false); break;
 case 'alignCenter': document.execCommand('justifyCenter', false); break;
 case 'alignRight': document.execCommand('justifyRight', false); break;
 case 'undo': document.execCommand('undo', false); break;
 case 'redo': document.execCommand('redo', false); break;
 case 'textStyle': if (value) document.execCommand('formatBlock', false, value); break;
 }
 }

 function signRole(roleId: RoleId) {
 const name = assigned[roleId];
 if (!name || name === "—") return;
 const entry: SignEntry = {
 roleId,
 signedBy: name,
 initials: getInitials(name),
 signedAt: new Date().toISOString(),
 signedTitle: assignedTitle[roleId] || undefined,
 };
 setData(d => ({
...d,
 entries: [...d.entries.filter(e => e.roleId !== roleId), entry],
 }));
 }

 function unsignRole(roleId: RoleId) {
 setData(d => ({...d, entries: d.entries.filter(e => e.roleId !== roleId) }));
 }

 function addExtraRow(roleId: RoleId) {
 setData(d => ({...d, extraRows: [...d.extraRows, { id: uid(), roleId }] }));
 }

 function removeExtraRow(rowId: string) {
 setData(d => ({...d, extraRows: d.extraRows.filter(r => r.id !== rowId) }));
 }

 function signExtraRow(rowId: string, roleId: RoleId) {
 const name = assigned[roleId];
 if (!name || name === "—") return;
 const title = assignedTitle[roleId] || undefined;
 setData(d => ({
...d,
 extraRows: d.extraRows.map(r =>
 r.id === rowId
 ? {...r, signedBy: name, initials: getInitials(name), signedAt: new Date().toISOString(), signedTitle: title }
 : r
 ),
 }));
 }

 function unsignExtraRow(rowId: string) {
 setData(d => ({
...d,
 extraRows: d.extraRows.map(r =>
 r.id === rowId ? { id: r.id, roleId: r.roleId } : r
 ),
 }));
 }

 const locked = isPreviewMode && !isEngagementMode;
 const canEditTitle = !locked;
 const hasExtraRows = data.extraRows.length > 0;
 const currentTitle = data.title ?? defaultTitle;

 // Hand the rows as shown here to the PDF export (same names, titles and dates, in the same order)
 useEffect(() => {
  const row = (roleId: RoleId, signedBy: string | undefined, signedAt: string | undefined, signedTitle: string | undefined) => {
   const role = ROLES.find(r => r.id === roleId)!;
   const isSigned = !!signedAt;
   const name = isSigned ? (signedBy ?? "") : assigned[roleId];
   const title = isSigned ? (signedTitle ?? assignedTitle[roleId]) : assignedTitle[roleId];
   const hasAssignee = !!name && name !== "—";
   return { role: role.label, name: hasAssignee ? name : "Unassigned", title: title ?? "", signedAt: isSigned ? formatDate(signedAt!) : undefined };
  };
  publishSignOff(checklist.id, {
   title: currentTitle,
   rows: [
    ...ROLES.map(r => { const e = data.entries.find(x => x.roleId === r.id); return row(r.id, e?.signedBy, e?.signedAt, e?.signedTitle); }),
    ...data.extraRows.map(x => row(x.roleId, x.signedBy, x.signedAt, x.signedTitle)),
   ],
  });
 }, [checklist.id, currentTitle, data, assigned, assignedTitle]);
 // Only a checklist-defined (formatted) header gets these: text after the first line is normal weight and a list shows its numbers.
 const richTitleClass = checklist.conclusionTitle
 ? "[&_p:not(:first-child)]:font-normal [&_ol]:font-normal [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mt-[4px]"
 : "";

 return (
 <div
 className="dv-section group/section relative rounded-[8px] border-[0.5px] transition-colors mt-2"
 style={{ borderColor: "var(--dv-separator)" }}
 >
 {/* Floating toolbar — rendered outside header so it doesn't shift layout */}
 {isEditingTitle && canEditTitle && (
 <RichTextToolbar
 position={toolbarPosition}
 onFormatAction={handleFormatAction}
 toolbarRef={toolbarRef}
 />
 )}

 {/* Section menu — edit mode in the template builder only; sits outside the box in the left gutter, like the other sections */}
 {onDelete && !isPreviewMode && (
 <div className="absolute -left-6 top-0 h-12 w-6 flex items-center justify-center z-20 opacity-0 group-hover/section:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100 transition-opacity duration-100">
 <DropdownMenu>
 <DropdownMenuTrigger asChild>
 <button
 className="flex items-center justify-center w-5 h-5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
 aria-label="Conclusion actions"
 >
 <MoreVertical className="h-3.5 w-3.5" />
 </button>
 </DropdownMenuTrigger>
 <DropdownMenuContent side="bottom" align="start" sideOffset={4} className="min-w-[200px] p-1">
 <DropdownMenuItem
 onClick={onDelete}
 className="text-destructive focus:text-destructive focus:bg-destructive/10"
 >
 <Trash2 className="h-4 w-4 mr-2 shrink-0" />Delete section
 </DropdownMenuItem>
 </DropdownMenuContent>
 </DropdownMenu>
 </div>
 )}

 {/* Section header — at least 48px; taller (py-3) only for a checklist-defined multi-line conclusionTitle */}
 <div
 className={cn("dv-section-header flex items-center gap-2 pl-[38px] pr-4", checklist.conclusionTitle ? "py-3" : "py-0", "relative border-b")}
 style={{ borderColor: "var(--dv-separator)", minHeight: "48px" }}
 >
 {/* Collapse toggle */}
 <button
 onClick={() => setIsExpanded(v => !v)}
 className="dv-collapse-btn absolute left-4 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-muted transition-colors z-10"
 >
 {isExpanded
 ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
 : <ChevronRight className="h-4 w-4 text-muted-foreground" />
 }
 </button>

 {/* Title — switches to contenteditable in-place, no height change. The display element is a div so block HTML (p, ol) is valid;
 tracking and role keep what the h3 gave it (the global h3 letter-spacing in index.css, the heading semantics). */}
 {isEditingTitle && canEditTitle ? (
 <div
 ref={editorRef}
 contentEditable
 suppressContentEditableWarning
 onKeyDown={handleTitleKeyDown}
 className={cn("dv-section-title text-sm font-semibold text-category-title flex-1 pl-[6px] outline-none", richTitleClass)}
 />
 ) : (
 <div
 role="heading"
 aria-level={3}
 onClick={() => { if (canEditTitle) setIsEditingTitle(true); }}
 className={cn(
 "dv-section-title text-sm font-semibold text-category-title flex-1 pl-[6px] tracking-[-0.01em]",
 canEditTitle ? "cursor-text" : "",
 richTitleClass
 )}
 dangerouslySetInnerHTML={{ __html: currentTitle }}
 />
 )}
 </div>

 {/* Body — sign-off rows */}
 {isExpanded && (
 <div>

 {ROLES.map((role, idx) => {
 const entry = data.entries.find(e => e.roleId === role.id);
 const isSigned = !!entry;
 const displayName = isSigned ? entry.signedBy : assigned[role.id];
 const displayTitle = isSigned ? (entry.signedTitle ?? assignedTitle[role.id]) : assignedTitle[role.id];
 const hasAssignee = displayName && displayName !== "—";
 const initials = hasAssignee ? getInitials(displayName) : "?";
 const avatarColorClass = hasAssignee
 ? getAvatarColor(displayName)
 : "bg-muted text-muted-foreground";
 const isLast = idx === ROLES.length - 1 && !hasExtraRows;

 return (
 <div
 key={role.id}
 className={cn(
 "flex items-center gap-3 px-4 py-3",
 !isLast && "border-b",
 isSigned ? "bg-green-50/60 dark:bg-green-950/20" : ""
 )}
 style={{ borderColor: "var(--dv-separator)" }}
 >
 {/* Status icon */}
 <div className="shrink-0 w-4 flex items-center justify-center">
 {isSigned
 ? <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-500" />
 : <Clock className="h-4 w-4 text-muted-foreground/40" />
 }
 </div>

 {/* Role label */}
 <span className="w-36 shrink-0 text-xs text-muted-foreground">
 {role.label}
 </span>

 {/* Avatar + name */}
 <div className="flex-1 flex items-center gap-2.5 min-w-0">
 <span className={cn(
 "inline-flex items-center justify-center h-7 w-7 rounded-full text-xs font-semibold shrink-0",
 avatarColorClass
 )}>
 {initials}
 </span>
 <div className="min-w-0">
 <p className="text-sm font-medium text-foreground truncate">
 {hasAssignee ? displayName : "Unassigned"}
 </p>
 {displayTitle && (
 <p className="text-xs text-muted-foreground">{displayTitle}</p>
 )}
 {isSigned && (
 <p className="text-xs text-muted-foreground">{formatDate(entry.signedAt)}</p>
 )}
 </div>
 </div>

 {/* Action */}
 {isEngagementMode && !locked && (
 <div className="shrink-0">
 {isSigned ? (
 <Button size="sm" variant="destructive" className="h-7 px-3 text-xs"
 onClick={() => unsignRole(role.id)}>
 Unsign
 </Button>
 ) : assigned[role.id] !== "—" ? (
 <Button size="sm" className="h-7 px-3 text-xs gap-1.5"
 onClick={() => signRole(role.id)}>
 <PenLine className="h-3 w-3" />
 Sign Off
 </Button>
 ) : null}
 </div>
 )}
 </div>
 );
 })}

 {/* Extra rows */}
 {data.extraRows.map((row) => {
 const role = ROLES.find(r => r.id === row.roleId)!;
 const isSigned = !!row.signedAt;
 const displayName = isSigned ? (row.signedBy ?? "") : assigned[row.roleId];
 const displayTitle = isSigned ? (row.signedTitle ?? assignedTitle[row.roleId]) : assignedTitle[row.roleId];
 const hasAssignee = displayName && displayName !== "—";
 const initials = hasAssignee ? getInitials(displayName) : "?";
 const avatarColorClass = hasAssignee
 ? getAvatarColor(displayName)
 : "bg-muted text-muted-foreground";

 return (
 <div
 key={row.id}
 className={cn(
 "flex items-center gap-3 px-4 py-3 border-t",
 isSigned ? "bg-green-50/60 dark:bg-green-950/20" : ""
 )}
 style={{ borderColor: "var(--dv-separator)" }}
 >
 <div className="shrink-0 w-4 flex items-center justify-center">
 {isSigned
 ? <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-500" />
 : <Clock className="h-4 w-4 text-muted-foreground/40" />
 }
 </div>

 <span className="w-36 shrink-0 text-xs text-muted-foreground">
 {role.label}
 </span>

 <div className="flex-1 flex items-center gap-2.5 min-w-0">
 <span className={cn(
 "inline-flex items-center justify-center h-7 w-7 rounded-full text-xs font-semibold shrink-0",
 avatarColorClass
 )}>
 {initials}
 </span>
 <div className="min-w-0">
 <p className="text-sm font-medium text-foreground truncate">
 {hasAssignee ? displayName : "Unassigned"}
 </p>
 {displayTitle && (
 <p className="text-xs text-muted-foreground">{displayTitle}</p>
 )}
 {isSigned && row.signedAt && (
 <p className="text-xs text-muted-foreground">{formatDate(row.signedAt)}</p>
 )}
 </div>
 </div>

 {isEngagementMode && !locked && (
 <div className="shrink-0 flex items-center gap-2">
 {isSigned ? (
 <Button size="sm" variant="destructive" className="h-7 px-3 text-xs"
 onClick={() => unsignExtraRow(row.id)}>
 Unsign
 </Button>
 ) : assigned[row.roleId] !== "—" ? (
 <Button size="sm" className="h-7 px-3 text-xs gap-1.5"
 onClick={() => signExtraRow(row.id, row.roleId)}>
 <PenLine className="h-3 w-3" />
 Sign Off
 </Button>
 ) : null}
 <button
 onClick={() => removeExtraRow(row.id)}
 className="text-muted-foreground/40 hover:text-destructive transition-colors"
 >
 <Trash2 className="h-3.5 w-3.5" />
 </button>
 </div>
 )}
 </div>
 );
 })}

 </div>
 )}
 </div>
 );
}
