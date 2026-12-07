import { describe, it, expect, vi } from "vitest";
import type { Role } from "./rolesStore";

// The store reads localStorage once, when the module loads: each test sets the saved roles first and loads a fresh copy of the module.
const KEY = "firm-roles-v1";
const load = async (saved?: Role[]) => {
  localStorage.clear();
  if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
  vi.resetModules();
  return import("./rolesStore");
};
const names = (list: Role[]) => list.map(r => r.name);

describe("roles seed", () => {
  it("puts the four master roles first, then their four editable copies", async () => {
    const { getRoles, isLockedRole } = await load();
    const roles = getRoles();
    expect(roles.slice(0, 4).every(r => isLockedRole(r.id))).toBe(true);
    expect(names(roles.slice(0, 8))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin", "Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
    roles.slice(4, 8).forEach((copy, i) => {
      const master = roles[i];
      expect(isLockedRole(copy.id)).toBe(false);
      expect(copy.signoffLevel).toBe(master.signoffLevel);
      expect(copy.defaultRate).toBe(master.defaultRate);
      expect(copy.hidden).toBeUndefined();
    });
    expect(roles.map(r => r.order)).toEqual(roles.map((_, i) => i + 1));
  });

  it("recommends 2 roles for Compilation, 4 for Review, 6 for Audit and 2 for T2, in Settings order", async () => {
    const { getRoles, getRecommendedRoles } = await load();
    const rec = (t: "Audit" | "Review" | "Compilation" | "T2") => names(getRecommendedRoles(getRoles(), t));
    expect(rec("Compilation")).toEqual(["Preparer", "1st Reviewer"]);
    expect(rec("Review")).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
    expect(rec("Audit")).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin", "Junior Preparer", "Senior Preparer"]);
    expect(rec("T2")).toEqual(["Preparer", "Tax Reviewer 1"]);
  });

  it("gives the master roles no ticks and never recommends them", async () => {
    const { getRoles, getRecommendedRoles, updateRole } = await load();
    getRoles().slice(0, 4).forEach(r => expect(r.recommendedFor).toEqual([]));
    updateRole("role-preparer", { recommendedFor: ["Audit"] });
    expect(getRoles()[0].recommendedFor).toEqual([]);
    expect(getRecommendedRoles(getRoles(), "Audit").some(r => r.id === "role-preparer")).toBe(false);
  });
});

describe("recommended roles", () => {
  it("follow the Settings order: ticking, hiding and moving change what is offered", async () => {
    const { getRoles, getRecommendedRoles, updateRole, moveRole } = await load();
    updateRole("role-copy-admin", { hidden: true });
    expect(names(getRecommendedRoles(getRoles(), "Review"))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer"]);
    updateRole("role-manager", { recommendedFor: ["Review"] });
    expect(names(getRecommendedRoles(getRoles(), "Review")).slice(-1)).toEqual(["Manager"]);
    moveRole("role-manager", 5);
    expect(names(getRecommendedRoles(getRoles(), "Review"))[0]).toBe("Manager");
  });

  it("leave out a role that does not apply to the type", async () => {
    const { getRoles, getRecommendedRoles, updateRole } = await load();
    updateRole("role-eqr", { recommendedFor: ["Audit", "T2"] });
    const eqr = getRoles().find(r => r.id === "role-eqr")!;
    expect(eqr.recommendedFor).toEqual(["Audit"]);
    expect(names(getRecommendedRoles(getRoles(), "T2"))).not.toContain("Engagement Quality Reviewer");
  });
});

describe("master roles and their copies share names", () => {
  it("finds the master by name, so sign-off levels do not change", async () => {
    const { getRoles, findRoleByName } = await load();
    expect(findRoleByName("Preparer")?.id).toBe("role-preparer");
    expect(findRoleByName("2nd reviewer")?.id).toBe("role-2nd-reviewer");
    expect(findRoleByName("Junior Preparer")?.signoffLevel).toBe("Preparer");
    expect(findRoleByName("Nobody")).toBeUndefined();
    expect(getRoles().length).toBeGreaterThan(8);
  });

  it("finds a renamed copy by its new name", async () => {
    const { findRoleByName, updateRole } = await load();
    updateRole("role-copy-preparer", { name: "Associate" });
    expect(findRoleByName("Associate")?.id).toBe("role-copy-preparer");
    expect(findRoleByName("Associate")?.signoffLevel).toBe("Preparer");
  });

  it("checks name uniqueness among the custom roles only", async () => {
    const { isRoleNameTaken, updateRole } = await load();
    expect(isRoleNameTaken("preparer")).toBe(true); // the copy
    expect(isRoleNameTaken("Preparer", "role-copy-preparer")).toBe(false); // renaming a copy to its own name
    updateRole("role-copy-preparer", { name: "Associate" });
    expect(isRoleNameTaken("Preparer")).toBe(false); // only the master has it now
    expect(isRoleNameTaken("Associate")).toBe(true);
  });

  it("offers each name once: the master roles are not offered for teams", async () => {
    const { getRoles, getActiveRoles } = await load();
    const offered = names(getActiveRoles(getRoles(), "Audit"));
    expect(new Set(offered).size).toBe(offered.length);
    expect(offered.slice(0, 4)).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
  });
});

describe("saved roles from before the copies", () => {
  // What a browser saved by the earlier version holds: the roles without the copies (the earlier version set the ticks again on every read, so whatever was saved is replaced once).
  const savedBefore = async (): Promise<Role[]> => {
    const { getRoles } = await load();
    return getRoles().filter(r => !r.id.startsWith("role-copy-")).map((r, i) => ({ ...r, order: i + 1, recommendedFor: [] }));
  };

  it("gets the four copies once, right after the master roles, each with its master's ticks", async () => {
    const saved = await savedBefore();
    const { getRoles, getRecommendedRoles } = await load(saved);
    const roles = getRoles();
    expect(names(roles.slice(0, 8))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Admin", "Preparer", "1st Reviewer", "2nd Reviewer", "Admin"]);
    expect(roles.slice(4, 8).map(r => r.id)).toEqual(["role-copy-preparer", "role-copy-1st-reviewer", "role-copy-2nd-reviewer", "role-copy-admin"]);
    // The earlier version recommended these twelve roles for every type; the copies carry the masters' share of that
    expect(names(getRecommendedRoles(roles, "Compilation"))).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Quality Control Reviewer", "Junior Preparer", "Senior Preparer", "3rd Reviewer", "4th Reviewer", "Tax Reviewer 1", "Tax Reviewer 2", "Admin 1", "Admin 2"]);
    expect(roles.map(r => r.order)).toEqual(roles.map((_, i) => i + 1));
  });

  it("keeps what the firm ticks afterwards: the earlier forcing does not run again once the copies are saved", async () => {
    const saved = await savedBefore();
    const first = await load(saved);
    first.updateRole("role-junior-preparer", { recommendedFor: [] }); // commits: the list, copies included, is saved
    const second = await load(JSON.parse(localStorage.getItem(KEY)!)); // a reload
    const junior = second.getRoles().find(r => r.id === "role-junior-preparer")!;
    expect(junior.recommendedFor).toEqual([]);
    expect(second.getRoles().filter(r => r.id.startsWith("role-copy-")).length).toBe(4);
  });

  it("does not add the copies again when a saved list already has them, and leaves its ticks alone", async () => {
    const { getRoles } = await load();
    const saved = getRoles().map(r => (r.id === "role-copy-admin" ? { ...r, name: "Office Admin", recommendedFor: ["T2" as const] } : r));
    const reloaded = await load(saved);
    const copies = reloaded.getRoles().filter(r => r.id.startsWith("role-copy-"));
    expect(names(copies)).toEqual(["Preparer", "1st Reviewer", "2nd Reviewer", "Office Admin"]);
    expect(copies[3].recommendedFor).toEqual(["T2"]);
  });
});
