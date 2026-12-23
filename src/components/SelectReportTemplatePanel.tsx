import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, Search, X, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PegPactLicenseMessage } from '@/components/PegPactLicenseMessage';
import { usePegPactSubscribed } from '@/lib/pegPact';
import { cn } from '@/lib/utils';

// Financial Statements › Reports › "Select report template" (prod). Global Templates need a PEG/PACT licence; without one
// the Global tab shows the licence message (prod currently hides the tab; unified per the Dec 2026 PEG/PACT CR).
interface ReportFolder { id: string; name: string; reports: { id: string; name: string }[] }

const MY_REPORT_FOLDERS: ReportFolder[] = [
 { id: 'my-custom', name: 'Custom Report', reports: [] },
 { id: 'my-compilation', name: 'Compilation', reports: [{ id: 'my-eng-report', name: 'Engagement Report' }] },
];

const GLOBAL_REPORT_FOLDERS: ReportFolder[] = [
 { id: 'gl-compilation', name: 'Compilation', reports: [{ id: 'gl-comp-report', name: 'Compilation Engagement Report' }] },
 { id: 'gl-review', name: 'Review', reports: [{ id: 'gl-rev-report', name: 'Review Engagement Report' }] },
 { id: 'gl-audit', name: 'Audit', reports: [{ id: 'gl-aud-report', name: "Independent Auditor's Report" }] },
];

interface SelectReportTemplatePanelProps {
 open: boolean;
 onClose: () => void;
 onAdd: (report: { id: string; name: string; source: 'my' | 'global' }) => void;
}

export function SelectReportTemplatePanel({ open, onClose, onAdd }: SelectReportTemplatePanelProps) {
 const [tab, setTab] = useState<'my' | 'global'>('my');
 const [search, setSearch] = useState('');
 const [expanded, setExpanded] = useState<Set<string>>(new Set(['my-compilation', 'gl-compilation']));
 const [picked, setPicked] = useState<string | null>(null);
 const pegPactSubscribed = usePegPactSubscribed();

 useEffect(() => { if (open) { setTab('my'); setSearch(''); setPicked(null); } }, [open]);
 if (!open) return null;

 const q = search.trim().toLowerCase();
 const folders = (tab === 'my' ? MY_REPORT_FOLDERS : GLOBAL_REPORT_FOLDERS)
 .map(f => ({ ...f, reports: f.reports.filter(r => !q || r.name.toLowerCase().includes(q)) }))
 .filter(f => !q || f.reports.length > 0);
 const blocked = tab === 'global' && !pegPactSubscribed;
 const pickedReport = (tab === 'my' ? MY_REPORT_FOLDERS : GLOBAL_REPORT_FOLDERS).flatMap(f => f.reports).find(r => r.id === picked);

 return (
 <div className="w-80 shrink-0 overflow-hidden border-l border-border bg-card h-full flex flex-col animate-in slide-in-from-right-5 duration-200">
 <div className="flex items-center justify-between px-4 py-3 border-b border-border">
 <h3 className="font-semibold text-base text-foreground">Select report template</h3>
 <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></Button>
 </div>
 <div className="flex border-b border-border">
 {(['my', 'global'] as const).map(t => (
 <button
 key={t}
 onClick={() => { setTab(t); setPicked(null); }}
 className={cn('flex-1 min-w-0 py-2.5 text-sm font-medium text-center whitespace-nowrap border-b-2 -mb-px transition-colors',
 tab === t ? 'text-primary border-primary' : 'text-muted-foreground border-transparent hover:text-foreground')}
 >
 {t === 'my' ? 'My Templates' : 'Global Templates'}
 </button>
 ))}
 </div>
 <div className="px-4 py-2">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
 <Input placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} className="h-9 pl-9" />
 </div>
 </div>
 <div className="flex-1 overflow-y-auto px-2 pb-4">
 {blocked ? (
 <PegPactLicenseMessage size="panel" onBeforeOpenSettings={onClose} />
 ) : folders.length === 0 ? (
 <p className="text-sm text-muted-foreground text-center py-8">No templates found</p>
 ) : folders.map(f => {
 const isOpen = expanded.has(f.id) || !!q;
 return (
 <div key={f.id}>
 <button
 className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-muted text-sm font-semibold transition-colors"
 onClick={() => setExpanded(s => { const n = new Set(s); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; })}
 >
 {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
 <Folder className="h-4 w-4 text-primary shrink-0" />
 <span className="truncate flex-1 text-left">{f.name}</span>
 <span className="text-xs font-normal text-muted-foreground shrink-0">({f.reports.length} reports)</span>
 </button>
 {isOpen && f.reports.map(r => (
 <label key={r.id} className="flex items-center gap-2 ml-6 px-2 py-1.5 rounded-md hover:bg-primary/10 text-sm cursor-pointer">
 <input type="radio" name="report-template" className="accent-primary h-4 w-4" checked={picked === r.id} onChange={() => setPicked(r.id)} />
 <FileText className="h-4 w-4 text-[#be185d] shrink-0" />
 <span className="truncate">{r.name}</span>
 </label>
 ))}
 </div>
 );
 })}
 </div>
 {!blocked && (
 <div className="flex gap-3 p-4 border-t border-border">
 <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
 <Button className="flex-1" disabled={!pickedReport} onClick={() => pickedReport && onAdd({ ...pickedReport, source: tab })}>Add Report</Button>
 </div>
 )}
 </div>
 );
}
