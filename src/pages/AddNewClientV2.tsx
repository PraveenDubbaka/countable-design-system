import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { canSendInvites, canManageFirmSettings, getCurrentUserId } from "@/lib/permissions";
import { readTemplateCountries, writeTemplateCountries, showsCountry } from "@/lib/templateCountries";
import { allowedClientCountries, USER_ACCESS_MEMBERS, editPathForUser } from "@/data/userAccessMembers";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, FileText, LayoutTemplate, ChevronLeft, ChevronDown, CalendarDays, CheckCircle2, X, Sparkles, Search, SlidersHorizontal, MapPin, Info } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StyledCard } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { SourceConnectionModal, type ModalProvider } from "@/components/SourceConnectionModal";
import { loadClientGroups, saveClientGroups, loadClients, saveClients, SEED_GROUPS, type Client } from "@/data/clientsData";
import { REGION_OPTIONS } from "@/data/regionOptions";
import { ClientTeamTable, type Person } from "@/components/clients/ClientTeamTable";
import { clientNameChoice } from "@/lib/entityName";
import { getSubTypeGroup, findSubType, isValidSubType, entityTypeKeyFromStored, resolveEntityType } from "@/lib/entityTypes";

// Shared primitives mirrored from AddNewClient.tsx — keep in sync

const InlineField = ({
  label, required, invalid, hint, tooltip, children, className,
}: {
  label: string; required?: boolean; invalid?: boolean; hint?: string; tooltip?: string; children: React.ReactNode; className?: string;
}) => (
  <div className={`flex items-start gap-4 ${className ?? ""}`}>
    <span className="text-sm font-medium text-foreground shrink-0 w-52 pt-2 leading-snug">
      {label}{required && <span className="text-destructive ml-0.5">*</span>}
      {tooltip && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Info className="inline-block h-3.5 w-3.5 ml-1 mt-1 align-top text-muted-foreground cursor-help" />
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      )}
    </span>
    <div className={`flex-1 ${invalid ? "[&_input]:!border-destructive [&_button]:!border-destructive" : ""}`}>
      {children}
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  </div>
);

const formatNational = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 10);
  if (!d) return "";
  const a = d.slice(0, 3), b = d.slice(3, 6), c = d.slice(6, 10);
  return `(${a}${d.length >= 3 ? ")" : ""}${b ? ` ${b}` : ""}${c ? `-${c}` : ""}`;
};

// Controlled: value/onChange carry the full string, e.g. "+1 (604) 555-0192"
const PhoneInput = ({ value, onChange, placeholder = "(000) 000-0000" }: { value: string; onChange: (v: string) => void; placeholder?: string }) => {
  // A stored number starts on its own dial code ("+44 ..." -> United Kingdom; the longest matching code wins, "+1-268" before "+1"); an empty or unknown one on Canada
  const [dialCode, setDialCode] = React.useState(() => [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length).find(d => value.startsWith(d.code))?.value ?? "ca");
  const sel = DIAL_CODES.find(d => d.value === dialCode) ?? DIAL_CODES[31];
  const national = value.startsWith(sel.code) ? value.slice(sel.code.length).trim() : value;
  const emit = (code: string, nat: string) => onChange(nat ? `${code} ${nat}` : "");
  return (
    <div className="flex gap-2">
      <Select value={dialCode} onValueChange={v => { setDialCode(v); emit((DIAL_CODES.find(d => d.value === v) ?? sel).code, national); }}>
        <SelectTrigger className="w-24 shrink-0 [&>span]:shrink-0 data-[placeholder]:text-muted-foreground/70">
          <span className="flex items-center gap-1 text-sm">{sel.code}</span>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {DIAL_CODES.map(d => (
            <SelectItem key={d.value} value={d.value}>
              {d.flag} {d.code} · {d.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input className="flex-1" placeholder={placeholder} value={national} onChange={e => emit(sel.code, formatNational(e.target.value))} />
    </div>
  );
};

const SectionCard = ({
  icon: Icon, title, subtitle, children, className, badge, headerRight,
}: {
  icon: React.ElementType; title: string; subtitle?: string; children: React.ReactNode; className?: string;
  badge?: string; headerRight?: React.ReactNode;
}) => (
  <StyledCard className={`p-6 ${className ?? ""}`}>
    <div className="flex items-center gap-3 mb-5">
      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {badge && <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full">{badge}</span>}
      {headerRight && <div className="ml-auto">{headerRight}</div>}
    </div>
    {children}
  </StyledCard>
);

// ── Entity type config ───────────────────────────────────────────────────────

type EntityConfig = {
  hasIncorporation: boolean;
  hasYearEnd: boolean;
  hasCorporateTax: boolean;
  hasPayroll: boolean;
  hasTaxId: boolean;
  dbaLabel: string;
  dbaHint: string;
};

const ENTITY_CONFIG: Record<string, EntityConfig> = {
  corporation: {
    hasIncorporation: true, hasYearEnd: true, hasCorporateTax: true, hasPayroll: true, hasTaxId: true,
    dbaLabel: "Operating Name / DBA",
    dbaHint: "The branded name used in public-facing materials, if different from the registered legal name.",
  },
  partnership: {
    hasIncorporation: true, hasYearEnd: true, hasCorporateTax: false, hasPayroll: false, hasTaxId: true,
    dbaLabel: "Partnership Trading Name",
    dbaHint: "The name the partnership uses commercially, if distinct from the partners' combined legal names.",
  },
  "sole-proprietor": {
    hasIncorporation: false, hasYearEnd: true, hasCorporateTax: false, hasPayroll: false, hasTaxId: true,
    dbaLabel: "Business / Trading Name",
    dbaHint: "The name under which the proprietor conducts business.",
  },
  trust: {
    hasIncorporation: true, hasYearEnd: true, hasCorporateTax: false, hasPayroll: false, hasTaxId: false,
    dbaLabel: "Trust Operating Name",
    dbaHint: "An informal or shortened name used to refer to this trust, if applicable.",
  },
};

// ── Country-specific tax & field config ─────────────────────────────────────

type CountryTaxConfig = {
  businessNumberLabel: string;
  businessNumberHint: string;
  businessNumberPlaceholder: string;
  taxIdLabel: string;
  taxIdPlaceholder: string;
  taxIdSoleProprietorLabel: string;
  taxIdSoleProprietorPlaceholder: string;
  regionLabel: string;
  postalLabel: string;
  postalPlaceholder: string;
};

const COUNTRY_TAX_CONFIG: Record<string, CountryTaxConfig> = {
  ca: {
    businessNumberLabel: "Business Number (BN)",
    businessNumberHint: "CRA-issued 9-digit Business Number.",
    businessNumberPlaceholder: "e.g., 123456789",
    taxIdLabel: "Tax ID",
    taxIdPlaceholder: "Tax ID",
    taxIdSoleProprietorLabel: "SIN",
    taxIdSoleProprietorPlaceholder: "Social Insurance Number",
    regionLabel: "Province",
    postalLabel: "Postal Code",
    postalPlaceholder: "e.g., M5V 3A8",
  },
  us: {
    businessNumberLabel: "EIN",
    businessNumberHint: "Employer Identification Number (format XX-XXXXXXX).",
    businessNumberPlaceholder: "e.g., 12-3456789",
    taxIdLabel: "Tax ID",
    taxIdPlaceholder: "Tax ID",
    taxIdSoleProprietorLabel: "SSN / ITIN",
    taxIdSoleProprietorPlaceholder: "e.g., XXX-XX-XXXX",
    regionLabel: "State",
    postalLabel: "ZIP Code",
    postalPlaceholder: "e.g., 10001",
  },
};

// ── Phone dial codes (all countries) ────────────────────────────────────────

const DIAL_CODES = [
  { value: "af", flag: "🇦🇫", label: "Afghanistan", code: "+93" },
  { value: "al", flag: "🇦🇱", label: "Albania", code: "+355" },
  { value: "dz", flag: "🇩🇿", label: "Algeria", code: "+213" },
  { value: "ad", flag: "🇦🇩", label: "Andorra", code: "+376" },
  { value: "ao", flag: "🇦🇴", label: "Angola", code: "+244" },
  { value: "ag", flag: "🇦🇬", label: "Antigua & Barbuda", code: "+1-268" },
  { value: "ar", flag: "🇦🇷", label: "Argentina", code: "+54" },
  { value: "am", flag: "🇦🇲", label: "Armenia", code: "+374" },
  { value: "au", flag: "🇦🇺", label: "Australia", code: "+61" },
  { value: "at", flag: "🇦🇹", label: "Austria", code: "+43" },
  { value: "az", flag: "🇦🇿", label: "Azerbaijan", code: "+994" },
  { value: "bs", flag: "🇧🇸", label: "Bahamas", code: "+1-242" },
  { value: "bh", flag: "🇧🇭", label: "Bahrain", code: "+973" },
  { value: "bd", flag: "🇧🇩", label: "Bangladesh", code: "+880" },
  { value: "bb", flag: "🇧🇧", label: "Barbados", code: "+1-246" },
  { value: "by", flag: "🇧🇾", label: "Belarus", code: "+375" },
  { value: "be", flag: "🇧🇪", label: "Belgium", code: "+32" },
  { value: "bz", flag: "🇧🇿", label: "Belize", code: "+501" },
  { value: "bj", flag: "🇧🇯", label: "Benin", code: "+229" },
  { value: "bt", flag: "🇧🇹", label: "Bhutan", code: "+975" },
  { value: "bo", flag: "🇧🇴", label: "Bolivia", code: "+591" },
  { value: "ba", flag: "🇧🇦", label: "Bosnia & Herzegovina", code: "+387" },
  { value: "bw", flag: "🇧🇼", label: "Botswana", code: "+267" },
  { value: "br", flag: "🇧🇷", label: "Brazil", code: "+55" },
  { value: "bn", flag: "🇧🇳", label: "Brunei", code: "+673" },
  { value: "bg", flag: "🇧🇬", label: "Bulgaria", code: "+359" },
  { value: "bf", flag: "🇧🇫", label: "Burkina Faso", code: "+226" },
  { value: "bi", flag: "🇧🇮", label: "Burundi", code: "+257" },
  { value: "kh", flag: "🇰🇭", label: "Cambodia", code: "+855" },
  { value: "cm", flag: "🇨🇲", label: "Cameroon", code: "+237" },
  { value: "ca", flag: "🇨🇦", label: "Canada", code: "+1" },
  { value: "cv", flag: "🇨🇻", label: "Cape Verde", code: "+238" },
  { value: "cf", flag: "🇨🇫", label: "Central African Rep.", code: "+236" },
  { value: "td", flag: "🇹🇩", label: "Chad", code: "+235" },
  { value: "cl", flag: "🇨🇱", label: "Chile", code: "+56" },
  { value: "cn", flag: "🇨🇳", label: "China", code: "+86" },
  { value: "co", flag: "🇨🇴", label: "Colombia", code: "+57" },
  { value: "km", flag: "🇰🇲", label: "Comoros", code: "+269" },
  { value: "cg", flag: "🇨🇬", label: "Congo", code: "+242" },
  { value: "cr", flag: "🇨🇷", label: "Costa Rica", code: "+506" },
  { value: "hr", flag: "🇭🇷", label: "Croatia", code: "+385" },
  { value: "cu", flag: "🇨🇺", label: "Cuba", code: "+53" },
  { value: "cy", flag: "🇨🇾", label: "Cyprus", code: "+357" },
  { value: "cz", flag: "🇨🇿", label: "Czech Republic", code: "+420" },
  { value: "dk", flag: "🇩🇰", label: "Denmark", code: "+45" },
  { value: "dj", flag: "🇩🇯", label: "Djibouti", code: "+253" },
  { value: "dm", flag: "🇩🇲", label: "Dominica", code: "+1-767" },
  { value: "do", flag: "🇩🇴", label: "Dominican Republic", code: "+1-809" },
  { value: "ec", flag: "🇪🇨", label: "Ecuador", code: "+593" },
  { value: "eg", flag: "🇪🇬", label: "Egypt", code: "+20" },
  { value: "sv", flag: "🇸🇻", label: "El Salvador", code: "+503" },
  { value: "gq", flag: "🇬🇶", label: "Equatorial Guinea", code: "+240" },
  { value: "er", flag: "🇪🇷", label: "Eritrea", code: "+291" },
  { value: "ee", flag: "🇪🇪", label: "Estonia", code: "+372" },
  { value: "sz", flag: "🇸🇿", label: "Eswatini", code: "+268" },
  { value: "et", flag: "🇪🇹", label: "Ethiopia", code: "+251" },
  { value: "fj", flag: "🇫🇯", label: "Fiji", code: "+679" },
  { value: "fi", flag: "🇫🇮", label: "Finland", code: "+358" },
  { value: "fr", flag: "🇫🇷", label: "France", code: "+33" },
  { value: "ga", flag: "🇬🇦", label: "Gabon", code: "+241" },
  { value: "gm", flag: "🇬🇲", label: "Gambia", code: "+220" },
  { value: "ge", flag: "🇬🇪", label: "Georgia", code: "+995" },
  { value: "de", flag: "🇩🇪", label: "Germany", code: "+49" },
  { value: "gh", flag: "🇬🇭", label: "Ghana", code: "+233" },
  { value: "gr", flag: "🇬🇷", label: "Greece", code: "+30" },
  { value: "gd", flag: "🇬🇩", label: "Grenada", code: "+1-473" },
  { value: "gt", flag: "🇬🇹", label: "Guatemala", code: "+502" },
  { value: "gn", flag: "🇬🇳", label: "Guinea", code: "+224" },
  { value: "gw", flag: "🇬🇼", label: "Guinea-Bissau", code: "+245" },
  { value: "gy", flag: "🇬🇾", label: "Guyana", code: "+592" },
  { value: "ht", flag: "🇭🇹", label: "Haiti", code: "+509" },
  { value: "hn", flag: "🇭🇳", label: "Honduras", code: "+504" },
  { value: "hu", flag: "🇭🇺", label: "Hungary", code: "+36" },
  { value: "is", flag: "🇮🇸", label: "Iceland", code: "+354" },
  { value: "in", flag: "🇮🇳", label: "India", code: "+91" },
  { value: "id", flag: "🇮🇩", label: "Indonesia", code: "+62" },
  { value: "ir", flag: "🇮🇷", label: "Iran", code: "+98" },
  { value: "iq", flag: "🇮🇶", label: "Iraq", code: "+964" },
  { value: "ie", flag: "🇮🇪", label: "Ireland", code: "+353" },
  { value: "il", flag: "🇮🇱", label: "Israel", code: "+972" },
  { value: "it", flag: "🇮🇹", label: "Italy", code: "+39" },
  { value: "jm", flag: "🇯🇲", label: "Jamaica", code: "+1-876" },
  { value: "jp", flag: "🇯🇵", label: "Japan", code: "+81" },
  { value: "jo", flag: "🇯🇴", label: "Jordan", code: "+962" },
  { value: "kz", flag: "🇰🇿", label: "Kazakhstan", code: "+7" },
  { value: "ke", flag: "🇰🇪", label: "Kenya", code: "+254" },
  { value: "ki", flag: "🇰🇮", label: "Kiribati", code: "+686" },
  { value: "kw", flag: "🇰🇼", label: "Kuwait", code: "+965" },
  { value: "kg", flag: "🇰🇬", label: "Kyrgyzstan", code: "+996" },
  { value: "la", flag: "🇱🇦", label: "Laos", code: "+856" },
  { value: "lv", flag: "🇱🇻", label: "Latvia", code: "+371" },
  { value: "lb", flag: "🇱🇧", label: "Lebanon", code: "+961" },
  { value: "ls", flag: "🇱🇸", label: "Lesotho", code: "+266" },
  { value: "lr", flag: "🇱🇷", label: "Liberia", code: "+231" },
  { value: "ly", flag: "🇱🇾", label: "Libya", code: "+218" },
  { value: "li", flag: "🇱🇮", label: "Liechtenstein", code: "+423" },
  { value: "lt", flag: "🇱🇹", label: "Lithuania", code: "+370" },
  { value: "lu", flag: "🇱🇺", label: "Luxembourg", code: "+352" },
  { value: "mg", flag: "🇲🇬", label: "Madagascar", code: "+261" },
  { value: "mw", flag: "🇲🇼", label: "Malawi", code: "+265" },
  { value: "my", flag: "🇲🇾", label: "Malaysia", code: "+60" },
  { value: "mv", flag: "🇲🇻", label: "Maldives", code: "+960" },
  { value: "ml", flag: "🇲🇱", label: "Mali", code: "+223" },
  { value: "mt", flag: "🇲🇹", label: "Malta", code: "+356" },
  { value: "mh", flag: "🇲🇭", label: "Marshall Islands", code: "+692" },
  { value: "mr", flag: "🇲🇷", label: "Mauritania", code: "+222" },
  { value: "mu", flag: "🇲🇺", label: "Mauritius", code: "+230" },
  { value: "mx", flag: "🇲🇽", label: "Mexico", code: "+52" },
  { value: "fm", flag: "🇫🇲", label: "Micronesia", code: "+691" },
  { value: "md", flag: "🇲🇩", label: "Moldova", code: "+373" },
  { value: "mc", flag: "🇲🇨", label: "Monaco", code: "+377" },
  { value: "mn", flag: "🇲🇳", label: "Mongolia", code: "+976" },
  { value: "me", flag: "🇲🇪", label: "Montenegro", code: "+382" },
  { value: "ma", flag: "🇲🇦", label: "Morocco", code: "+212" },
  { value: "mz", flag: "🇲🇿", label: "Mozambique", code: "+258" },
  { value: "mm", flag: "🇲🇲", label: "Myanmar", code: "+95" },
  { value: "na", flag: "🇳🇦", label: "Namibia", code: "+264" },
  { value: "nr", flag: "🇳🇷", label: "Nauru", code: "+674" },
  { value: "np", flag: "🇳🇵", label: "Nepal", code: "+977" },
  { value: "nl", flag: "🇳🇱", label: "Netherlands", code: "+31" },
  { value: "nz", flag: "🇳🇿", label: "New Zealand", code: "+64" },
  { value: "ni", flag: "🇳🇮", label: "Nicaragua", code: "+505" },
  { value: "ne", flag: "🇳🇪", label: "Niger", code: "+227" },
  { value: "ng", flag: "🇳🇬", label: "Nigeria", code: "+234" },
  { value: "mk", flag: "🇲🇰", label: "North Macedonia", code: "+389" },
  { value: "no", flag: "🇳🇴", label: "Norway", code: "+47" },
  { value: "om", flag: "🇴🇲", label: "Oman", code: "+968" },
  { value: "pk", flag: "🇵🇰", label: "Pakistan", code: "+92" },
  { value: "pw", flag: "🇵🇼", label: "Palau", code: "+680" },
  { value: "pa", flag: "🇵🇦", label: "Panama", code: "+507" },
  { value: "pg", flag: "🇵🇬", label: "Papua New Guinea", code: "+675" },
  { value: "py", flag: "🇵🇾", label: "Paraguay", code: "+595" },
  { value: "pe", flag: "🇵🇪", label: "Peru", code: "+51" },
  { value: "ph", flag: "🇵🇭", label: "Philippines", code: "+63" },
  { value: "pl", flag: "🇵🇱", label: "Poland", code: "+48" },
  { value: "pt", flag: "🇵🇹", label: "Portugal", code: "+351" },
  { value: "qa", flag: "🇶🇦", label: "Qatar", code: "+974" },
  { value: "ro", flag: "🇷🇴", label: "Romania", code: "+40" },
  { value: "ru", flag: "🇷🇺", label: "Russia", code: "+7" },
  { value: "rw", flag: "🇷🇼", label: "Rwanda", code: "+250" },
  { value: "kn", flag: "🇰🇳", label: "Saint Kitts & Nevis", code: "+1-869" },
  { value: "lc", flag: "🇱🇨", label: "Saint Lucia", code: "+1-758" },
  { value: "vc", flag: "🇻🇨", label: "Saint Vincent", code: "+1-784" },
  { value: "ws", flag: "🇼🇸", label: "Samoa", code: "+685" },
  { value: "sm", flag: "🇸🇲", label: "San Marino", code: "+378" },
  { value: "st", flag: "🇸🇹", label: "São Tomé & Príncipe", code: "+239" },
  { value: "sa", flag: "🇸🇦", label: "Saudi Arabia", code: "+966" },
  { value: "sn", flag: "🇸🇳", label: "Senegal", code: "+221" },
  { value: "rs", flag: "🇷🇸", label: "Serbia", code: "+381" },
  { value: "sc", flag: "🇸🇨", label: "Seychelles", code: "+248" },
  { value: "sl", flag: "🇸🇱", label: "Sierra Leone", code: "+232" },
  { value: "sg", flag: "🇸🇬", label: "Singapore", code: "+65" },
  { value: "sk", flag: "🇸🇰", label: "Slovakia", code: "+421" },
  { value: "si", flag: "🇸🇮", label: "Slovenia", code: "+386" },
  { value: "sb", flag: "🇸🇧", label: "Solomon Islands", code: "+677" },
  { value: "so", flag: "🇸🇴", label: "Somalia", code: "+252" },
  { value: "za", flag: "🇿🇦", label: "South Africa", code: "+27" },
  { value: "ss", flag: "🇸🇸", label: "South Sudan", code: "+211" },
  { value: "es", flag: "🇪🇸", label: "Spain", code: "+34" },
  { value: "lk", flag: "🇱🇰", label: "Sri Lanka", code: "+94" },
  { value: "sd", flag: "🇸🇩", label: "Sudan", code: "+249" },
  { value: "sr", flag: "🇸🇷", label: "Suriname", code: "+597" },
  { value: "se", flag: "🇸🇪", label: "Sweden", code: "+46" },
  { value: "ch", flag: "🇨🇭", label: "Switzerland", code: "+41" },
  { value: "sy", flag: "🇸🇾", label: "Syria", code: "+963" },
  { value: "tw", flag: "🇹🇼", label: "Taiwan", code: "+886" },
  { value: "tj", flag: "🇹🇯", label: "Tajikistan", code: "+992" },
  { value: "tz", flag: "🇹🇿", label: "Tanzania", code: "+255" },
  { value: "th", flag: "🇹🇭", label: "Thailand", code: "+66" },
  { value: "tl", flag: "🇹🇱", label: "Timor-Leste", code: "+670" },
  { value: "tg", flag: "🇹🇬", label: "Togo", code: "+228" },
  { value: "to", flag: "🇹🇴", label: "Tonga", code: "+676" },
  { value: "tt", flag: "🇹🇹", label: "Trinidad & Tobago", code: "+1-868" },
  { value: "tn", flag: "🇹🇳", label: "Tunisia", code: "+216" },
  { value: "tr", flag: "🇹🇷", label: "Turkey", code: "+90" },
  { value: "tm", flag: "🇹🇲", label: "Turkmenistan", code: "+993" },
  { value: "tv", flag: "🇹🇻", label: "Tuvalu", code: "+688" },
  { value: "ug", flag: "🇺🇬", label: "Uganda", code: "+256" },
  { value: "ua", flag: "🇺🇦", label: "Ukraine", code: "+380" },
  { value: "ae", flag: "🇦🇪", label: "United Arab Emirates", code: "+971" },
  { value: "gb", flag: "🇬🇧", label: "United Kingdom", code: "+44" },
  { value: "us", flag: "🇺🇸", label: "United States", code: "+1" },
  { value: "uy", flag: "🇺🇾", label: "Uruguay", code: "+598" },
  { value: "uz", flag: "🇺🇿", label: "Uzbekistan", code: "+998" },
  { value: "vu", flag: "🇻🇺", label: "Vanuatu", code: "+678" },
  { value: "ve", flag: "🇻🇪", label: "Venezuela", code: "+58" },
  { value: "vn", flag: "🇻🇳", label: "Vietnam", code: "+84" },
  { value: "ye", flag: "🇾🇪", label: "Yemen", code: "+967" },
  { value: "zm", flag: "🇿🇲", label: "Zambia", code: "+260" },
  { value: "zw", flag: "🇿🇼", label: "Zimbabwe", code: "+263" },
];

// ── Source connection labels ─────────────────────────────────────────────────

const SOURCE_CONNECTIONS: Array<{ value: string; label: string }> = [
  { value: "qbo", label: "QuickBooks Online" },
  { value: "xero", label: "Xero" },
  { value: "sage", label: "Sage" },
];

// ── Month/Day picker ─────────────────────────────────────────────────────────

const MONTHS_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_DAYS  = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const MonthDayPicker = ({
  value,
  onChange,
  placeholder = "e.g., Dec 31",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"month" | "day">("month");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);

  const handleOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o) setStep("month");
  };

  const handleMonthClick = (m: number) => {
    setSelectedMonth(m);
    setStep("day");
  };

  const handleDayClick = (d: number) => {
    if (selectedMonth === null) return;
    onChange(`${MONTHS_ABBR[selectedMonth]} ${d}`);
    setOpen(false);
    setStep("month");
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`input-double-border flex items-center gap-2 h-9 px-3 w-full rounded-[10px] border text-sm text-left transition-all duration-200 bg-white dark:bg-card border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)] ${value ? "text-foreground" : "text-muted-foreground/70"}`}
        >
          <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
          <span>{value || placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="start">
        {step === "month" ? (
          <>
            <p className="text-xs font-medium text-muted-foreground mb-2 text-center">Select Month</p>
            <div className="grid grid-cols-3 gap-1">
              {MONTHS_ABBR.map((m, i) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleMonthClick(i)}
                  className={`py-1.5 text-sm rounded-md transition-colors font-medium text-center ${
                    selectedMonth === i
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted text-foreground"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1 mb-2">
              <button
                type="button"
                onClick={() => setStep("month")}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <p className="text-xs font-medium flex-1 text-center">
                {selectedMonth !== null ? MONTHS_ABBR[selectedMonth] : ""} — Select Day
              </p>
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from(
                { length: selectedMonth !== null ? MONTH_DAYS[selectedMonth] : 31 },
                (_, i) => i + 1
              ).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDayClick(d)}
                  className="h-7 w-7 text-xs rounded-md transition-colors hover:bg-primary hover:text-primary-foreground text-foreground font-medium text-center"
                >
                  {d}
                </button>
              ))}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
};

// ── Component ────────────────────────────────────────────────────────────────

const SHOW_ENTRY_OPTIONS = false; // Atin Nov 30: manual add only until integrations are built

const SOURCE_CARDS = [
  { value: "karbon", label: "Karbon" },
  { value: "qbo", label: "QuickBooks Online" },
  { value: "xero", label: "Xero" },
  { value: "sage", label: "Sage" },
];

// Short list of common NAICS codes (code — name)
const NAICS_OPTIONS = [
  { code: "211", name: "Oil and Gas Extraction" },
  { code: "212", name: "Mining and Quarrying (except Oil and Gas)" },
  { code: "236", name: "Construction of Buildings" },
  { code: "238", name: "Specialty Trade Contractors" },
  { code: "311", name: "Food Manufacturing" },
  { code: "332", name: "Fabricated Metal Product Manufacturing" },
  { code: "333", name: "Machinery Manufacturing" },
  { code: "423", name: "Merchant Wholesalers, Durable Goods" },
  { code: "441", name: "Motor Vehicle and Parts Dealers" },
  { code: "445", name: "Food and Beverage Retailers" },
  { code: "484", name: "Truck Transportation" },
  { code: "493", name: "Warehousing and Storage" },
  { code: "511", name: "Publishing Industries" },
  { code: "518", name: "Computing Infrastructure, Data Processing and Hosting" },
  { code: "522", name: "Credit Intermediation and Related Activities" },
  { code: "523", name: "Securities, Commodity Contracts and Other Financial Investments" },
  { code: "531", name: "Real Estate" },
  { code: "541211", name: "Offices of Certified Public Accountants" },
  { code: "541511", name: "Custom Computer Programming Services" },
  { code: "621", name: "Ambulatory Health Care Services" },
  { code: "622", name: "Hospitals" },
  { code: "721", name: "Accommodation" },
  { code: "722", name: "Food Services and Drinking Places" },
  { code: "813", name: "Religious, Grantmaking, Civic and Professional Organizations" },
].map(o => ({ ...o, label: `${o.code} — ${o.name}` }));

const NOT_LISTED = "Not listed — enter industry";
const NaicsCombobox = ({ value, onChange, notListed, onNotListed }: { value: string; onChange: (v: string) => void; notListed: boolean; onNotListed: (typed: string) => void }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const results = NAICS_OPTIONS.filter(o => !query || o.code.startsWith(query) || o.label.toLowerCase().includes(query));
  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); if (!o) setQ(""); }}>
      <PopoverTrigger asChild>
        <button type="button" role="combobox" aria-expanded={open}
          className={`input-double-border flex items-center justify-between gap-2 h-9 px-3 w-full rounded-[10px] border text-sm text-left transition-all duration-200 bg-white dark:bg-card border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)] ${value || notListed ? "text-foreground" : "text-muted-foreground/70"}`}>
          <span className="truncate">{notListed ? NOT_LISTED : (value || "Search by code or name")}</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-2 w-[--radix-popover-trigger-width] min-w-[280px]" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input autoFocus placeholder="Search code or name" value={q} onChange={e => setQ(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <div className="max-h-56 overflow-y-auto">
          {results.length === 0 && (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">No matching industry. Pick the closest one.</p>
          )}
          {results.map(o => (
            <button key={o.code} type="button" onClick={() => { onChange(o.label); setOpen(false); setQ(""); }}
              className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-muted transition-colors">
              {o.label}
            </button>
          ))}
        </div>
        {/* Atin, Dec 24: no "Not listed" option; every industry maps to a NAICS code, so pick the closest */}
      </PopoverContent>
    </Popover>
  );
};

// ── Client Team ──────────────────────────────────────────────────────────────

// The table itself (add / edit row, search, filters, delete confirmation) is ClientTeamTable

let _pid = 0;
const newPersonId = () => `P${++_pid}`;
// A person that only has a name is split on the first space: "Mary Ann Smith" -> "Mary" / "Ann Smith"
const splitName = (name: string) => {
  const t = name.trim();
  const i = t.indexOf(" ");
  return i < 0 ? { firstName: t, lastName: "" } : { firstName: t.slice(0, i), lastName: t.slice(i + 1).trim() };
};

// CRA program accounts a Canadian client can have, in the order they are saved
const CRA_PROGRAMS = ["RC", "RT", "RP"];

// State tax accounts a US client can have, in the order they are saved. The EIN (Business & Tax Details) is the federal number, for income tax and federal payroll;
// these are separate state registrations, each with its own number.
type StateTaxAccount = NonNullable<Client["stateTaxAccounts"]>[number];
type StateTaxType = StateTaxAccount["type"];
const STATE_TAX_ACCOUNTS: { type: StateTaxType; label: string }[] = [
  { type: "income", label: "State income / franchise tax" },
  { type: "payroll", label: "State payroll withholding" },
  { type: "sales", label: "Sales tax permit" },
];
// Income / franchise tax only for an entity type that pays corporate tax (the rule the CRA "RC" box follows); payroll withholding and the sales tax permit are offered to every entity type
const stateTaxOffered = (entityType: string, type: StateTaxType) => type !== "income" || !!ENTITY_CONFIG[entityType]?.hasCorporateTax;

// People offered as Engagement Partner and Engagement Manager: the name is what gets saved, the title is only shown in the list
const ENGAGEMENT_PEOPLE: { name: string; title?: string }[] = [
  { name: "Cpt Group", title: "Audit Partner" },
  { name: "Monte Heilig", title: "Tax Partner" },
  { name: "Jangaiah Arige", title: "Audit Manager" },
  { name: "Jude Law" },
];

// The "Name on deliverables" card picked for the client, as it is saved (Client.nameOnDeliverables)
const NAME_ON_DELIVERABLES: Record<string, "legal" | "operating" | "both"> = { "legal-only": "legal", "dba-only": "operating", both: "both" };

// Edit Client: the same normalisation as ClientDetail's toPerson (older clients can lack the first / last name or the Team type and carry the access value "normal"), without assuming any field exists
const toPerson = (p: NonNullable<Client["people"]>[number]): Person => {
  const { firstName, lastName } = splitName(p.name ?? "");
  return { ...p, name: p.name ?? "", firstName: p.firstName ?? firstName, lastName: p.lastName ?? lastName, title: p.title ?? "", email: p.email ?? "", phone: p.phone ?? "", portalAccess: !!p.portalAccess, userType: p.userType ?? "external", access: p.access === "admin" ? "admin" : "user" };
};

export default function AddNewClientV2() {
  const navigate = useNavigate();
  // Edit Client reuses this form on /clients/:clientId/edit. The route param is read as `editId`: `clientId` below is the typed Client ID
  const { clientId: editId } = useParams<{ clientId: string }>();
  const isEdit = !!editId;

  // ── Flow state ──────────────────────────────────────────────────────────────
  const [entryOption, setEntryOption] = useState<"manual" | "integration">("manual");
  const [fetching, setFetching] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [selectedSource, setSelectedSource] = useState<string>("");
  const [showPrefillBanner, setShowPrefillBanner] = useState(false);

  // ── Entity Foundation ───────────────────────────────────────────────────────
  const [clientId, setClientId] = useState("");
  // Edit Member › Client settings › Can add clients from (super admins: all)
  const canAddFrom = allowedClientCountries();
  const [country, setCountry] = useState<string>(canAddFrom === "United States" ? "us" : "ca");
  const [entityType, setEntityType] = useState<string>("");
  const [subCorpType, setSubCorpType] = useState<string>("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [showDba, setShowDba] = useState<boolean>(false);
  const [dbaName, setDbaName] = useState<string>("");
  const [dbaDisplay, setDbaDisplay] = useState<string>("legal-only");

  // ── Firm Defaults ───────────────────────────────────────────────────────────
  const [engagementPartner, setEngagementPartner] = useState<string>("");
  const [engagementManager, setEngagementManager] = useState("");

  // ── Client Team ─────────────────────────────────────────────────────────────
  const [people, setPeople] = useState<Person[]>([]);
  const [attemptedAdd, setAttemptedAdd] = useState(false);

  // ── Business Address ────────────────────────────────────────────────────────
  const [legalEntityName, setLegalEntityName] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [cellPhone, setCellPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [mailingSame, setMailingSame] = useState(true);
  const [mailLine1, setMailLine1] = useState("");
  const [mailLine2, setMailLine2] = useState("");
  const [mailCity, setMailCity] = useState("");
  const [mailProvince, setMailProvince] = useState("");
  const [mailPostal, setMailPostal] = useState("");
  const [website, setWebsite] = useState("");

  // ── Business & Tax ──────────────────────────────────────────────────────────
  const [naics, setNaics] = useState("");
  const [naicsNotListed, setNaicsNotListed] = useState(false);
  const [industryDescription, setIndustryDescription] = useState("");
  // Sole proprietor (Atin, Dec 24): personal tax id and filing year
  const [personalTaxId, setPersonalTaxId] = useState("");
  const [filingYear, setFilingYear] = useState("");
  const [naicsCode, setNaicsCode] = useState("");
  const [fiscalYearEnd, setFiscalYearEnd] = useState<string>("");
  const [incorporationDate, setIncorporationDate] = useState<string>("");
  const [businessNumber, setBusinessNumber] = useState("");
  const [craPrograms, setCraPrograms] = useState<string[]>([]); // "RC" | "RT" | "RP", Canada only
  const [stateTaxAccounts, setStateTaxAccounts] = useState<StateTaxAccount[]>([]); // United States only: a ticked account is in the list, with its number (empty until typed)
  const [groupName, setGroupName] = useState<string>("");
  const [clientGroups, setClientGroups] = useState<string[]>(() => loadClientGroups());
  const [newGroupInput, setNewGroupInput] = useState<string>("");

  const subTypeCfg = getSubTypeGroup(country, entityType);
  const selectedSubType = findSubType(country, entityType, subCorpType);
  const cfg = entityType ? ENTITY_CONFIG[entityType] : null;
  const taxCfg = COUNTRY_TAX_CONFIG[country];
  const regions = REGION_OPTIONS[country] ?? [];
  const jurisdictionOptions = country === "ca" ? [{ value: "federal", label: "Federal — CBCA" }, ...regions] : regions;
  const showSections = !!entityType;

  // Atin, Dec 24: a trust is not incorporated, so the label follows the entity type
  const jurisdictionLabel: Record<string, string> = {
    corporation: "Jurisdiction of incorporation",
    partnership: "Jurisdiction of registration",
    trust: "Governing jurisdiction",
    "sole-proprietor": "Jurisdiction of registration",
  };
  const incLabel: Record<string, string> = {
    corporation: "Date of Incorporation",
    partnership: "Date of Partnership",
    trust: "Date of Trust Formation",
    "sole-proprietor": "Date of Registration",
  };

  // Ticking a CRA program keeps the list in RC, RT, RP order, whatever order they were ticked in
  const toggleCraProgram = (code: string, on: boolean) =>
    setCraPrograms(prev => CRA_PROGRAMS.filter(c => (c === code ? on : prev.includes(c))));

  // Same for a state tax account (income, payroll, sales order); ticking starts with an empty number, unticking drops the number
  const toggleStateTax = (type: StateTaxType, on: boolean) =>
    setStateTaxAccounts(prev => STATE_TAX_ACCOUNTS.flatMap(({ type: t }) => {
      const current = prev.find(a => a.type === t);
      if (t !== type) return current ? [current] : [];
      return on ? [current ?? { type: t, number: "" }] : [];
    }));
  const setStateTaxNumber = (type: StateTaxType, number: string) =>
    setStateTaxAccounts(prev => prev.map(a => (a.type === type ? { ...a, number } : a)));

  // ── Source prefill simulation ────────────────────────────────────────────────
  const applySourcePrefill = () => {
    const sourceName = SOURCE_CARDS.find(s => s.value === selectedSource)?.label ?? selectedSource;
    setCountry("ca");
    setEntityType("corporation");
    setShowDba(false);
    setDbaName("");
    setLegalEntityName("Northline Precision Manufacturing Inc.");
    setPeople([{ id: newPersonId(), ...splitName("David Chen"), name: "David Chen", title: "", email: "david.chen@northline.ca", phone: formatNational("6045550192"), userType: "external", access: "user", portalAccess: false }]);
    setBusinessPhone("+1 (604) 555-0192");
    setAddressLine1("120 Industrial Parkway");
    setCity("Mississauga");
    setProvince("on");
    setPostalCode("L5T 2B3");
    setWebsite("https://northlineprecision.ca");
    setFiscalYearEnd("Dec 31");
    setBusinessNumber("123456789");
    setShowPrefillBanner(true);
    toast.success(`Client information imported from ${sourceName}`);
  };

  // "Fetching client information…" after the connect modal, then the prefill
  useEffect(() => {
    if (!fetching) return;
    const t = setTimeout(() => { applySourcePrefill(); setFetching(false); }, 2000);
    return () => clearTimeout(t);
  }, [fetching]); // eslint-disable-line react-hooks/exhaustive-deps

  const PROVIDER_TO_SOURCE: Record<ModalProvider, string> = { karbon: "karbon", quickbooks: "qbo", xero: "xero", sage: "sage" };
  const handleConnected = (provider: ModalProvider) => {
    setSelectedSource(PROVIDER_TO_SOURCE[provider]);
    setEntryOption("integration");
    setFetching(true);
  };

  const isDirty =
    !!(clientId || legalEntityName || entityType || subCorpType || showDba || dbaName || jurisdiction || groupName || engagementPartner || engagementManager ||
      people.length || businessPhone || cellPhone || addressLine1 || addressLine2 || city || province || postalCode ||
      !mailingSame || mailLine1 || mailLine2 || mailCity || mailProvince || mailPostal || website ||
      naics || naicsNotListed || industryDescription || naicsCode || fiscalYearEnd || incorporationDate || businessNumber || craPrograms.length || stateTaxAccounts.length ||
      showPrefillBanner || selectedSource) || country !== "ca";

  const resetForm = () => {
    setClientId(""); setCountry("ca"); setEntityType(""); setSubCorpType(""); setJurisdiction(""); setShowDba(false); setDbaName(""); setDbaDisplay("legal-only");
    setEngagementPartner(""); setEngagementManager(""); setLegalEntityName("");
    setBusinessPhone(""); setCellPhone(""); setAddressLine1(""); setAddressLine2(""); setCity(""); setProvince(""); setPostalCode(""); setWebsite("");
    setPeople([]); setAttemptedAdd(false);
    setMailingSame(true); setMailLine1(""); setMailLine2(""); setMailCity(""); setMailProvince(""); setMailPostal("");
    setNaics(""); setNaicsNotListed(false); setIndustryDescription(""); setNaicsCode("");
    setFiscalYearEnd(""); setIncorporationDate(""); setBusinessNumber(""); setCraPrograms([]); setStateTaxAccounts([]); setGroupName(""); setNewGroupInput("");
    setShowPrefillBanner(false); setSelectedSource(""); setFetching(false);
    setEntryOption("manual");
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const handleAddManually = () => {
    if (isDirty) { setShowClearConfirm(true); return; }
    resetForm();
  };

  // ── Edit mode: fill the form from the stored client, once per client ────────
  // Every form state is set, from the stored value or its empty default (built-in clients are sparse). Each line undoes what handleAdd saves.
  const handledFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!editId || handledFor.current === editId) return;
    const c = loadClients().find(x => x.id === editId);
    if (!c) return;
    handledFor.current = editId;
    const choice = clientNameChoice(c);
    setClientId(c.clientCode ?? "");
    setCountry(c.clientCountry === "us" ? "us" : "ca");
    // Old values are mapped on read (never rewritten): "Corporation (CCPC)" -> Corporation + CCPC, "non-ccpc" / "professional-corp" -> sub-type empty (required), US partnership "llc" -> US corporation LLC
    const resolved = resolveEntityType(c);
    setEntityType(resolved.typeKey);
    setSubCorpType(resolved.subType?.value ?? "");
    setJurisdiction(c.jurisdiction ?? "");
    setShowDba(!!c.dbaName);
    setDbaName(c.dbaName ?? "");
    setDbaDisplay(Object.keys(NAME_ON_DELIVERABLES).find(k => NAME_ON_DELIVERABLES[k] === choice) ?? "legal-only");
    setEngagementPartner(c.engagementPartner ?? "");
    setEngagementManager(c.engagementManager ?? "");
    setPeople((c.people ?? []).map(toPerson));
    setLegalEntityName(c.legalEntityName ?? "");
    setBusinessPhone(c.businessPhone ?? "");
    setCellPhone(c.cellPhone ?? "");
    setAddressLine1(c.address?.line1 ?? "");
    setAddressLine2(c.address?.line2 ?? "");
    setCity(c.address?.city ?? "");
    setProvince(c.address?.region ?? "");
    setPostalCode(c.address?.postal ?? "");
    setMailingSame(c.mailingSame ?? true);
    setMailLine1(c.mailingAddress?.line1 ?? "");
    setMailLine2(c.mailingAddress?.line2 ?? "");
    setMailCity(c.mailingAddress?.city ?? "");
    setMailProvince(c.mailingAddress?.region ?? "");
    setMailPostal(c.mailingAddress?.postal ?? "");
    setWebsite(c.website ?? "");
    setNaics(c.naics ?? "");
    setNaicsNotListed(!!c.industryDescription);
    setIndustryDescription(c.industryDescription ?? "");
    setNaicsCode(c.naicsCode ?? "");
    setFiscalYearEnd(c.fiscalYearEnd ?? "");
    setIncorporationDate(c.incorporationDate ?? "");
    setBusinessNumber(c.businessNumber ?? "");
    setCraPrograms(CRA_PROGRAMS.filter(code => c.craAccounts?.some(a => a.label === code)));
    // United States only. A client saved before State tax accounts existed carries the old Sales Tax Registered flag: "yes" shows the Sales tax permit ticked, with no number
    setStateTaxAccounts(c.clientCountry !== "us" ? [] : c.stateTaxAccounts?.length ? c.stateTaxAccounts : c.gstRegistered === "yes" ? [{ type: "sales", number: "" }] : []);
    setGroupName(c.groupName ?? "");
    const group = c.groupName;
    if (group) setClientGroups(prev => (prev.includes(group) ? prev : [...prev, group]));
  }, [editId]);

  // No such client: say so and go back to the list. A passive effect on purpose: on the first render the router and the toaster only start listening once the layout effects have run.
  // `replace` keeps the Back button from returning to the bad address.
  useEffect(() => {
    if (!editId || handledFor.current === editId) return;
    handledFor.current = editId;
    toast.error("Client not found");
    navigate("/clients", { replace: true });
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Client Team handlers ────────────────────────────────────────────────────
  // The client's contact (Contact Name, Contact Person and email) is the first person in the team
  const contact = people[0];

  // Atin, Dec 24: the first client from a country the firm's templates don't show asks a super admin whether to show both
  // countries' templates (Edit Member › Template settings). Others never get this popup.
  const [templatesAsk, setTemplatesAsk] = useState<null | "add" | "invite">(null);
  const countryLabel = country === "us" ? "United States" : "Canada";
  const handleAdd = (mode: "add" | "invite", templatesChecked = false) => {
    setAttemptedAdd(true);
    if (naicsNotListed && !industryDescription.trim()) {
      toast.error("Enter an industry description or choose one from the list");
      return;
    }
    if (!mailingSame && !(addressLine1.trim() && city.trim() && province && postalCode.trim() && mailLine1.trim() && mailCity.trim() && mailProvince && mailPostal.trim())) {
      toast.error("Fill in the required business and mailing address fields");
      return;
    }
    if (!contact) {
      toast.error("Add at least one team member");
      return;
    }
    if (!isEdit && !templatesChecked && canManageFirmSettings() && !showsCountry(readTemplateCountries(), countryLabel)) {
      setTemplatesAsk(mode);
      return;
    }
    const resolvedGroup = groupName === "__new__" ? newGroupInput.trim() : groupName;
    if (resolvedGroup && !clientGroups.includes(resolvedGroup)) {
      const updated = [...clientGroups, resolvedGroup];
      saveClientGroups(updated);
      setClientGroups(updated);
    }
    const newId = `CLI-${Date.now()}`;
    const contactName = contact?.name ?? "";
    // United States only: the ticked state tax accounts that the entity type offers, in income, payroll, sales order; a ticked account with no number yet is kept
    const stateAccounts: StateTaxAccount[] = country === "us"
      ? STATE_TAX_ACCOUNTS.flatMap(({ type }) => {
          const a = stateTaxAccounts.find(x => x.type === type);
          return a && stateTaxOffered(entityType, type) ? [{ type, number: a.number.trim() }] : [];
        })
      : [];
    const newClient = {
      id: newId,
      clientCode: clientId.trim(),
      entityName: legalEntityName.split(' ').slice(0, 2).join(' '),
      legalEntityName,
      dbaName: showDba && dbaName ? dbaName : undefined,
      nameOnDeliverables: showDba ? NAME_ON_DELIVERABLES[dbaDisplay] : "legal" as const,
      entityType: entityType || 'Corporation',
      status: mode === "invite" ? 'Pending' as const : 'Invite Now' as const,
      integration: selectedSource && selectedSource !== 'karbon' ? (selectedSource as 'xero' | 'quickbooks' | 'connect') : 'none' as const,
      contactName,
      contactPerson: contactName,
      engagementPartner,
      engagementManager: engagementManager || undefined,
      email: contact?.email ?? "",
      repository: 'Repository',
      assignedPartner: engagementPartner,
      assignedTeam: null,
      businessPhone: businessPhone || null,
      cellPhone: cellPhone || null,
      address: { line1: addressLine1, line2: addressLine2, city, region: province, postal: postalCode },
      mailingSame,
      mailingAddress: mailingSame ? undefined : { line1: mailLine1, line2: mailLine2, city: mailCity, region: mailProvince, postal: mailPostal },
      website: website.trim() || undefined,
      people,
      clientCountry: country as 'ca' | 'us',
      jurisdiction: jurisdiction || undefined,
      subCorpType: subCorpType || undefined,
      naics: naicsNotListed ? undefined : (naics || undefined),
      industryDescription: naicsNotListed ? industryDescription.trim() : undefined,
      naicsCode: naicsNotListed && naicsCode.trim() ? naicsCode.trim() : undefined,
      businessNumber: businessNumber.trim() || undefined,
      fiscalYearEnd: fiscalYearEnd || undefined,
      craAccounts: country === "ca" && craPrograms.length
        ? craPrograms.map(code => ({ number: businessNumber.trim() ? `${businessNumber.trim()} ${code}0001` : "", label: code }))
        : undefined,
      stateTaxAccounts: stateAccounts.length ? stateAccounts : undefined,
      groupName: resolvedGroup || undefined,
      incorporationDate: cfg?.hasIncorporation && incorporationDate ? incorporationDate : undefined,
      engagements: [],
    };
    if (isEdit) {
      // Edit: the fields built above replace the stored ones; what the form does not own (id, status, integration, repository, assigned team, engagements, ...) stays as stored
      const stored = loadClients().find(c => c.id === editId);
      if (!stored) {
        toast.error("Client not found");
        navigate("/clients", { replace: true });
        return;
      }
      const updated: Client = {
        ...stored,
        ...newClient,
        id: stored.id, status: stored.status, integration: stored.integration, repository: stored.repository, assignedTeam: stored.assignedTeam, engagements: stored.engagements,
        // The old Sales Tax Registered flag is replaced by the Sales tax permit above: a US client no longer keeps it, or an unticked permit would come back ticked the next time the form opens
        ...(country === "us" ? { gstRegistered: undefined } : {}),
        // Client ID, short name, type and assigned partner are rewritten only when what they come from was changed, so a built-in client keeps its own spelling ("Corporation (CCPC)") and its blank Client ID
        clientCode: clientId.trim() === (stored.clientCode ?? "") ? stored.clientCode : newClient.clientCode,
        entityName: legalEntityName === stored.legalEntityName ? stored.entityName : newClient.entityName,
        entityType: entityTypeKeyFromStored(stored.entityType) === entityType ? stored.entityType : newClient.entityType,
        assignedPartner: engagementPartner === (stored.engagementPartner ?? "") ? stored.assignedPartner : newClient.assignedPartner,
      };
      saveClients(loadClients().map(c => (c.id === stored.id ? updated : c)));
      toast.success("Client updated");
      navigate(`/clients/${editId}`);
      return;
    }
    const existing = loadClients();
    saveClients([...existing, newClient]);
    toast.success(mode === "invite" ? "Client added and invite sent" : "Client added");
    navigate("/clients");
  };

  const addDisabled = fetching;
  const canInvite = canSendInvites() && !isEdit; // "Add and Invite" is an Add-only option
  const backPath = isEdit ? `/clients/${editId}` : "/clients";

  const deliverableCards = [
    { value: "legal-only", label: "Legal name" },
    { value: "dba-only", label: "Operating name" },
    { value: "both", label: "Both" },
  ];

  return (
    <Layout title={isEdit ? "Edit Client" : "Add New Client"}>
      <div className="flex flex-col h-full overflow-hidden bg-background">

        {/* Sticky header bar */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 flex-shrink-0 border-b border-border/60">
          <button
            onClick={() => navigate(backPath)}
            className="flex items-center gap-2 text-link font-medium text-sm hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {isEdit ? "Back to client" : "Back to Clients"}
          </button>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="h-9 px-4 text-sm" onClick={() => navigate(backPath)}>
              Cancel
            </Button>
            <div className="inline-flex">
              <Button
                className={`h-9 px-4 text-sm bg-[#1C63A6] hover:bg-[#1a5a9e] text-white ${canInvite ? "rounded-r-none" : ""}`}
                disabled={addDisabled}
                onClick={() => handleAdd("add")}
              >
                {isEdit ? "Save" : "Add"}
              </Button>
              {canInvite && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    aria-label="More add options"
                    className="h-9 w-9 px-0 bg-[#1C63A6] hover:bg-[#1a5a9e] text-white rounded-l-none border-l-white/30"
                    disabled={addDisabled}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-max">
                  <DropdownMenuItem className="cursor-pointer" onClick={() => handleAdd("invite")}>
                    Add and Invite
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              )}
            </div>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-auto px-6 pb-8 pt-4 space-y-4">

            {/* How to start — hidden for now, manual add only until integrations are built (SHOW_ENTRY_OPTIONS) */}
            {SHOW_ENTRY_OPTIONS && !isEdit && (
              <div className="grid grid-cols-3 gap-3">
                <button type="button" role="radio" aria-checked={entryOption === "manual"} onClick={handleAddManually}
                  className={`flex flex-col gap-1 rounded-[10px] border px-4 py-3 text-left transition-colors ${entryOption === "manual" ? "border-[#1C63A6] bg-[#1C63A6]/5" : "border-border bg-card hover:bg-muted/40"}`}>
                  <span className="flex items-center gap-2">
                    <span className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${entryOption === "manual" ? "border-[#1C63A6]" : "border-[#C3CBD6]"}`}>
                      {entryOption === "manual" && <span className="h-2 w-2 rounded-full bg-[#1C63A6]" />}
                    </span>
                    <span className="text-sm font-semibold text-foreground">Add manually</span>
                  </span>
                  <span className="text-xs text-muted-foreground pl-6">Fill in the client profile below</span>
                </button>
                <button type="button" role="radio" aria-checked={entryOption === "integration"} onClick={() => setShowConnectModal(true)}
                  className={`flex flex-col gap-1 rounded-[10px] border px-4 py-3 text-left transition-colors ${entryOption === "integration" ? "border-[#1C63A6] bg-[#1C63A6]/5" : "border-border bg-card hover:bg-muted/40"}`}>
                  <span className="flex items-center gap-2">
                    <span className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${entryOption === "integration" ? "border-[#1C63A6]" : "border-[#C3CBD6]"}`}>
                      {entryOption === "integration" && <span className="h-2 w-2 rounded-full bg-[#1C63A6]" />}
                    </span>
                    <span className="text-sm font-semibold text-foreground">Import via integration</span>
                  </span>
                  <span className="text-xs text-muted-foreground pl-6">Karbon, QuickBooks Online, Xero or Sage</span>
                </button>
                <div
                  className="flex items-center justify-between gap-3 rounded-[10px] border-2 border-dashed border-[#8649F1]/50 bg-[#8649F1]/[0.03] px-4 py-3"
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => { e.preventDefault(); toast.info("Luka will fill the profile from your files"); }}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><Sparkles className="h-4 w-4 text-[#8649F1]" />Let Luka fill this in</p>
                    <p className="text-xs text-muted-foreground">Drop last year's financial statements, T2 or articles</p>
                  </div>
                  <button type="button" onClick={() => toast.info("Luka will fill the profile from your files")}
                    className="shrink-0 h-9 px-3 rounded-lg border border-[#8649F1]/50 bg-card hover:bg-[#8649F1]/5 text-sm font-semibold text-[#8649F1] transition-colors">
                    Drop files here
                  </button>
                </div>
              </div>
            )}

            {fetching && (
              <div className="flex items-center justify-center py-16">
                <div className="text-center">
                  <div className="animate-spin h-8 w-8 text-primary border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                  <p className="text-base font-semibold text-foreground mb-1">Fetching client information{selectedSource === "karbon" ? " from Karbon" : ""}…</p>
                  <p className="text-sm text-muted-foreground">This will only take a moment.</p>
                </div>
              </div>
            )}

            {!fetching && (<>

            {/* Prefill banner */}
            {showPrefillBanner && !isEdit && (
              <div className="flex items-center gap-3 px-4 py-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-800 dark:text-green-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="flex-1">
                  Client information imported from {SOURCE_CARDS.find(s => s.value === selectedSource)?.label ?? selectedSource}. Review the details below and make any changes before saving.
                </span>
                <button
                  type="button"
                  onClick={() => setShowPrefillBanner(false)}
                  className="shrink-0 hover:opacity-70 transition-opacity"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* ── Section 1: Entity Foundation ──────────────────────────────── */}
            <SectionCard
              icon={Building2}
              title="Entity Foundation"
            >
              <div className="space-y-4 max-w-[50%]">
                <InlineField label="Client ID">
                  <Input value={clientId} onChange={e => setClientId(e.target.value)} />
                </InlineField>
                <InlineField label="Legal Entity Country" tooltip="Where is the legal entity located?">
                  <Select value={country} onValueChange={v => { setCountry(v); setSubCorpType(prev => (isValidSubType(v, entityType, prev) ? prev : "")); setJurisdiction(""); setCraPrograms([]); setStateTaxAccounts([]); setProvince(""); setMailProvince(""); }}>
                    <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ca" disabled={canAddFrom === "United States"}>Canada</SelectItem>
                      <SelectItem value="us" disabled={canAddFrom === "Canada"}>United States</SelectItem>
                    </SelectContent>
                  </Select>
                  {canAddFrom !== "Both" && (
                    <p className="text-xs text-muted-foreground mt-1">You can add {canAddFrom === "Canada" ? "Canadian" : "United States"} clients only.</p>
                  )}
                </InlineField>
                <InlineField label="Legal Entity Name" required invalid={!legalEntityName}>
                  <Input
                    placeholder="e.g., Acme Holdings Inc."
                    value={legalEntityName}
                    onChange={e => setLegalEntityName(e.target.value)}
                  />
                </InlineField>
                {/* DBA toggle */}
                <div className="flex items-start gap-4">
                  <span className="text-sm font-medium text-foreground shrink-0 w-52 pt-2 leading-snug">
                    {cfg ? cfg.dbaLabel : "Operating Name / DBA"}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={showDba}
                        onCheckedChange={v => { setShowDba(v); if (!v) { setDbaName(""); setDbaDisplay("legal-only"); } }}
                      />
                      {showDba && <Input className="flex-1" value={dbaName} onChange={e => setDbaName(e.target.value)} placeholder="e.g., Acme Trading Co." />}
                    </div>
                  </div>
                </div>
                {/* Name on deliverables */}
                {showDba && (
                  <div className="flex items-start gap-4">
                    <span className="w-52 shrink-0" aria-hidden="true" />
                    <div className="flex-1">
                      <div role="radiogroup" aria-label="Name on deliverables" className="grid grid-cols-3 gap-2">
                        {deliverableCards.map(c => {
                          const selected = dbaDisplay === c.value;
                          return (
                            <button key={c.value} type="button" role="radio" aria-checked={selected}
                              onClick={() => setDbaDisplay(c.value)}
                              className={`flex min-w-0 flex-col gap-1.5 rounded-[10px] border px-3 py-3 text-left transition-colors ${selected ? "border-[#1C63A6] bg-[#1C63A6]/5" : "border-border bg-card hover:bg-muted/40"}`}>
                              <span className="flex items-start gap-2">
                                <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${selected ? "border-[#1C63A6]" : "border-[#C3CBD6]"}`}>
                                  {selected && <span className="h-2 w-2 rounded-full bg-[#1C63A6]" />}
                                </span>
                                <span className="text-sm font-medium text-foreground">{c.label}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {showDba && dbaDisplay === "dba-only" && (
                        <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">Assurance reports still need the legal name</p>
                      )}
                    </div>
                  </div>
                )}
                <InlineField label="Group Name">
                  <div className="flex gap-2 items-center">
                    <Select
                      value={groupName}
                      onValueChange={v => {
                        const resolved = v === "__none__" ? "" : v;
                        setGroupName(resolved);
                        if (resolved !== "__new__") setNewGroupInput("");
                      }}
                    >
                      <SelectTrigger className={`${groupName === "__new__" ? "flex-none w-44" : "flex-1"} data-[placeholder]:text-muted-foreground/70`}>
                        <SelectValue placeholder="Select a group (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        {/* Atin, Dec 24: creating a group must not look like a group, so it sits on top, set apart by a line */}
                        <SelectItem value="__new__" className="text-primary font-medium">+ Add new group</SelectItem>
                        <SelectSeparator />
                        <SelectItem value="__none__" className="text-muted-foreground">No group</SelectItem>
                        {clientGroups.map(g => (
                          <SelectItem key={g} value={g}>{g}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {groupName && groupName !== "__new__" && (
                      <button
                        type="button"
                        aria-label="Clear group selection"
                        onClick={() => setGroupName("")}
                        className="shrink-0 h-9 w-9 flex items-center justify-center rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    {groupName === "__new__" && (
                      <Input
                        placeholder="Group name"
                        value={newGroupInput}
                        onChange={e => setNewGroupInput(e.target.value)}
                        className="flex-1"
                        autoFocus
                      />
                    )}
                  </div>
                </InlineField>
                <InlineField label="Entity Type" required invalid={!entityType}>
                  <Select
                    value={entityType}
                    onValueChange={v => {
                      setEntityType(v);
                      setShowDba(false);
                      setDbaName("");
                      setDbaDisplay("legal-only");
                      setSubCorpType(prev => (isValidSubType(country, v, prev) ? prev : ""));
                      setCraPrograms([]);
                      setStateTaxAccounts(prev => prev.filter(a => stateTaxOffered(v, a.type)));
                    }}
                  >
                    <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select entity type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="corporation">Corporation</SelectItem>
                      <SelectItem value="partnership">Partnership</SelectItem>
                      <SelectItem value="trust">Trust</SelectItem>
                      <SelectItem value="sole-proprietor">Sole Proprietor</SelectItem>{/* Back in, Atin Dec 24: personal tax */}
                    </SelectContent>
                  </Select>
                </InlineField>
                {subTypeCfg && (
                  <InlineField label={subTypeCfg.label} required={entityType !== "corporation"} invalid={entityType !== "corporation" && !subCorpType}>
                    {/* Atin, Dec 24: corporation type is optional (existing clients do not have it); full names, no mnemonics, in Add Client */}
                    <Select value={subCorpType} onValueChange={setSubCorpType}>
                      <SelectTrigger className="data-[placeholder]:text-muted-foreground/70">
                        <SelectValue placeholder={`Select ${subTypeCfg.label.toLowerCase()}${entityType === "corporation" ? " (optional)" : ""}`}>{selectedSubType ? selectedSubType.label : undefined}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {subTypeCfg.options.map(o => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </InlineField>
                )}
                {entityType && (
                  <InlineField label={jurisdictionLabel[entityType] ?? "Jurisdiction of incorporation"}>
                    <Select value={jurisdiction} onValueChange={setJurisdiction}>
                      <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent className="max-h-72">
                        {jurisdictionOptions.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </InlineField>
                )}
                {entityType && (
                  <InlineField label="Industry (NAICS)">
                    <NaicsCombobox value={naics} notListed={naicsNotListed}
                      onChange={v => { setNaics(v); setNaicsNotListed(false); setIndustryDescription(""); setNaicsCode(""); }}
                      onNotListed={t => { setNaics(""); setNaicsNotListed(true); setIndustryDescription(t); }} />
                  </InlineField>
                )}
                {entityType && naicsNotListed && (
                  <>
                    <InlineField label="Industry description" required invalid={!industryDescription.trim()}>
                      <Input placeholder="e.g. Cannabis retail" value={industryDescription} onChange={e => setIndustryDescription(e.target.value)} />
                    </InlineField>
                    <InlineField label="NAICS code">
                      <Input placeholder="Optional" inputMode="numeric" value={naicsCode} onChange={e => setNaicsCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
                    </InlineField>
                  </>
                )}
              </div>
            </SectionCard>

            {/* Placeholder shown before entity type is selected */}
            {!showSections && (
              <div className="flex items-center justify-center py-10">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                    <Building2 className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium text-foreground mb-1">Select an entity type above to continue</p>
                </div>
              </div>
            )}

            {/* Firm Defaults and the sections below appear after entity type is selected */}
            {showSections && (
              <div className="space-y-4">

                {/* ── Firm Defaults ──────────────────────────────────────────── */}
                <SectionCard icon={SlidersHorizontal} title="Firm Defaults">
                  <div className="space-y-4 max-w-[50%]">
                    <InlineField label="Engagement Partner" required invalid={!engagementPartner}>
                      <Select value={engagementPartner} onValueChange={setEngagementPartner}>
                        <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select partner"><span>{engagementPartner}<span className="text-muted-foreground/70"> - {ENGAGEMENT_PEOPLE.find(p => p.name === engagementPartner)?.title || "-"}</span></span></SelectValue></SelectTrigger>
                        <SelectContent>
                          {ENGAGEMENT_PEOPLE.map(p => (
                            <SelectItem key={p.name} value={p.name}>
                              <span className="flex flex-col">
                                <span>{p.name}</span>
                                <span className="text-xs text-muted-foreground/70">{p.title || "-"}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </InlineField>
                    <InlineField label="Engagement Manager">
                      <Select value={engagementManager} onValueChange={setEngagementManager}>
                        <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select manager"><span>{engagementManager}<span className="text-muted-foreground/70"> - {ENGAGEMENT_PEOPLE.find(p => p.name === engagementManager)?.title || "-"}</span></span></SelectValue></SelectTrigger>
                        <SelectContent>
                          {ENGAGEMENT_PEOPLE.map(p => (
                            <SelectItem key={p.name} value={p.name}>
                              <span className="flex flex-col">
                                <span>{p.name}</span>
                                <span className="text-xs text-muted-foreground/70">{p.title || "-"}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </InlineField>
                  </div>
                </SectionCard>

                {/* ── Business Address ──────────────────────────────────────── */}
                <SectionCard icon={MapPin} title="Business Address">
                  <div className="space-y-4 max-w-[50%]">
                    <InlineField label="Address Line 1" required={!mailingSame} invalid={!mailingSame && !addressLine1.trim()}>
                      <Input placeholder="Address Line 1" value={addressLine1} onChange={e => setAddressLine1(e.target.value)} />
                    </InlineField>
                    <InlineField label="Address Line 2">
                      <Input placeholder="Address Line 2" value={addressLine2} onChange={e => setAddressLine2(e.target.value)} />
                    </InlineField>
                    <InlineField label="City" required={!mailingSame} invalid={!mailingSame && !city.trim()}>
                      <Input placeholder="City" value={city} onChange={e => setCity(e.target.value)} />
                    </InlineField>
                    <InlineField label={taxCfg.regionLabel} required={!mailingSame} invalid={!mailingSame && !province}>
                      <Select value={province} onValueChange={setProvince}>
                        <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>
                          {regions.map(r => (
                            <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </InlineField>
                    <InlineField label={taxCfg.postalLabel} required={!mailingSame} invalid={!mailingSame && !postalCode.trim()}>
                      <Input placeholder={taxCfg.postalPlaceholder} value={postalCode} onChange={e => setPostalCode(e.target.value)} />
                    </InlineField>
                    <div className="flex items-start gap-4">
                      <span className="text-sm font-medium text-foreground shrink-0 w-52 pt-0.5 leading-snug">
                        Same as mailing address
                      </span>
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <Switch checked={mailingSame} onCheckedChange={setMailingSame} />
                          <span className="text-sm text-foreground">
                            {mailingSame ? "Yes" : "No"}
                          </span>
                        </div>
                      </div>
                    </div>
                    {!mailingSame && (
                      <>
                        <InlineField label="Mailing Address Line 1" required invalid={!mailLine1.trim()}>
                          <Input placeholder="Address Line 1" value={mailLine1} onChange={e => setMailLine1(e.target.value)} />
                        </InlineField>
                        <InlineField label="Mailing Address Line 2">
                          <Input placeholder="Address Line 2" value={mailLine2} onChange={e => setMailLine2(e.target.value)} />
                        </InlineField>
                        <InlineField label="Mailing City" required invalid={!mailCity.trim()}>
                          <Input placeholder="City" value={mailCity} onChange={e => setMailCity(e.target.value)} />
                        </InlineField>
                        <InlineField label={`Mailing ${taxCfg.regionLabel}`} required invalid={!mailProvince}>
                          <Select value={mailProvince} onValueChange={setMailProvince}>
                            <SelectTrigger className="data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select" /></SelectTrigger>
                            <SelectContent>
                              {regions.map(r => (
                                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </InlineField>
                        <InlineField label={`Mailing ${taxCfg.postalLabel}`} required invalid={!mailPostal.trim()}>
                          <Input placeholder={taxCfg.postalPlaceholder} value={mailPostal} onChange={e => setMailPostal(e.target.value)} />
                        </InlineField>
                      </>
                    )}
                    <InlineField label="Business Phone">
                      <PhoneInput value={businessPhone} onChange={setBusinessPhone} />
                    </InlineField>
                    <InlineField label="Cell Phone">
                      <PhoneInput value={cellPhone} onChange={setCellPhone} />
                    </InlineField>
                    <InlineField label="Website">
                      <Input type="url" placeholder="https://example.com" value={website} onChange={e => setWebsite(e.target.value)} />
                    </InlineField>
                  </div>
                </SectionCard>

                {/* ── Section 3: Business & Tax Details ─────────────────────── */}
                <SectionCard
                  icon={FileText}
                  title="Business & Tax Details"
                >
                  <div className="space-y-4 max-w-[50%]">
                    <InlineField label="Fiscal Year-End (Month/Day)">
                      <div className="w-44">
                        <MonthDayPicker value={fiscalYearEnd} onChange={setFiscalYearEnd} />
                      </div>
                    </InlineField>
                    {cfg?.hasIncorporation && (
                      <InlineField label={incLabel[entityType] ?? "Date of Incorporation"}>{/* Optional: often not known when a new client is set up (Atin, Dec 22) */}
                        <Input type="date" className="w-44" value={incorporationDate} onChange={e => setIncorporationDate(e.target.value)} />
                      </InlineField>
                    )}
                    {entityType === "sole-proprietor" && (<>
                      <InlineField label={country === "us" ? "Social Security Number (SSN)" : "Social Insurance Number (SIN)"}>
                        <Input placeholder={country === "us" ? "e.g., 123-45-6789" : "e.g., 123 456 789"} value={personalTaxId} onChange={e => setPersonalTaxId(e.target.value)} />
                      </InlineField>
                      <InlineField label="Filing year">
                        <Select value={filingYear} onValueChange={setFilingYear}>
                          <SelectTrigger className="w-44 data-[placeholder]:text-muted-foreground/70"><SelectValue placeholder="Select year" /></SelectTrigger>
                          <SelectContent>
                            {["2026", "2025", "2024", "2023", "2022"].map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </InlineField>
                    </>)}
                    <InlineField label={taxCfg.businessNumberLabel}>
                      <Input placeholder={taxCfg.businessNumberPlaceholder} value={businessNumber} onChange={e => setBusinessNumber(e.target.value)} />
                    </InlineField>
                    {country === "ca" && (
                      <InlineField label="CRA program accounts">
                        <div className="space-y-2 pt-2">
                          {cfg?.hasCorporateTax && (
                            <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                              <Checkbox checked={craPrograms.includes("RC")} onCheckedChange={v => toggleCraProgram("RC", v === true)} />
                              Corporate income tax (RC)
                            </label>
                          )}
                          <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                            <Checkbox checked={craPrograms.includes("RT")} onCheckedChange={v => toggleCraProgram("RT", v === true)} />
                            GST/HST (RT)
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                            <Checkbox checked={craPrograms.includes("RP")} onCheckedChange={v => toggleCraProgram("RP", v === true)} />
                            Payroll (RP)
                          </label>
                        </div>
                      </InlineField>
                    )}
                    {country === "us" && (
                      <InlineField label="State tax accounts">
                        <div className="space-y-2 pt-2">
                          {STATE_TAX_ACCOUNTS.filter(a => stateTaxOffered(entityType, a.type)).map(({ type, label }) => {
                            const account = stateTaxAccounts.find(a => a.type === type);
                            return (
                              <div key={type} className="space-y-2">
                                <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
                                  <Checkbox checked={!!account} onCheckedChange={v => toggleStateTax(type, v === true)} />
                                  {label}
                                </label>
                                {account && (
                                  <Input placeholder="State account number" aria-label={`${label} account number`} value={account.number} onChange={e => setStateTaxNumber(type, e.target.value)} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </InlineField>
                    )}
                  </div>
                </SectionCard>

                {/* ── Client Team ───────────────────────────────────────────── */}
                <ClientTeamTable
                  people={people}
                  onChange={setPeople}
                  startWithAddRow
                  error={attemptedAdd && !contact ? "At least one team member is required" : undefined}
                />

              </div>
            )}

            </>)}
          </div>

        {SHOW_ENTRY_OPTIONS && !isEdit && (
          <SourceConnectionModal
            open={showConnectModal}
            onOpenChange={setShowConnectModal}
            clientName={legalEntityName.trim() || "New client"}
            persist={false}
            providers={["karbon", "quickbooks", "xero", "sage"]}
            onConnected={handleConnected}
          />
        )}
        {/* First client from a country the firm's templates don't show (super admins only; Atin, Dec 24). Same layout as the
            platform's confirm modals: icon, title, message, info box, two buttons. Either button adds the client. */}
        <Dialog open={templatesAsk !== null} onOpenChange={o => { if (!o) setTemplatesAsk(null); }}>
          <DialogContent className="sm:max-w-[400px] flex flex-col border shadow-xl rounded-2xl sm:rounded-2xl p-6">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                <LayoutTemplate className="h-7 w-7 text-primary" />
              </div>
              <DialogHeader className="space-y-2 sm:text-center">
                <DialogTitle className="text-lg font-semibold text-foreground">{countryLabel} templates are off</DialogTitle>
                <DialogDescription className="text-sm text-foreground">
                  This client&apos;s engagements need {countryLabel} templates, but your firm only uses {readTemplateCountries()} templates.
                </DialogDescription>
              </DialogHeader>
              <div className="w-full rounded-xl border border-border text-left p-4">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                  <p className="text-sm text-foreground">Turn them on in User &amp; Access › Edit Member › Template settings › Can use templates, or turn them on now.</p>
                </div>
              </div>
            </div>
            <DialogFooter className="flex flex-row gap-3 w-full sm:justify-center sm:space-x-0 pt-2">
              <Button variant="outline" className="flex-1 h-10" onClick={() => {
                const m = templatesAsk; setTemplatesAsk(null);
                if (m) handleAdd(m, true);
                const me = USER_ACCESS_MEMBERS.find(u => u.id === getCurrentUserId());
                if (me) navigate(editPathForUser(me), { state: { from: "user-access" } });
              }}>Go to User Access</Button>
              <Button className="flex-1 h-10" onClick={() => {
                const m = templatesAsk; setTemplatesAsk(null);
                writeTemplateCountries("Both"); toast.success(`${countryLabel} templates turned on`);
                if (m) handleAdd(m, true);
              }}>Turn on now</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog open={showClearConfirm && !isEdit} onOpenChange={setShowClearConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear the form and start again?</AlertDialogTitle>
              <AlertDialogDescription>Everything you entered will be removed.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => { setShowClearConfirm(false); resetForm(); }}>Clear form</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

      </div>
    </Layout>
  );
}
