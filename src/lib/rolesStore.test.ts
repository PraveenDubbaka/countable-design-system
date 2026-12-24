import { describe, it, expect, vi } from "vitest";
import type { Role } from "./rolesStore";

// The store reads localStorage once, when the module loads: each test sets the saved roles first and loads a fresh copy of the module.
const KEY = "firm-roles-v2";
const load = async (saved?: Role[], key = KEY) => {
  localStorage.clear();
  if (saved) localStorage.setItem(key, JSON.stringify(saved));
  vi.resetModules();
  return import("./rolesStore");
};
const names = (list: Role[]) => list.map(r => r.name);

// Atin, Dec 24: only the four locked roles are seeded; they apply to every engagement template. Firms add their own roles with a
// free-text master role, a custom name and the templates the role applies to.
describe("roles (v2)", () => {
  it("seeds only the four locked roles, in order, applying to every template", async () => {
    const { getRoles, isLockedRole, ENGAGEMENT_TYPES } = await load();
    const roles = getRoles();
    expect(names(roles)).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
    expect(roles.every(r => isLockedRole(r.id))).toBe(true);
    roles.forEach(r => expect(r.appliesTo).toEqual([...ENGAGEMENT_TYPES]));
  });

  it("ignores roles saved in the old v1 format", async () => {
    const old = [{ id: "role-staff-auditor", name: "Staff Auditor", defaultRate: 150, signoffLevel: "Preparer", appliesTo: ["Audit"], recommendedFor: [], allowedTitles: [], active: true, order: 5 }] as Role[];
    const { getRoles } = await load(old, "firm-roles-v1");
    expect(names(getRoles())).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
  });

  it("adds a role with a free-text master role and the templates it applies to", async () => {
    const { addRole, getRoles, masterRoleOf } = await load();
    addRole({ name: "Senior Manager", masterRole: "Audit Reviewer", defaultRate: 0, appliesTo: ["Audit", "Review"] });
    const added = getRoles()[4];
    expect(added.name).toBe("Senior Manager");
    expect(masterRoleOf(added)).toBe("Audit Reviewer");
    expect(added.appliesTo).toEqual(["Audit", "Review"]);
    expect(added.order).toBe(5);
  });

  it("keeps the master role when roles are reloaded", async () => {
    const first = await load();
    first.addRole({ name: "Tax Lead", masterRole: "Tax Reviewer", defaultRate: 0, appliesTo: ["T2"] });
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Role[];
    const { getRoles, masterRoleOf } = await load(saved);
    expect(masterRoleOf(getRoles()[4])).toBe("Tax Reviewer");
  });

  it("offers the locked roles on every type and a custom role only where it applies", async () => {
    const { addRole, getRoles, getActiveRoles } = await load();
    addRole({ name: "Tax Lead", masterRole: "Tax Reviewer", defaultRate: 0, appliesTo: ["T2"] });
    expect(names(getActiveRoles(getRoles(), "Audit"))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
    expect(names(getActiveRoles(getRoles(), "T2"))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin", "Tax Lead"]);
  });

  it("edits a custom role's master role, name and templates but never a locked role", async () => {
    const { addRole, updateRole, getRoles, masterRoleOf } = await load();
    addRole({ name: "Tax Lead", masterRole: "Tax Reviewer", defaultRate: 0, appliesTo: ["T2"] });
    const id = getRoles()[4].id;
    updateRole(id, { name: "Tax Partner", masterRole: "3rd Reviewer", appliesTo: ["T2", "Audit"] });
    const r = getRoles()[4];
    expect([r.name, masterRoleOf(r), r.appliesTo]).toEqual(["Tax Partner", "3rd Reviewer", ["Audit", "T2"]]);
    updateRole("role-preparer", { name: "Changed" });
    expect(getRoles()[0].name).toBe("Preparer");
  });

  it("never moves a custom role above the locked roles", async () => {
    const { addRole, moveRole, getRoles } = await load();
    addRole({ name: "Tax Lead", masterRole: "Tax Reviewer", defaultRate: 0, appliesTo: ["T2"] });
    moveRole(getRoles()[4].id, 1);
    expect(names(getRoles())).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin", "Tax Lead"]);
  });
});
