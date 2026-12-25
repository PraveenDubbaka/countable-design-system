import React, { useState, useEffect, useRef } from "react";
import xeroLogo from "@/assets/xero-logo.png";
import { canSendInvites } from "@/lib/permissions";
import { useColumnLayout, DraggableTh } from "@/hooks/useColumnLayout";
import { cn } from "@/lib/utils";
import { SHOW_REGION_LABELS, SHOW_MULTI_OFFICE, activeFirmIdOrMain } from "@/lib/featureFlags";

function Highlight({ text, query }: { text: string; query: string }) {
 if (!query.trim()) return <>{text}</>;
 const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
 const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
 return (
 <>
 {parts.map((part, i) =>
 part.toLowerCase() === query.toLowerCase() ? (
 <mark key={i} className="search-highlight rounded-sm px-0.5 not-italic">{part}</mark>
 ) : (
 <span key={i}>{part}</span>
 )
 )}
 </>
 );
}
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { Search, Pencil, Trash2, Download, Mail, ClipboardPlus, UserPlus, RefreshCw, Users, UserX, UserCheck, Clock, UsersRound, Globe2, Check, ChevronDown, Wrench, ArchiveRestore } from "lucide-react";
import { CURRENT_USER } from "@/lib/useTimeEntries";
import { ExpandableIconButton } from "@/components/ui/expandable-icon-button";
import { ManageColumnsSubmenu } from "@/components/ManageColumnsSubmenu";
import { ColFilterHeader } from "@/components/clients/ColFilterHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Layout } from "@/components/Layout";
import { StyledCard } from "@/components/ui/card";
import { ClientRightPanel } from "@/components/ClientRightPanel";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Anchor as PopoverAnchor } from "@radix-ui/react-popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import intuitQuickbooksLogo from "@/assets/intuit-quickbooks-logo.svg";
import { clientsData, loadClients, Client } from "@/data/clientsData";
import { REGION_OPTIONS } from "@/data/regionOptions";
import { getClientSourceIntegration, CLIENT_CONNECTION_EVENT } from "@/lib/clientSource";
import { formatEntityName, clientNameChoice } from "@/lib/entityName";
import { resolveEntityType } from "@/lib/entityTypes";
import { SourceConnectionModal } from "@/components/SourceConnectionModal";
import { accountingProviders } from "@/lib/accountingProviders";

function getActiveFirm() {
  try {
    const profiles = JSON.parse(localStorage.getItem("firmProfiles") || "[]");
    const id = activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
    return profiles.find((f: { id: string; region: string; name: string }) => f.id === id) as { id: string; region: "ca" | "us"; name: string } ?? { id: "firm-ca-1", region: "ca" as const, name: "Maple Grove Accounting PC" };
  } catch {
    return { id: "firm-ca-1", region: "ca" as const, name: "Maple Grove Accounting PC" };
  }
}

// Sample partners data for the dropdown
const partners = [
 { id: "cpt-10176", name: "Cpt Group", email: "cpt10176canada@yopmail.com", role: "cpt-10176", color: "bg-emerald-500" },
 { id: "tp-1", name: "Test Plaid pla", email: "testplaid@yopmail.com", role: "mrt", color: "bg-gray-400" },
 { id: "st-1", name: "Staff Test", email: "stafftest@yopmail.com", role: "HV", color: "bg-emerald-500" },
 { id: "nj-1", name: "nimma joel", email: "nimmab@yopmail.com", role: "kio", color: "bg-indigo-500" },
 { id: "mh-1", name: "Monte Heilig", email: "ptgamarv36mosagnte@gmail.com", role: "Senior Manager", color: "bg-amber-600" },
 { id: "ja-1", name: "Jangaiah Arige", email: "ptgamarv36jangaiadah@gmail.com", role: "Manager", color: "bg-lime-500" },
 { id: "jl-1", name: "Jude Law", email: "ptgamarv36judedad@gmail.com", role: "Staff", color: "bg-purple-500" },
 { id: "jd-1", name: "Joey doem", email: "joey.team@yopmail.com", role: "", color: "bg-teal-500" },
];

// What the Industry column shows and filters on: the NAICS pick, else the typed industry, else the older industry type.
const industryOf = (c: Client) => c.naics || c.industryDescription || c.industryType || "";

const acceptedCount = clientsData.filter(c => c.status === 'Accepted').length;
const pendingCount = clientsData.filter(c => c.status === 'Invite Now' || c.status === 'Pending').length;
const caCount = clientsData.filter(c => c.clientCountry === 'ca').length;
const usCount = clientsData.filter(c => c.clientCountry === 'us').length;

const stats = [
 { label: "Active Clients", value: String(acceptedCount) },
 { label: "Pending Clients", value: String(pendingCount) },
 { label: "Total Clients", value: String(clientsData.length) },
 { label: "Canada / US", value: `${caCount} / ${usCount}` },
];

const StatusBadge = ({ status }: { status: string }) => {
 const getStatusVariant = () => {
 switch (status) {
 case "Accepted":
 return "accepted" as const;
 case "Invite Now":
 return "inviteNow" as const;
 default:
 return "secondary" as const;
 }
 };
 return <Badge variant={getStatusVariant()}>{status}</Badge>;
};

const IntegrationCell = ({ type, onConnect }: { type: string; onConnect?: () => void }) => {
 // The row is clickable (selects the client), so the connect / manage buttons must not bubble up to it.
 const open = (e: React.MouseEvent) => { e.stopPropagation(); onConnect?.(); };
 if (type === "connect" || type === "none") {
 return <Button variant="outline" size="sm" className="h-7 text-xs font-medium" onClick={open}>Connect</Button>;
 }
 const badgeClasses = "inline-flex items-center justify-center h-7 w-20 px-1 bg-card dark:bg-[hsl(var(--m3-inverse-surface))] border border-border rounded-sm cursor-pointer hover:bg-muted hover:border-foreground/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
 if (type === "xero") {
 return (
 <button type="button" aria-label="Manage Xero connection" onClick={open} className={`${badgeClasses} gap-1`}>
 <img src={xeroLogo} alt="Xero" className="h-4" />
 <span className="text-xs font-medium text-foreground dark:text-[hsl(var(--m3-inverse-on-surface))]">Xero</span>
 </button>
 );
 }
 if (type === "quickbooks") {
 return <button type="button" aria-label="Manage QuickBooks connection" onClick={open} className={badgeClasses}><img src={intuitQuickbooksLogo} alt="Intuit QuickBooks" className="h-4" /></button>;
 }
 if (type === "sage") return <button type="button" aria-label="Manage Sage connection" onClick={open} className={badgeClasses}><img src={accountingProviders.sage.logo} alt="Sage" className="h-5" /></button>;
 return null;
};

const FRAMEWORK_LABELS: Record<string, string> = { ASPE: "Accounting Standards for Private Enterprises (ASPE)" };

// "Federal — CBCA", or the province / state name from the list Add Client uses.
const jurisdictionLabel = (c: Client) => {
 if (!c.jurisdiction) return "";
 if (c.jurisdiction === "federal") return "Federal — CBCA";
 return REGION_OPTIONS[c.clientCountry]?.find(r => r.value === c.jurisdiction)?.label ?? c.jurisdiction;
};

// Team type / Access type labels as in Add Client; the old stored access value "normal" reads as Client User
const teamTypeLabel = (t?: string) => (t === "internal" ? "Internal" : t === "external" ? "External" : "");
const accessTypeLabel = (a?: string) => (a === "admin" ? "Client Admin" : a ? "Client User" : "");

const textCell = (value?: string | null) => (
 <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">{value || '—'}</td>
);

// Soft tints with dark text, each with an opaque dark-mode variant (a translucent one would show the previous avatar through the overlap); every pair passes AA (4.5:1) in light and dark. A person always gets the same one: it is picked from their email (id if none).
const AVATAR_COLORS = [
 "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-100",
 "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-100",
 "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-100",
 "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-100",
 "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-100",
 "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
 "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-100",
 "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-100",
];
const avatarColor = (key: string) => {
 let h = 2166136261;
 for (const ch of String(key).toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
 return AVATAR_COLORS[(h >>> 0) % AVATAR_COLORS.length];
};
// First letter of first + last name, else the first letters of the first two words of the name
const initialsOf = (p: NonNullable<Client["people"]>[number]) => {
 const f = p.firstName?.trim(), l = p.lastName?.trim();
 return (f && l ? f[0] + l[0] : p.name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("")).toUpperCase();
};

// Up to three overlapped initials avatars plus "+N" that open the client's team (read-only). The row is clickable (selects the client),
// so clicks on the trigger and inside the list must not bubble up to it.
const ClientTeamCell = ({ clientId, people }: { clientId: string; people: Client["people"] }) => {
 const list = people ?? [];
 if (list.length === 0) return <span className="text-sm text-foreground">—</span>;
 const avatar = "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ring-2 ring-card";
 return (
  <Popover>
   <PopoverTrigger asChild>
    <button type="button" onClick={e => e.stopPropagation()} className="inline-flex items-center -space-x-1.5 cursor-pointer">
     {list.slice(0, 3).map(p => <span key={p.id} title={p.name} className={`${avatar} ${avatarColor(p.email || p.id)}`}>{initialsOf(p)}</span>)}
     {list.length > 3 && <span className={`${avatar} bg-muted text-foreground`}>+{list.length - 3}</span>}
    </button>
   </PopoverTrigger>
   <PopoverContent className="w-72 p-1 bg-card" align="start" onClick={e => e.stopPropagation()}>
    <div className="max-h-[60vh] overflow-y-auto">
     {list.map(p => {
      const access = [teamTypeLabel(p.userType), accessTypeLabel(p.access)].filter(Boolean).join(" · ");
      return (
       <div key={p.id} className="px-2.5 py-2 border-b border-border/40 last:border-b-0">
        <p className="text-sm font-medium text-foreground">{p.name}</p>
        <p className="text-xs text-primary mt-1 truncate">{p.email}</p>
        {access && <p className="text-xs text-muted-foreground">{access}</p>}
       </div>
      );
     })}
    </div>
    <div className="px-2.5 py-2 border-t border-border/40">
     <Link to={`/clients/${clientId}?tab=team`} className="text-sm text-link hover:underline">Manage team</Link>
    </div>
   </PopoverContent>
  </Popover>
 );
};

// One entry per movable table column: header (optionally a filter header), and the cell for a client.
// Checkbox (first) and Actions (last) are fixed and are not part of this list.
type ClientColumn = {
 id: string;
 label: string;
 header?: React.ReactNode;
 cell: (client: Client) => React.ReactNode;
};

// The unique-ID column: always shown, cannot be hidden in Manage grid.
const LOCKED_COLUMNS = ["clientId"];

// Off until someone turns them on in Manage columns: the extra Add Client fields, then Group, Country and Industry.
// Atin, Dec 24: Operating Name (DBA) shows as its own column beside Entity Name; Group is visible so the grid can be filtered by group.
const DEFAULT_HIDDEN_COLUMNS = ["legalEntityName", "jurisdiction", "incorporationDate", "fiscalYearEnd", "businessNumber", "reportingFramework", "businessPhone", "website", "country", "industry"];

export default function Clients() {
 const navigate = useNavigate();
 const [searchQuery, setSearchQuery] = useState("");
 const [partnerSearch, setPartnerSearch] = useState("");
 // The Actions menu opens the partner picker (anchored to its button) and holds the Manage columns submenu, which closes the
 // whole menu itself on Save / Cancel (so the menu's open state is controlled). The picker opens once the menu has closed
 // (nextPanel): opened while the menu's focus trap is still on, it loses the focus and closes.
 const actionsRef = useRef<HTMLButtonElement>(null);
 const [actionsOpen, setActionsOpen] = useState(false);
 const nextPanel = useRef<"partner" | null>(null);
 const [partnerOpen, setPartnerOpen] = useState(false);
 const partnerClickedOutside = useRef(false);
 const [activeTab, setActiveTab] = useState("my-clients");
 const [selectedClient, setSelectedClient] = useState<string | null>(null);
 const [clientList, setClientList] = useState<Client[]>(() => loadClients());
 const [countryFilter, setCountryFilter] = useState<"all" | "ca" | "us">("all");
 const [industryFilter, setIndustryFilter] = useState<string>("all");
 const [groupFilter, setGroupFilter] = useState<string>("__all__");
 // Atin, Dec 24: "filter by group. And sort by group" (Group column header)
 const [groupSort, setGroupSort] = useState<"none" | "asc" | "desc">("none");
 const [activeFirm, setActiveFirm] = useState(getActiveFirm);
 useEffect(() => {
  const handler = () => setActiveFirm(getActiveFirm());
  window.addEventListener("firmSwitched", handler);
  return () => window.removeEventListener("firmSwitched", handler);
 }, []);
 useEffect(() => {
  setCountryFilter(activeFirm.region);
 }, [activeFirm.region]);
 // A client connection can change from the modal below (or elsewhere), so re-render the badges when it does.
 const [, setConnVersion] = useState(0);
 const [connectingClient, setConnectingClient] = useState<Client | null>(null);
 const connectingType = connectingClient ? (getClientSourceIntegration(connectingClient.entityName) ?? "none") : "none";
 const connectingProvider = connectingType === "quickbooks" || connectingType === "xero" || connectingType === "sage" ? connectingType : null;
 useEffect(() => {
  const bump = () => setConnVersion(v => v + 1);
  window.addEventListener(CLIENT_CONNECTION_EVENT, bump);
  return () => window.removeEventListener(CLIENT_CONNECTION_EVENT, bump);
 }, []);

 const allGroups = Array.from(new Set(clientList.map(c => c.groupName).filter((g): g is string => !!g))).sort();
 const allIndustries = Array.from(new Set(clientList.map(industryOf).filter(Boolean))).sort();

 // Tabs as in prod: My Clients = the signed-in user is the client's partner; Unassigned = no assigned partner; Archived = archived clients.
 // All Clients and Unassigned still list archived clients (their row actions shrink to Delete), as prod does.
 const inTab = (c: Client) =>
  activeTab === "my-clients" ? (c.assignedPartner === CURRENT_USER.name || c.engagementPartner === CURRENT_USER.name)
  : activeTab === "unassigned" ? !c.assignedPartner
  : activeTab === "archived" ? c.status === "Archived"
  : true;
 const tabClients = clientList.filter(inTab);
 const filtersActive = searchQuery.trim() !== "" || industryFilter !== "all" || groupFilter !== "__all__";

 const unsortedClients = tabClients
  .filter(c => countryFilter === "all" || c.clientCountry === countryFilter)
  .filter(c => industryFilter === "all" || industryOf(c) === industryFilter)
  .filter(c => groupFilter === "__all__" || (groupFilter === "__none__" ? !c.groupName : c.groupName === groupFilter))
  .filter(c =>
   c.entityName.toLowerCase().includes(searchQuery.toLowerCase()) ||
   (c.dbaName ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
   (c.clientCode ?? c.id).toLowerCase().includes(searchQuery.toLowerCase()) ||
   c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );
 // Sorting by group keeps clients without a group last either way
 const filteredClients = groupSort === "none" ? unsortedClients : [...unsortedClients].sort((a, b) => {
  if (!a.groupName !== !b.groupName) return a.groupName ? -1 : 1;
  const cmp = (a.groupName ?? "").localeCompare(b.groupName ?? "");
  return groupSort === "asc" ? cmp : -cmp;
 });

 const handleCreateEngagement = (clientId: string, e: React.MouseEvent) => {
 e.stopPropagation();
 navigate("/engagements/create-new", { state: { clientId } });
 };

 const handleDeleteClient = (clientId: string, e: React.MouseEvent) => {
 e.stopPropagation();
 setClientList(prev => prev.filter(c => c.id !== clientId));
 toast.success(`Client ${clientId} deleted`);
 };

 const handleUnarchiveClient = (clientId: string, e: React.MouseEvent) => {
 e.stopPropagation();
 setClientList(prev => prev.map(c => (c.id === clientId ? { ...c, status: 'Invite Now' as const } : c)));
 toast.success("Client unarchived");
 };

 const handleEditClient = (clientId: string, e: React.MouseEvent) => {
 e.stopPropagation();
 navigate(`/clients/${clientId}/edit`);
 };

 const handleSendInvite = (clientId: string, e: React.MouseEvent) => {
 e.stopPropagation();
 setClientList(prev => prev.map(c => (c.id === clientId ? { ...c, status: 'Pending' as const } : c)));
 toast.success("Portal invite sent");
 };

 const tabs = [
 { id: "my-clients", label: "My Clients" },
 { id: "all-clients", label: "All Clients" },
 { id: "unassigned", label: "Unassigned" },
 { id: "archived", label: "Archived" },
 ];

 const selectedClientData = clientsData.find(c => c.id === selectedClient);

 const filterOption = (value: string, label: string, current: string, onClick: () => void) => (
 <button
  key={value}
  onClick={onClick}
  className={cn(
   "w-full text-left px-2.5 py-1.5 text-xs rounded flex items-center gap-2 transition-colors whitespace-nowrap",
   current === value ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted text-foreground"
  )}
 >
  {current === value ? <Check className="h-3 w-3 flex-shrink-0" /> : <span className="h-3 w-3 flex-shrink-0" />}
  {label}
 </button>
 );

 // Column config drives both the header and the row cells; order and visibility live in state (not persisted).
 const columns: ClientColumn[] = [
  { id: "clientId", label: "Client ID", cell: client => (
   <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap"><Highlight text={client.clientCode ?? client.id} query={searchQuery} /></td>
  ) },
  { id: "entityName", label: "Entity Name", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap">
    <Link to={`/clients/${client.id}`} className="text-sm text-link font-medium hover:underline" onClick={e => e.stopPropagation()}>
     <Highlight text={client.entityName} query={searchQuery} />
    </Link>
   </td>
  ) },
  { id: "dbaName", label: "Operating Name (DBA)", cell: client => (
   <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">{client.dbaName ? <Highlight text={client.dbaName} query={searchQuery} /> : "-"}</td>
  ) },
  { id: "group", label: "Group",
   header: (
    <ColFilterHeader label="Group" active={groupFilter !== "__all__" || groupSort !== "none"}>
     <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Sort</p>
     {filterOption("asc", "Group A → Z", groupSort, () => setGroupSort(groupSort === "asc" ? "none" : "asc"))}
     {filterOption("desc", "Group Z → A", groupSort, () => setGroupSort(groupSort === "desc" ? "none" : "desc"))}
     <div className="my-1 h-px bg-border" />
     <p className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Filter</p>
     {filterOption("__all__", "All Groups", groupFilter, () => setGroupFilter("__all__"))}
     {filterOption("__none__", "No group", groupFilter, () => setGroupFilter("__none__"))}
     {allGroups.map(g => filterOption(g, g, groupFilter, () => setGroupFilter(g)))}
    </ColFilterHeader>
   ),
   cell: client => <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">{client.groupName || '—'}</td> },
  { id: "entityType", label: "Entity Type", cell: client => {
   // "<Entity type> · <ACRONYM>", the full name on hover (entityTypes.ts maps the older stored values on read)
   const { typeLabel, subType } = resolveEntityType(client);
   return (
    <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">
     {typeLabel}
     {subType && (
      <> · {subType.acronym ? (
       <Tooltip>
        <TooltipTrigger asChild><span className="cursor-help">{subType.acronym}</span></TooltipTrigger>
        <TooltipContent>{subType.label}</TooltipContent>
       </Tooltip>
      ) : subType.label}</>
     )}
    </td>
   );
  } },
  { id: "status", label: "Status", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap"><StatusBadge status={client.status} /></td>
  ) },
  { id: "integrations", label: "Integrations", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap">
    <IntegrationCell
     type={getClientSourceIntegration(client.entityName) ?? (client.integration === "connect" ? "connect" : "none")}
     onConnect={() => setConnectingClient(client)}
    />
   </td>
  ) },
  { id: "engagements", label: "Engagements", cell: client => (
   <td className="px-6 py-2 text-sm text-primary font-medium text-center whitespace-nowrap">{client.engagements.length}</td>
  ) },
  { id: "clientTeam", label: "Client Team", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap"><ClientTeamCell clientId={client.id} people={client.people} /></td>
  ) },
  { id: "assignedPartner", label: "Assigned Partner", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap">
    <div className="flex items-center gap-1">
     <span className="text-sm text-primary">{client.assignedPartner || '-'}</span>
     <Users className="h-3.5 w-3.5 text-primary" />
    </div>
   </td>
  ) },
  { id: "assignedTeam", label: "Assigned Manager", cell: client => textCell(client.engagementManager) },
  { id: "contactName", label: "Contact Name", cell: client => (
   <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">{client.contactName}</td>
  ) },
  { id: "email", label: "Email", cell: client => (
   <td className="px-6 py-2 text-sm text-link cursor-pointer hover:underline whitespace-nowrap"><Highlight text={client.email} query={searchQuery} /></td>
  ) },
  { id: "cellPhone", label: "Cell Phone", cell: client => (
   <td className="px-6 py-2 text-sm text-foreground whitespace-nowrap">{client.cellPhone || '-'}</td>
  ) },
  { id: "repository", label: "Repository", cell: client => (
   <td className="px-6 py-2 whitespace-nowrap">
    <span className="text-sm text-link cursor-pointer hover:underline">{client.repository}</span>
   </td>
  ) },
  { id: "legalEntityName", label: "Legal Entity Name", cell: client => textCell(client.legalEntityName) },
  { id: "jurisdiction", label: "Jurisdiction", cell: client => textCell(jurisdictionLabel(client)) },
  { id: "incorporationDate", label: "Incorporation Date", cell: client => textCell(client.incorporationDate) },
  { id: "fiscalYearEnd", label: "Fiscal Year-End", cell: client => textCell(client.fiscalYearEnd) },
  { id: "businessNumber", label: "Business Number", cell: client => textCell(client.businessNumber) },
  { id: "reportingFramework", label: "Reporting Framework", cell: client => textCell(client.reportingFramework && (FRAMEWORK_LABELS[client.reportingFramework] ?? client.reportingFramework)) },
  { id: "businessPhone", label: "Business Phone", cell: client => textCell(client.businessPhone) },
  { id: "website", label: "Website", cell: client => textCell(client.website) },
  { id: "country", label: "Country",
   header: (
    <ColFilterHeader label="Country" active={countryFilter !== "all"}>
     {filterOption("all", "All", countryFilter, () => setCountryFilter("all"))}
     {filterOption("ca", "🇨🇦 Canada", countryFilter, () => setCountryFilter("ca"))}
     {filterOption("us", "🇺🇸 United States", countryFilter, () => setCountryFilter("us"))}
    </ColFilterHeader>
   ),
   cell: client => (
    <td className="px-4 py-2 text-sm whitespace-nowrap">
     <span className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border",
      client.clientCountry === "us"
       ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800/40"
       : "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800/40"
     )}>
      {client.clientCountry === "us" ? (SHOW_REGION_LABELS ? "🇺🇸 US" : "US") : (SHOW_REGION_LABELS ? "🇨🇦 CA" : "CA")}
     </span>
    </td>
   ) },
  { id: "industry", label: "Industry",
   header: (
    <ColFilterHeader label="Industry" active={industryFilter !== "all"}>
     {filterOption("all", "All Industries", industryFilter, () => setIndustryFilter("all"))}
     {allIndustries.map(ind => filterOption(ind, ind, industryFilter, () => setIndustryFilter(ind)))}
    </ColFilterHeader>
   ),
   cell: client => textCell(industryOf(client)) },
 ];

 const layout = useColumnLayout("clients-columns-v3", columns.map(c => c.id), DEFAULT_HIDDEN_COLUMNS);
 const { columnOrder, hiddenColumns } = layout;

 const visibleColumns = columnOrder
  .filter(id => LOCKED_COLUMNS.includes(id) || !hiddenColumns.has(id))
  .map(id => columns.find(c => c.id === id))
  .filter((c): c is ClientColumn => !!c);

 const renderClientRow = (client: Client) => (
  <tr
   key={client.id}
   className={`hover:bg-muted/50 transition-colors group cursor-pointer max-h-[50px] ${selectedClient === client.id ? 'bg-primary/5' : ''}`}
   style={{ maxHeight: '50px' }}
   onClick={() => setSelectedClient(client.id)}
  >
   <td className="px-6 py-2 whitespace-nowrap">
    <Checkbox checked={selectedClient === client.id} />
   </td>
   {visibleColumns.map(col => <React.Fragment key={col.id}>{col.cell(client)}</React.Fragment>)}
   <td className={`sticky right-0 z-[1] w-[140px] min-w-[140px] max-w-[140px] align-middle bg-card group-hover:bg-[linear-gradient(hsl(var(--muted)/0.5),hsl(var(--muted)/0.5))] shadow-[inset_1px_0_0_hsl(var(--border))] px-6 py-2 whitespace-nowrap ${selectedClient === client.id ? 'bg-[linear-gradient(hsl(var(--primary)/0.05),hsl(var(--primary)/0.05))]' : ''}`}>
    <div className="flex items-center justify-center gap-2">
     {client.status === "Archived" ? (
      <>
       {activeTab === "archived" && (
        <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Unarchive Client" onClick={(e) => handleUnarchiveClient(client.id, e)}>
         <ArchiveRestore className="h-4 w-4 text-link" />
        </button>
       )}
       <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Delete Client" onClick={(e) => handleDeleteClient(client.id, e)}>
        <Trash2 className="h-4 w-4 text-destructive" />
       </button>
      </>
     ) : (<>
     <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Create Engagement" onClick={(e) => handleCreateEngagement(client.id, e)}>
      <ClipboardPlus className="h-4 w-4 text-link" />
     </button>
     {/* With the invite permission every row keeps a 28px invite slot (button or placeholder) so Edit and Delete line up; without it there is no slot */}
     {canSendInvites() && (client.status === "Invite Now" ? (
      <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Send portal invite" onClick={(e) => handleSendInvite(client.id, e)}>
       <Mail className="h-4 w-4 text-link" />
      </button>
     ) : (
      <span className="h-7 w-7 shrink-0" aria-hidden="true" />
     ))}
     <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Edit Client" onClick={(e) => handleEditClient(client.id, e)}>
      <Pencil className="h-4 w-4 text-link" />
     </button>
     <button className="p-1.5 hover:bg-muted rounded-lg transition-colors" title="Delete Client" onClick={(e) => handleDeleteClient(client.id, e)}>
      <Trash2 className="h-4 w-4 text-destructive" />
     </button>
     </>)}
    </div>
   </td>
  </tr>
 );

 return (
 <Layout title="Clients">
 <div className="flex h-full overflow-hidden bg-background">
 {/* Main Content */}
 <div className="flex-1 p-6 overflow-hidden flex flex-col min-w-0">
 <div className="flex flex-col flex-1 gap-5 min-h-0">
 {/* Stats Cards */}
 <div className="flex items-center gap-3 flex-shrink-0">
 {stats.map((stat, index) => {
 const config = [
 { color: 'text-primary', bg: 'bg-primary/10', icon: UserCheck, animation: '' },
 { color: 'text-primary', bg: 'bg-primary/10', icon: Clock, animation: '' },
 { color: 'text-primary', bg: 'bg-primary/10', icon: UsersRound, animation: '' },
 { color: 'text-primary', bg: 'bg-primary/10', icon: Globe2, animation: '' },
 ];
 const { color, bg, icon: Icon, animation } = config[index];
 return (
 <div
 key={index}
 className="flex items-center gap-3 px-5 py-3 flex-1 bg-card border border-border shadow-sm cursor-default hover:shadow-md transition-shadow"
 style={{ borderRadius: '12px' }}
 >
 <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
 <Icon className={`h-4.5 w-4.5 ${color} ${animation}`} strokeWidth={2} />
 </div>
 <div className="flex flex-col">
 <span className={`text-xl font-bold leading-none ${color}`}>{stat.value}</span>
 <span className="text-[13px] font-medium text-foreground leading-tight mt-0.5 whitespace-nowrap">{stat.label}</span>
 </div>
 </div>
 );
 })}
 </div>

 {SHOW_MULTI_OFFICE && (
 <p className="text-sm text-muted-foreground">
  {SHOW_REGION_LABELS && <>{activeFirm.region === "ca" ? "🇨🇦" : "🇺🇸"} </>}{activeFirm.name}{SHOW_REGION_LABELS && <> · {activeFirm.region === "ca" ? "CA-cell" : "US-cell"}</>}
 </p>
 )}

 {/* Tabs and Actions Row */}
 <div className="flex items-center justify-between flex-shrink-0">
 {/* Tabs */}
 <div className="flex items-center gap-1 bg-card rounded-lg border border-border p-1">
 {tabs.map((tab) => (
 <button
 key={tab.id}
 onClick={() => setActiveTab(tab.id)}
 className={`px-4 py-1.5 text-sm font-medium transition-colors rounded-sm ${
 activeTab === tab.id
 ? "bg-[#1C63A6] text-white"
 : "text-muted-foreground hover:bg-muted"
 }`}
 >
 {tab.label}
 </button>
 ))}
 </div>

 {/* Actions and Add Client Button */}
 <div className="flex items-center gap-2">
 <ExpandableIconButton variant="secondary" icon={<RefreshCw className="h-4 w-4" />} label="Refresh" />
 <DropdownMenu open={actionsOpen} onOpenChange={setActionsOpen}>
 <DropdownMenuTrigger asChild>
 <ExpandableIconButton ref={actionsRef} variant="secondary" icon={<Wrench className="h-4 w-4" />} label={<span className="inline-flex items-center gap-1">Actions<ChevronDown className="h-3 w-3" /></span>} />
 </DropdownMenuTrigger>
 <DropdownMenuContent
 align="end"
 className="min-w-max"
 onCloseAutoFocus={(e) => {
  const panel = nextPanel.current;
  if (!panel) return;
  e.preventDefault();
  nextPanel.current = null;
  setPartnerOpen(true);
 }}
 >
 <DropdownMenuItem className="cursor-pointer" onSelect={() => { nextPanel.current = "partner"; }}>
 <UserPlus className="h-4 w-4 mr-2 shrink-0" />Assign Partner
 </DropdownMenuItem>
 {canSendInvites() && (
 <DropdownMenuItem className="cursor-pointer">
 <Mail className="h-4 w-4 mr-2 shrink-0" />Invite All
 </DropdownMenuItem>
 )}
 <DropdownMenuItem className="cursor-pointer">
 <Download className="h-4 w-4 mr-2 shrink-0" />Export
 </DropdownMenuItem>
 <ManageColumnsSubmenu layout={layout} columns={columns} lockedIds={LOCKED_COLUMNS} onClose={() => setActionsOpen(false)} />
 </DropdownMenuContent>
 </DropdownMenu>
 <Popover open={partnerOpen} onOpenChange={setPartnerOpen}>
 <PopoverAnchor virtualRef={actionsRef} />
 <PopoverContent
 className="w-72 p-0 bg-card"
 align="end"
 onInteractOutside={() => { partnerClickedOutside.current = true; }}
 onCloseAutoFocus={(e) => {
  // No trigger to hand the focus back to: it returns to the Actions button, except after a click outside.
  e.preventDefault();
  if (!partnerClickedOutside.current) actionsRef.current?.focus();
  partnerClickedOutside.current = false;
 }}
 >
 <div className="p-3 border-b border-border">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
 <Input placeholder="Search" value={partnerSearch} onChange={(e) => setPartnerSearch(e.target.value)} className="pl-9 h-9 text-sm" />
 </div>
 </div>
 <div className="p-2 border-b border-border">
 <button className="flex items-center gap-2 w-full px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted rounded transition-colors">
 <UserX className="h-4 w-4" />
 Unassign
 </button>
 </div>
 <ScrollArea className="h-72">
 <div className="p-2">
 {partners.filter(p => p.name.toLowerCase().includes(partnerSearch.toLowerCase()) || p.email.toLowerCase().includes(partnerSearch.toLowerCase())).map((partner) => (
 <button key={partner.id} className="flex items-start gap-3 w-full px-2 py-2.5 text-left hover:bg-primary hover:text-primary-foreground rounded transition-colors group">
 <div className={`h-8 w-8 rounded-full ${partner.color} flex items-center justify-center text-white text-xs font-medium flex-shrink-0`}>
 {partner.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
 </div>
 <div className="flex-1 min-w-0">
 <p className="text-sm font-medium truncate">{partner.name}</p>
 <p className="text-xs text-primary group-hover:text-primary-foreground truncate">{partner.email}</p>
 {partner.role && <p className="text-xs text-muted-foreground group-hover:text-primary-foreground/70 truncate">{partner.role}</p>}
 </div>
 </button>
 ))}
 </div>
 </ScrollArea>
 </PopoverContent>
 </Popover>
 <div className="relative">
 <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
 <Input placeholder="Search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 w-44 h-9 text-sm" />
 </div>
 <DropdownMenu>
 <DropdownMenuTrigger asChild>
 <Button className="bg-[#1C63A6] hover:bg-[#1a5a9e] text-white h-9 px-4 text-sm font-medium">
 Add Client
 </Button>
 </DropdownMenuTrigger>
 <DropdownMenuContent align="end" className="min-w-max">
 <DropdownMenuItem className="cursor-pointer" onClick={() => navigate("/clients/new")}>Old</DropdownMenuItem>
 <DropdownMenuItem className="cursor-pointer" onClick={() => navigate("/clients/add-new")}>Version 1</DropdownMenuItem>
 <DropdownMenuItem className="cursor-pointer" onClick={() => navigate("/clients/add-new-v3")}>Version 2</DropdownMenuItem>
 <DropdownMenuItem className="cursor-pointer" onClick={() => toast.info("Upload Existing Client")}>Upload Existing Client</DropdownMenuItem>
 </DropdownMenuContent>
 </DropdownMenu>
 </div>
 </div>

 {/* Clients Table */}
 <StyledCard className="overflow-hidden flex flex-col flex-1 min-h-0 -mt-2">
 <div className="flex-1 overflow-y-auto overflow-x-auto">
 <table className="w-full">
 <thead className="sticky top-0 z-10">
 <tr className="bg-muted border-b border-border">
 <th className="text-left px-6 py-4 text-xs font-semibold text-foreground uppercase tracking-wider whitespace-nowrap w-10">
 <Checkbox />
 </th>
 {visibleColumns.map(col => (
 <DraggableTh key={col.id} layout={layout} id={col.id} showGrip className="text-left px-6 py-4 text-xs font-semibold text-foreground uppercase tracking-wider whitespace-nowrap">
 {col.header ?? col.label}
 </DraggableTh>
 ))}
 <th className="sticky right-0 z-10 w-[140px] min-w-[140px] max-w-[140px] bg-muted shadow-[inset_1px_0_0_hsl(var(--border))] text-center px-6 py-4 text-xs font-semibold text-foreground uppercase tracking-wider whitespace-nowrap">Actions</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-border">
 {filteredClients.length === 0 && (
 <tr>
 <td colSpan={visibleColumns.length + 2} className="px-6 py-16 text-center">
 {filtersActive ? (<>
 <Search className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
 <p className="text-sm font-medium text-foreground">No clients match the current filters</p>
 <p className="text-xs text-muted-foreground mt-1">Try adjusting your search or filter criteria</p>
 </>) : (<>
 <UsersRound className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
 <p className="text-sm font-medium text-foreground">{activeTab === "archived" ? "No archived clients" : activeTab === "unassigned" ? "No unassigned clients" : "No clients available"}</p>
 </>)}
 </td>
 </tr>
 )}
 {filteredClients.map(renderClientRow)}
 </tbody>
 </table>
 </div>
 </StyledCard>
 </div>
 </div>

 {/* Right Panel */}
 <ClientRightPanel className="flex-shrink-0 h-full" clientName={selectedClientData?.entityName || 'Select a client'} />
 </div>
 <SourceConnectionModal open={connectingClient !== null} onOpenChange={open => { if (!open) setConnectingClient(null); }} clientName={connectingClient?.entityName ?? ""} connectionName={connectingClient?.legalEntityName} onComplete={() => setConnVersion(v => v + 1)} initialStep={connectingProvider ? "connected" : "select"} initialProvider={connectingProvider} />
 </Layout>
 );
}
