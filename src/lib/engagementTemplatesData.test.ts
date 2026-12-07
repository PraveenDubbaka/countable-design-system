import { describe, it, expect, vi, afterEach } from "vitest";
import {
  globalTemplateNavTree,
  filterNavTreeByCountries,
  defaultNavExpandedFolderIds,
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
const folderIdsOf = (items: TreeItem[]): string[] =>
  items.flatMap(item => (item.type === "folder" ? [item.id, ...folderIdsOf(item.children ?? [])] : []));
const TYPE_FOLDER_IDS = ["nav-compilation", "nav-review", "nav-audit", "nav-tax"];

describe("Global Templates nav tree", () => {
  it("has one folder per engagement type in Compilation, Review, Audit, Tax order, with the leaves directly inside", () => {
    expect(globalTemplateNavTree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(globalTemplateNavTree.map(f => f.id)).toEqual(TYPE_FOLDER_IDS);
    globalTemplateNavTree.forEach(f => {
      expect(f.type).toBe("folder");
      expect((f.children ?? []).every(child => child.type === "file")).toBe(true);
    });
  });

  it("labels the leaves 'Type · Framework (Entity)' with no section numbers, Canada first and then the United States", () => {
    expect(labelsOf([folder("Compilation")])).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
    ]);
    expect(labelsOf([folder("Review")])).toEqual([
      "Review · ASPE (Corporation)", "Review · ASPE (Partnership)", "Review · ASPE (Trust)",
      "Review · US GAAP (Corporation)", "Review · US GAAP (Partnership)", "Review · US GAAP (Trust)",
    ]);
    expect(labelsOf([folder("Audit")])).toEqual([
      "Audit · ASPE (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
    ]);
    expect(labelsOf([folder("Tax")])).toEqual([
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
      "1120 (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
  });

  it("keeps standard codes and section numbers out of the names", () => {
    const labels = labelsOf(globalTemplateNavTree);
    labels.forEach(label => {
      expect(label).not.toMatch(/CSRS|AR-C|Section|\b4200\b|\b2400\b|\b5100\b|\b6100\b|1120-S|\//);
    });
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

  it("leaves the Create Engagement picker's labels alone (they still carry the standard)", () => {
    const pickerLabels = labelsOf(templateTree);
    expect(pickerLabels).toContain("Compilation CSRS 4200");
    expect(pickerLabels.some(l => /AR-C 80/.test(l))).toBe(true);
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
  it("Canada keeps only the Canada leaves, directly inside each type folder (no country folder)", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "Canada");
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(tree.map(f => f.id)).toEqual(TYPE_FOLDER_IDS);
    tree.forEach(f => expect((f.children ?? []).every(child => child.type === "file")).toBe(true));
    expect(labelsOf(tree)).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Review · ASPE (Corporation)", "Review · ASPE (Partnership)", "Review · ASPE (Trust)",
      "Audit · ASPE (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
    ]);
    expect(idsOf(tree).every(id => TEMPLATE_META[id].country === "Canada")).toBe(true);
  });

  it("United States keeps only the US leaves, directly inside each type folder (no country folder)", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "United States");
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(tree.map(f => f.id)).toEqual(TYPE_FOLDER_IDS);
    tree.forEach(f => expect((f.children ?? []).every(child => child.type === "file")).toBe(true));
    expect(labelsOf(tree)).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Review · US GAAP (Corporation)", "Review · US GAAP (Partnership)", "Review · US GAAP (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
      "1120 (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
    expect(idsOf(tree).every(id => TEMPLATE_META[id].country === "United States")).toBe(true);
  });

  it("a single country adds no folder: its folder ids are exactly the four type folders", () => {
    expect(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, "Canada"))).toEqual(TYPE_FOLDER_IDS);
    expect(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, "United States"))).toEqual(TYPE_FOLDER_IDS);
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
    filterNavTreeByCountries(globalTemplateNavTree, "Both");
    expect(JSON.stringify(globalTemplateNavTree)).toBe(before);
  });
});

describe("filterNavTreeByCountries when Template countries is Both", () => {
  const both = () => filterNavTreeByCountries(globalTemplateNavTree, "Both");

  it("keeps the four type folders in order, each holding a Canada then a United States sub-folder and nothing else", () => {
    const tree = both();
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    expect(tree.map(f => f.id)).toEqual(TYPE_FOLDER_IDS);
    tree.forEach(f => {
      expect((f.children ?? []).map(c => c.type)).toEqual(["folder", "folder"]);
      expect((f.children ?? []).map(c => c.label)).toEqual(["Canada", "United States"]);
    });
  });

  it("gives the sub-folders the ids nav-<type>-ca and nav-<type>-us", () => {
    expect(both().flatMap(f => (f.children ?? []).map(c => c.id))).toEqual([
      "nav-compilation-ca", "nav-compilation-us",
      "nav-review-ca", "nav-review-us",
      "nav-audit-ca", "nav-audit-us",
      "nav-tax-ca", "nav-tax-us",
    ]);
    const folderIds = folderIdsOf(both());
    expect(new Set(folderIds).size).toBe(folderIds.length);
    expect(folderIds).toHaveLength(12);
  });

  it("puts each country's leaves in its sub-folder, in Corporation, Partnership, Trust order", () => {
    both().forEach(f => {
      const [canada, us] = f.children!;
      expect(canada.children!.every(n => TEMPLATE_META[n.id].country === "Canada")).toBe(true);
      expect(us.children!.every(n => TEMPLATE_META[n.id].country === "United States")).toBe(true);
      expect(canada.children!.map(n => TEMPLATE_META[n.id].entity)).toEqual(["Corporation", "Partnership", "Trust"]);
      expect(us.children!.map(n => TEMPLATE_META[n.id].entity)).toEqual(["Corporation", "Partnership", "Trust"]);
      expect(canada.children!.every(n => n.type === "file")).toBe(true);
      expect(us.children!.every(n => n.type === "file")).toBe(true);
    });
  });

  it("labels the leaves Type · Framework (Entity) under each country", () => {
    const sub = (type: string, country: string) =>
      both().find(f => f.label === type)!.children!.find(c => c.label === country)!.children!.map(n => n.label);
    expect(sub("Compilation", "Canada")).toEqual(["Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)"]);
    expect(sub("Compilation", "United States")).toEqual(["Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)"]);
    expect(sub("Review", "Canada")).toEqual(["Review · ASPE (Corporation)", "Review · ASPE (Partnership)", "Review · ASPE (Trust)"]);
    expect(sub("Review", "United States")).toEqual(["Review · US GAAP (Corporation)", "Review · US GAAP (Partnership)", "Review · US GAAP (Trust)"]);
    expect(sub("Audit", "Canada")).toEqual(["Audit · ASPE (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)"]);
    expect(sub("Audit", "United States")).toEqual(["Audit · US GAAP (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)"]);
    expect(sub("Tax", "Canada")).toEqual(["T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)"]);
    expect(sub("Tax", "United States")).toEqual(["1120 (Corporation)", "1065 (Partnership)", "1041 (Trust)"]);
  });

  it("loses and repeats no template: the same leaves, in the same order, as the flat tree", () => {
    expect(idsOf(both())).toEqual(idsOf(globalTemplateNavTree));
    expect(labelsOf(both())).toEqual(labelsOf(globalTemplateNavTree));
  });

  it("opens Audit · US GAAP (Trust) as the US GAAP audit", () => {
    const usAudit = both().find(f => f.label === "Audit")!.children!.find(c => c.label === "United States")!;
    const trust = usAudit.children!.find(n => n.label === "Audit · US GAAP (Trust)")!;
    expect(trust.id).toBe("audit-us-trust");
    expect(allTemplateViews[trust.id]).toBe(allTemplateViews.audit6100);
  });

  it("hides a sub-folder with no leaves, and a type folder with none at all", () => {
    const tree: TreeItem[] = [
      { id: "nav-x", label: "Only US", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      { id: "nav-y", label: "Only CA", type: "folder", children: [{ id: "comp4200", label: "CA one", type: "file" }] },
      { id: "nav-z", label: "Nothing", type: "folder", children: [{ id: "no-such-template", label: "No meta", type: "file" }] },
    ];
    expect(filterNavTreeByCountries(tree, "Both")).toEqual([
      { id: "nav-x", label: "Only US", type: "folder", children: [
        { id: "nav-x-us", label: "United States", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      ] },
      { id: "nav-y", label: "Only CA", type: "folder", children: [
        { id: "nav-y-ca", label: "Canada", type: "folder", children: [{ id: "comp4200", label: "CA one", type: "file" }] },
      ] },
    ]);
  });

  it("only groups the folders that hold leaves: a folder of folders passes through, its leaf folders are grouped", () => {
    const tree: TreeItem[] = [
      { id: "nav-root", label: "Root", type: "folder", children: [
        { id: "nav-inner", label: "Inner", type: "folder", children: [
          { id: "corp-us-comp", label: "US one", type: "file" },
          { id: "comp4200", label: "CA one", type: "file" },
        ] },
      ] },
    ];
    const [root] = filterNavTreeByCountries(tree, "Both");
    expect(root.children!.map(c => c.id)).toEqual(["nav-inner"]);
    expect(root.children![0].children!.map(c => c.id)).toEqual(["nav-inner-ca", "nav-inner-us"]);
  });

  it("keeps a folder that sits next to the leaves of its parent", () => {
    const tree: TreeItem[] = [
      { id: "nav-mixed", label: "Mixed", type: "folder", children: [
        { id: "comp4200", label: "CA one", type: "file" },
        { id: "nav-sub", label: "Sub", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      ] },
    ];
    const [mixed] = filterNavTreeByCountries(tree, "Both");
    expect(mixed.children!.map(c => c.id)).toEqual(["nav-mixed-ca", "nav-sub"]);
  });
});

describe("defaultNavExpandedFolderIds", () => {
  it("opens the Compilation folder for a single country", () => {
    expect(defaultNavExpandedFolderIds("Canada")).toEqual(["nav-compilation"]);
    expect(defaultNavExpandedFolderIds("United States")).toEqual(["nav-compilation"]);
  });

  it("also opens Compilation's Canada and United States sub-folders when Template countries is Both", () => {
    expect(defaultNavExpandedFolderIds("Both")).toEqual(["nav-compilation", "nav-compilation-ca", "nav-compilation-us"]);
  });

  it("only names folders that exist in the tree the firm sees, so a default can never go stale", () => {
    (["Canada", "United States", "Both"] as const).forEach(countries => {
      const real = new Set(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, countries)));
      defaultNavExpandedFolderIds(countries).forEach(id => expect(real.has(id)).toBe(true));
    });
  });

  it("shows the first template (comp4200) without a click", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "Both");
    const open = new Set(defaultNavExpandedFolderIds("Both"));
    const compilation = tree.find(f => f.id === "nav-compilation")!;
    const canada = compilation.children!.find(c => c.label === "Canada")!;
    expect(open.has(compilation.id) && open.has(canada.id)).toBe(true);
    expect(canada.children!.map(n => n.id)).toContain("comp4200");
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
      "Audit · ASPE (Corporation)", "Audit · ASNPO (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · PCAOB (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
    ]);
    const canada = data.filterNavTreeByCountries(data.globalTemplateNavTree, "Canada").find(f => f.label === "Audit")!;
    expect(canada.children!.map(n => n.label)).toEqual(["Audit · ASPE (Corporation)", "Audit · ASNPO (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)"]);
    const us = data.filterNavTreeByCountries(data.globalTemplateNavTree, "United States").find(f => f.label === "Audit")!;
    expect(us.children!.map(n => n.label)).toEqual(["Audit · US GAAP (Corporation)", "Audit · PCAOB (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)"]);
  });

  it("go under the right country sub-folder when Template countries is Both", async () => {
    vi.resetModules();
    vi.doMock("@/lib/featureFlags", async () => ({
      ...(await vi.importActual<typeof import("@/lib/featureFlags")>("@/lib/featureFlags")),
      SHOW_NFP_PCAOB_TEMPLATES: true,
    }));
    const data = await import("./engagementTemplatesData");
    const audit = data.filterNavTreeByCountries(data.globalTemplateNavTree, "Both").find(f => f.label === "Audit")!;
    expect(audit.children!.map(c => [c.id, c.label])).toEqual([["nav-audit-ca", "Canada"], ["nav-audit-us", "United States"]]);
    expect(audit.children![0].children!.map(n => n.label)).toEqual(["Audit · ASPE (Corporation)", "Audit · ASNPO (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)"]);
    expect(audit.children![1].children!.map(n => n.label)).toEqual(["Audit · US GAAP (Corporation)", "Audit · PCAOB (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)"]);
  });
});
