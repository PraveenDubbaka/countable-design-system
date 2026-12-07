import { describe, it, expect, vi, afterEach } from "vitest";
import {
  globalTemplateNavTree,
  filterNavTreeByCountries,
  getTemplateFileNodes,
  templateTree,
  TEMPLATE_META,
  TEMPLATE_CONFIG,
  allTemplateViews,
  type TreeItem,
} from "./engagementTemplatesData";

const leaves = (items: TreeItem[]) => getTemplateFileNodes(items);
const folder = (label: string) => globalTemplateNavTree.find(f => f.label === label)!;
const labelsOf = (items: TreeItem[]) => leaves(items).map(n => n.label);
const idsOf = (items: TreeItem[]) => leaves(items).map(n => n.id);

describe("Global Templates nav tree", () => {
  it("has one folder per engagement type in Compilation, Review, Audit, Tax order, with no country folders", () => {
    expect(globalTemplateNavTree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    globalTemplateNavTree.forEach(f => {
      expect(f.type).toBe("folder");
      expect((f.children ?? []).every(child => child.type === "file")).toBe(true);
    });
  });

  it("labels the leaves '<Type> <Standard> (<Entity>)', Canada first and then the United States", () => {
    expect(labelsOf([folder("Compilation")])).toEqual([
      "Compilation CSRS 4200 (Corporation)", "Compilation CSRS 4200 (Partnership)", "Compilation CSRS 4200 (Trust)",
      "Compilation AR-C 80 (Corporation)", "Compilation AR-C 80 (Partnership)", "Compilation AR-C 80 (Trust)",
    ]);
    expect(labelsOf([folder("Review")])).toEqual([
      "Review Section 2400 (Corporation)", "Review Section 2400 (Partnership)", "Review Section 2400 (Trust)",
      "Review AR-C 90 (Corporation)", "Review AR-C 90 (Partnership)", "Review AR-C 90 (Trust)",
    ]);
    expect(labelsOf([folder("Audit")])).toEqual([
      "Audit ASPE (Corporation)", "Audit ASPE (Partnership)", "Audit ASPE (Trust)",
      "Audit US GAAP (Corporation)", "Audit US GAAP (Partnership)", "Audit US GAAP (Trust)",
    ]);
    expect(labelsOf([folder("Tax")])).toEqual([
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
      "1120 / 1120-S (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
  });

  it("opens the same templates as before: the ids behind each label", () => {
    expect(idsOf([folder("Compilation")])).toEqual(["comp4200", "partnership-ca-comp", "trust-ca-comp", "corp-us-comp", "partnership-us-comp", "trust-us-comp"]);
    expect(idsOf([folder("Review")])).toEqual(["rev2400", "partnership-ca-review", "trust-ca-review", "corp-us-review", "partnership-us-review", "trust-us-review"]);
    expect(idsOf([folder("Audit")])).toEqual(["audit5100", "audit-ca-partnership", "audit-ca-trust", "audit6100", "audit-us-partnership", "audit-us-trust"]);
    expect(idsOf([folder("Tax")])).toEqual(["tax-t2", "partnership-ca-tax", "trust-ca-tax", "corp-us-tax", "partnership-us-tax", "trust-us-tax"]);
  });

  it("lists each folder Canada first, then the United States, each group in Corporation, Partnership, Trust order", () => {
    globalTemplateNavTree.forEach(f => {
      const meta = leaves([f]).map(n => TEMPLATE_META[n.id]);
      expect(meta.map(m => m.country)).toEqual(["Canada", "Canada", "Canada", "United States", "United States", "United States"]);
      expect(meta.map(m => m.entity)).toEqual(["Corporation", "Partnership", "Trust", "Corporation", "Partnership", "Trust"]);
      expect(meta.every(m => m.engagementType === f.label)).toBe(true);
    });
  });

  it("gives the Partnership and Trust audits their own meta (country, framework, entity)", () => {
    expect(TEMPLATE_META["audit-ca-partnership"]).toEqual({ entity: "Partnership", country: "Canada", framework: "ASPE", engagementType: "Audit" });
    expect(TEMPLATE_META["audit-ca-trust"]).toEqual({ entity: "Trust", country: "Canada", framework: "ASPE", engagementType: "Audit" });
    expect(TEMPLATE_META["audit-us-partnership"]).toEqual({ entity: "Partnership", country: "United States", framework: "US GAAP", engagementType: "Audit" });
    expect(TEMPLATE_META["audit-us-trust"]).toEqual({ entity: "Trust", country: "United States", framework: "US GAAP", engagementType: "Audit" });
  });

  it("opens the Partnership and Trust audits as the Corporation audit of their country, and leaves templateTree alone", () => {
    expect(allTemplateViews["audit-ca-partnership"]).toBe(allTemplateViews.audit5100);
    expect(allTemplateViews["audit-ca-trust"]).toBe(allTemplateViews.audit5100);
    expect(allTemplateViews["audit-us-partnership"]).toBe(allTemplateViews.audit6100);
    expect(allTemplateViews["audit-us-trust"]).toBe(allTemplateViews.audit6100);
    expect(TEMPLATE_CONFIG["audit-ca-partnership"]).toEqual(TEMPLATE_CONFIG.audit5100);
    expect(TEMPLATE_CONFIG["audit-ca-trust"]).toEqual(TEMPLATE_CONFIG.audit5100);
    expect(TEMPLATE_CONFIG["audit-us-partnership"]).toEqual(TEMPLATE_CONFIG.audit6100);
    expect(TEMPLATE_CONFIG["audit-us-trust"]).toEqual(TEMPLATE_CONFIG.audit6100);
    const pickerIds = getTemplateFileNodes(templateTree).map(n => n.id);
    ["audit-ca-partnership", "audit-ca-trust", "audit-us-partnership", "audit-us-trust"].forEach(id => expect(pickerIds).not.toContain(id));
    expect(templateTree.map(f => f.id)).toEqual(["corporation", "partnership", "trust"]);
  });

  it("gives every leaf a view, a meta entry and a unique id", () => {
    const ids = idsOf(globalTemplateNavTree);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach(id => {
      expect(TEMPLATE_META[id]).toBeDefined();
      expect(allTemplateViews[id]).toBeDefined();
    });
  });
});

describe("filterNavTreeByCountries", () => {
  it("Canada keeps only the Canada leaves, in every folder", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "Canada");
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(labelsOf(tree)).toEqual([
      "Compilation CSRS 4200 (Corporation)", "Compilation CSRS 4200 (Partnership)", "Compilation CSRS 4200 (Trust)",
      "Review Section 2400 (Corporation)", "Review Section 2400 (Partnership)", "Review Section 2400 (Trust)",
      "Audit ASPE (Corporation)", "Audit ASPE (Partnership)", "Audit ASPE (Trust)",
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
    ]);
  });

  it("United States keeps only the US leaves, in every folder", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "United States");
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(labelsOf(tree)).toEqual([
      "Compilation AR-C 80 (Corporation)", "Compilation AR-C 80 (Partnership)", "Compilation AR-C 80 (Trust)",
      "Review AR-C 90 (Corporation)", "Review AR-C 90 (Partnership)", "Review AR-C 90 (Trust)",
      "Audit US GAAP (Corporation)", "Audit US GAAP (Partnership)", "Audit US GAAP (Trust)",
      "1120 / 1120-S (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
  });

  it("Both keeps the whole tree, Canada leaves before the US ones", () => {
    expect(filterNavTreeByCountries(globalTemplateNavTree, "Both")).toEqual(globalTemplateNavTree);
  });

  it("hides a folder with no visible leaves, and a leaf with no country", () => {
    const tree: TreeItem[] = [
      { id: "f-us", label: "Only US", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      { id: "f-mixed", label: "Mixed", type: "folder", children: [
        { id: "corp-us-comp", label: "US two", type: "file" },
        { id: "comp4200", label: "CA two", type: "file" },
        { id: "no-such-template", label: "No meta", type: "file" },
      ] },
    ];
    expect(filterNavTreeByCountries(tree, "Canada")).toEqual([
      { id: "f-mixed", label: "Mixed", type: "folder", children: [{ id: "comp4200", label: "CA two", type: "file" }] },
    ]);
    expect(filterNavTreeByCountries(tree, "United States").map(f => f.id)).toEqual(["f-us", "f-mixed"]);
  });

  it("does not change the tree it is given", () => {
    const before = JSON.stringify(globalTemplateNavTree);
    filterNavTreeByCountries(globalTemplateNavTree, "Canada");
    expect(JSON.stringify(globalTemplateNavTree)).toBe(before);
  });
});

describe("ASNPO and PCAOB audits (SHOW_NFP_PCAOB_TEMPLATES)", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/featureFlags");
    vi.resetModules();
  });

  it("are not in the tree while the flag is off", () => {
    expect(idsOf(globalTemplateNavTree)).not.toContain("audit5101");
    expect(idsOf(globalTemplateNavTree)).not.toContain("audit6200");
  });

  it("follow the matching Corporation leaf when the flag is on, and obey the country setting", async () => {
    vi.resetModules();
    vi.doMock("@/lib/featureFlags", async () => ({
      ...(await vi.importActual<typeof import("@/lib/featureFlags")>("@/lib/featureFlags")),
      SHOW_NFP_PCAOB_TEMPLATES: true,
    }));
    const data = await import("./engagementTemplatesData");
    const audit = data.globalTemplateNavTree.find(f => f.label === "Audit")!;
    expect(audit.children!.map(n => n.label)).toEqual([
      "Audit ASPE (Corporation)", "Audit ASNPO (Corporation)", "Audit ASPE (Partnership)", "Audit ASPE (Trust)",
      "Audit US GAAP (Corporation)", "Audit PCAOB (Corporation)", "Audit US GAAP (Partnership)", "Audit US GAAP (Trust)",
    ]);
    const canada = data.filterNavTreeByCountries(data.globalTemplateNavTree, "Canada").find(f => f.label === "Audit")!;
    expect(canada.children!.map(n => n.label)).toEqual(["Audit ASPE (Corporation)", "Audit ASNPO (Corporation)", "Audit ASPE (Partnership)", "Audit ASPE (Trust)"]);
    const us = data.filterNavTreeByCountries(data.globalTemplateNavTree, "United States").find(f => f.label === "Audit")!;
    expect(us.children!.map(n => n.label)).toEqual(["Audit US GAAP (Corporation)", "Audit PCAOB (Corporation)", "Audit US GAAP (Partnership)", "Audit US GAAP (Trust)"]);
  });
});
