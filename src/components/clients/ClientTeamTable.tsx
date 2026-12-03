import { useState } from "react";
import { Users, Plus, Search, SlidersHorizontal, Trash2, Pencil, Check, X, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StyledCard } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

// ── Client Team ──────────────────────────────────────────────────────────────
// The Client Team card of Add New Client (people table, search and filters, add / edit row, delete confirmation),
// shared with the Client Team tab of a client. The people live in the parent (people / onChange); everything else is local.

const PEOPLE_ROLES = ["Primary contact", "Signing officer"];
// Team type and Access type mirror the client portal / client app (Atin, Nov 30)
const USER_TYPES = [{ value: "internal", label: "Internal" }, { value: "external", label: "External" }] as const;
const ACCESS_TYPES = [{ value: "user", label: "Client User" }, { value: "admin", label: "Client Admin" }] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// `name` is derived (first name + last name, set when a row is confirmed) so everything that reads a person's name keeps working
export type Person = {
  id: string; firstName: string; lastName: string; name: string; title: string; roles: string[]; email: string; phone: string;
  userType: (typeof USER_TYPES)[number]["value"]; access: (typeof ACCESS_TYPES)[number]["value"]; portalAccess: boolean;
};
// `attempted` switches the email messages on after the first Confirm click on that row
type PendingPerson = { mode: "add"; draft: Person; attempted?: boolean } | { mode: "edit"; originalId: string; draft: Person; attempted?: boolean };

let _pid = 0;
// "P1", "P2", ...; an id that is already in `taken` is skipped, so a person added to a team that was saved earlier never reuses a saved id
const newPersonId = (taken: { id: string }[] = []) => {
  let id: string;
  do { id = `P${++_pid}`; } while (taken.some(p => p.id === id));
  return id;
};
const blankPerson = (roles: string[] = [], taken: { id: string }[] = []): Person => ({ id: newPersonId(taken), firstName: "", lastName: "", name: "", title: "", roles, email: "", phone: "", userType: "external", access: "user", portalAccess: false });

// Same formatter as the phone field of Add New Client
const formatNational = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 10);
  if (!d) return "";
  const a = d.slice(0, 3), b = d.slice(3, 6), c = d.slice(6, 10);
  return `(${a}${d.length >= 3 ? ")" : ""}${b ? ` ${b}` : ""}${c ? `-${c}` : ""}`;
};

const PersonEditRow = ({
  draft, emailError, onChange, onConfirm, onCancel,
}: { draft: Person; emailError?: string; onChange: (p: Person) => void; onConfirm: () => void; onCancel: () => void }) => (
  <tr className="bg-primary/[0.03] dark:bg-primary/[0.05] border-b border-border/40">
    <td className="px-4 py-2 w-10"><Checkbox disabled /></td>
    <td className="px-4 py-2 min-w-[120px]"><Input className="h-8 text-sm" placeholder="First name" value={draft.firstName} onChange={e => onChange({ ...draft, firstName: e.target.value })} /></td>
    <td className="px-4 py-2 min-w-[120px]"><Input className="h-8 text-sm" placeholder="Last name" value={draft.lastName} onChange={e => onChange({ ...draft, lastName: e.target.value })} /></td>
    <td className="px-4 py-2 min-w-[140px]"><Input className="h-8 text-sm" placeholder="Title" value={draft.title} onChange={e => onChange({ ...draft, title: e.target.value })} /></td>
    <td className="px-4 py-2 min-w-[180px]">
      <div className="flex flex-wrap gap-1">
        {PEOPLE_ROLES.map(r => {
          const on = draft.roles.includes(r);
          return (
            <button key={r} type="button"
              onClick={() => onChange({ ...draft, roles: on ? draft.roles.filter(x => x !== r) : [...draft.roles, r] })}
              className={`h-7 px-2.5 rounded-full border text-xs font-medium transition-colors ${on ? "border-[#1C63A6] bg-[#1C63A6]/10 text-[#1C63A6]" : "border-border text-muted-foreground hover:bg-muted"}`}>
              {r}
            </button>
          );
        })}
      </div>
    </td>
    <td className="px-4 py-2 min-w-[200px]">
      <Input className="h-8 text-sm" type="email" placeholder="name@company.com" value={draft.email} onChange={e => onChange({ ...draft, email: e.target.value })} />
      {emailError && <p className="text-xs text-destructive mt-1">{emailError}</p>}
    </td>
    <td className="px-4 py-2 min-w-[160px]"><Input className="h-8 text-sm" placeholder="(000) 000-0000" value={draft.phone} onChange={e => onChange({ ...draft, phone: formatNational(e.target.value) })} /></td>
    <td className="px-4 py-2 min-w-[120px]">
      <Select value={draft.userType} onValueChange={v => onChange({ ...draft, userType: v as Person["userType"] })}>
        <SelectTrigger className="h-8 text-sm data-[placeholder]:text-muted-foreground/70"><SelectValue /></SelectTrigger>
        <SelectContent>
          {USER_TYPES.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </td>
    <td className="px-4 py-2 min-w-[120px]">
      <Select value={draft.access} onValueChange={v => onChange({ ...draft, access: v as Person["access"] })}>
        <SelectTrigger className="h-8 text-sm data-[placeholder]:text-muted-foreground/70"><SelectValue /></SelectTrigger>
        <SelectContent>
          {ACCESS_TYPES.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </td>
    <td className="sticky right-0 z-10 bg-card bg-[linear-gradient(hsl(var(--primary)/0.03),hsl(var(--primary)/0.03))] dark:bg-[linear-gradient(hsl(var(--primary)/0.05),hsl(var(--primary)/0.05))] shadow-[inset_1px_0_0_hsl(var(--border)/0.4)] px-4 py-2">
      <div className="flex items-center gap-0.5">
        <button type="button" aria-label="Confirm" onClick={onConfirm} disabled={!draft.firstName.trim() || !draft.lastName.trim() || !draft.email.trim()}
          className="p-1.5 hover:bg-muted rounded-lg transition-colors text-green-600 dark:text-green-400 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent">
          <Check className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Cancel" onClick={onCancel} className="p-1.5 hover:bg-muted rounded-lg transition-colors text-destructive">
          <X className="h-4 w-4" />
        </button>
      </div>
    </td>
  </tr>
);

type ClientTeamTableProps = {
  people: Person[];
  onChange: (people: Person[]) => void;
  // Add New Client: opens a row for the Primary contact on the first render while the team is still empty
  startWithAddRow?: boolean;
  // Red line under the table, e.g. "At least one Primary contact is required"
  error?: string;
};

export function ClientTeamTable({ people, onChange, startWithAddRow, error }: ClientTeamTableProps) {
  const [pendingPerson, setPendingPerson] = useState<PendingPerson | null>(() => (startWithAddRow && people.length === 0 ? { mode: "add", draft: blankPerson(["Primary contact"], people) } : null));
  const [selectedPeople, setSelectedPeople] = useState<Set<string>>(new Set());
  const [teamSearch, setTeamSearch] = useState("");
  const [teamTypeFilter, setTeamTypeFilter] = useState<Person["userType"][]>([]);
  const [accessTypeFilter, setAccessTypeFilter] = useState<Person["access"][]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteInfo, setDeleteInfo] = useState<{ ids: string[]; title: string; note: string }>({ ids: [], title: "", note: "" });

  // Row validation on Confirm, besides the required fields: email format, then unique among the people already in the table
  const personEmailError = (pp: PendingPerson) => {
    const email = pp.draft.email.trim().toLowerCase();
    if (!email) return "";
    if (!EMAIL_RE.test(email)) return "Enter a valid email";
    const editingId = pp.mode === "edit" ? pp.originalId : "";
    return people.some(p => p.id !== editingId && p.email.trim().toLowerCase() === email) ? "Email already added" : "";
  };
  const confirmPerson = () => {
    if (!pendingPerson) return;
    if (personEmailError(pendingPerson)) { setPendingPerson({ ...pendingPerson, attempted: true }); return; }
    const d = pendingPerson.draft;
    const person: Person = { ...d, firstName: d.firstName.trim(), lastName: d.lastName.trim(), title: d.title.trim(), email: d.email.trim() };
    person.name = `${person.firstName} ${person.lastName}`.trim();
    if (pendingPerson.mode === "add") onChange([...people, person]);
    else onChange(people.map(p => (p.id === pendingPerson.originalId ? person : p)));
    setPendingPerson(null);
  };
  const startAddPerson = () => { if (!pendingPerson) setPendingPerson({ mode: "add", draft: blankPerson([], people) }); };
  const startEditPerson = (p: Person) => { if (!pendingPerson) setPendingPerson({ mode: "edit", originalId: p.id, draft: { ...p } }); };
  // The row trash and the header Delete both ask first: one person shows their name, several show the count
  const askDeletePeople = (ids: string[]) => {
    const target = people.filter(p => ids.includes(p.id));
    if (target.length === 0) return;
    const one = target.length === 1;
    setDeleteInfo({
      ids: target.map(p => p.id),
      title: one ? `Are you sure you want to delete “${target[0].name}”?` : `Are you sure you want to delete ${target.length} people?`,
      note: one ? "This person will be removed from the Client Team." : "These people will be removed from the Client Team.",
    });
    setShowDeleteConfirm(true);
  };
  const confirmDeletePeople = () => {
    onChange(people.filter(p => !deleteInfo.ids.includes(p.id)));
    setSelectedPeople(prev => { const n = new Set(prev); deleteInfo.ids.forEach(id => n.delete(id)); return n; });
    // An edit row left open for a person who was just deleted would have nothing to save into, and "Add person" stays disabled while a row is open
    if (pendingPerson?.mode === "edit" && deleteInfo.ids.includes(pendingPerson.originalId)) setPendingPerson(null);
    setShowDeleteConfirm(false);
  };
  // Search and the two filters only hide rows (the selection is left alone); the row being edited always stays, and the add row is not part of this list
  const teamQuery = teamSearch.trim().toLowerCase();
  const teamFiltering = teamQuery !== "" || teamTypeFilter.length > 0 || accessTypeFilter.length > 0;
  const matchesTeamFilters = (p: Person) =>
    (!teamQuery || [`${p.firstName} ${p.lastName}`, p.title, p.email].some(v => v.toLowerCase().includes(teamQuery))) &&
    (teamTypeFilter.length === 0 || teamTypeFilter.includes(p.userType)) &&
    (accessTypeFilter.length === 0 || accessTypeFilter.includes(p.access));
  const visiblePeople = people.filter(p => (pendingPerson?.mode === "edit" && pendingPerson.originalId === p.id) || matchesTeamFilters(p));
  const visibleSelected = visiblePeople.filter(p => selectedPeople.has(p.id));

  return (
    <>
      <StyledCard className="p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Client Team</h3>
          </div>
          <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full">{`${people.length} User`}</span>
          <div className="ml-auto">
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search team" value={teamSearch} onChange={e => setTeamSearch(e.target.value)} className="pl-9 w-44 h-9 text-sm" />
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Filter team">
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-56 p-1">
                  <p className="px-2.5 pb-1 pt-2.5 text-xs font-semibold uppercase text-muted-foreground">Team type</p>
                  {USER_TYPES.map(o => (
                    <label key={o.value} className="flex items-center gap-2 px-2.5 py-1.5 text-sm rounded select-none transition-colors cursor-pointer text-foreground hover:bg-muted">
                      <Checkbox checked={teamTypeFilter.includes(o.value)}
                        onCheckedChange={v => setTeamTypeFilter(prev => (v === true ? [...prev, o.value] : prev.filter(x => x !== o.value)))} />
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    </label>
                  ))}
                  <p className="px-2.5 pb-1 pt-2.5 text-xs font-semibold uppercase text-muted-foreground">Access type</p>
                  {ACCESS_TYPES.map(o => (
                    <label key={o.value} className="flex items-center gap-2 px-2.5 py-1.5 text-sm rounded select-none transition-colors cursor-pointer text-foreground hover:bg-muted">
                      <Checkbox checked={accessTypeFilter.includes(o.value)}
                        onCheckedChange={v => setAccessTypeFilter(prev => (v === true ? [...prev, o.value] : prev.filter(x => x !== o.value)))} />
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    </label>
                  ))}
                </PopoverContent>
              </Popover>
              <button type="button" onClick={startAddPerson} disabled={!!pendingPerson}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-[10px] bg-[#1C63A6] text-white hover:bg-[#1a5a9e] disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <Plus className="h-4 w-4" />Add person
              </button>
              <Button variant="outline" onClick={() => askDeletePeople(visibleSelected.map(p => p.id))} disabled={visibleSelected.length === 0} className="h-9 px-3 gap-1.5 text-sm">
                <Trash2 className="h-4 w-4" />Delete
              </Button>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 border-b border-border">
                <th className="text-left px-4 py-3 w-10">
                  <Checkbox
                    checked={visiblePeople.length > 0 && visiblePeople.every(p => selectedPeople.has(p.id))}
                    onCheckedChange={v => setSelectedPeople(prev => { const n = new Set(prev); visiblePeople.forEach(p => (v ? n.add(p.id) : n.delete(p.id))); return n; })}
                  />
                </th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">First name<span className="text-destructive ml-0.5">*</span></th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Last name<span className="text-destructive ml-0.5">*</span></th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Title</th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground">Roles</th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Email<span className="text-destructive ml-0.5">*</span></th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Business Phone</th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    Team type
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-md space-y-1">
                        <p>Internal – For your in-house team members directly working with the accounting firm.</p>
                        <p>External – For third-party collaborators, contractors, or external partners involved in accounting tasks.</p>
                      </TooltipContent>
                    </Tooltip>
                  </span>
                </th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Access type</th>
                <th className="sticky right-0 z-10 bg-card bg-[linear-gradient(hsl(var(--muted)/0.6),hsl(var(--muted)/0.6))] shadow-[inset_1px_0_0_hsl(var(--border))] text-left px-4 py-3 text-sm font-semibold text-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visiblePeople.map(p =>
                pendingPerson?.mode === "edit" && pendingPerson.originalId === p.id ? (
                  <PersonEditRow key={p.id} draft={pendingPerson.draft}
                    emailError={pendingPerson.attempted ? personEmailError(pendingPerson) : ""}
                    onChange={d => setPendingPerson({ ...pendingPerson, draft: d })}
                    onConfirm={confirmPerson} onCancel={() => setPendingPerson(null)} />
                ) : (
                  <tr key={p.id} className="group hover:bg-muted/40 transition-colors border-b border-border/40">
                    <td className="px-4 py-3 w-10">
                      <Checkbox checked={selectedPeople.has(p.id)}
                        onCheckedChange={() => setSelectedPeople(prev => { const n = new Set(prev); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground whitespace-nowrap">{p.firstName}</td>
                    <td className="px-4 py-3 text-sm font-medium text-foreground whitespace-nowrap">{p.lastName || "—"}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{p.title || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.roles.length === 0 ? <span className="text-muted-foreground">—</span> : p.roles.map(r => (
                          <span key={r} className="inline-flex items-center px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">{r}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{p.email}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{p.phone || "—"}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{USER_TYPES.find(o => o.value === p.userType)?.label}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{ACCESS_TYPES.find(o => o.value === p.access)?.label}</td>
                    <td className="sticky right-0 z-10 bg-card group-hover:bg-[linear-gradient(hsl(var(--muted)/0.4),hsl(var(--muted)/0.4))] shadow-[inset_1px_0_0_hsl(var(--border)/0.4)] px-4 py-3">
                      <div className="flex items-center gap-0.5">
                        <button type="button" aria-label={`Edit ${p.name}`} onClick={() => startEditPerson(p)} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
                          <Pencil className="h-4 w-4 text-link" />
                        </button>
                        <button type="button" aria-label={`Delete ${p.name}`} onClick={() => askDeletePeople([p.id])} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              )}
              {teamFiltering && visiblePeople.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-sm text-muted-foreground">No team members match</td></tr>
              )}
              {pendingPerson?.mode === "add" && (
                <PersonEditRow draft={pendingPerson.draft}
                  emailError={pendingPerson.attempted ? personEmailError(pendingPerson) : ""}
                  onChange={d => setPendingPerson({ ...pendingPerson, draft: d })}
                  onConfirm={confirmPerson} onCancel={() => setPendingPerson(null)} />
              )}
            </tbody>
          </table>
        </div>
        {error && <p className="text-xs text-destructive mt-2">{error}</p>}
      </StyledCard>
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteInfo.title}</AlertDialogTitle>
            <AlertDialogDescription className="sr-only">{deleteInfo.note}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeletePeople}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
