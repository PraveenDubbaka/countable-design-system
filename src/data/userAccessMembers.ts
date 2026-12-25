import { loadMembers } from "@/data/teamMembersData";
import { TEMPLATE_COUNTRIES_OPTIONS, readTemplateCountries, type TemplateCountries } from "@/lib/templateCountries";

// Firm users listed in Settings › User & Access. Editing one opens the same Edit Member page as Teams › Edit
// (route /teams/:id/edit): a user who is also on the Teams list opens that member; the others open as "ua-<id>".
export type UserAccessMember = { id: string; title: string; name: string; email: string; accessType: string; lastLoggedIn: string };

export const USER_ACCESS_MEMBERS: UserAccessMember[] = [
  { id: "9", title: "Partner",        name: "R. Chandra",        email: "rchandra@countable.co",        accessType: "Admin",   lastLoggedIn: "-" },
  { id: "1", title: "Partner",        name: "Michael Thornton",  email: "m.thornton@harrisoncpa.com",   accessType: "Admin",   lastLoggedIn: "Jul 28, 2026" },
  { id: "2", title: "Senior Manager", name: "Priya Patel",       email: "p.patel@harrisoncpa.com",      accessType: "Admin",   lastLoggedIn: "Aug 01, 2026" },
  { id: "3", title: "Manager",        name: "James Kowalski",    email: "j.kowalski@harrisoncpa.com",   accessType: "General", lastLoggedIn: "Aug 03, 2026" },
  { id: "4", title: "Manager",        name: "Sarah Lindqvist",   email: "s.lindqvist@harrisoncpa.com",  accessType: "General", lastLoggedIn: "Jul 30, 2026" },
  { id: "5", title: "Senior",         name: "David Okonkwo",     email: "d.okonkwo@harrisoncpa.com",    accessType: "General", lastLoggedIn: "Aug 02, 2026" },
  { id: "6", title: "Senior",         name: "Emily Marchetti",   email: "e.marchetti@harrisoncpa.com",  accessType: "General", lastLoggedIn: "Aug 01, 2026" },
  { id: "7", title: "Staff",          name: "Ryan Beaumont",     email: "r.beaumont@harrisoncpa.com",   accessType: "General", lastLoggedIn: "Jul 29, 2026" },
  { id: "8", title: "Staff",          name: "Anika Sharma",      email: "a.sharma@harrisoncpa.com",     accessType: "General", lastLoggedIn: "Aug 04, 2026" },
];

export const UA_PREFIX = "ua-";

// Edit Member route for a User & Access user: the Teams member with the same email, else the user's own "ua-<id>" page.
export const editPathForUser = (m: UserAccessMember): string => {
  const team = loadMembers().find(t => t.email.toLowerCase() === m.email.toLowerCase());
  return `/teams/${team ? team.key : UA_PREFIX + m.id}/edit`;
};

// What Edit Member saves for a user (access type and template access), keyed by email so a user and the matching Teams member share it.
export type MemberAccess = { accessType?: "Super Admin" | "General"; templateCountries?: TemplateCountries; clientCountries?: TemplateCountries };
const ACCESS_KEY = "cds_member_access_v1";
const readAccess = (): Record<string, MemberAccess> => {
  try { return JSON.parse(localStorage.getItem(ACCESS_KEY) || "{}") || {}; } catch { return {}; }
};
export const readMemberAccess = (email: string): MemberAccess => {
  const saved = readAccess()[email.toLowerCase()] ?? {};
  const ua = USER_ACCESS_MEMBERS.find(u => u.email.toLowerCase() === email.toLowerCase());
  return { accessType: saved.accessType ?? (ua?.accessType === "Admin" ? "Super Admin" : "General"), templateCountries: saved.templateCountries, clientCountries: saved.clientCountries };
};
export const writeMemberAccess = (email: string, access: MemberAccess) => {
  try {
    const all = readAccess();
    all[email.toLowerCase()] = { ...all[email.toLowerCase()], ...access };
    localStorage.setItem(ACCESS_KEY, JSON.stringify(all));
    window.dispatchEvent(new CustomEvent("firm-profiles-updated"));
  } catch { /* storage unavailable */ }
};

// A member's template access can't go beyond the firm's Template countries.
export const limitToFirm = (member: TemplateCountries | undefined, firm: TemplateCountries): TemplateCountries => {
  if (!member || firm === member) return firm;
  if (firm === "Both") return member;
  if (member === "Both") return firm;
  return firm; // member picked the other country than the firm shows: falls back to the firm's
};
export const isTemplateCountries = (v: unknown): v is TemplateCountries => TEMPLATE_COUNTRIES_OPTIONS.includes(v as TemplateCountries);

// Template countries the signed-in user sees: the firm's for a super admin, else their own template access within the firm's.
export const effectiveTemplateCountries = (): TemplateCountries => {
  const firm = readTemplateCountries();
  let userId = "9";
  try { userId = localStorage.getItem("cds_current_user_id_v1") || "9"; } catch { /* default user */ }
  const me = USER_ACCESS_MEMBERS.find(u => u.id === userId);
  if (!me) return firm;
  const access = readMemberAccess(me.email);
  return access.accessType === "Super Admin" ? firm : limitToFirm(access.templateCountries, firm);
};

// Countries the signed-in user can add clients from (Edit Member › Client settings › Can add clients from). Super admins: all.
export const allowedClientCountries = (): TemplateCountries => {
  let userId = "9";
  try { userId = localStorage.getItem("cds_current_user_id_v1") || "9"; } catch { /* default user */ }
  const me = USER_ACCESS_MEMBERS.find(u => u.id === userId);
  if (!me) return "Both";
  const access = readMemberAccess(me.email);
  return access.accessType === "Super Admin" ? "Both" : (access.clientCountries ?? "Both");
};
