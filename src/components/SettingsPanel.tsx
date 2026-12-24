import { useState, useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, X, Zap, Bell, Shield, ChevronDown, ChevronUp, Sparkles, CheckSquare, Database, CircleHelp, MessageSquare, FileOutput, RotateCcw, Check, Info, Clock, Pencil, Trash2, Plus, Upload, Building2, Search, CircleUser, Signature, ShieldCheck, PanelLeft, Layers, UserMinus, UserPlus, UserCog, GripVertical, Lock, Eye, EyeOff } from "lucide-react";
import { getEnabled, setEnabled, subscribeEnabled } from "@/lib/timeTrackerStore";
import { toast } from "sonner";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { Sheet, SheetOverlay, SheetPortal, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DeleteTeamMemberDialog } from "@/components/DeleteTeamMemberDialog";
import { loadMembers, saveMemberRecord, type TeamMemberRow } from "@/data/teamMembersData";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { applyReassignments, findAssignedWork, type ReassignGroup } from "@/lib/teamAssignments";
import { useEngagements } from "@/store/EngagementsContext";
import { getEngagementMeta, setEngagementMeta } from "@/store/engagementsStore";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { PlacedStatic, ResizableBlock, DEMO_HEADER_SRC, DEMO_FOOTER_SRC, demoSignatureSrc, readImage, LH_IMAGE_ACCEPT, type PlacedBlock } from "@/components/letterhead/LetterheadPreview";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRoles, addRole, updateRole, moveRole, isRoleNameTaken, isRoleHidden, isLockedRole, getRecommendedRoles, masterRoleOf, ENGAGEMENT_TYPES, SIGNOFF_LEVELS, type EngagementType, type Role, type SignoffLevel } from "@/lib/rolesStore";
import { canManageFirmSettings, USER_PERMS_KEY } from "@/lib/permissions";
import { SHOW_MULTI_OFFICE, activeFirmIdOrMain } from "@/lib/featureFlags";
import { TEMPLATE_COUNTRIES_OPTIONS, readTemplateCountries, writeTemplateCountries, type TemplateCountries } from "@/lib/templateCountries";

// ── Firm types & constants (shared with Sidebar via localStorage) ─────────────

interface FirmProfile {
 id: string;
 name: string;
 region: "ca" | "us";
 city: string;
 initials: string;
 color: string;
 firmGroupId?: string;
 firmGroupName?: string;
 isMainOffice?: boolean;
}

interface FirmDetails {
 firmName: string;
 displayAs: string;
 address: string;
 country: string;
 province: string;
 city: string;
 postalCode: string;
 pegPact: string;
 invoiceNo: string;
 expiryDate: string;
 templateCountries?: TemplateCountries; // unset until someone picks one: follows `country`
}

const DEFAULT_FIRMS: FirmProfile[] = [
 { id: "firm-ca-1", name: "Maple Grove Accounting PC", region: "ca", city: "Toronto, ON", initials: "MG", color: "bg-red-600", firmGroupId: "group-maple", firmGroupName: "Maple Grove Group", isMainOffice: true },
 { id: "firm-us-1", name: "Maple Grove Accounting PC", region: "us", city: "New York, NY", initials: "MG", color: "bg-blue-600", firmGroupId: "group-maple", firmGroupName: "Maple Grove Group", isMainOffice: false },
];

const CA_PROVINCES = ["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Northwest Territories","Nova Scotia","Nunavut","Ontario","Prince Edward Island","Quebec","Saskatchewan","Yukon"];
const US_STATES = ["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];

function readFirmProfiles(): FirmProfile[] {
 try {
  const s = localStorage.getItem("firmProfiles");
  if (s) {
   const parsed: FirmProfile[] = JSON.parse(s);
   const isStale = parsed.some(f => f.id === "firm-us-1" && (f.initials === "AS" || f.name === "Ascend LLP"));
   if (isStale) {
    localStorage.setItem("firmProfiles", JSON.stringify(DEFAULT_FIRMS));
    return DEFAULT_FIRMS;
   }
   return parsed;
  }
  return DEFAULT_FIRMS;
 } catch { return DEFAULT_FIRMS; }
}
function writeFirmProfiles(profiles: FirmProfile[]) {
 localStorage.setItem("firmProfiles", JSON.stringify(profiles));
 window.dispatchEvent(new CustomEvent("firm-profiles-updated"));
}
function readActiveFirmId(): string {
 return activeFirmIdOrMain(localStorage.getItem("activeFirmId"));
}
function writeActiveFirmId(id: string) {
 localStorage.setItem("activeFirmId", id);
 window.dispatchEvent(new CustomEvent("firm-profiles-updated"));
}
function readFirmDetails(firmId: string): FirmDetails {
 const empty: FirmDetails = { firmName: "", displayAs: "", address: "", country: "Canada", province: "Ontario", city: "", postalCode: "", pegPact: "Yes", invoiceNo: "", expiryDate: "" };
 try { const s = localStorage.getItem(`firmDetails-${firmId}`); return s ? JSON.parse(s) : empty; } catch { return empty; }
}
function writeFirmDetails(firmId: string, details: FirmDetails) {
 // Template countries now lives in User & Access › Super Admin › Template settings: keep whatever is saved there.
 let saved: Partial<FirmDetails> = {};
 try { saved = JSON.parse(localStorage.getItem(`firmDetails-${firmId}`) || "{}") || {}; } catch { /* none */ }
 localStorage.setItem(`firmDetails-${firmId}`, JSON.stringify({ ...details, templateCountries: saved.templateCountries ?? details.templateCountries }));
}

interface SettingsPanelProps {
 open: boolean;
 onOpenChange: (open: boolean) => void;
 firmNav?: { tab?: string; addOffice?: boolean } | null;
}

const settingsNavItems = [
 { id: "my-account", label: "My Account", icon: CircleUser },
 { id: "letterhead", label: "Letterhead & Signature", icon: Signature },
 { id: "luka", label: "Luka", icon: Zap },
 { id: "notifications", label: "Notifications", icon: Bell },
 { id: "user-access", label: "User & Access", icon: Shield },
 { id: "roles", label: "Roles", icon: UserCog },
 { id: "privacy", label: "Privacy & Security", icon: ShieldCheck },
 { id: "export", label: "Export Data", icon: FileOutput },
 { id: "time-tracking", label: "Time Tracking", icon: Clock },
];

// Title bar above a section's content (User & Access draws its own).
function PanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
 return (
 <div className="p-6 border-b border-border flex items-center justify-between">
 <h2 className="text-xl font-semibold text-primary">{title}</h2>
 <Button
 variant="ghost"
 size="icon"
 className="h-9 w-9"
 onClick={onClose}
 >
 <X className="h-4 w-4" />
 </Button>
 </div>
 );
}

export function SettingsPanel({ open, onOpenChange, firmNav }: SettingsPanelProps) {
 const [activeSection, setActiveSection] = useState("my-account");

 useEffect(() => {
  if (open && firmNav?.tab) setActiveSection("my-account");
 }, [open, firmNav]);

 const isUserAccess = activeSection === "user-access";

 return (
 <Sheet open={open} onOpenChange={onOpenChange}>
 <SheetPortal>
 {/* Dims the page under the header and beside the app sidebar; both stay visible */}
 <SheetOverlay className="top-[3.4rem] left-14 bg-black/40" />
 <SheetPrimitive.Content
 aria-describedby={undefined}
 className="fixed right-0 top-[3.4rem] bottom-0 z-50 flex w-[86%] max-w-[86%] overflow-hidden rounded-l-2xl bg-background shadow-lg transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:duration-500 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right"
 >
 <SheetTitle className="sr-only">Settings</SheetTitle>
 {/* Left Navigation */}
 <div className="w-[300px] shrink-0 border-r border-border flex flex-col">
 <div className="flex items-center gap-3 px-6 pt-6 pb-4">
 <button
 type="button"
 aria-label="Close settings"
 className="text-link hover:opacity-80 transition-opacity"
 onClick={() => onOpenChange(false)}
 >
 <ArrowLeft className="h-5 w-5" />
 </button>
 <span className="text-2xl font-semibold text-foreground">Settings</span>
 </div>
 
 <nav className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-0.5">
 {settingsNavItems.map((item) => (
 <button
 key={item.id}
 onClick={() => setActiveSection(item.id)}
 className={cn(
 "w-full flex items-center gap-2.5 h-9 px-4 rounded-lg border text-[15px] font-medium transition-colors text-left",
 activeSection === item.id
 ? "bg-muted border-border text-foreground"
 : "border-transparent text-foreground hover:bg-muted/60"
 )}
 >
 <item.icon className="h-[18px] w-[18px] shrink-0" />
 <span>{item.label}</span>
 </button>
 ))}
 </nav>
 </div>

 {/* Main Content */}
 <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
 {!isUserAccess && (
 <PanelHeader
 title={settingsNavItems.find(item => item.id === activeSection)?.label ?? ""}
 onClose={() => onOpenChange(false)}
 />
 )}

 <div className={cn("flex-1 min-h-0", isUserAccess ? "flex flex-col overflow-hidden" : "overflow-auto p-6")}>
 {activeSection === "my-account" && <MyAccountContent defaultTab={firmNav?.tab} openAddOffice={firmNav?.addOffice} />}
 {activeSection === "letterhead" && <LetterheadContent />}
 {activeSection === "luka" && <LukaContent />}
 {activeSection === "notifications" && <NotificationsContent />}
 {activeSection === "user-access" && <UserAccessContent onClose={() => onOpenChange(false)} />}
 {activeSection === "roles" && <RolesContent />}
 {activeSection === "privacy" && <PlaceholderContent title="Privacy & Security" />}
 {activeSection === "export" && <PlaceholderContent title="Export Data" />}
 {activeSection === "time-tracking" && <TimeTrackingContent />}
 </div>
 </div>
 </SheetPrimitive.Content>
 </SheetPortal>
 </Sheet>
 );
}

function LukaContent() {
 const [showAutomatesPanel, setShowAutomatesPanel] = useState(true);
 const [openSections, setOpenSections] = useState<string[]>(["autopilot-scope"]);
 const [autopilotScope, setAutopilotScope] = useState("recommended");

 const toggleSection = (id: string) => {
 setOpenSections(prev => 
 prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
 );
 };

 const expandAll = () => {
 setOpenSections(lukaSettingsSections.map(s => s.id));
 };

 const collapseAll = () => {
 setOpenSections([]);
 };

 const lukaSettingsSections = [
 { id: "autopilot-scope", label: "Autopilot Scope", icon: Zap, badge: null },
 { id: "checklist-coverage", label: "Checklist Coverage", icon: CheckSquare, badge: "4 of 4 selected" },
 { id: "source-data-trust", label: "Source & Data Trust", icon: Database, badge: null },
 { id: "confidence-threshold", label: "Confidence Threshold", icon: CircleHelp, badge: null },
 { id: "client-interaction", label: "Client Interaction Controls", icon: MessageSquare, badge: "All off" },
 { id: "output-review", label: "Output & Review Preferences", icon: FileOutput, badge: null },
 { id: "notifications", label: "Notifications", icon: Bell, badge: null },
 ];

 const autopilotOptions = [
 {
 id: "recommended",
 label: "Recommended",
 isDefault: true,
 features: [
 { text: "Auto-fill checklists", included: true },
 { text: "Draft responses & explanations", included: true },
 { text: "No client communication", included: false },
 ],
 },
 {
 id: "assisted",
 label: "Assisted Mode",
 isDefault: false,
 features: [
 { text: "Auto-fill where confident", included: true },
 { text: "Pause for review on low confidence", included: true },
 ],
 },
 {
 id: "manual",
 label: "Manual Review First",
 isDefault: false,
 features: [
 { text: "Preview only", included: true },
 { text: "No auto-save", included: false },
 ],
 },
 ];

 return (
 <div className="flex flex-col h-full">
 <Tabs defaultValue="automation" className="w-full flex-1 flex flex-col">
 <TabsList>
 <TabsTrigger value="automation" className="gap-2">
 <Zap className="h-4 w-4" />
 Automation
 </TabsTrigger>
 <TabsTrigger value="feedback">Feedback</TabsTrigger>
 <TabsTrigger value="terms">Terms of use</TabsTrigger>
 <TabsTrigger value="privacy">Privacy policy</TabsTrigger>
 </TabsList>

 <TabsContent value="automation" className="mt-6 flex-1 flex flex-col">
 {/* Header */}
 <div className="flex items-start justify-between mb-6">
 <div className="flex items-start gap-3">
 <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
 <Zap className="h-5 w-5 text-primary" />
 </div>
 <div>
 <h3 className="font-semibold text-lg">Luka Autopilot Settings</h3>
 <p className="text-sm text-muted-foreground">Defaults are optimized. Change only if needed.</p>
 </div>
 </div>
 <div className="flex items-center gap-4 text-sm">
 <button 
 onClick={expandAll}
 className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
 >
 <ChevronDown className="h-4 w-4" />
 Expand All
 </button>
 <button 
 onClick={collapseAll}
 className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
 >
 <ChevronUp className="h-4 w-4" />
 Collapse All
 </button>
 </div>
 </div>

 {/* Show Automates Panel Toggle */}
 <div className="p-4 border border-border rounded-xl mb-4 flex items-center justify-between">
 <div className="flex items-center gap-3">
 <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
 <Sparkles className="h-5 w-5 text-primary" />
 </div>
 <div>
 <p className="font-medium">Show "How Luka Automates" Panel</p>
 <p className="text-sm text-muted-foreground">Display the automation visualization panel on your dashboard</p>
 </div>
 </div>
 <Switch checked={showAutomatesPanel} onCheckedChange={setShowAutomatesPanel} />
 </div>

 {/* Collapsible Sections */}
 <div className="space-y-3 flex-1">
 {lukaSettingsSections.map((section) => (
 <Collapsible 
 key={section.id}
 open={openSections.includes(section.id)}
 onOpenChange={() => toggleSection(section.id)}
 >
 <CollapsibleTrigger className="w-full">
 <div className={cn(
 "p-4 border flex items-center justify-between transition-colors hover:bg-muted/50",
 openSections.includes(section.id) 
 ? "border-border rounded-t-xl border-b-0" 
 : "border-border rounded-xl"
 )}>
 <div className="flex items-center gap-3">
 <section.icon className="h-5 w-5 text-muted-foreground" />
 <span className="font-medium">{section.label}</span>
 {section.badge && (
 <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
 {section.badge}
 </span>
 )}
 </div>
 <ChevronDown className={cn(
 "h-5 w-5 text-muted-foreground transition-transform",
 openSections.includes(section.id) && "rotate-180"
 )} />
 </div>
 </CollapsibleTrigger>
 <CollapsibleContent>
 <div className="p-4 border border-border rounded-b-xl">
 {section.id === "autopilot-scope" ? (
 <div className="space-y-4">
 <p className="text-sm text-muted-foreground">
 Define how far Luka can proceed without stopping for your input.
 </p>
 
 <RadioGroup value={autopilotScope} onValueChange={setAutopilotScope} className="space-y-3">
 {autopilotOptions.map((option) => (
 <label
 key={option.id}
 htmlFor={option.id}
 className={cn(
 "flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors",
 autopilotScope === option.id
 ? "border-primary bg-primary/5"
 : "border-border hover:border-muted-foreground/30"
 )}
 >
 <RadioGroupItem value={option.id} id={option.id} className="mt-1" />
 <div className="flex-1">
 <div className="flex items-center gap-2 mb-2">
 <span className="font-medium">{option.label}</span>
 {option.isDefault && (
 <span className="text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full font-medium">
 Default
 </span>
 )}
 </div>
 <div className="space-y-1">
 {option.features.map((feature, idx) => (
 <div key={idx} className="flex items-center gap-2 text-sm text-muted-foreground">
 {feature.included ? (
 <Check className="h-4 w-4 text-muted-foreground" />
 ) : (
 <X className="h-4 w-4 text-muted-foreground" />
 )}
 <span>{feature.text}</span>
 </div>
 ))}
 </div>
 </div>
 </label>
 ))}
 </RadioGroup>

 <div className="flex items-center gap-2 text-sm text-muted-foreground pt-2">
 <Info className="h-4 w-4" />
 <span>You can change this anytime.</span>
 </div>
 </div>
 ) : (
 <p className="text-sm text-muted-foreground">{section.label} settings content coming soon...</p>
 )}
 </div>
 </CollapsibleContent>
 </Collapsible>
 ))}
 </div>
 </TabsContent>

 <TabsContent value="feedback" className="mt-6">
 <PlaceholderContent title="Feedback" />
 </TabsContent>

 <TabsContent value="terms" className="mt-6">
 <PlaceholderContent title="Terms of Use" />
 </TabsContent>

 <TabsContent value="privacy" className="mt-6">
 <PlaceholderContent title="Privacy Policy" />
 </TabsContent>
 </Tabs>

 {/* Footer */}
 <div className="border-t border-border pt-4 mt-6 flex items-center justify-between">
 <Button variant="outline" className="gap-2">
 <RotateCcw className="h-4 w-4" />
 Reset to Defaults
 </Button>
 <Button className="gap-2 bg-gradient-to-r from-[#1C63A6] to-[#7A31D8] hover:from-[#1a5a96] hover:to-[#6a2bc2]">
 <Zap className="h-4 w-4" />
 Review Settings
 </Button>
 </div>
 </div>
 );
}

function MyAccountContent({ defaultTab, openAddOffice }: { defaultTab?: string; openAddOffice?: boolean }) {
 const [tab, setTab] = useState(defaultTab ?? "profile");
 useEffect(() => { if (defaultTab) setTab(defaultTab); }, [defaultTab]);
 return (
 <div className="space-y-6">
 <Tabs value={tab} onValueChange={setTab} className="w-full">
 <TabsList>
 <TabsTrigger value="profile">Profile</TabsTrigger>
 <TabsTrigger value="firm-info">Firm Info</TabsTrigger>
 <TabsTrigger value="timezone">Time Zone</TabsTrigger>
 </TabsList>

 <TabsContent value="profile" className="mt-6 space-y-8">
 {/* Profile Picture Section */}
 <div className="space-y-4">
 <h3 className="text-sm font-semibold text-primary">Profile Picture</h3>
 <div className="flex items-center gap-4">
 <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xl font-semibold">
 JD
 </div>
 <Button variant="default" size="sm">Remove Image</Button>
 <Button variant="outline" size="sm">Change Color</Button>
 </div>
 </div>

 {/* Personal Information Section */}
 <div className="space-y-4">
 <h3 className="text-sm font-semibold text-primary">Personal Information</h3>
 
 <div className="space-y-4">
 <div className="space-y-2">
 <Label htmlFor="memberId">Member ID</Label>
 <Input id="memberId" defaultValue="2541" className="max-w-md" />
 </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
 <Label htmlFor="firstName">First Name<span className="text-destructive">*</span></Label>
 <Input id="firstName" defaultValue="John" />
 </div>
 <div className="space-y-2">
 <Label htmlFor="lastName">Last Name<span className="text-destructive">*</span></Label>
 <Input id="lastName" defaultValue="Doe" />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
 <Label htmlFor="email">Email<span className="text-destructive">*</span></Label>
 <Input id="email" type="email" defaultValue="johndoe@email.com" />
 </div>
 <div className="space-y-2">
 <Label htmlFor="title">Title<span className="text-destructive">*</span></Label>
 <Input id="title" defaultValue="Manager" />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
 <Label htmlFor="businessPhone">Business Phone</Label>
 <Input id="businessPhone" defaultValue="(555) 123-4567" />
 </div>
 <div className="space-y-2">
 <Label htmlFor="cellPhone">Cell Phone</Label>
 <Input id="cellPhone" defaultValue="(555) 987-6543" />
 </div>
 </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
 <Label htmlFor="hourlyRate">Hourly Rate</Label>
 <Input id="hourlyRate" defaultValue="75" />
 </div>
 <div className="space-y-2">
 <Label htmlFor="licenseNumber">License Number</Label>
 <Input id="licenseNumber" />
 </div>
 </div>
 </div>
 </div>

 <Button className="mt-6">Save Changes</Button>
 </TabsContent>

 <TabsContent value="firm-info" className="mt-6">
 <FirmInfoContent initialShowAddOffice={openAddOffice} />
 </TabsContent>

 <TabsContent value="timezone" className="mt-6">
 <PlaceholderContent title="Time Zone Settings" />
 </TabsContent>
 </Tabs>
 </div>
 );
}

function NotificationsContent() {
 const [ttEnabled, setTtEnabled] = useState(() => getEnabled());
 useEffect(() => subscribeEnabled(setTtEnabled), []);

 const [notifs, setNotifs] = useState({
  pbcRequest: true,
  reviewRequest: true,
  mention: true,
  engagementUpdate: false,
  ttStarted: true,
  ttStopped: true,
  ttDailySummary: true,
  ttAutoLog: true,
  ttIdleAlert: true,
 });

 const toggle = (key: keyof typeof notifs) =>
  setNotifs(prev => ({ ...prev, [key]: !prev[key] }));

 return (
  <div className="space-y-6">
   <div className="flex items-start gap-3">
    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
     <Bell className="h-5 w-5 text-primary" />
    </div>
    <div>
     <h3 className="font-semibold text-lg">Notifications</h3>
     <p className="text-sm text-muted-foreground">Control which updates you receive.</p>
    </div>
   </div>

   <div className="space-y-1">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-3">General</p>
    {([
     { key: 'pbcRequest', label: 'PBC request responses', desc: 'When a client responds to a PBC request' },
     { key: 'reviewRequest', label: 'Review requests', desc: 'When someone requests your review' },
     { key: 'mention', label: 'Mentions', desc: 'When you are @mentioned in a comment' },
     { key: 'engagementUpdate', label: 'Engagement updates', desc: 'Status changes and team updates' },
    ] as { key: keyof typeof notifs; label: string; desc: string }[]).map(item => (
     <div key={item.key} className="flex items-start justify-between gap-4 py-3 border-b border-border/50">
      <div>
       <p className="text-sm font-medium">{item.label}</p>
       <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
      </div>
      <Switch checked={notifs[item.key]} onCheckedChange={() => toggle(item.key)} className="shrink-0 mt-0.5" />
     </div>
    ))}
   </div>

   {ttEnabled && (
    <div className="space-y-1">
     <div className="flex items-center gap-2 mb-3">
      <Clock className="h-3.5 w-3.5 text-primary" />
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Time Tracking</p>
     </div>
     {([
      { key: 'ttStarted', label: 'Tracking started', desc: 'When time tracking begins for an engagement' },
      { key: 'ttStopped', label: 'Tracking stopped', desc: 'When time tracking is paused or stopped' },
      { key: 'ttDailySummary', label: 'Daily time summary', desc: 'End-of-day summary of all tracked time' },
      { key: 'ttAutoLog', label: 'Auto-log reminder', desc: 'Before accumulated time is logged at 11:59 PM' },
      { key: 'ttIdleAlert', label: 'Idle time alert', desc: 'When your session transitions from active to idle' },
     ] as { key: keyof typeof notifs; label: string; desc: string }[]).map(item => (
      <div key={item.key} className="flex items-start justify-between gap-4 py-3 border-b border-border/50">
       <div>
        <p className="text-sm font-medium">{item.label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
       </div>
       <Switch checked={notifs[item.key]} onCheckedChange={() => toggle(item.key)} className="shrink-0 mt-0.5" />
      </div>
     ))}
    </div>
   )}
  </div>
 );
}

// Members whose access has been removed (their ids), kept in localStorage.
const INACTIVE_USERS_KEY = "cds_user_access_inactive_v1";
function readInactiveIds(): string[] {
 try {
  const raw = localStorage.getItem(INACTIVE_USERS_KEY);
  const ids: unknown = raw ? JSON.parse(raw) : [];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
 } catch {
  return [];
 }
}
function writeInactiveIds(ids: string[]) {
 try { localStorage.setItem(INACTIVE_USERS_KEY, JSON.stringify(ids)); } catch { /* storage unavailable: the change is not kept */ }
}

function UserAccessContent({ onClose }: { onClose: () => void }) {
 const [ttEnabled, setTtEnabled] = useState(() => getEnabled());
 useEffect(() => subscribeEnabled(setTtEnabled), []);

 type UAView = 'list' | 'permissions' | 'engagement-access';
 type Perms = {
  addTeam: boolean; modifyTeam: boolean; deleteTeam: boolean;
  addClient: boolean; sendInvites: boolean; viewClients: boolean; modifyClients: boolean; deleteClient: boolean;
  viewEngagements: boolean; createEngagement: boolean; modifyEngagement: boolean;
  deleteEngagement: boolean; archiveEngagement: boolean; reopenEngagement: boolean;
  editTimeSummary: boolean; exportTimeSummary: boolean; toggleTracking: boolean;
  addClientCountries?: TemplateCountries;
 };
 type Member = { id: string; title: string; name: string; email: string; accessType: string; lastLoggedIn: string; };
 type ClientUser = { id: string; name: string; email: string; lastLoggedIn: string };

 const MEMBERS: Member[] = [
  { id: '9', title: 'Partner',        name: 'R. Chandra',        email: 'rchandra@countable.co',         accessType: 'Admin',   lastLoggedIn: '-' },
  { id: '1', title: 'Partner',        name: 'Michael Thornton',  email: 'm.thornton@harrisoncpa.com',   accessType: 'Admin',   lastLoggedIn: 'Jul 28, 2026' },
  { id: '2', title: 'Senior Manager', name: 'Priya Patel',       email: 'p.patel@harrisoncpa.com',      accessType: 'Admin',   lastLoggedIn: 'Aug 01, 2026' },
  { id: '3', title: 'Manager',        name: 'James Kowalski',    email: 'j.kowalski@harrisoncpa.com',   accessType: 'General', lastLoggedIn: 'Aug 03, 2026' },
  { id: '4', title: 'Manager',        name: 'Sarah Lindqvist',   email: 's.lindqvist@harrisoncpa.com',  accessType: 'General', lastLoggedIn: 'Jul 30, 2026' },
  { id: '5', title: 'Senior',         name: 'David Okonkwo',     email: 'd.okonkwo@harrisoncpa.com',    accessType: 'General', lastLoggedIn: 'Aug 02, 2026' },
  { id: '6', title: 'Senior',         name: 'Emily Marchetti',   email: 'e.marchetti@harrisoncpa.com',  accessType: 'General', lastLoggedIn: 'Aug 01, 2026' },
  { id: '7', title: 'Staff',          name: 'Ryan Beaumont',     email: 'r.beaumont@harrisoncpa.com',   accessType: 'General', lastLoggedIn: 'Jul 29, 2026' },
  { id: '8', title: 'Staff',          name: 'Anika Sharma',      email: 'a.sharma@harrisoncpa.com',     accessType: 'General', lastLoggedIn: 'Aug 04, 2026' },
 ];

 const CLIENT_USERS: ClientUser[] = [
  { id: 'c1', name: 'Olivia Bennett',  email: 'olivia.bennett@northlinemfg.com', lastLoggedIn: 'Aug 02, 2026' },
  { id: 'c2', name: 'Marcus Webb',     email: 'm.webb@harborfreight.com',        lastLoggedIn: 'Jul 31, 2026' },
  { id: 'c3', name: 'Chloe Tremblay',  email: 'chloe@shippingline.ca',           lastLoggedIn: '-' },
  { id: 'c4', name: 'Rahul Mehta',     email: 'rahul.mehta@pinnacletech.com',    lastLoggedIn: 'Aug 04, 2026' },
  { id: 'c5', name: 'Grace Oyelaran',  email: 'grace.o@evergreenlabs.ca',        lastLoggedIn: '-' },
  { id: 'c6', name: 'Tomás Rivera',    email: 'tomas@borealiskitchen.com',       lastLoggedIn: 'Jul 29, 2026' },
 ];

 const ENGAGEMENTS = [
  { id: 'NTR-NEW-Sep302020',   client: 'Penguin Inc',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Dec312019',   client: 'Penguin Inc',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Sep302020-B', client: 'Penguin Inc',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-PEO-Aug172020',   client: 'Penguin Inc',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Sep302020-C', client: 'ABC LTD.',     yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Dec312019-C', client: 'ABC LTD.',     yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Sep302020-D', client: 'ABC LTD.',     yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-PEO-Aug172020-D', client: 'ABC LTD.',     yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Sep302020-E', client: 'Udemy group',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Dec312019-E', client: 'Udemy group',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-NEW-Sep302020-F', client: 'Udemy group',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
  { id: 'NTR-PEO-Aug172020-F', client: 'Udemy group',  yearEnd: 'Dec 31, 2022', dateCreated: 'Jan 28, 2021' },
 ];

 const DEFAULT_PERMS: Perms = {
  addTeam: false, modifyTeam: false, deleteTeam: false,
  addClient: false, sendInvites: false, viewClients: true, modifyClients: true, deleteClient: false,
  viewEngagements: true, createEngagement: false, modifyEngagement: true,
  deleteEngagement: false, archiveEngagement: false, reopenEngagement: false,
  editTimeSummary: false, exportTimeSummary: false, toggleTracking: true,
 };

 const [view, setView] = useState<UAView>('list');
 const [selected, setSelected] = useState<Member | null>(null);
 const [allPerms, setAllPerms] = useState<Record<string, Perms>>(() => {
  try {
   const saved = JSON.parse(localStorage.getItem(USER_PERMS_KEY) || "{}") as Record<string, Partial<Perms>>;
   return Object.fromEntries(Object.entries(saved).map(([id, p]) => [id, { ...DEFAULT_PERMS, ...p }]));
  } catch { return {}; }
 });
 // Saved so other pages can read them (canSendInvites in lib/permissions.ts).
 useEffect(() => {
  try { localStorage.setItem(USER_PERMS_KEY, JSON.stringify(allPerms)); } catch { /* storage unavailable */ }
 }, [allPerms]);
 const [engAccess, setEngAccess] = useState<Record<string, { access: boolean; tt: boolean }>>(
  Object.fromEntries(ENGAGEMENTS.map((e, i) => [e.id, { access: [0, 2, 4, 5, 8].includes(i), tt: false }]))
 );

 const [tab, setTab] = useState<'firm' | 'client'>('firm');
 const [search, setSearch] = useState('');
 const [inactiveIds, setInactiveIds] = useState<string[]>(readInactiveIds);
 const { engagements, updateEngagement } = useEngagements();
 // Removing access from someone who still owns work asks where it goes first (the dialog Teams uses for Delete User).
 const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
 const [removeGroups, setRemoveGroups] = useState<ReassignGroup[]>([]);
 const [removeRows, setRemoveRows] = useState<TeamMemberRow[]>([]);
 const [removeOpen, setRemoveOpen] = useState(false);

 const setActive = (id: string, active: boolean) => setInactiveIds(prev => {
  const next = active ? prev.filter(x => x !== id) : prev.includes(id) ? prev : [...prev, id];
  writeInactiveIds(next);
  return next;
 });

 // No work: access goes straight away. Work: the reassign dialog opens and access goes once it is confirmed.
 const requestRemoveAccess = (m: Member) => {
  const rows = loadMembers();
  const groups = findAssignedWork({ key: `settings-${m.id}`, name: m.name, category: m.title }, rows, engagements);
  if (groups.length === 0) {
   setActive(m.id, false);
   toast.success("Access removed");
   return;
  }
  setRemoveTarget(m);
  setRemoveGroups(groups);
  setRemoveRows(rows);
  setRemoveOpen(true);
 };

 const confirmRemoveAccess = (choices: Record<string, string>) => {
  if (!removeTarget) return;
  applyReassignments({ ownerName: removeTarget.name, groups: removeGroups, choices, rows: removeRows, engagements, updateEngagement });
  setActive(removeTarget.id, false);
  setRemoveOpen(false);
  toast.success("Access removed");
 };

 const restoreAccess = (m: Member) => {
  setActive(m.id, true);
  toast.success("Access restored");
 };

 // The permission views keep the section's usual title bar and padded body.
 const withHeader = (body: ReactNode) => (
  <>
   <PanelHeader title="User & Access" onClose={onClose} />
   <div className="flex-1 overflow-auto p-6">{body}</div>
  </>
 );

 const getPerms = (id: string): Perms => allPerms[id] ?? DEFAULT_PERMS;
 const togglePerm = (id: string, key: Exclude<keyof Perms, "addClientCountries">) =>
  setAllPerms(prev => ({ ...prev, [id]: { ...getPerms(id), [key]: !getPerms(id)[key] } }));

 // Firm-wide Template countries (moved here from Firm Info; Atin, Dec 24: User & Access › Super Admin › Template settings)
 const [firmTemplateCountries, setFirmTemplateCountries] = useState<TemplateCountries>(readTemplateCountries);
 useEffect(() => {
  const h = () => setFirmTemplateCountries(readTemplateCountries());
  window.addEventListener("firm-profiles-updated", h);
  return () => window.removeEventListener("firm-profiles-updated", h);
 }, []);
 const Segmented = ({ value, onChange, disabled, label }: { value: TemplateCountries; onChange: (v: TemplateCountries) => void; disabled?: boolean; label: string }) => (
  <div role="group" aria-label={label} className="rounded-[8px] border border-border overflow-hidden text-xs font-medium select-none inline-flex w-fit shrink-0">
   {TEMPLATE_COUNTRIES_OPTIONS.map((option, i) => (
    <button key={option} type="button" aria-pressed={value === option} disabled={disabled} onClick={() => onChange(option)}
     className={cn("px-3 py-1.5 transition-colors disabled:pointer-events-none", i > 0 && "border-l border-border", value === option ? "bg-[#1C63A6] text-white" : "text-muted-foreground hover:bg-muted", disabled && value !== option && "opacity-50")}>
     {option}
    </button>
   ))}
  </div>
 );
 const SectionHeader = ({ title, icon }: { title: string; icon?: ReactNode }) => (
  <div className="px-4 py-2 bg-muted/40 flex items-center justify-between">
   <div className="flex items-center gap-1.5">{icon}<span className="text-sm font-semibold">{title}</span></div>
   <span className="text-primary font-bold text-base leading-none select-none">−</span>
  </div>
 );

 const PRow = ({ id, k, label, disabled = false, extra }: { id: string; k: Exclude<keyof Perms, "addClientCountries">; label: string; disabled?: boolean; extra?: ReactNode }) => {
  const p = getPerms(id);
  return (
   <div className={cn("flex items-center justify-between px-4 py-2.5 border-b border-border/40 last:border-b-0", disabled && "opacity-40")}>
    <div className="flex items-center gap-2 flex-1 min-w-0">
     <span className="text-sm">{label}</span>
     {extra}
    </div>
    <input
     type="checkbox"
     checked={p[k] === true}
     disabled={disabled}
     onChange={() => !disabled && togglePerm(id, k)}
     className="h-4 w-4 accent-primary cursor-pointer disabled:cursor-not-allowed shrink-0 ml-3"
    />
   </div>
  );
 };

 // ── Modify Engagement Access view ─────────────────────────────────────────
 if (view === 'engagement-access') {
  return withHeader(
   <div className="space-y-4">
    <button onClick={() => setView('permissions')} className="flex items-center gap-1.5 text-sm text-primary hover:underline font-medium">
     <ArrowLeft className="h-4 w-4" />
     Modify Engagement Access
    </button>
    <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
     Once engagement access is provided, time tracking can be enabled for that engagement.
     {ttEnabled && ' When the TIME TRACKING column is active, only engagements where Access is checked can have time tracking turned on.'}
    </div>
    <div className="border border-border rounded-xl overflow-x-auto">
     <table className="w-full text-xs">
      <thead className="bg-muted/30">
       <tr>
        <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Engagement ID</th>
        <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wide">Client Name</th>
        <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Period / Year End</th>
        <th className="text-left px-3 py-2.5 font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Date Created</th>
        <th className="px-3 py-2.5 text-center">
         <div className="flex flex-col items-center gap-0.5">
          <input type="checkbox" className="h-3.5 w-3.5 accent-primary cursor-pointer" onChange={e => {
           const checked = e.target.checked;
           setEngAccess(prev => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, { ...v, access: checked, tt: checked ? v.tt : false }])));
          }} />
          <span className="font-semibold text-muted-foreground uppercase tracking-wide">Access</span>
         </div>
        </th>
        {ttEnabled && (
         <th className="px-3 py-2.5 text-center">
          <div className="flex flex-col items-center gap-0.5">
           <input type="checkbox" className="h-3.5 w-3.5 accent-primary opacity-30 cursor-not-allowed" disabled />
           <span className="font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Time Tracking</span>
          </div>
         </th>
        )}
       </tr>
      </thead>
      <tbody>
       {ENGAGEMENTS.map(eng => {
        const ea = engAccess[eng.id] ?? { access: false, tt: false };
        return (
         <tr key={eng.id} className="border-t border-border hover:bg-muted/10 transition-colors">
          <td className="px-3 py-2.5 font-mono text-[11px]">{eng.id}</td>
          <td className="px-3 py-2.5">{eng.client}</td>
          <td className="px-3 py-2.5 whitespace-nowrap">{eng.yearEnd}</td>
          <td className="px-3 py-2.5 whitespace-nowrap">{eng.dateCreated}</td>
          <td className="px-3 py-2.5 text-center">
           <input
            type="checkbox"
            checked={ea.access}
            onChange={() => setEngAccess(prev => ({ ...prev, [eng.id]: { access: !ea.access, tt: ea.access ? false : ea.tt } }))}
            className="h-3.5 w-3.5 accent-primary cursor-pointer"
           />
          </td>
          {ttEnabled && (
           <td className="px-3 py-2.5 text-center">
            <input
             type="checkbox"
             checked={ea.tt}
             disabled={!ea.access}
             onChange={() => setEngAccess(prev => ({ ...prev, [eng.id]: { ...ea, tt: !ea.tt } }))}
             className="h-3.5 w-3.5 accent-primary cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            />
           </td>
          )}
         </tr>
        );
       })}
      </tbody>
     </table>
    </div>
   </div>
  );
 }

 // ── User permissions view ─────────────────────────────────────────────────
 if (view === 'permissions' && selected) {
  const p = getPerms(selected.id);
  const initials = selected.name.split(' ').map((n: string) => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
  return withHeader(
   <div className="space-y-4">
    <button onClick={() => setView('list')} className="flex items-center gap-1.5 text-sm text-primary hover:underline font-medium">
     <ArrowLeft className="h-4 w-4" />
     Back to Users
    </button>
    <div className="flex items-center gap-3 pb-3 border-b border-border">
     <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">{initials}</div>
     <div>
      <p className="font-semibold text-sm">{selected.name}</p>
      <p className="text-xs text-muted-foreground">{selected.email} · {selected.accessType}</p>
     </div>
    </div>
    <div className="border border-border rounded-xl overflow-hidden">
     <SectionHeader title="Team Members" />
     <PRow id={selected.id} k="addTeam"    label="Add Team member" />
     <PRow id={selected.id} k="modifyTeam" label="Modify other team members" />
     <PRow id={selected.id} k="deleteTeam" label="Delete Team member" />

     <SectionHeader title="Clients" />
     <PRow id={selected.id} k="addClient"    label="Add Client" />
     {(() => {
      const superUser = selected.accessType === "Admin";
      const value: TemplateCountries = superUser ? "Both" : (p.addClientCountries ?? firmTemplateCountries);
      return (
       <div className={cn("flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border/40", !p.addClient && !superUser && "opacity-40")}>
        <div className="flex items-center gap-2 min-w-0">
         <span className="text-sm">Add clients from</span>
         <Tooltip>
          <TooltipTrigger asChild><span tabIndex={0} className="inline-flex shrink-0"><Info className="h-3.5 w-3.5 text-muted-foreground" /></span></TooltipTrigger>
          <TooltipContent className="max-w-[260px]">{superUser ? "Super admins can add clients from both countries." : "The countries this member can pick when adding a client."}</TooltipContent>
         </Tooltip>
        </div>
        <Segmented label="Add clients from" value={value} disabled={superUser || !p.addClient || !canManageFirmSettings()}
         onChange={v => setAllPerms(prev => ({ ...prev, [selected.id]: { ...getPerms(selected.id), addClientCountries: v } }))} />
       </div>
      );
     })()}
     <PRow id={selected.id} k="sendInvites"  label="Send client portal invites" disabled={!canManageFirmSettings()} extra={
      <>
       <Tooltip>
        <TooltipTrigger asChild>
         <span tabIndex={0} className="inline-flex shrink-0"><Info className="h-3.5 w-3.5 text-muted-foreground" /></span>
        </TooltipTrigger>
        <TooltipContent>Shows the Add and Invite option when adding a client, and invite actions for client users</TooltipContent>
       </Tooltip>
       <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border border-amber-200 dark:border-amber-700 shrink-0">
        Super admin only
       </span>
      </>
     } />
     <PRow id={selected.id} k="viewClients"  label="View Clients" extra={p.viewClients ? (
      <button className="text-xs text-primary hover:underline ml-1 shrink-0">Modify Client Access</button>
     ) : undefined} />
     <PRow id={selected.id} k="modifyClients" label="Modify Clients"  disabled={!p.viewClients} />
     <PRow id={selected.id} k="deleteClient"  label="Delete Client"   disabled={!p.viewClients} />

     <SectionHeader title="Engagements" />
     <PRow id={selected.id} k="viewEngagements"   label="View engagements" extra={p.viewEngagements ? (
      <button className="text-xs text-primary hover:underline ml-1 shrink-0" onClick={() => setView('engagement-access')}>
       Modify Engagement Access
      </button>
     ) : undefined} />
     <PRow id={selected.id} k="createEngagement"  label="Create engagement"  disabled={!p.viewEngagements} />
     <PRow id={selected.id} k="modifyEngagement"  label="Modify engagement"  disabled={!p.viewEngagements} />
     <PRow id={selected.id} k="deleteEngagement"  label="Delete engagement"  disabled={!p.viewEngagements} />
     <PRow id={selected.id} k="archiveEngagement" label="Archive engagement" disabled={!p.viewEngagements} />
     <PRow id={selected.id} k="reopenEngagement"  label="Reopen engagement"  disabled={!p.viewEngagements} />

     {ttEnabled && (
      <>
       <SectionHeader title="Time Tracking" icon={<Clock className="h-3.5 w-3.5 text-primary" />} />
       <PRow id={selected.id} k="editTimeSummary"   label="Edit time summary for assigned engagements" />
       <PRow id={selected.id} k="exportTimeSummary" label="Export time summary for assigned engagements" />
       <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/40 last:border-b-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
         <span className="text-sm">Can turn time-tracking on/off for future engagements</span>
         <Info className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
         <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border border-amber-200 dark:border-amber-700 shrink-0">
          Manager+
         </span>
        </div>
        <input
         type="checkbox"
         checked={p.toggleTracking}
         onChange={() => togglePerm(selected.id, 'toggleTracking')}
         className="h-4 w-4 accent-primary cursor-pointer shrink-0 ml-3"
        />
       </div>
      </>
     )}

     {selected.accessType === "Admin" && (
      <>
       <SectionHeader title="Template settings" />
       <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
         <div className="flex items-center gap-2">
          <span className="text-sm">Template countries</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border border-amber-200 dark:border-amber-700 shrink-0">Super admin only</span>
         </div>
         <p className="text-xs text-muted-foreground mt-0.5">Which countries&apos; global templates the whole firm sees.</p>
        </div>
        <Segmented label="Template countries" value={firmTemplateCountries} disabled={!canManageFirmSettings()}
         onChange={v => { writeTemplateCountries(v); setFirmTemplateCountries(v); toast.success(`Template countries set to ${v}`); }} />
       </div>
      </>
     )}
    </div>
   </div>
  );
 }

 // ── Main member list ───────────────────────────────────────────────────────
 const firmActive = MEMBERS.filter(m => !inactiveIds.includes(m.id)).length;
 const stats = [
  { v: firmActive, l: 'Active Firm Member(s)' },
  { v: CLIENT_USERS.length, l: 'Client(s)' },
  { v: CLIENT_USERS.length, l: 'Client(s)' },
  { v: firmActive + CLIENT_USERS.length, l: 'Total' },
 ];
 const q = search.trim().toLowerCase();
 const firmRows = MEMBERS.filter(m => !q || [m.name, m.email, m.title, m.accessType].some(v => v.toLowerCase().includes(q)));
 const clientRows = CLIENT_USERS.filter(c => !q || [c.name, c.email].some(v => v.toLowerCase().includes(q)));

 const thCls = "text-left px-2.5 py-3.5 font-medium text-foreground whitespace-nowrap";
 const actionsTh = "sticky right-0 z-20 bg-muted border-l border-border px-2.5 py-3.5 font-medium text-foreground whitespace-nowrap text-center";
 const actionsTd = "sticky right-0 z-[1] bg-card border-l border-border px-2.5 py-2.5";
 const iconBtn = "text-link hover:opacity-80 transition-opacity";

 return (
  <>
   {/* Title bar: icon + title, search and Add User */}
   <div className="h-[52px] shrink-0 border-b border-border px-6 flex items-center justify-between gap-4">
    <div className="flex items-center gap-3 min-w-0">
     <PanelLeft className="h-4 w-4 text-link shrink-0" />
     <h2 className="text-lg font-semibold text-foreground truncate">User & Access</h2>
    </div>
    <div className="flex items-center gap-2 shrink-0">
     <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-44 h-9 text-sm" />
     </div>
     <Button className="bg-[#1C63A6] hover:bg-[#1a5a9e] text-white h-9 px-4 text-sm font-medium">
      Add User
      <ChevronDown className="h-4 w-4 ml-1.5" />
     </Button>
    </div>
   </div>

   <div className="flex-1 min-h-0 flex flex-col gap-4 px-6 pt-6 pb-6">
    <div className="grid grid-cols-4 gap-3 shrink-0">
     {stats.map((st, i) => (
      <div key={i} className="flex items-center gap-3 px-5 py-3 bg-card border border-border shadow-sm" style={{ borderRadius: '12px' }}>
       <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Layers className="h-4 w-4 text-foreground" />
       </div>
       <div className="flex flex-col">
        <span className="text-xl font-bold leading-none text-foreground">{st.v}</span>
        <span className="text-[11px] font-medium text-foreground leading-tight mt-1 whitespace-nowrap">{st.l}</span>
       </div>
      </div>
     ))}
    </div>

    <div className="flex items-center gap-1 bg-card rounded-lg border border-border p-1 w-fit shrink-0">
     {([['firm', 'Firm'], ['client', 'Client']] as const).map(([id, label]) => (
      <button
       key={id}
       onClick={() => setTab(id)}
       className={cn(
        "min-w-[100px] px-4 py-1.5 text-sm font-medium transition-colors rounded-sm",
        tab === id ? "bg-[#1C63A6] text-white" : "text-muted-foreground hover:bg-muted"
       )}
       style={{ fontWeight: 600 }}
      >
       {label}
      </button>
     ))}
    </div>

    <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-border">
     {tab === 'firm' ? (
      <table className="w-full text-sm min-w-[880px]">
       <thead className="sticky top-0 z-10">
        <tr className="bg-muted">
         {['Title', 'Name', 'Email', 'Access Type', 'Last Logged In', 'Status'].map(h => (
          <th key={h} className={thCls}>{h}</th>
         ))}
         <th className={actionsTh}>Actions</th>
        </tr>
       </thead>
       <tbody>
        {firmRows.length === 0 && (
         <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">No users found</td></tr>
        )}
        {firmRows.map(m => {
         const off = inactiveIds.includes(m.id);
         const fade = off ? "opacity-50" : "";
         return (
          <tr key={m.id} className="border-t border-border hover:bg-muted/10 transition-colors">
           <td className={cn("px-2.5 py-2.5 whitespace-nowrap text-foreground", fade)}>{m.title}</td>
           <td className={cn("px-2.5 py-2.5 whitespace-nowrap text-foreground", fade)}>{m.name}</td>
           <td className={cn("px-2.5 py-2.5 whitespace-nowrap text-link font-semibold", fade)}>{m.email}</td>
           <td className={cn("px-2.5 py-2.5 whitespace-nowrap text-foreground", fade)}>{m.accessType}</td>
           <td className={cn("px-2.5 py-2.5 whitespace-nowrap text-foreground", fade)}>{m.lastLoggedIn}</td>
           <td className="px-2.5 py-2.5 whitespace-nowrap">
            <Badge variant={off ? "secondary" : "accepted"}>{off ? "Inactive" : "Active"}</Badge>
           </td>
           <td className={actionsTd}>
            <div className="flex items-center justify-center gap-3">
             <DropdownMenu>
              <DropdownMenuTrigger asChild>
               <button className={iconBtn} title={off ? "Restore access" : "Remove access"} aria-label={`Access menu for ${m.name}`}>
                <UserMinus className="h-4 w-4" />
               </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="left" align="center" className="min-w-max rounded-xl">
               <DropdownMenuItem className="cursor-pointer px-4 py-3 text-sm" onClick={() => (off ? restoreAccess(m) : requestRemoveAccess(m))}>
                {off ? "Restore Access" : "Remove Access"}
               </DropdownMenuItem>
              </DropdownMenuContent>
             </DropdownMenu>
             <button
              onClick={() => { setSelected(m); setView('permissions'); }}
              className={iconBtn}
              title="Edit permissions"
              aria-label={`Edit permissions for ${m.name}`}
             ><Pencil className="h-4 w-4" /></button>
             <button className="text-destructive hover:opacity-80 transition-opacity" title="Remove" aria-label={`Delete ${m.name}`}><Trash2 className="h-4 w-4" /></button>
            </div>
           </td>
          </tr>
         );
        })}
       </tbody>
      </table>
     ) : (
      <table className="w-full text-sm min-w-[760px]">
       <thead className="sticky top-0 z-10">
        <tr className="bg-muted">
         {['Name', 'Email', 'Last Logged In', 'Status'].map(h => (
          <th key={h} className={thCls}>{h}</th>
         ))}
         <th className={actionsTh}>Actions</th>
        </tr>
       </thead>
       <tbody>
        {clientRows.length === 0 && (
         <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">No users found</td></tr>
        )}
        {clientRows.map(c => (
         <tr key={c.id} className="border-t border-border hover:bg-muted/10 transition-colors">
          <td className="px-2.5 py-2.5 whitespace-nowrap text-foreground">{c.name}</td>
          <td className="px-2.5 py-2.5 whitespace-nowrap text-link font-semibold">{c.email}</td>
          <td className="px-2.5 py-2.5 whitespace-nowrap text-foreground">{c.lastLoggedIn}</td>
          <td className="px-2.5 py-2.5 whitespace-nowrap">
           <Badge variant="accepted">Active</Badge>
          </td>
          <td className={actionsTd}>
           <div className="flex items-center justify-center gap-3">
            <button className={iconBtn} title="Invite user" aria-label={`Invite ${c.name}`}><UserPlus className="h-4 w-4" /></button>
            <button className={iconBtn} title="Edit" aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></button>
            <button className="text-destructive hover:opacity-80 transition-opacity" title="Remove" aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
           </div>
          </td>
         </tr>
        ))}
       </tbody>
      </table>
     )}
    </div>
   </div>

   {removeTarget && (
    <DeleteTeamMemberDialog
     open={removeOpen}
     onOpenChange={setRemoveOpen}
     groups={removeGroups}
     options={removeRows.filter(r => r.name !== removeTarget.name).map(r => ({ value: r.key, label: r.name, role: r.category }))}
     onConfirm={confirmRemoveAccess}
     title="Remove Access"
     question={`Remove access for ${removeTarget.name}?`}
     warnings={[]}
     confirmLabel="Remove Access"
     reassignTitle="Reassign work before removing access"
     icon={UserMinus}
    />
   )}
  </>
 );
}

function FirmInfoContent({ initialShowAddOffice }: { initialShowAddOffice?: boolean }) {
 const [firms, setFirms] = useState<FirmProfile[]>(readFirmProfiles);
 const [activeFirmId, setActiveFirmId] = useState<string>(readActiveFirmId);
 const activeFirm = firms.find(f => f.id === activeFirmId) ?? firms[0];

 const defaultDetails = (firm: FirmProfile): FirmDetails => ({
  firmName: firm.name,
  displayAs: firm.name,
  address: "",
  country: firm.region === "us" ? "United States" : "Canada",
  province: firm.region === "us" ? "New York" : "Ontario",
  city: firm.city.split(",")[0].trim(),
  postalCode: "",
  pegPact: "Yes",
  invoiceNo: "",
  expiryDate: "",
 });

 const [formData, setFormData] = useState<FirmDetails>(() => {
  const stored = readFirmDetails(readActiveFirmId());
  const firm = readFirmProfiles().find(f => f.id === readActiveFirmId());
  return stored.firmName ? stored : (firm ? defaultDetails(firm) : stored);
 });

 const [showAddOffice, setShowAddOffice] = useState(initialShowAddOffice ?? false);
 const [newOffice, setNewOffice] = useState({ name: "", region: "ca" as "ca" | "us", city: "" });

 useEffect(() => {
  const stored = readFirmDetails(activeFirmId);
  const firm = firms.find(f => f.id === activeFirmId);
  setFormData(stored.firmName ? stored : (firm ? defaultDetails(firm) : stored));
 }, [activeFirmId]);

 useEffect(() => {
  const handler = () => {
   setFirms(readFirmProfiles());
   setActiveFirmId(readActiveFirmId());
  };
  window.addEventListener("firm-profiles-updated", handler);
  return () => window.removeEventListener("firm-profiles-updated", handler);
 }, []);

 const handleSwitchFirm = (firmId: string) => {
  writeActiveFirmId(firmId);
  setActiveFirmId(firmId);
 };

 const handleDeleteFirm = (firmId: string) => {
  if (firms.length <= 1) return;
  const updated = firms.filter(f => f.id !== firmId);
  writeFirmProfiles(updated);
  setFirms(updated);
  if (activeFirmId === firmId) {
   writeActiveFirmId(updated[0].id);
   setActiveFirmId(updated[0].id);
  }
 };

 const handleAddOffice = () => {
  if (!newOffice.name.trim() || !newOffice.city.trim()) return;
  const initials = newOffice.name.trim().split(" ").map((w: string) => w[0]).join("").toUpperCase().slice(0, 2);
  const newFirm: FirmProfile = {
   id: `firm-${newOffice.region}-${Date.now()}`,
   name: newOffice.name.trim(),
   region: newOffice.region,
   city: newOffice.city.trim(),
   initials,
   color: newOffice.region === "ca" ? "bg-red-600" : "bg-blue-600",
  };
  const updated = [...firms, newFirm];
  writeFirmProfiles(updated);
  setFirms(updated);
  setNewOffice({ name: "", region: "ca", city: "" });
  setShowAddOffice(false);
  toast.success(`${newFirm.name} registered successfully`);
 };

 const handleSaveChanges = () => {
  writeFirmDetails(activeFirmId, formData);
  const cityProv = formData.city
   ? `${formData.city}${formData.province ? ", " + formData.province.slice(0, 2).toUpperCase() : ""}`
   : activeFirm?.city ?? "";
  const updated = firms.map(f =>
   f.id === activeFirmId
    ? {
       ...f,
       name: formData.firmName || f.name,
       city: cityProv,
       initials: (formData.firmName || f.name).split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2),
      }
    : f
  );
  writeFirmProfiles(updated);
  setFirms(updated);
  toast.success("Firm information saved");
 };

 const isCA = formData.country === "Canada";

 const selectClass = "w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring";

 return (
  <div className="space-y-8">
   {/* My Offices */}
   {SHOW_MULTI_OFFICE && (<>
   <div className="space-y-3">
    <div className="flex items-center justify-between">
     <div className="flex items-center gap-2">
      <Building2 className="h-4 w-4 text-primary" />
      <h3 className="text-sm font-semibold text-primary">My Offices</h3>
     </div>
     <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs" onClick={() => setShowAddOffice(v => !v)}>
      <Plus className="h-3.5 w-3.5" /> Add Office
     </Button>
    </div>

    <div className="grid gap-2">
     {(() => {
      const groups: { groupId: string; groupName: string; items: FirmProfile[] }[] = [];
      const seen = new Set<string>();
      firms.forEach(firm => {
       const gid = firm.firmGroupId ?? firm.id;
       const gname = firm.firmGroupName ?? firm.name;
       if (!seen.has(gid)) { seen.add(gid); groups.push({ groupId: gid, groupName: gname, items: [] }); }
       groups.find(g => g.groupId === gid)!.items.push(firm);
      });
      return groups.map(group => (
       <div key={group.groupId} className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground px-1">{group.groupName}</p>
        {group.items.map(firm => (
         <div
          key={firm.id}
          onClick={() => handleSwitchFirm(firm.id)}
          className={cn(
           "flex items-center gap-3 p-3 rounded-xl border transition-colors cursor-pointer",
           activeFirmId === firm.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
          )}
         >
          <div className={cn("relative w-9 h-9 rounded-lg flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0", firm.color)}>
           {firm.initials}
           <span className="absolute -bottom-1 -right-1 text-[10px] leading-none">{firm.region === "ca" ? "🇨🇦" : "🇺🇸"}</span>
          </div>
          <div className="flex-1 min-w-0">
           <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-medium truncate">{firm.name}</p>
            {firm.isMainOffice && (
             <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-700 flex-shrink-0">Main</span>
            )}
           </div>
           <p className="text-xs text-muted-foreground">{firm.region === "ca" ? "Canada" : "United States"} · {firm.city}</p>
          </div>
          {activeFirmId === firm.id && (
           <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20 flex-shrink-0">Active</span>
          )}
          {firms.length > 1 && (
           <button
            className="ml-1 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
            onClick={e => { e.stopPropagation(); handleDeleteFirm(firm.id); }}
           >
            <Trash2 className="h-3.5 w-3.5" />
           </button>
          )}
         </div>
        ))}
       </div>
      ));
     })()}
    </div>

    {showAddOffice && (
     <div className="border border-dashed border-border rounded-xl p-4 space-y-3">
      <p className="text-sm font-semibold">Register New Office</p>
      <div className="space-y-1.5">
       <Label className="text-xs">Office / Firm Name</Label>
       <Input value={newOffice.name} onChange={e => setNewOffice(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Ascend LLP — Toronto Office" />
      </div>
      <div className="space-y-1.5">
       <Label className="text-xs">Region</Label>
       <select
        value={newOffice.region}
        onChange={e => setNewOffice(p => ({ ...p, region: e.target.value as "ca" | "us" }))}
        className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
       >
        <option value="ca">🇨🇦 Canada</option>
        <option value="us">🇺🇸 United States</option>
       </select>
      </div>
      <div className="space-y-1.5">
       <Label className="text-xs">City</Label>
       <Input value={newOffice.city} onChange={e => setNewOffice(p => ({ ...p, city: e.target.value }))} placeholder="e.g. Toronto, ON" />
      </div>
      <div className="flex gap-2 pt-1">
       <Button size="sm" variant="outline" onClick={() => setShowAddOffice(false)}>Cancel</Button>
       <Button
        size="sm"
        className="bg-[#1C63A6] hover:bg-[#1a5a9e] text-white"
        disabled={!newOffice.name.trim() || !newOffice.city.trim()}
        onClick={handleAddOffice}
       >
        Register Office
       </Button>
      </div>
     </div>
    )}
   </div>

   <div className="border-t border-border" />
   </>)}

   {/* Firm Logo */}
   <div className="space-y-3">
    <h3 className="text-sm font-semibold text-primary">Firm Logo</h3>
    <div className="flex items-center gap-4">
     <div className="w-20 h-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-muted/20">
      <svg className="w-8 h-8 text-muted-foreground/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
     </div>
     <Button variant="outline" size="sm" className="gap-2">
      <Upload className="h-4 w-4" /> Upload Logo
     </Button>
    </div>
   </div>

   {/* Firm Information */}
   <div className="space-y-4">
    <h3 className="text-sm font-semibold text-primary">
     Firm Information{activeFirm && <span className="ml-2 text-xs font-normal text-muted-foreground">— {activeFirm.name}</span>}
    </h3>

    <div className="grid gap-4">
     <div className="space-y-1.5">
      <Label>Firm Name <span className="text-destructive">*</span></Label>
      <Input value={formData.firmName} onChange={e => setFormData(p => ({ ...p, firmName: e.target.value }))} />
     </div>

     <div className="space-y-1.5">
      <Label>Display as</Label>
      <Input value={formData.displayAs} onChange={e => setFormData(p => ({ ...p, displayAs: e.target.value }))} />
     </div>

     <div className="space-y-1.5">
      <Label>Address <span className="text-destructive">*</span></Label>
      <Input value={formData.address} onChange={e => setFormData(p => ({ ...p, address: e.target.value }))} />
     </div>

     <div className="grid grid-cols-2 gap-4">
      <div className="space-y-1.5">
       <Label>Country <span className="text-destructive">*</span></Label>
       <select
        value={formData.country}
        onChange={e => setFormData(p => ({ ...p, country: e.target.value, province: e.target.value === "Canada" ? "Ontario" : "New York" }))}
        className={selectClass}
       >
        <option>Canada</option>
        <option>United States</option>
       </select>
      </div>
      <div className="space-y-1.5">
       <Label>{isCA ? "Province" : "State"} <span className="text-destructive">*</span></Label>
       <select
        value={formData.province}
        onChange={e => setFormData(p => ({ ...p, province: e.target.value }))}
        className={selectClass}
       >
        {(isCA ? CA_PROVINCES : US_STATES).map(p => <option key={p}>{p}</option>)}
       </select>
      </div>
     </div>

     <div className="grid grid-cols-2 gap-4">
      <div className="space-y-1.5">
       <Label>City <span className="text-destructive">*</span></Label>
       <Input value={formData.city} onChange={e => setFormData(p => ({ ...p, city: e.target.value }))} />
      </div>
      <div className="space-y-1.5">
       <Label>{isCA ? "Postal Code" : "ZIP Code"} <span className="text-destructive">*</span></Label>
       <Input value={formData.postalCode} onChange={e => setFormData(p => ({ ...p, postalCode: e.target.value }))} placeholder={isCA ? "M5V 3R7" : "10001"} />
      </div>
     </div>

     <div className="grid grid-cols-2 gap-4">
      <div className="space-y-1.5">
       <Label>PEG/PACT Subscriber <span className="text-destructive">*</span></Label>
       <select value={formData.pegPact} onChange={e => setFormData(p => ({ ...p, pegPact: e.target.value }))} className={selectClass}>
        <option>Yes</option>
        <option>No</option>
       </select>
      </div>
      <div className="space-y-1.5">
       <Label>PEG/PACT Invoice No. <span className="text-destructive">*</span></Label>
       <Input value={formData.invoiceNo} onChange={e => setFormData(p => ({ ...p, invoiceNo: e.target.value }))} />
      </div>
     </div>

     <div className="space-y-1.5">
      <Label>Expiry Date (MM/DD/YYYY) <span className="text-destructive">*</span></Label>
      <Input type="date" value={formData.expiryDate} onChange={e => setFormData(p => ({ ...p, expiryDate: e.target.value }))} />
     </div>
    </div>
   </div>

   <Button className="bg-[#1C63A6] hover:bg-[#1a5a9e] text-white" onClick={handleSaveChanges}>
    Save Changes
   </Button>
  </div>
 );
}

// ── Letterhead & Signature ────────────────────────────────────────────────────

interface LetterheadItem extends PlacedBlock {
 id: string;
 name: string;
 isDefault: boolean;
 alignment: "left" | "center" | "right";
 stretchToFit: boolean;
}

interface SignatureItem extends PlacedBlock {
 id: string;
 name: string;
 isDefault: boolean;
}

interface FirmLetterheadData {
 headers: LetterheadItem[];
 footers: LetterheadItem[];
 signatures: SignatureItem[];
}

function defaultLetterheadData(firmName: string): FirmLetterheadData {
 const short = firmName.split(" ")[0];
 return {
  headers: [
   { id: "h1", name: "Header", isDefault: true, alignment: "left", stretchToFit: false },
  ],
  footers: [
   { id: "f1", name: "Footer", isDefault: true, alignment: "center", stretchToFit: false },
  ],
  signatures: [
   { id: "s1", name: "Signature 144", isDefault: true },
   { id: "s2", name: "Signature 145", isDefault: false },
   { id: "s3", name: "Signature 146", isDefault: false },
   { id: "s4", name: "Signature 147", isDefault: false },
   { id: "s5", name: "Signature", isDefault: false },
   { id: "s6", name: `${short} Sign`, isDefault: false },
  ],
 };
}

function readLetterheadData(firmId: string, firmName: string): FirmLetterheadData {
 try { const s = localStorage.getItem(`letterhead-${firmId}`); return s ? JSON.parse(s) : defaultLetterheadData(firmName); } catch { return defaultLetterheadData(firmName); }
}

function writeLetterheadData(firmId: string, data: FirmLetterheadData): boolean {
 try { localStorage.setItem(`letterhead-${firmId}`, JSON.stringify(data)); return true; } catch { return false; }
}

type LhTab = "header" | "footer" | "signature";

function LetterheadContent() {
 const [firms, setFirms] = useState<FirmProfile[]>(readFirmProfiles);
 const [activeFirmId, setActiveFirmId] = useState<string>(readActiveFirmId);
 const [tab, setTab] = useState<LhTab>("header");
 const [search, setSearch] = useState("");

 const activeFirm = firms.find(f => f.id === activeFirmId) ?? firms[0];

 const [data, setData] = useState<FirmLetterheadData>(() =>
  readLetterheadData(activeFirm.id, activeFirm.name)
 );

 useEffect(() => {
  const firm = firms.find(f => f.id === activeFirmId) ?? firms[0];
  setData(readLetterheadData(firm.id, firm.name));
  setSearch("");
 }, [activeFirmId]);

 useEffect(() => {
  const handler = () => {
   try {
    const s = localStorage.getItem("firmProfiles");
    if (s) setFirms(JSON.parse(s));
    const id = localStorage.getItem("activeFirmId");
    if (id) setActiveFirmId(activeFirmIdOrMain(id));
   } catch { /* keep the current firm */ }
  };
  window.addEventListener("firm-profiles-updated", handler);
  return () => window.removeEventListener("firm-profiles-updated", handler);
 }, []);

 function save(next: FirmLetterheadData) {
  setData(next);
  if (!writeLetterheadData(activeFirm.id, next)) toast.error("Couldn't save: the image is too large for this prototype's storage. Try a smaller file.");
 }

 // Clicking a signature opens the letter preview on the right (as in prod), with it highlighted to resize, crop and change.
 const [selectedId, setSelectedId] = useState<string | null>(null);
 // Headers and footers (Final A, Dec 18): "+ Add" and "Edit" open a canvas in this area. The letter page IS the preview: its header (or footer) area is the
 // drop zone, and after upload the image is resized and placed right there. Name, width and Save sit in the canvas's top bar. No upload screen, no side preview.
 const [editor, setEditor] = useState<{ mode: "add" | "edit"; kind: "header" | "footer"; item: LetterheadItem } | null>(null);
 const [dragOver, setDragOver] = useState(false);
 const [justUploaded, setJustUploaded] = useState(0);
 const uploadRef = useRef<HTMLInputElement>(null);
 const closeEditor = () => { setEditor(null); setDragOver(false); };
 useEffect(() => { setSelectedId(null); closeEditor(); }, [tab, activeFirmId]);
 const patchSig = (id: string, patch: PlacedBlock) => save({ ...data, signatures: data.signatures.map(x => (x.id === id ? { ...x, ...patch } : x)) });

 const openEditor = (kind: "header" | "footer", item?: LetterheadItem) => {
  setSelectedId(null);
  setEditor(item
   ? { mode: "edit", kind, item: { ...item } }
   : { mode: "add", kind, item: { id: `${kind === "header" ? "h" : "f"}${Date.now()}`, name: "", isDefault: true, alignment: "left", stretchToFit: true, edgeToEdge: false } });
 };

 const addItem = () => {
  if (tab === "header" || tab === "footer") {
   openEditor(tab);
  } else {
   save({ ...data, signatures: [...data.signatures, { id: `s${Date.now()}`, name: "New Signature", isDefault: false }] });
  }
 };

 const q = search.toLowerCase();
 const filteredHeaders = data.headers.filter(h => h.name.toLowerCase().includes(q));
 const filteredFooters = data.footers.filter(f => f.name.toLowerCase().includes(q));
 const filteredSigs    = data.signatures.filter(s => s.name.toLowerCase().includes(q));
 const labelCap = tab.charAt(0).toUpperCase() + tab.slice(1);
 const preview = selectedId !== null;

 const onUpload = async (file?: File) => {
  setDragOver(false);
  if (!file || !editor) return;
  try {
   const src = await readImage(file);
   // A new image starts fresh: fills the width, no crop, no fixed height.
   setEditor(e => (e ? { ...e, item: { ...e.item, imageSrc: src, width: undefined, height: undefined, crop: undefined, stretchToFit: true } } : e));
   setJustUploaded(n => n + 1);
  } catch (e) {
   toast.error(e instanceof Error ? e.message : "Couldn't read the image.");
  }
 };

 const saveEditor = () => {
  if (!editor) return;
  const { mode, kind, item } = editor;
  const label = kind === "header" ? "Header" : "Footer";
  const name = item.name.trim();
  if (!name) { toast.error(`Enter a ${kind} name.`); return; }
  if (mode === "add" && !item.imageSrc) { toast.error(`Upload a ${kind} image first.`); return; }
  const key = kind === "header" ? "headers" : "footers";
  if (mode === "add") {
   // Saving a new header or footer also makes it the default (Shilpi, Dec 17).
   save({ ...data, [key]: [...data[key].map(i => ({ ...i, isDefault: false })), { ...item, name, isDefault: true }] });
   toast.success(`${label} saved and set as default`);
  } else {
   save({ ...data, [key]: data[key].map(i => (i.id === item.id ? { ...item, name } : i)) });
   toast.success(`${label} saved`);
  }
  closeEditor();
 };

 const tabs = (
  <div className="inline-flex gap-1 p-1 border border-border rounded-xl bg-background w-fit">
   {(["header", "footer", "signature"] as const).map(t => (
    <button
     key={t}
     type="button"
     onClick={() => { setTab(t); setSearch(""); }}
     className={cn(
      "h-10 px-5 rounded-lg text-[15px] font-medium transition-colors",
      tab === t ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
     )}
    >
     {t.charAt(0).toUpperCase() + t.slice(1)}
    </button>
   ))}
  </div>
 );

 const actions = (
  <div className="flex items-center gap-2">
   <div className="relative">
    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
    <Input placeholder="Search" aria-label={`Search ${tab}s`} value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9 w-[150px] text-[15px]" />
   </div>
   <Button className="h-9 gap-1.5" onClick={addItem}>
    <Plus className="h-4 w-4" />
    Add {labelCap}
   </Button>
  </div>
 );

 const thumb = "max-h-[76px] max-w-[310px] w-auto h-auto shadow-[0_1px_6px_rgba(0,0,0,0.18)]";

 if (editor) {
  const { mode, kind, item } = editor;
  const label = kind === "header" ? "Header" : "Footer";
  const isHeader = kind === "header";
  const hasImage = !!item.imageSrc || mode === "edit";
  const setItem = (patch: Partial<LetterheadItem>) => setEditor(e => (e ? { ...e, item: { ...e.item, ...patch } } : e));
  const edge = !!item.edgeToEdge;
  const dropZone = (
   <button
    type="button"
    onClick={() => uploadRef.current?.click()}
    onDragOver={e => { e.preventDefault(); setDragOver(true); }}
    onDragLeave={() => setDragOver(false)}
    onDrop={e => { e.preventDefault(); onUpload(e.dataTransfer.files?.[0]); }}
    className={cn(
     "w-full flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed transition-colors",
     isHeader ? "h-[150px]" : "h-[90px]",
     dragOver ? "border-primary bg-primary/10" : "border-primary/40 bg-primary/5 hover:bg-primary/10"
    )}
   >
    <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center"><Upload className="h-4 w-4 text-primary" /></span>
    <span className="text-sm text-foreground"><span className="font-semibold text-primary">Click to upload</span> or drag and drop your {kind} here</span>
    <span className="text-xs text-muted-foreground">JPG, PNG, GIF or SVG · under 5 MB</span>
   </button>
  );
  const placed = (
   <div className={cn(!edge && "px-12")}>
    <ResizableBlock
     key={`${item.id}-${justUploaded}`}
     block={item}
     defaultWidth={65}
     maxHeight={isHeader ? 200 : 90}
     label={item.name || `New ${kind}`}
     fallbackSrc={isHeader ? DEMO_HEADER_SRC : DEMO_FOOTER_SRC}
     onChange={p => setItem(p)}
     onError={m => toast.error(m)}
     initiallyActive={justUploaded > 0}
    />
   </div>
  );
  return (
   <div className="-m-6 flex flex-col h-full min-h-0">
    <div className="flex items-center gap-3 px-5 h-16 border-b border-border flex-shrink-0">
     <Button variant="ghost" size="icon" className="h-9 w-9" onClick={closeEditor} aria-label="Back to Letterhead & Signature">
      <ArrowLeft className="h-5 w-5" />
     </Button>
     <div className="flex flex-col min-w-0 flex-shrink-0">
      <span className="text-xs text-muted-foreground">Letterhead &amp; Signature</span>
      <span className="text-base font-semibold">{mode === "add" ? "Add" : "Edit"} {label}</span>
     </div>
     <div className="flex-1" />
     <div className="flex items-center gap-2">
      <Label htmlFor="lh-canvas-name" className="whitespace-nowrap">Name <span className="text-destructive">*</span></Label>
      <Input id="lh-canvas-name" value={item.name} placeholder={`e.g. Firm ${kind}`} onChange={e => setItem({ name: e.target.value })} className="h-9 w-[190px]" />
     </div>
     <Tabs value={edge ? "edge" : "stretch"} onValueChange={v => setItem({ edgeToEdge: v === "edge", stretchToFit: true, width: undefined })}>
      <TabsList aria-label={`${label} width`} className={cn(!hasImage && "opacity-50 pointer-events-none")}>
       <TabsTrigger value="stretch">Stretch to fit</TabsTrigger>
       <TabsTrigger value="edge">Edge to edge</TabsTrigger>
      </TabsList>
     </Tabs>
     <span aria-hidden="true" className="w-px h-7 bg-border" />
     <Button variant="outline" onClick={closeEditor}>Cancel</Button>
     <Button onClick={saveEditor} disabled={!hasImage}>Save</Button>
    </div>
    <input ref={uploadRef} type="file" accept={LH_IMAGE_ACCEPT} className="hidden" onChange={e => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
    <div className="flex-1 min-h-0 overflow-auto bg-muted/60 px-6 py-6">
     <div aria-label={`Letter page: ${kind} canvas`} className="mx-auto w-full max-w-[760px] min-h-full bg-white text-[#1f2937] shadow-[0_2px_10px_rgba(15,23,42,0.14)] flex flex-col">
      {isHeader && (
       <div className={cn(edge && hasImage ? "pt-0" : "pt-8", !hasImage && "px-12")}>
        {hasImage ? placed : dropZone}
       </div>
      )}
      <div className={cn("px-12 pt-8 pb-8 flex flex-col text-[15px] leading-relaxed", !hasImage && "text-muted-foreground")}>
       <p>22 - 12 - 2022</p>
       <p className="mt-4">Arthur Conrad</p>
       <p className="mt-1">Xero Inc.</p>
       <p className="mt-1">Vienna Virginia</p>
       <p className="mt-8"><strong>Subject: Compiled financial information for</strong> Xero Inc.</p>
       <p className="mt-8"><strong>Dear</strong> Arthur Conrad</p>
       <p className="mt-2">You have requested that, on the basis of information that you will provide, we assist you in the preparation of the compiled financial information of Xero Inc., which comprise the balance sheet as at Dec 31, 2022 and the statement of income and retained earnings for the year then ended.</p>
       <p className="mt-2">We are pleased to confirm our acceptance and our understanding of this compilation engagement by means of this letter.</p>
      </div>
      {!isHeader && (
       <div className={cn("mt-auto", edge && hasImage ? "pb-0" : "pb-8", !hasImage && "px-12")}>
        {hasImage ? placed : dropZone}
       </div>
      )}
     </div>
     <p className="mx-auto max-w-[760px] mt-3 text-xs text-muted-foreground">
      {hasImage
       ? `Click the ${kind} to resize it from the sides or corners (Shift keeps proportions), crop, replace, align or add a border. Height stops at ${isHeader ? 200 : 90} px so the letter text stays on the page.`
       : `The page is the preview: your ${kind} goes exactly where it will print.`}
     </p>
    </div>
   </div>
  );
 }

 return (
  <div className="-m-6 flex h-full min-h-0">
   <div className={cn("min-w-0 overflow-auto p-6", preview ? "w-[500px] flex-shrink-0" : "flex-1")}>
    {preview ? (
     <>
      {actions}
      <div className="mt-5">{tabs}</div>
     </>
    ) : (
     <div className="flex items-center justify-between gap-3 flex-wrap">
      {tabs}
      {actions}
     </div>
    )}

    {(tab === "header" || tab === "footer") && (() => {
     const items = tab === "header" ? filteredHeaders : filteredFooters;
     const key = tab === "header" ? "headers" : "footers";
     const setDefault = (id: string) => save({ ...data, [key]: data[key].map(i => ({ ...i, isDefault: i.id === id })) });
     const deleteItem = (id: string) => save({ ...data, [key]: data[key].filter(i => i.id !== id) });
     return (
      <div className={cn("mt-6 grid gap-6", preview ? "grid-cols-1" : "grid-cols-2")}>
       {items.length === 0 && (
        <div className="col-span-full flex items-center justify-center h-40 text-muted-foreground text-sm border border-dashed rounded-xl">
         No {tab}s yet — click "+ Add {labelCap}" to upload one.
        </div>
       )}
       {items.map(item => (
        <div
         key={item.id}
         onClick={() => openEditor(tab, item)}
         className="rounded-xl bg-card flex flex-col cursor-pointer border border-border hover:border-primary/60"
        >
         <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <span className="text-base font-semibold truncate">{item.name}</span>
          <label className="flex items-center gap-2 flex-shrink-0 text-[15px]" onClick={e => e.stopPropagation()}>
           <Switch checked={item.isDefault} onCheckedChange={() => setDefault(item.id)} />
           Set as Default
          </label>
         </div>
         <div className="px-5 py-4">
          <img src={item.imageSrc ?? (tab === "header" ? DEMO_HEADER_SRC : DEMO_FOOTER_SRC)} alt="" className={thumb} />
         </div>
         <div className="border-t border-border px-5 py-3 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{item.edgeToEdge ? "Edge to edge" : "Stretch to fit"}</span>
          <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
           <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => openEditor(tab, item)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit
           </Button>
           <button
            type="button"
            onClick={() => deleteItem(item.id)}
            className="w-8 h-8 rounded flex items-center justify-center text-destructive hover:bg-destructive/10"
            title="Delete"
            aria-label={`Delete ${item.name}`}
           >
            <Trash2 className="h-[18px] w-[18px]" />
           </button>
          </div>
         </div>
        </div>
       ))}
      </div>
     );
    })()}

    {tab === "signature" && (
     <div className={cn("mt-6 grid gap-6", preview ? "grid-cols-1" : "grid-cols-2")}>
      {filteredSigs.length === 0 && (
       <div className="col-span-full flex items-center justify-center h-40 text-muted-foreground text-sm border border-dashed rounded-xl">
        No signatures yet — click "+ Add Signature" to create one.
       </div>
      )}
      {filteredSigs.map(sig => (
       <div
        key={sig.id}
        onClick={() => setSelectedId(sig.id)}
        className={cn("rounded-xl bg-card px-5 py-5 flex flex-col gap-4 cursor-pointer", selectedId === sig.id ? "border-2 border-primary" : "border border-border")}
       >
        <div className="flex items-center justify-between gap-3">
         <span className="text-base font-semibold truncate">{sig.name}</span>
         <div className="flex items-center gap-2 flex-shrink-0 text-[15px]" onClick={e => e.stopPropagation()}>
          <Switch
           checked={sig.isDefault}
           onCheckedChange={() => save({ ...data, signatures: data.signatures.map(s => ({ ...s, isDefault: s.id === sig.id })) })}
          />
          Set as Default
          <button
           type="button"
           onClick={() => { save({ ...data, signatures: data.signatures.filter(s => s.id !== sig.id) }); if (selectedId === sig.id) setSelectedId(null); }}
           className="w-8 h-8 ml-2 rounded flex items-center justify-center text-destructive hover:bg-destructive/10"
           title="Delete"
           aria-label={`Delete ${sig.name}`}
          >
           <Trash2 className="h-[18px] w-[18px]" />
          </button>
         </div>
        </div>
        <img src={sig.imageSrc ?? demoSignatureSrc(sig.name)} alt="" className="max-h-[64px] max-w-[280px] w-auto h-auto bg-white shadow-[0_1px_6px_rgba(0,0,0,0.18)]" />
       </div>
      ))}
     </div>
    )}
   </div>

   {preview && (() => {
    const hdr = data.headers.find(h => h.isDefault) ?? data.headers[0];
    const ftr = data.footers.find(f => f.isDefault) ?? data.footers[0];
    const sig = tab === "signature" ? data.signatures.find(x => x.id === selectedId) : undefined;
    const onError = (m: string) => toast.error(m);
    return (
     <div aria-label="Letter preview" className="flex-1 min-w-0 border-l border-border overflow-auto bg-white text-[#1f2937]">
      <div className="min-h-full px-6 pt-6 pb-8 flex flex-col text-[16px] leading-relaxed">
       {hdr && (
        <div className={cn(hdr.edgeToEdge && "-mx-6 -mt-6")}>
         <PlacedStatic block={hdr} defaultWidth={65} label={hdr.name} fallbackSrc={DEMO_HEADER_SRC} />
        </div>
       )}
       <p className="mt-8">22 - 12 - 2022</p>
       <p className="mt-4">Arthur Conrad</p>
       <p className="mt-2">Xero Inc.</p>
       <p className="mt-2">Vienna Virginia</p>
       <p className="mt-10"><strong>Subject: Compiled financial information for</strong> Xero Inc.</p>
       <p className="mt-10"><strong>Dear</strong> Arthur Conrad</p>
       <p className="mt-2">You have requested that, on the basis of information that you will provide, we assist you in the preparation of the compiled financial information of Xero Inc., which comprise the balance sheet as at Dec 31, 2022 and the statement of income and retained earnings for the year then ended, and Note , which describes the basis of accounting to be applied in the preparation of the compiled financial information.</p>
       <p className="mt-2">The compiled financial information is intended to be used by management of Xero Inc.and third parties, being [e.g., current or potential lenders, suppliers, stakeholders]. Those parties are in a position to request and obtain further information from the entity.</p>
       <p className="mt-2">We are pleased to confirm our acceptance and our understanding of this compilation engagement by means of this letter.</p>
       {sig && (
        <div className="mt-6 flex flex-col gap-3">
         <p>Yours truly,</p>
         <ResizableBlock key={sig.id} block={sig} defaultWidth={35} maxHeight={200} label={sig.name} fallbackSrc={demoSignatureSrc(sig.name)} onChange={p => patchSig(sig.id, p)} onError={onError} />
         <p>(Signature)</p>
        </div>
       )}
       <div className="mt-auto pt-10">
        {ftr && (
         <div className={cn(ftr.edgeToEdge && "-mx-6 -mb-8")}>
          <PlacedStatic block={ftr} defaultWidth={65} label={ftr.name} fallbackSrc={DEMO_FOOTER_SRC} />
         </div>
        )}
       </div>
      </div>
     </div>
    );
   })()}
  </div>
 );
}

function PlaceholderContent({ title }: { title: string }) {
 return (
 <div className="flex items-center justify-center h-64 text-muted-foreground">
 <p>{title} content coming soon...</p>
 </div>
 );
}

// A member's rate is missing when it is "-" or blank (how the Teams page shows it; Edit team member saves a blank rate as "-").
const hasRate = (m: TeamMemberRow) => !["", "-"].includes(m.hourlyRate.trim());
// The warning under the switch and the toast when it is turned on use the same sentence.
const ratesMissingText = (n: number) => `${n} team member${n === 1 ? " has" : "s have"} no hourly rate. Add them below.`;
// A rate is saved the way Edit team member saves it: two decimals, and a blank or invalid one becomes "-".
const formatRate = (value: string) => {
 const rate = parseFloat(value);
 return Number.isFinite(rate) && rate >= 0 ? rate.toFixed(2) : "-";
};
// What the rates grid starts from for a member: the saved rate, or blank while there is none.
const savedRate = (m: TeamMemberRow) => (hasRate(m) ? m.hourlyRate.trim() : "");

function TimeTrackingContent() {
 const [enabled, setEnabledState] = useState(() => getEnabled());
 // The same members, rates and order as the Teams page: read from the same store, so a rate saved on Edit team member shows up here, and one saved below shows up on the Teams page the next time it opens.
 const members = loadMembers();
 // The warning and the toast count the saved rates, not the edits in the grid below.
 const missing = members.filter(m => !hasRate(m)).length;
 // The grid edits a draft (a rate as typed, only for the members touched) that stays out of the store until Save; Cancel drops it.
 const [draft, setDraft] = useState<Record<string, string>>({});
 const [allRate, setAllRate] = useState("");
 const rateOf = (m: TeamMemberRow) => draft[m.key] ?? savedRate(m);
 const changed = members.filter(m => formatRate(rateOf(m)) !== formatRate(savedRate(m)));

 useEffect(() => subscribeEnabled(setEnabledState), []);

 // Fills only the rows that have no rate yet (saved or typed); rates already set are never overridden (Atin, Dec 22).
 const emptyRows = members.filter(m => formatRate(rateOf(m)) === "-");
 const applyToAll = () => setDraft(d => ({ ...d, ...Object.fromEntries(emptyRows.map(m => [m.key, formatRate(allRate)])) }));
 const saveRates = () => {
 changed.forEach(m => saveMemberRecord({ ...m, hourlyRate: formatRate(rateOf(m)) }));
 setDraft({});
 toast.success("Hourly rates saved");
 };

 const handleToggle = (val: boolean) => {
 setEnabled(val);
 // The switch is never blocked. Turning it on with rates missing shows only the warning (the same message as under the switch); every other case keeps the success toast.
 if (val && missing > 0) toast.warning(ratesMissingText(missing));
 else toast.success(val ? 'Time tracking is now ON' : 'Time tracking is now OFF');
 };

 return (
 <div className="space-y-6">
 <div className="flex items-start gap-3">
 <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
 <Clock className="h-5 w-5 text-primary" />
 </div>
 <div>
 <div className="flex items-center gap-1.5">
 <h3 className="font-semibold text-lg">Time Tracking</h3>
 <Popover>
 <PopoverTrigger asChild>
 <button type="button" className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" aria-label="How it works">
 <Info className="h-4 w-4" />
 </button>
 </PopoverTrigger>
 <PopoverContent align="start" className="w-80 space-y-3" aria-label="How it works">
 <p className="text-sm font-medium text-foreground">How it works</p>
 {[
 'Timer starts automatically when you open an engagement',
 'After 15 minutes of inactivity, time moves from Active to Idle',
 'Click the timer icon in the top bar to view all tracked time',
 'Log your time directly from the header panel',
 'All outstanding time is automatically logged at 11:59 PM',
 ].map((item, i) => (
 <div key={i} className="flex items-start gap-2.5">
 <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
 <span className="text-[10px] font-bold text-primary">{i + 1}</span>
 </div>
 <p className="text-sm text-muted-foreground">{item}</p>
 </div>
 ))}
 </PopoverContent>
 </Popover>
 </div>
 <p className="text-sm text-muted-foreground">Manage automatic time tracking for engagements.</p>
 </div>
 </div>

 <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border bg-muted/20">
 <div className="flex-1">
 <p className="text-sm font-medium text-foreground">Enable Auto Time Tracker</p>
 <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
 The automatic time tracker records and reports the time you spend working on engagements,
 by tracking individual active time and idle time. Active time is when you are actively working
 and idle time is when you are away from the engagement for longer than 15 minutes.
 </p>
 {enabled && missing > 0 && (
 <p className="text-sm text-amber-800 dark:text-amber-200 mt-2">{ratesMissingText(missing)}</p>
 )}
 </div>
 <Switch
 checked={enabled}
 onCheckedChange={handleToggle}
 className="mt-0.5 shrink-0"
 />
 </div>

 {enabled && (
 <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
 <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
 <p className="text-sm text-emerald-700 dark:text-emerald-300">
 Time tracking is active. A timer icon will appear in the top navigation bar.
 </p>
 </div>
 )}

 {/* Team hourly rates: one rate on top fills every row, then any row can be changed. Nothing reaches the Teams page until Save. */}
 <div className="space-y-3">
 <p className="text-sm font-medium text-foreground">Team hourly rates</p>
 <div className="flex items-center gap-3">
 <Label htmlFor="rate-for-all" className="whitespace-nowrap">Rate for empty rows</Label>
 <div className="relative">
 <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
 <Input id="rate-for-all" type="number" min="0" step="0.01" placeholder="0.00" value={allRate} onChange={e => setAllRate(e.target.value.replace(/-/g, ""))} className="pl-6 w-32" />
 </div>
 <Button variant="outline" disabled={formatRate(allRate) === "-" || emptyRows.length === 0} onClick={applyToAll}>{emptyRows.length ? `Apply to ${emptyRows.length} empty` : "No empty rates"}</Button>
 </div>
 <div className="max-h-80 overflow-auto rounded-lg border border-border">
 <table className="w-full text-sm">
 <thead className="sticky top-0 z-10">
 <tr className="bg-muted">
 {["Name", "Category", "Title", "Hourly rate ($)"].map(h => (
 <th key={h} className="text-left px-2.5 py-3.5 font-medium text-foreground whitespace-nowrap">{h}</th>
 ))}
 </tr>
 </thead>
 <tbody>
 {members.map(m => {
 const value = rateOf(m);
 return (
 <tr key={m.key} className="border-t border-border hover:bg-muted/10 transition-colors">
 <td className="px-2.5 py-2.5 text-foreground">{m.name}</td>
 <td className="px-2.5 py-2.5 text-foreground">{m.category}</td>
 <td className="px-2.5 py-2.5 text-foreground">{m.title}</td>
 <td className="px-2.5 py-1.5">
 <Input
 type="number"
 min="0"
 step="0.01"
 placeholder="0.00"
 aria-label={`Hourly rate for ${m.name}`}
 value={value}
 onChange={e => { const rate = e.target.value.replace(/-/g, ""); setDraft(d => ({ ...d, [m.key]: rate })); }}
 className={cn("w-28", value.trim() === "" && "!border-amber-500")}
 />
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 <div className="flex justify-end gap-2">
 <Button variant="outline" onClick={() => setDraft({})}>Cancel</Button>
 <Button disabled={changed.length === 0} onClick={saveRates}>Save</Button>
 </div>
 </div>
 </div>
 );
}


// ── Roles ────────────────────────────────────────────────────────────────────

type RoleForm = { id: string | null; name: string; masterRole: string; appliesTo: EngagementType[] };

// The engagement types the recommended-team columns follow, in the order the columns appear.
// Every engagement template a role can apply to (Atin, Dec 24: one "Applies to" dropdown and tags instead of a column per template).
const TEMPLATE_TYPES: EngagementType[] = ["Compilation", "Review", "Audit", "T2"];
const ALL_TEMPLATES_LABEL = "All engagement templates";
function AppliesToTags({ types, muted }: { types: EngagementType[]; muted?: boolean }) {
 const all = TEMPLATE_TYPES.every(t => types.includes(t));
 const list = all ? [ALL_TEMPLATES_LABEL] : TEMPLATE_TYPES.filter(t => types.includes(t));
 return (
  <div className="flex flex-wrap gap-1">
   {list.map(t => <span key={t} className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs whitespace-nowrap", muted ? "border-border bg-muted text-muted-foreground" : "border-primary/30 bg-primary/5 text-primary")}>{t}</span>)}
   {!list.length && <span className="text-xs text-muted-foreground">None</span>}
  </div>
 );
}
function AppliesToPicker({ value, onChange, invalid }: { value: EngagementType[]; onChange: (v: EngagementType[]) => void; invalid?: boolean }) {
 const all = TEMPLATE_TYPES.every(t => value.includes(t));
 const label = !value.length ? "Select engagement templates" : all ? ALL_TEMPLATES_LABEL : TEMPLATE_TYPES.filter(t => value.includes(t)).join(", ");
 return (
  <Popover>
   <PopoverTrigger asChild>
    <button type="button" className={cn("h-9 w-full rounded-md border border-input bg-background px-3 text-sm flex items-center justify-between gap-2", !value.length && "text-muted-foreground", invalid && "!border-destructive")}>
     <span className="truncate">{label}</span><ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
    </button>
   </PopoverTrigger>
   <PopoverContent align="start" className="w-72 p-1">
    <label className="flex items-center gap-2 px-2 py-1.5 rounded text-sm hover:bg-muted cursor-pointer font-medium">
     <Checkbox checked={all} onCheckedChange={c => onChange(c === true ? [...TEMPLATE_TYPES] : [])} /> {ALL_TEMPLATES_LABEL}
    </label>
    <div className="my-1 h-px bg-border" />
    {TEMPLATE_TYPES.map(t => (
     <label key={t} className="flex items-center gap-2 px-2 py-1.5 rounded text-sm hover:bg-muted cursor-pointer">
      <Checkbox checked={value.includes(t)} onCheckedChange={c => onChange(TEMPLATE_TYPES.filter(x => (x === t ? c === true : value.includes(x))))} /> {t}
     </label>
    ))}
   </PopoverContent>
  </Popover>
 );
}
const sameRoleName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function RolesContent() {
 const roles = useRoles();
 const { engagements } = useEngagements();
 const canEdit = canManageFirmSettings();
 const [form, setForm] = useState<RoleForm | null>(null);
 // Hide asks in the same dialog as deleting a team member: the role, and the engagements created with it that must move to another role first.
 const [hideTarget, setHideTarget] = useState<{ role: Role; groups: ReassignGroup[] } | null>(null);
 const [hideOpen, setHideOpen] = useState(false);
 const [showErrors, setShowErrors] = useState(false);
 const [dragId, setDragId] = useState<string | null>(null);
 const [dropAt, setDropAt] = useState<{ id: string; side: "above" | "below" } | null>(null);

 // Rate / Applies to are not edited here: a new role has a rate of 0 and applies to every type; an edit keeps what the role already has. Recommended for is the tick columns of the custom roles table.
 const openAdd = () => { setShowErrors(false); setForm({ id: null, name: "", masterRole: "", appliesTo: [] }); };
 const openEdit = (r: Role) => { setShowErrors(false); setForm({ id: r.id, name: r.name, masterRole: masterRoleOf(r), appliesTo: r.appliesTo }); };

 const nameError = !form ? "" : !form.name.trim() ? "Required" : isRoleNameTaken(form.name, form.id ?? undefined) ? "A role with this name already exists" : "";
 const masterError = !!form && !form.masterRole.trim();
 const appliesError = !!form && form.appliesTo.length === 0;

 const save = () => {
  if (!form) return;
  setShowErrors(true);
  if (nameError || masterError || appliesError) return;
  if (form.id) { updateRole(form.id, { name: form.name, masterRole: form.masterRole.trim(), appliesTo: form.appliesTo }); toast.success("Role updated"); }
  else { addRole({ name: form.name, masterRole: form.masterRole, defaultRate: 0, appliesTo: form.appliesTo }); toast.success("Role added"); }
  setForm(null);
 };

 // Hide only stops new teams from offering the role (existing engagements keep it); Show undoes it. A role deactivated before Hide existed is listed as hidden too, and Show re-enables it.
 // Hide asks first, in the dialog that deletes a team member: each engagement created with the role (its saved teamRoles) moves to the role picked for it, then the role is hidden.
 // A role no engagement uses goes straight to the confirm step.
 const hideRole = (r: Role) => {
  const used = engagements.filter(e => getEngagementMeta(e.id).teamRoles?.some(n => sameRoleName(n, r.name)));
  const groups: ReassignGroup[] = used.length > 0 ? [{ id: "engagements", title: "Engagements", items: used.map(e => ({ id: e.id, label: e.id, detail: e.client })) }] : [];
  setHideTarget({ role: r, groups });
  setHideOpen(true);
 };
 // `choices` is keyed `engagements:<engagement id>` with the id of the role picked for it.
 const confirmHide = (choices: Record<string, string>) => {
  if (!hideTarget) return;
  const { role, groups } = hideTarget;
  groups.forEach(group => group.items.forEach(item => {
   const target = roles.find(x => x.id === choices[`${group.id}:${item.id}`]);
   if (!target) return;
   const meta = getEngagementMeta(item.id);
   setEngagementMeta(item.id, { ...meta, teamRoles: Array.from(new Set((meta.teamRoles ?? []).map(n => (sameRoleName(n, role.name) ? target.name : n)))) });
  }));
  updateRole(role.id, { hidden: true });
  if (form?.id === role.id) setForm(null);
  setHideOpen(false);
  toast.success("Role hidden");
 };
 const showRole = (r: Role) => { updateRole(r.id, { hidden: false, active: true }); toast.success("Role shown"); };

 const onDropRow = () => {
  if (dragId && dropAt && dragId !== dropAt.id && !isLockedRole(dragId) && !isLockedRole(dropAt.id)) {
   const target = roles.find(r => r.id === dropAt.id);
   const from = roles.find(r => r.id === dragId);
   if (target && from) {
    let pos = dropAt.side === "above" ? target.order : target.order + 1;
    if (from.order < pos) pos -= 1;
    moveRole(dragId, pos);
   }
  }
  setDragId(null); setDropAt(null);
 };

 const thCls = "text-left px-2.5 py-2.5 text-xs font-semibold text-foreground uppercase tracking-wider whitespace-nowrap";

 return (
  <div className="space-y-5">
   <div className="flex items-start justify-between gap-4">
    <div>
     <div className="flex items-center gap-2">
      <h3 className="font-semibold text-lg">Roles</h3>
      <Badge variant="secondary">Super admin only</Badge>
     </div>
     <p className="text-sm text-muted-foreground mt-1">Roles available when assigning engagement teams.</p>
    </div>
    {canEdit && (
     <Button className="h-9 gap-1.5 shrink-0" onClick={openAdd} disabled={!!form && form.id === null}>
      <Plus className="h-4 w-4" /> Add role
     </Button>
    )}
   </div>

   {!canEdit && <p className="text-sm text-muted-foreground">Only super admins can change roles.</p>}

   {canEdit && form && (
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
     <p className="text-sm font-medium text-foreground">{form.id ? "Edit role" : "Add role"}</p>
     <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="space-y-1.5">
       <div className="flex items-center gap-1 h-5">
        <Label className="text-xs">Master role</Label>
        <Tooltip>
         <TooltipTrigger asChild><span tabIndex={0} aria-label="About master role" className="inline-flex shrink-0 cursor-help"><Info className="h-3.5 w-3.5 text-muted-foreground" /></span></TooltipTrigger>
         <TooltipContent className="max-w-[260px]">The type of role, used for sign-off and permissions. Type your own, e.g. 3rd Reviewer or Tax Reviewer.</TooltipContent>
        </Tooltip>
       </div>
       <Input value={form.masterRole} onChange={e => setForm({ ...form, masterRole: e.target.value })} placeholder="e.g. Tax Reviewer" className={cn(showErrors && masterError && "!border-destructive")} />
      </div>
      <div className="space-y-1.5">
       <div className="flex items-center gap-1 h-5">
        <Label className="text-xs">Custom name</Label>
        <Tooltip>
         <TooltipTrigger asChild><span tabIndex={0} aria-label="About custom name" className="inline-flex shrink-0 cursor-help"><Info className="h-3.5 w-3.5 text-muted-foreground" /></span></TooltipTrigger>
         <TooltipContent className="max-w-[260px]">What your firm calls this role on engagement teams, e.g. Senior Manager.</TooltipContent>
        </Tooltip>
       </div>
       <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Senior Manager" className={cn(showErrors && nameError && "!border-destructive")} />
       {showErrors && nameError && nameError !== "Required" && <p className="text-xs text-destructive">{nameError}</p>}
      </div>
      <div className="space-y-1.5">
       <div className="flex items-center h-5"><Label className="text-xs">Applies to</Label></div>
       <AppliesToPicker value={form.appliesTo} onChange={v => setForm({ ...form, appliesTo: v })} invalid={showErrors && appliesError} />
      </div>
     </div>
     <div className="flex justify-end gap-2">
      <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
      <Button onClick={save}>{form.id ? "Save" : "Add role"}</Button>
     </div>
    </div>
   )}

   <div className="rounded-lg border border-border overflow-auto">
    <table className="w-full text-sm">
     <thead>
      <tr className="bg-muted">
       <th className={cn(thCls, "w-20")}>Order</th>
       <th className={cn(thCls, "w-32")}>Master role</th>
       <th className={thCls}>Custom name</th>
       <th className={thCls}>Applies to</th>
       {canEdit && <th className={cn(thCls, "text-center w-24")}>Actions</th>}
      </tr>
     </thead>
     <tbody>
      {roles.map(r => {
       const off = isRoleHidden(r);
       const locked = isLockedRole(r.id);
       // The master roles are the first rows, greyed out: nothing can be done on them, and they are never recommended.
       const tone = locked ? "text-muted-foreground" : "text-foreground";
       const above = dropAt?.id === r.id && dropAt.side === "above" && dragId !== r.id;
       const below = dropAt?.id === r.id && dropAt.side === "below" && dragId !== r.id;
       return (
        <tr
         key={r.id}
         onDragOver={e => {
          if (!dragId) return;
          // Locked rows are not drop targets (nothing can go above or between them): no drop line, and the drop is refused.
          if (locked) { if (dropAt) setDropAt(null); return; }
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const side = e.clientY < rect.top + rect.height / 2 ? "above" : "below";
          if (dropAt?.id !== r.id || dropAt.side !== side) setDropAt({ id: r.id, side });
         }}
         onDrop={e => { if (locked) return; e.preventDefault(); onDropRow(); }}
         className={cn("border-t border-border", locked ? "bg-muted/40 text-muted-foreground" : "hover:bg-muted/10 transition-colors", dragId === r.id && "opacity-50")}
         style={above ? { boxShadow: "inset 0 2px 0 hsl(var(--primary))" } : below ? { boxShadow: "inset 0 -2px 0 hsl(var(--primary))" } : undefined}
        >
         <td className="px-2.5 py-2.5 whitespace-nowrap">
          <div className="flex items-center gap-1.5 text-muted-foreground">
           {canEdit && (locked || off) ? (
            <Lock className="h-4 w-4" aria-label="Locked" />
           ) : canEdit ? (
            <span
             draggable
             onDragStart={e => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", r.id); setDragId(r.id); }}
             onDragEnd={() => { setDragId(null); setDropAt(null); }}
             className="cursor-grab active:cursor-grabbing"
             aria-label={`Drag to reorder ${r.name}`}
            >
             <GripVertical className="h-4 w-4" />
            </span>
           ) : <span className="w-4" />}
           <span className={tone}>{r.order}</span>
          </div>
         </td>
         <td className={cn("px-2.5 py-2.5 whitespace-nowrap", tone, off && "opacity-50")}>{masterRoleOf(r)}</td>
         {/* The name may wrap, so the four tick columns and Actions still fit the dialog at 1280px wide */}
         <td className="px-2.5 py-2.5">
          <div className="flex items-center gap-2 min-h-5">
           <span className={cn(tone, off && "opacity-50")}>{r.name}</span>
           {locked && <Badge variant="secondary">Master</Badge>}
           {off && <Badge variant="secondary">Hidden</Badge>}
          </div>
         </td>
         {/* Locked roles apply to every template, greyed out (Atin, Dec 24) */}
         <td className={cn("px-2.5 py-2.5", off && "opacity-50")}><AppliesToTags types={locked ? [...TEMPLATE_TYPES] : r.appliesTo} muted={locked} /></td>
         {canEdit && (
          <td className="px-2.5 py-2.5 text-center">
           {!locked ? (
            <div className="flex items-center justify-center gap-1">
             {off ? <span className="w-6" /> : (
              <button type="button" className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" aria-label={`Edit ${r.name}`} onClick={() => openEdit(r)}>
               <Pencil className="h-4 w-4" />
              </button>
             )}
             <button type="button" className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title={off ? "Show" : "Hide"} aria-label={`${off ? "Show" : "Hide"} ${r.name}`} onClick={() => (off ? showRole(r) : hideRole(r))}>
              {off ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
             </button>
            </div>
           ) : <div className="h-6" />}
          </td>
         )}
        </tr>
       );
      })}
     </tbody>
    </table>
   </div>

   {hideTarget && (
    <DeleteTeamMemberDialog
     open={hideOpen}
     onOpenChange={setHideOpen}
     groups={hideTarget.groups}
     options={roles.filter(r => !isRoleHidden(r) && r.id !== hideTarget.role.id).map(r => ({ value: r.id, label: r.name, role: masterRoleOf(r) }))}
     onConfirm={confirmHide}
     title="Hide Role"
     question={`Are you sure you want to hide "${hideTarget.role.name}"?`}
     warnings={hideTarget.groups.length > 0 ? ["New teams won't be offered this role.", "Engagements reassigned above will use the role you picked."] : ["New teams won't be offered this role."]}
     confirmLabel="Hide"
     reassignTitle={`Reassign ${hideTarget.role.name} before hiding`}
     icon={EyeOff}
     tabs={[{ id: "engagements", title: "Engagements" }]}
     selectPlaceholder="Select role"
     deleteNotes={false}
    />
   )}
  </div>
 );
}
