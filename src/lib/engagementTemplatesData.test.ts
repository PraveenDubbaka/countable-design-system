import { describe, it, expect, vi, afterEach } from "vitest";
import {
  globalTemplateNavTree,
  filterNavTreeByCountries,
  defaultNavExpandedFolderIds,
  getNavLeafLabel,
  getTemplateFileNodes,
  templateTree,
  TEMPLATE_COUNTRY_BADGE,
  TEMPLATE_META,
  TEMPLATE_CONFIG,
  TAX_ENGAGEMENT_TYPE_LABELS,
  allTemplateViews,
  type TreeItem,
} from "./engagementTemplatesData";

const leaves = (items: TreeItem[]) => getTemplateFileNodes(items);
const folder = (label: string) => globalTemplateNavTree.find(f => f.label === label)!;
const labelsOf = (items: TreeItem[]) => leaves(items).map(n => n.label);
const idsOf = (items: TreeItem[]) => leaves(items).map(n => n.id);
const folderIdsOf = (items: TreeItem[]): string[] =>
  items.flatMap(item => (item.type === "folder" ? [item.id, ...folderIdsOf(item.children ?? [])] : []));
// The four types that have a Canada and a United States set of six; Bookkeeping comes after them and is Canada only
const TYPE_FOLDER_IDS = ["nav-compilation", "nav-review", "nav-audit", "nav-tax"];
const ALL_FOLDER_IDS = [...TYPE_FOLDER_IDS, "nav-bookkeeping"];
const pairedFolders = (tree: TreeItem[]) => tree.filter(f => TYPE_FOLDER_IDS.includes(f.id));
const BOOKKEEPING_IDS = ["bk-monthly", "bk-quarterly"];

describe("Global Templates nav tree", () => {
  it("has one folder per engagement type in Compilation, Review, Audit, Tax, Bookkeeping order, with the leaves directly inside", () => {
    expect(globalTemplateNavTree.map(f => f.id)).toEqual(ALL_FOLDER_IDS);
    expect(globalTemplateNavTree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax", "Bookkeeping"]);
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

  it("lists each of the four paired folders Canada first, then the United States, each group in Corporation, Partnership, Trust order", () => {
    pairedFolders(globalTemplateNavTree).forEach(f => {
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

describe("Bookkeeping folder (Siddharth's Monthly and Quarterly templates)", () => {
  it("is the last type folder, after Tax, with Monthly Bookkeeping then Quarterly Bookkeeping directly inside", () => {
    expect(globalTemplateNavTree.map(f => f.id).indexOf("nav-bookkeeping")).toBe(globalTemplateNavTree.map(f => f.id).indexOf("nav-tax") + 1);
    const bookkeeping = globalTemplateNavTree[globalTemplateNavTree.length - 1];
    expect(bookkeeping.id).toBe("nav-bookkeeping");
    expect(bookkeeping.label).toBe("Bookkeeping");
    expect(bookkeeping.type).toBe("folder");
    expect(bookkeeping.children).toEqual([
      { id: "bk-monthly", label: "Monthly Bookkeeping", type: "file" },
      { id: "bk-quarterly", label: "Quarterly Bookkeeping", type: "file" },
    ]);
  });

  it("carries a country (Canada) and no entity, framework or engagement type", () => {
    expect(TEMPLATE_META["bk-monthly"]).toEqual({ country: "Canada" });
    expect(TEMPLATE_META["bk-quarterly"]).toEqual({ country: "Canada" });
  });

  it("opens each as its own view, titled with its label, with no standards banner", () => {
    expect(allTemplateViews["bk-monthly"]).toBeDefined();
    expect(allTemplateViews["bk-quarterly"]).toBeDefined();
    expect(allTemplateViews["bk-monthly"].id).toBe("bk-monthly");
    expect(allTemplateViews["bk-quarterly"].id).toBe("bk-quarterly");
    expect(allTemplateViews["bk-monthly"].title).toBe("Monthly Bookkeeping");
    expect(allTemplateViews["bk-quarterly"].title).toBe("Quarterly Bookkeeping");
    expect(allTemplateViews["bk-monthly"].standardsBanner).toBeUndefined();
    expect(allTemplateViews["bk-quarterly"].standardsBanner).toBeUndefined();
    expect(allTemplateViews["bk-monthly"]).not.toBe(allTemplateViews["bk-quarterly"]);
  });

  it("is registered like the other nav-only leaves, as neither an audit nor a tax engagement, and stays out of the Create Engagement picker", () => {
    BOOKKEEPING_IDS.forEach(id => {
      expect(TEMPLATE_CONFIG[id]).toBeDefined();
      expect(["audit-ca", "audit-us"]).not.toContain(TEMPLATE_CONFIG[id].sidebarType);
      expect(TAX_ENGAGEMENT_TYPE_LABELS.has(TEMPLATE_CONFIG[id].engagementTypeLabel)).toBe(false);
    });
    const pickerIds = getTemplateFileNodes(templateTree).map(n => n.id);
    BOOKKEEPING_IDS.forEach(id => expect(pickerIds).not.toContain(id));
    expect(templateTree.map(f => f.id)).toEqual(["corporation", "partnership", "trust"]);
  });

  it("adds a note to no other template's rows", () => {
    Object.entries(allTemplateViews)
      .filter(([id]) => !BOOKKEEPING_IDS.includes(id))
      .forEach(([, view]) => view.sections.forEach(s => s.rows.forEach(r => expect(r.note).toBeUndefined())));
  });
});

// Category: C = checklist, L = letter, F = folder, M = module. A folder or module row has no template to pick, so its mapped
// template reads "No Selection required". A note, when there is one, shows after the section name.
const NONE = "No Selection required";
const C = (section: string, mappedTemplate: string) => ({ section, category: "checklist", mappedTemplate });
const L = (section: string, mappedTemplate: string) => ({ section, category: "letter", mappedTemplate });
const F = (section: string, note?: string) => ({ section, category: "folder", mappedTemplate: NONE, ...(note ? { note } : {}) });
const M = (section: string) => ({ section, category: "module", mappedTemplate: NONE });

// The same three sections in both views
const SALES_AND_RECEIVABLES = { name: "Sales & Receivables", rows: [F("Sales & Revenue Reconciliation"), F("Accounts Receivable Aging"), F("Collections & Bad Debts")] };
const PURCHASES_AND_PAYABLES = { name: "Purchases & Payables", rows: [F("Supplier Bills & Expenses"), F("Accounts Payable Aging"), F("Accruals & Unpaid Expenses")] };
const OTHER_BALANCE_SHEET_ACCOUNTS = {
  name: "Other Balance Sheet Accounts",
  rows: [
    F("Prepayments & Deposits"), F("Fixed Assets & Depreciation"), F("Loans & Interest"), F("Shareholder & Intercompany"),
    F("Inventory & Cost of Sales"), F("Deferred Revenue"), F("Foreign Currency"),
  ],
};
const COMPLETION_AND_SIGNOFFS = { name: "Completion & Signoffs", rows: [M("Signoffs"), M("Final Review")] };

const MONTHLY_SECTIONS = [
  { name: "Client Onboarding", rows: [
    C("Client acceptance and continuance", "Client Acceptance & Continuance Monthly Bookkeeping"),
    L("Engagement Letter", "Engagement Letter Monthly Bookkeeping"),
  ] },
  { name: "Information Gathering & Requests", rows: [
    F("Intake Questionnaire"), F("Monthly Documents Request List"), F("Monthly Documents Received"), F("Client Correspondence"),
  ] },
  { name: "Month-end Close", rows: [
    C("Month-end Close Checklist", "Month-end Close Checklist"),
    F("Adjusting Entries"), F("Opening & Closing Balances"), F("Trial Balance", "Exported"),
  ] },
  { name: "Cash & Banking", rows: [F("Bank Reconciliations"), F("Credit Card Reconciliations"), F("Payment Processors & Clearing")] },
  { name: "Payroll & Sales Tax", rows: [
    F("Payroll Reconciliation"), F("Payroll Remittances"), F("GST/HST/PST/QST Reconciliations"), F("Monthly Returns & Remittances"), F("Filing Confirmations"),
  ] },
  SALES_AND_RECEIVABLES,
  PURCHASES_AND_PAYABLES,
  OTHER_BALANCE_SHEET_ACCOUNTS,
  { name: "Reporting", rows: [
    F("Management Financial Statements", "Exported"), F("Variance Analysis & Commentary"),
    L("Monthly Bookkeeping Summary", "Monthly Bookkeeping Summary Letter"), F("Project or Department Reporting"),
  ] },
  { name: "Review + Final Deliverables", rows: [
    C("Monthly Completion/Review Checklist", "Monthly Completion/Review Checklist"),
    F("Review Notes, Responses & Outstanding Matters"), F("Client Final Package for Delivery"), F("Filing Confirmations"),
  ] },
  COMPLETION_AND_SIGNOFFS,
];

const QUARTERLY_SECTIONS = [
  { name: "Client Onboarding", rows: [
    C("Client acceptance and continuance", "Client Acceptance & Continuance Quarterly Bookkeeping"),
    L("Engagement Letter", "Engagement Letter Quarterly Bookkeeping"),
  ] },
  { name: "Information Gathering & Requests", rows: [
    F("Intake Questionnaire"), F("Quarterly Documents Request List"), F("Quarterly Documents Received"), F("Client Correspondence"),
  ] },
  { name: "Quarter-end Close", rows: [
    C("Quarter-end Close Checklist", "Quarter-end Close Checklist"),
    F("Adjusting Entries"), F("Opening & Closing Balances"), F("Trial Balance", "Exported"),
  ] },
  { name: "Cash & Banking", rows: [
    F("Bank Reconciliations", "Month 1, Month 2, Month 3"), F("Credit Card Reconciliations", "Month 1, Month 2, Month 3"), F("Payment Processors & Clearing"),
  ] },
  { name: "Payroll & Sales Tax", rows: [
    F("Payroll Reconciliation"), F("Payroll Remittances", "Month 1, Month 2, Month 3"), F("GST/HST/PST/QST Reconciliations"),
    F("Quarterly Returns & Remittances"), F("Filing Confirmations"),
  ] },
  SALES_AND_RECEIVABLES,
  PURCHASES_AND_PAYABLES,
  OTHER_BALANCE_SHEET_ACCOUNTS,
  { name: "Reporting", rows: [
    F("Management Financial Statements", "Exported"), F("Variance Analysis & Commentary"),
    L("Quarterly Bookkeeping Summary", "Quarterly Bookkeeping Summary Letter"),
  ] },
  { name: "Review + Final Deliverables", rows: [
    C("Quarterly Completion/Review Checklist", "Quarterly Completion/Review Checklist"),
    F("Review Notes, Responses & Outstanding Matters"), F("Client Final Package for Delivery"), F("Filing Confirmations"),
  ] },
  COMPLETION_AND_SIGNOFFS,
];

describe("Bookkeeping template views: Monthly and Quarterly", () => {
  it("Monthly has exactly the sections and rows of Siddharth's screen", () => {
    expect(allTemplateViews["bk-monthly"]).toBeDefined();
    expect(allTemplateViews["bk-monthly"].sections).toEqual(MONTHLY_SECTIONS);
  });

  it("Quarterly has exactly the sections and rows of Siddharth's screen", () => {
    expect(allTemplateViews["bk-quarterly"]).toBeDefined();
    expect(allTemplateViews["bk-quarterly"].sections).toEqual(QUARTERLY_SECTIONS);
  });

  it("Monthly has these 11 sections, with these row counts", () => {
    expect(allTemplateViews["bk-monthly"]).toBeDefined();
    expect(allTemplateViews["bk-monthly"].sections.map(s => [s.name, s.rows.length])).toEqual([
      ["Client Onboarding", 2], ["Information Gathering & Requests", 4], ["Month-end Close", 4], ["Cash & Banking", 3],
      ["Payroll & Sales Tax", 5], ["Sales & Receivables", 3], ["Purchases & Payables", 3], ["Other Balance Sheet Accounts", 7],
      ["Reporting", 4], ["Review + Final Deliverables", 4], ["Completion & Signoffs", 2],
    ]);
  });

  it("Quarterly has the same 11 sections but for the Quarter-end Close name, and one row fewer under Reporting", () => {
    expect(allTemplateViews["bk-quarterly"]).toBeDefined();
    expect(allTemplateViews["bk-quarterly"].sections.map(s => [s.name, s.rows.length])).toEqual([
      ["Client Onboarding", 2], ["Information Gathering & Requests", 4], ["Quarter-end Close", 4], ["Cash & Banking", 3],
      ["Payroll & Sales Tax", 5], ["Sales & Receivables", 3], ["Purchases & Payables", 3], ["Other Balance Sheet Accounts", 7],
      ["Reporting", 3], ["Review + Final Deliverables", 4], ["Completion & Signoffs", 2],
    ]);
  });

  // The task text says 39 and 38 rows, but the sections it lists add up to 41 and 40: the two Completion & Signoffs rows
  // (Signoffs, Final Review) are the difference. The listed rows are what this checks.
  it("Monthly has 41 rows and Quarterly 40, counting Completion & Signoffs", () => {
    const total = (id: string) => allTemplateViews[id].sections.reduce((sum, s) => sum + s.rows.length, 0);
    expect(allTemplateViews["bk-monthly"]).toBeDefined();
    expect(total("bk-monthly")).toBe(41);
    expect(total("bk-quarterly")).toBe(40);
  });

  it("notes only the rows that carry one: Exported on Monthly, and Month 1, Month 2, Month 3 as well on Quarterly", () => {
    const noted = (id: string) =>
      (allTemplateViews[id]?.sections ?? []).flatMap(s => s.rows.filter(r => r.note !== undefined).map(r => [r.section, r.note]));
    expect(noted("bk-monthly")).toEqual([["Trial Balance", "Exported"], ["Management Financial Statements", "Exported"]]);
    expect(noted("bk-quarterly")).toEqual([
      ["Trial Balance", "Exported"],
      ["Bank Reconciliations", "Month 1, Month 2, Month 3"],
      ["Credit Card Reconciliations", "Month 1, Month 2, Month 3"],
      ["Payroll Remittances", "Month 1, Month 2, Month 3"],
      ["Management Financial Statements", "Exported"],
    ]);
  });
});

describe("filterNavTreeByCountries", () => {
  it("Canada keeps only the Canada leaves, directly inside each type folder (no country folder), and shows Bookkeeping", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "Canada");
    expect(tree.map(f => f.id)).toEqual(ALL_FOLDER_IDS);
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax", "Bookkeeping"]);
    tree.forEach(f => expect((f.children ?? []).every(child => child.type === "file")).toBe(true));
    expect(labelsOf(tree)).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Review · ASPE (Corporation)", "Review · ASPE (Partnership)", "Review · ASPE (Trust)",
      "Audit · ASPE (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
      "Monthly Bookkeeping", "Quarterly Bookkeeping",
    ]);
    expect(idsOf(tree).every(id => TEMPLATE_META[id].country === "Canada")).toBe(true);
  });

  it("United States keeps only the US leaves, directly inside each type folder (no country folder), and hides Bookkeeping", () => {
    const tree = filterNavTreeByCountries(globalTemplateNavTree, "United States");
    expect(tree.map(f => f.id)).toEqual(TYPE_FOLDER_IDS);
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax"]);
    tree.forEach(f => expect((f.children ?? []).every(child => child.type === "file")).toBe(true));
    expect(labelsOf(tree)).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Review · US GAAP (Corporation)", "Review · US GAAP (Partnership)", "Review · US GAAP (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
      "1120 (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
    expect(idsOf(tree).every(id => TEMPLATE_META[id].country === "United States")).toBe(true);
    expect(idsOf(tree)).not.toContain("bk-monthly");
    expect(idsOf(tree)).not.toContain("bk-quarterly");
  });

  it("no setting adds a folder: a tree's folder ids are always some of the source tree's", () => {
    expect(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, "Canada"))).toEqual(ALL_FOLDER_IDS);
    expect(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, "United States"))).toEqual(TYPE_FOLDER_IDS);
    expect(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, "Both"))).toEqual(ALL_FOLDER_IDS);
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

  it("keeps the five type folders in order, each holding its leaves directly and nothing else (no country sub-folders)", () => {
    const tree = both();
    expect(tree.map(f => f.id)).toEqual(ALL_FOLDER_IDS);
    expect(tree.map(f => f.label)).toEqual(["Compilation", "Review", "Audit", "Tax", "Bookkeeping"]);
    tree.forEach(f => expect((f.children ?? []).every(child => child.type === "file")).toBe(true));
    expect(folderIdsOf(tree)).toEqual(ALL_FOLDER_IDS);
  });

  it("lists each paired folder's Canada leaves first, then the United States, each group in Corporation, Partnership, Trust order", () => {
    const paired = pairedFolders(both());
    expect(paired).toHaveLength(4);
    paired.forEach(f => {
      expect(f.children!.every(n => n.type === "file")).toBe(true);
      const meta = f.children!.map(n => TEMPLATE_META[n.id]);
      expect(meta.map(m => m.country)).toEqual(["Canada", "Canada", "Canada", "United States", "United States", "United States"]);
      expect(meta.map(m => m.entity)).toEqual(["Corporation", "Partnership", "Trust", "Corporation", "Partnership", "Trust"]);
    });
  });

  it("keeps the leaf labels, 'Type · Framework (Entity)', in each folder", () => {
    const children = (type: string) => both().find(f => f.label === type)!.children!.map(n => n.label);
    expect(children("Compilation")).toEqual([
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
      "Compilation (Corporation)", "Compilation (Partnership)", "Compilation (Trust)",
    ]);
    expect(children("Review")).toEqual([
      "Review · ASPE (Corporation)", "Review · ASPE (Partnership)", "Review · ASPE (Trust)",
      "Review · US GAAP (Corporation)", "Review · US GAAP (Partnership)", "Review · US GAAP (Trust)",
    ]);
    expect(children("Audit")).toEqual([
      "Audit · ASPE (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
    ]);
    expect(children("Tax")).toEqual([
      "T2 (Corporation)", "T5013 (Partnership)", "T3 (Trust)",
      "1120 (Corporation)", "1065 (Partnership)", "1041 (Trust)",
    ]);
    expect(children("Bookkeeping")).toEqual(["Monthly Bookkeeping", "Quarterly Bookkeeping"]);
  });

  it("loses and repeats no template: the same leaves, in the same order, as the flat tree", () => {
    expect(idsOf(both())).toEqual(idsOf(globalTemplateNavTree));
    expect(labelsOf(both())).toEqual(labelsOf(globalTemplateNavTree));
  });

  it("opens Audit · US GAAP (Trust) as the US GAAP audit, straight from the Audit folder", () => {
    const audit = both().find(f => f.label === "Audit")!;
    const trust = audit.children!.find(n => n.label === "Audit · US GAAP (Trust)")!;
    expect(trust).toBeDefined();
    expect(trust.id).toBe("audit-us-trust");
    expect(allTemplateViews[trust.id]).toBe(allTemplateViews.audit6100);
  });

  it("hides a type folder with no visible leaves, and keeps the others as they are", () => {
    const tree: TreeItem[] = [
      { id: "nav-x", label: "Only US", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      { id: "nav-y", label: "Only CA", type: "folder", children: [{ id: "comp4200", label: "CA one", type: "file" }] },
      { id: "nav-z", label: "Nothing", type: "folder", children: [{ id: "no-such-template", label: "No meta", type: "file" }] },
    ];
    expect(filterNavTreeByCountries(tree, "Both")).toEqual([
      { id: "nav-x", label: "Only US", type: "folder", children: [{ id: "corp-us-comp", label: "US one", type: "file" }] },
      { id: "nav-y", label: "Only CA", type: "folder", children: [{ id: "comp4200", label: "CA one", type: "file" }] },
    ]);
  });

  it("leaves a folder of folders and a folder beside its parent's leaves where they are", () => {
    const tree: TreeItem[] = [
      { id: "nav-root", label: "Root", type: "folder", children: [
        { id: "comp4200", label: "CA one", type: "file" },
        { id: "nav-inner", label: "Inner", type: "folder", children: [
          { id: "corp-us-comp", label: "US one", type: "file" },
          { id: "comp4200", label: "CA two", type: "file" },
        ] },
      ] },
    ];
    const [root] = filterNavTreeByCountries(tree, "Both");
    expect(root.children!.map(c => c.id)).toEqual(["comp4200", "nav-inner"]);
    expect(root.children![1].children!.map(c => c.id)).toEqual(["corp-us-comp", "comp4200"]);
  });
});

describe("defaultNavExpandedFolderIds", () => {
  it("opens the Compilation folder only", () => {
    expect(defaultNavExpandedFolderIds()).toEqual(["nav-compilation"]);
  });

  it("only names folders that exist in the tree the firm sees, so a default can never go stale", () => {
    (["Canada", "United States", "Both"] as const).forEach(countries => {
      const real = new Set(folderIdsOf(filterNavTreeByCountries(globalTemplateNavTree, countries)));
      defaultNavExpandedFolderIds().forEach(id => expect(real.has(id)).toBe(true));
    });
  });

  it("shows the first template (comp4200) without a click, directly inside Compilation", () => {
    (["Canada", "Both"] as const).forEach(countries => {
      const compilation = filterNavTreeByCountries(globalTemplateNavTree, countries).find(f => f.id === "nav-compilation")!;
      expect(new Set(defaultNavExpandedFolderIds()).has(compilation.id)).toBe(true);
      expect(compilation.children!.map(n => n.id)).toContain("comp4200");
    });
  });
});

describe("getNavLeafLabel (the name the content header shows for the selected template)", () => {
  it("returns a Compilation leaf's own label, not the view's bare 'Compilation' title", () => {
    expect(getNavLeafLabel("comp4200")).toBe("Compilation (Corporation)");
    expect(getNavLeafLabel("corp-us-comp")).toBe("Compilation (Corporation)");
    expect(allTemplateViews.comp4200.title).toBe("Compilation");
  });

  it("names an Audit Partnership or Trust leaf by its own label, although it shares the Corporation audit's view", () => {
    expect(getNavLeafLabel("audit-ca-partnership")).toBe("Audit · ASPE (Partnership)");
    expect(getNavLeafLabel("audit-us-trust")).toBe("Audit · US GAAP (Trust)");
    // one view serves all three entities of a country, so its title cannot be the leaf's name
    expect(allTemplateViews["audit-us-trust"]).toBe(allTemplateViews.audit6100);
    expect(allTemplateViews["audit-us-trust"].title).not.toBe(getNavLeafLabel("audit-us-trust"));
  });

  it("names a Bookkeeping leaf", () => {
    expect(getNavLeafLabel("bk-monthly")).toBe("Monthly Bookkeeping");
    expect(getNavLeafLabel("bk-quarterly")).toBe("Quarterly Bookkeeping");
  });

  it("agrees with every leaf of the nav tree, whatever the firm's Template countries setting shows", () => {
    const all = leaves(globalTemplateNavTree);
    expect(all.length).toBeGreaterThan(0);
    all.forEach(n => expect(getNavLeafLabel(n.id)).toBe(n.label));
  });

  it("has no label for a folder, an unknown id or an empty id, so the caller falls back to the view's title", () => {
    expect(getNavLeafLabel("nav-compilation")).toBeUndefined();
    expect(getNavLeafLabel("nav-bookkeeping")).toBeUndefined();
    expect(getNavLeafLabel("no-such-template")).toBeUndefined();
    expect(getNavLeafLabel("")).toBeUndefined();
  });
});

describe("TEMPLATE_COUNTRY_BADGE", () => {
  it("abbreviates the two countries as the nav and the content header show them", () => {
    expect(TEMPLATE_COUNTRY_BADGE).toEqual({ Canada: "CA", "United States": "US" });
  });

  it("has a badge for the country of every template that has a meta entry", () => {
    expect(TEMPLATE_COUNTRY_BADGE).toBeDefined();
    Object.entries(TEMPLATE_META).forEach(([id, meta]) => {
      expect(TEMPLATE_COUNTRY_BADGE[meta.country], id).toBeTruthy();
    });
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

  it("have no nav label while the flag is off, so their page keeps the view's title", () => {
    expect(getNavLeafLabel("audit5101")).toBeUndefined();
    expect(getNavLeafLabel("audit6200")).toBeUndefined();
  });

  it("are named by getNavLeafLabel when the flag is on", async () => {
    vi.resetModules();
    vi.doMock("@/lib/featureFlags", async () => ({
      ...(await vi.importActual<typeof import("@/lib/featureFlags")>("@/lib/featureFlags")),
      SHOW_NFP_PCAOB_TEMPLATES: true,
    }));
    const data = await import("./engagementTemplatesData");
    expect(data.getNavLeafLabel("audit5101")).toBe("Audit · ASNPO (Corporation)");
    expect(data.getNavLeafLabel("audit6200")).toBe("Audit · PCAOB (Corporation)");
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

  it("stay directly in the Audit folder, Canada first and then the United States, when Template countries is Both", async () => {
    vi.resetModules();
    vi.doMock("@/lib/featureFlags", async () => ({
      ...(await vi.importActual<typeof import("@/lib/featureFlags")>("@/lib/featureFlags")),
      SHOW_NFP_PCAOB_TEMPLATES: true,
    }));
    const data = await import("./engagementTemplatesData");
    const audit = data.filterNavTreeByCountries(data.globalTemplateNavTree, "Both").find(f => f.label === "Audit")!;
    expect(audit.children!.every(n => n.type === "file")).toBe(true);
    expect(audit.children!.map(n => n.label)).toEqual([
      "Audit · ASPE (Corporation)", "Audit · ASNPO (Corporation)", "Audit · ASPE (Partnership)", "Audit · ASPE (Trust)",
      "Audit · US GAAP (Corporation)", "Audit · PCAOB (Corporation)", "Audit · US GAAP (Partnership)", "Audit · US GAAP (Trust)",
    ]);
  });
});
