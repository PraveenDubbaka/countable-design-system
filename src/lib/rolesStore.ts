// Firm roles used when assigning engagement teams (Settings › Roles). Persisted in localStorage "firm-roles-v1".
import { useSyncExternalStore } from "react";

export const ENGAGEMENT_TYPES = ["Audit", "Review", "Compilation", "T2"] as const;
export type EngagementType = (typeof ENGAGEMENT_TYPES)[number];
export const SIGNOFF_LEVELS = ["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"] as const;
export type SignoffLevel = (typeof SIGNOFF_LEVELS)[number];

export interface Role {
  id: string;
  name: string;
  defaultRate: number;
  signoffLevel: SignoffLevel;
  appliesTo: EngagementType[];
  recommendedFor: EngagementType[];
  // Firm titles (Team members) this role is limited to; empty = any title.
  allowedTitles: string[];
  active: boolean;
  // Hidden roles stay in the list and on existing engagements but are not offered for new teams (Settings › Roles › Hide).
  hidden?: boolean;
  order: number;
}

export const ROLES_KEY = "firm-roles-v1";

// The four production roles: always first, in this order, and never edited, moved or deleted.
export const LOCKED_ROLE_IDS = ["role-preparer", "role-1st-reviewer", "role-2nd-reviewer", "role-admin"];
export const isLockedRole = (id: string) => LOCKED_ROLE_IDS.includes(id);

const ALL: EngagementType[] = [...ENGAGEMENT_TYPES];
const mk = (id: string, name: string, defaultRate: number, signoffLevel: SignoffLevel, opts: { appliesTo?: EngagementType[]; recommendedFor?: EngagementType[] } = {}): Omit<Role, "order"> =>
  ({ id, name, defaultRate, signoffLevel, appliesTo: opts.appliesTo ?? [...ALL], recommendedFor: opts.recommendedFor ?? [], allowedTitles: [], active: true });

// The four production roles first, then the firm titles, then the roles added later (ADDED_ROLE_IDS; each starts at its master role's rate).
// The recommended team, for every engagement type, is the twelve roles in RECOMMENDED_ROLE_IDS.
const SEED: Role[] = ([
  mk("role-preparer", "Preparer", 150, "Preparer", { recommendedFor: [...ALL] }),
  mk("role-1st-reviewer", "1st Reviewer", 275, "1st Reviewer", { recommendedFor: [...ALL] }),
  mk("role-2nd-reviewer", "2nd Reviewer", 400, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-admin", "Admin", 90, "Admin"),
  mk("role-staff-auditor", "Staff Auditor", 150, "Preparer"),
  mk("role-senior-auditor", "Senior Auditor", 200, "Preparer"),
  mk("role-manager", "Manager", 275, "1st Reviewer"),
  mk("role-eqr", "Engagement Quality Reviewer", 350, "2nd Reviewer", { appliesTo: ["Audit"] }),
  mk("role-partner", "Partner", 400, "2nd Reviewer"),
  mk("role-admin-staff", "Admin Staff", 90, "Admin"),
  mk("role-qc-reviewer", "Quality Control Reviewer", 350, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-junior-preparer", "Junior Preparer", 150, "Preparer", { recommendedFor: [...ALL] }),
  mk("role-senior-preparer", "Senior Preparer", 150, "Preparer", { recommendedFor: [...ALL] }),
  mk("role-3rd-reviewer", "3rd Reviewer", 400, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-4th-reviewer", "4th Reviewer", 400, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-tax-reviewer-1", "Tax Reviewer 1", 400, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-tax-reviewer-2", "Tax Reviewer 2", 400, "2nd Reviewer", { recommendedFor: [...ALL] }),
  mk("role-admin-1", "Admin 1", 90, "Admin", { recommendedFor: [...ALL] }),
  mk("role-admin-2", "Admin 2", 90, "Admin", { recommendedFor: [...ALL] }),
] as Omit<Role, "order">[]).map((r, i) => ({ ...r, order: i + 1 }));

// What the seed gained after roles were first saved. A browser with saved roles gets the missing roles appended and the recommended team
// set again (withSeedUpdates). A saved role is matched by id or by name and is never replaced, renamed or moved.
const ADDED_ROLE_IDS = ["role-junior-preparer", "role-senior-preparer", "role-3rd-reviewer", "role-4th-reviewer", "role-tax-reviewer-1", "role-tax-reviewer-2", "role-admin-1", "role-admin-2"];
// The recommended team in the order Add Recommended lists it (every engagement type).
const RECOMMENDED_ROLE_IDS = ["role-preparer", "role-junior-preparer", "role-senior-preparer", "role-1st-reviewer", "role-2nd-reviewer", "role-3rd-reviewer", "role-4th-reviewer", "role-qc-reviewer", "role-tax-reviewer-1", "role-tax-reviewer-2", "role-admin-1", "role-admin-2"];
// Seeded titles that used to be recommended and no longer are (they stay as roles).
const UNRECOMMENDED_ROLE_IDS = ["role-staff-auditor", "role-senior-auditor", "role-manager", "role-partner"];
const SEED_NAMES: Record<string, string> = Object.fromEntries(SEED.map(s => [s.id, s.name]));
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const isSeeded = (r: Role, id: string) => r.id === id || sameName(r.name, SEED_NAMES[id]);
const recommendedRank = (r: Role) => RECOMMENDED_ROLE_IDS.findIndex(id => isSeeded(r, id));

// Sorted by order, then renumbered. The locked roles are always 1-4 in their fixed order (wherever saved data had them);
// every other role follows in its existing relative order.
const normalise = (list: Role[]): Role[] => {
  const sorted = [...list].sort((a, b) => a.order - b.order);
  const locked = LOCKED_ROLE_IDS.map(id => sorted.find(r => r.id === id)).filter((r): r is Role => !!r);
  return [...locked, ...sorted.filter(r => !isLockedRole(r.id))].map((r, i) => ({ ...r, order: i + 1 }));
};

const types = (v: unknown): EngagementType[] =>
  Array.isArray(v) ? ENGAGEMENT_TYPES.filter(t => v.includes(t)) : [];

// Saved titles: text only, trimmed, no blanks or repeats.
const titleList = (v: unknown): string[] =>
  Array.isArray(v) ? Array.from(new Set(v.filter((t): t is string => typeof t === "string").map(t => t.trim()).filter(Boolean))) : [];

// Roles saved before sign-off levels existed: keep the firm's rate/active edits on roles that are still in the seed and
// keep user-added roles (Preparer level, all types); inRecommended true becomes all four types.
const migrate = (old: Record<string, unknown>[]): Role[] => {
  const recAll = (r: Record<string, unknown>) => (r.inRecommended ? [...ALL] : []);
  const out: Role[] = SEED.map(seed => {
    const prev = old.find(o => o.id === seed.id || String(o.name ?? "").trim().toLowerCase() === seed.name.toLowerCase());
    if (!prev) return seed;
    return {
      ...seed,
      defaultRate: Number.isFinite(Number(prev.defaultRate)) ? Number(prev.defaultRate) : seed.defaultRate,
      active: prev.active !== false,
      recommendedFor: seed.appliesTo.length === ALL.length || !prev.inRecommended ? recAll(prev) : seed.recommendedFor,
    };
  });
  old.forEach(o => {
    const name = String(o.name ?? "").trim();
    if (!name || out.some(r => r.id === o.id || r.name.toLowerCase() === name.toLowerCase())) return;
    out.push({
      id: String(o.id), name, defaultRate: Number.isFinite(Number(o.defaultRate)) ? Number(o.defaultRate) : 0,
      signoffLevel: "Preparer", appliesTo: [...ALL], recommendedFor: recAll(o), allowedTitles: [], active: o.active !== false, order: out.length + 1,
    });
  });
  return out;
};

// One-time: the seed used to put Engagement Quality Reviewer last. If saved roles still follow that old seed order
// (the seeded roles in their previous relative order), move it directly above Partner; a user's own order is left alone.
const PREV_SEED_IDS = ["role-preparer", "role-1st-reviewer", "role-2nd-reviewer", "role-admin", "role-staff-auditor", "role-senior-auditor", "role-manager", "role-partner", "role-admin-staff", "role-qc-reviewer", "role-eqr"];
const ORDER_MIGRATED_KEY = "firm-roles-eqr-order-v1";

const migrateEqrOrder = (list: Role[]): Role[] => {
  try {
    if (localStorage.getItem(ORDER_MIGRATED_KEY)) return list;
    localStorage.setItem(ORDER_MIGRATED_KEY, "1");
  } catch { return list; }
  const seeded = list.filter(r => PREV_SEED_IDS.includes(r.id)).map(r => r.id);
  const untouched = seeded.length === PREV_SEED_IDS.length && seeded.every((id, i) => id === PREV_SEED_IDS[i]);
  const eqr = list.find(r => r.id === "role-eqr");
  const partner = list.find(r => r.id === "role-partner");
  if (!untouched || !eqr || !partner) return list;
  const without = list.filter(r => r.id !== "role-eqr");
  without.splice(without.findIndex(r => r.id === "role-partner"), 0, eqr);
  const moved = without.map((r, i) => ({ ...r, order: i + 1 }));
  try { localStorage.setItem(ROLES_KEY, JSON.stringify(moved)); } catch { /* not kept */ }
  return moved;
};

// Brings saved roles up to date with the seed, on every read: the roles the seed gained are appended last (a saved role with the same id or
// name counts as already there) and the recommended team is set (the twelve roles for every type they apply to, the four retired titles for none).
// Nothing the firm saved is removed, renamed, hidden or moved; the result is kept with the next change.
const withSeedUpdates = (list: Role[]): Role[] => {
  const next = normalise(list);
  SEED.filter(s => ADDED_ROLE_IDS.includes(s.id)).forEach(seed => {
    if (!next.some(r => isSeeded(r, seed.id))) next.push({ ...seed, order: next.length + 1 });
  });
  return normalise(next.map(r => {
    if (RECOMMENDED_ROLE_IDS.some(id => isSeeded(r, id))) return { ...r, recommendedFor: ALL.filter(t => r.appliesTo.includes(t)) };
    if (UNRECOMMENDED_ROLE_IDS.some(id => isSeeded(r, id))) return { ...r, recommendedFor: [] };
    return r;
  }));
};

const read = (): Role[] => {
  try {
    const raw = localStorage.getItem(ROLES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) {
      const ok = parsed.filter((r): r is Record<string, unknown> => !!r && typeof r.id === "string" && typeof r.name === "string");
      if (ok.length && ok.some(r => !("signoffLevel" in r))) { try { localStorage.setItem(ORDER_MIGRATED_KEY, "1"); } catch { /* ignore */ } return withSeedUpdates(migrate(ok)); }
      if (ok.length) {
        return migrateEqrOrder(withSeedUpdates(ok.map((r, i) => {
          const applies = types(r.appliesTo);
          return {
            id: String(r.id), name: String(r.name),
            defaultRate: Number.isFinite(Number(r.defaultRate)) ? Number(r.defaultRate) : 0,
            signoffLevel: (SIGNOFF_LEVELS as readonly string[]).includes(String(r.signoffLevel)) ? (r.signoffLevel as SignoffLevel) : "Preparer",
            appliesTo: applies,
            recommendedFor: types(r.recommendedFor).filter(t => applies.includes(t)),
            allowedTitles: titleList(r.allowedTitles),
            active: r.active !== false,
            hidden: r.hidden === true,
            order: Number.isFinite(Number(r.order)) ? Number(r.order) : i + 1,
          };
        })));
      }
    }
  } catch { /* fall through to the seed */ }
  try { localStorage.setItem(ORDER_MIGRATED_KEY, "1"); } catch { /* ignore */ }
  return normalise(SEED);
};

let roles: Role[] = read();
const listeners = new Set<() => void>();

const commit = (next: Role[]) => {
  roles = normalise(next);
  try { localStorage.setItem(ROLES_KEY, JSON.stringify(roles)); } catch { /* storage unavailable: not kept */ }
  listeners.forEach(fn => fn());
};

export const subscribeRoles = (fn: () => void) => {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => { if (e.key === ROLES_KEY) { roles = read(); fn(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
};

export const getRoles = (): Role[] => roles;
export const useRoles = (): Role[] => useSyncExternalStore(subscribeRoles, getRoles, getRoles);

// "Audit (AUD)" / "Review (REV)" / "Compilation (COM)" / "T2 (Corporations)" / "1120 …" → the type roles are configured by.
export const engagementTypeKey = (label: string | undefined | null): EngagementType | null => {
  const l = (label ?? "").toLowerCase();
  if (l.startsWith("audit")) return "Audit";
  if (l.startsWith("review")) return "Review";
  if (l.startsWith("compilation")) return "Compilation";
  if (l.startsWith("t2") || /^\d{4}/.test(l)) return "T2";
  return null;
};

// Active roles in store order; with a type, only those that apply to it.
export const getActiveRoles = (roleList: Role[] = roles, type?: EngagementType | null) =>
  roleList.filter(r => r.active && (!type || r.appliesTo.includes(type)));
// Active roles recommended for the type, in the recommended order (RECOMMENDED_ROLE_IDS, not store order: the four production roles are always
// first in the store); any other recommended role follows in store order.
export const getRecommendedRoles = (roleList: Role[] = roles, type?: EngagementType | null) => {
  if (!type) return [];
  const rank = (r: Role) => { const i = recommendedRank(r); return i < 0 ? RECOMMENDED_ROLE_IDS.length : i; };
  return roleList.filter(r => r.active && r.appliesTo.includes(type) && r.recommendedFor.includes(type)).sort((a, b) => rank(a) - rank(b));
};
// A hidden role is not offered for new teams. A role deactivated before Hide existed (active false) counts as hidden, so it can be shown again.
export const isRoleHidden = (r: Role) => r.hidden === true || !r.active;
// The role a team member holds (matched on name, active or not), for sign-off levels.
export const findRoleByName = (name: string, roleList: Role[] = roles) =>
  roleList.find(r => r.name.trim().toLowerCase() === name.trim().toLowerCase());
export const formatRate = (rate: number) => rate.toFixed(2);

export const isRoleNameTaken = (name: string, exceptId?: string) =>
  roles.some(r => r.id !== exceptId && r.name.trim().toLowerCase() === name.trim().toLowerCase());

const insertAt = (list: Role[], role: Role, position: number) => {
  const next = list.filter(r => r.id !== role.id);
  next.splice(Math.max(0, Math.min(position - 1, next.length)), 0, role);
  return next.map((r, i) => ({ ...r, order: i + 1 }));
};

// A new role always goes last (applies to every type, not recommended anywhere, any title unless limited); reorder it by dragging.
export const addRole = (input: { name: string; defaultRate: number; signoffLevel?: SignoffLevel; appliesTo?: EngagementType[]; recommendedFor?: EngagementType[]; allowedTitles?: string[] }) => {
  const applies = input.appliesTo ?? [...ALL];
  const role: Role = {
    id: `role-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(), defaultRate: input.defaultRate, signoffLevel: input.signoffLevel ?? "Preparer",
    appliesTo: applies, recommendedFor: (input.recommendedFor ?? []).filter(t => applies.includes(t)),
    allowedTitles: titleList(input.allowedTitles),
    active: true, order: roles.length + 1,
  };
  commit([...roles, role]);
};

// Editing never changes the order. The locked roles are left as they are.
export const updateRole = (id: string, patch: Partial<Pick<Role, "name" | "defaultRate" | "signoffLevel" | "appliesTo" | "recommendedFor" | "allowedTitles" | "active" | "hidden">>) => {
  if (isLockedRole(id)) return;
  commit(roles.map(r => {
    if (r.id !== id) return r;
    const merged = { ...r, ...patch, name: (patch.name ?? r.name).trim() };
    return { ...merged, recommendedFor: merged.recommendedFor.filter(t => merged.appliesTo.includes(t)), allowedTitles: titleList(merged.allowedTitles) };
  }));
};

// Locked roles never move, and no other role can be placed above them.
export const moveRole = (id: string, toPosition: number) => {
  if (isLockedRole(id)) return;
  const role = roles.find(r => r.id === id);
  if (!role) return;
  const lockedCount = roles.filter(r => isLockedRole(r.id)).length;
  commit(insertAt(roles, role, Math.max(toPosition, lockedCount + 1)));
};

export const deleteRole = (id: string) => { if (!isLockedRole(id)) commit(roles.filter(r => r.id !== id)); };

// Splits `budget` percent (100 by default) evenly across `count` rows: whole numbers, the remainder going to the first rows,
// so the shares always add up to exactly the budget (a fractional budget is rounded down; nothing or less than 1 left gives all zeros).
export const splitAllocation = (count: number, budget = 100): number[] => {
  const n = Math.floor(count);
  if (!(n > 0)) return [];
  const total = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : 0;
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
};
