import { useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, Folder } from 'lucide-react';
import { ChecklistIcon } from '@/components/icons/ChecklistIcon';
import { readJsonFromLocalStorage } from '@/lib/safeJson';
import { cn } from '@/lib/utils';
import { getGlobalTemplateChecklist } from '@/lib/globalTemplates';
import { PegPactLicenseMessage } from '@/components/PegPactLicenseMessage';
import { usePegPactSubscribed } from '@/lib/pegPact';
import { TemplatePickerSheet } from '@/components/TemplatePickerSheet';

// Global Templates offered here (same templates as Templates › Checklists › Global Templates). Needs a PEG/PACT licence.
const GLOBAL_CHECKLIST_OPTIONS: { id: string; name: string }[] = [
 { id: 'client-acceptance', name: 'Client acceptance and continuance' },
 { id: 'independence', name: 'Independence' },
 { id: 'knowledge-client-business', name: 'Knowledge of client business' },
 { id: 'planning', name: 'Planning' },
 { id: 'withdrawal', name: 'Withdrawal' },
 { id: 'completion', name: 'Completion' },
];

interface SavedChecklist {
 id: string;
 name: string;
 folderId: string;
 folderName: string;
 data?: any;
}

interface FolderNode {
 id: string;
 name: string;
 checklists: SavedChecklist[];
 isExpanded: boolean;
}

interface AddChecklistSheetProps {
 open: boolean;
 onClose: () => void;
 onSelect: (checklist: SavedChecklist) => void;
}

export function AddChecklistSheet({ open, onClose, onSelect }: AddChecklistSheetProps) {
 const [folders, setFolders] = useState<FolderNode[]>([]);
 const [searchQuery, setSearchQuery] = useState('');
 const [tab, setTab] = useState<'my' | 'global'>('my');
 const [globalExpanded, setGlobalExpanded] = useState(true);
 const pegPactSubscribed = usePegPactSubscribed();

 useEffect(() => {
 if (!open) return;
 const saved = readJsonFromLocalStorage<SavedChecklist[]>('savedChecklists', []);
 // Group by folder (a "-v2" copy is the second version of a form that is listed already, not a template of its own)
 const folderMap = new Map<string, FolderNode>();
 saved.filter(c => !c.id.endsWith('-v2')).forEach(c => {
 if (!folderMap.has(c.folderId)) {
 folderMap.set(c.folderId, {
 id: c.folderId,
 name: c.folderName,
 checklists: [],
 isExpanded: false,
 });
 }
 folderMap.get(c.folderId)!.checklists.push(c);
 });
 setFolders(Array.from(folderMap.values()));
 setSearchQuery('');
 setTab('my');
 }, [open]);

 const toggleFolder = (id: string) => {
 setFolders(prev => prev.map(f => f.id === id ? {...f, isExpanded: !f.isExpanded } : f));
 };

 const filtered = searchQuery.trim()
 ? folders.map(f => ({
...f,
 checklists: f.checklists.filter(c =>
 c.name.toLowerCase().includes(searchQuery.toLowerCase())
 ),
 isExpanded: true,
 })).filter(f => f.checklists.length > 0)
 : folders;

 const q = searchQuery.trim().toLowerCase();
 const globalOptions = GLOBAL_CHECKLIST_OPTIONS.filter(o => !q || o.name.toLowerCase().includes(q));


 return (
 <TemplatePickerSheet
 open={open}
 onOpenChange={v => { if (!v) onClose(); }}
 title="Select a checklist"
 tab={tab}
 onTabChange={setTab}
 search={searchQuery}
 onSearchChange={setSearchQuery}
 >
 {/* Folder list */}
 <div>
 {tab === 'global' && !pegPactSubscribed ? (
 <PegPactLicenseMessage size="panel" onBeforeOpenSettings={onClose} />
 ) : tab === 'global' ? (
 globalOptions.length === 0 ? (
 <p className="text-sm text-muted-foreground text-center py-8">No templates found</p>
 ) : (
 <div>
 <button
 className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-muted text-sm transition-colors"
 onClick={() => setGlobalExpanded(v => !v)}
 >
 {globalExpanded || q ? <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
 <Folder className="h-4 w-4 text-primary flex-shrink-0" />
 <span className="truncate flex-1 text-left">Compilation ({globalOptions.length} checklists)</span>
 </button>
 {(globalExpanded || q) && (
 <div className="ml-5">
 {globalOptions.map(o => (
 <button
 key={o.id}
 className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-primary/10 text-sm transition-colors"
 onClick={() => onSelect({ id: o.id, name: o.name, folderId: 'global-compilation', folderName: 'Compilation', data: getGlobalTemplateChecklist(o.id) })}
 title={o.name}
 >
 <ChecklistIcon className="h-4 w-4 flex-shrink-0" />
 <span className="truncate flex-1 text-left">{o.name}</span>
 </button>
 ))}
 </div>
 )}
 </div>
 )
 ) : filtered.length === 0 ? (
 <p className="text-sm text-muted-foreground text-center py-8">No templates found</p>
 ) : (
 filtered.map(folder => (
 <div key={folder.id}>
 <button
 className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-muted text-sm transition-colors"
 onClick={() => toggleFolder(folder.id)}
 >
 {folder.isExpanded ? (
 <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
 ) : (
 <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
 )}
 <Folder className="h-4 w-4 text-primary flex-shrink-0" />
 <span className="truncate flex-1 text-left">
 {folder.name} ({folder.checklists.length} checklists)
 </span>
 </button>
 {folder.isExpanded && (
 <div className="ml-5">
 {folder.checklists.map(cl => (
 <button
 key={cl.id}
 className={cn(
 "flex items-center gap-2 w-full px-2 py-1.5 rounded-md hover:bg-primary/10 text-sm transition-colors"
 )}
 onClick={() => onSelect(cl)}
 title={cl.name}
 >
 <ChecklistIcon className="h-4 w-4 flex-shrink-0" />
 <span className="truncate flex-1 text-left">{cl.name}</span>
 </button>
 ))}
 </div>
 )}
 </div>
 ))
 )}
 </div>
 </TemplatePickerSheet>
 );
}
