import { describe, it, expect } from "vitest";
import { ENTITY_SUB_TYPES, entityTypeKeyFromStored, findSubType, getSubTypeGroup, isValidSubType, resolveEntityType } from "./entityTypes";

const acronyms = (key: string) => ENTITY_SUB_TYPES[key].options.map(o => o.acronym);

describe("entity sub-type lists", () => {
  it("lists the five T2 corporation types for Canada", () => {
    expect(acronyms("ca-corporation")).toEqual(["CCPC", "OPC", "PUB", "CPUB", "OTH"]);
    expect(findSubType("ca", "corporation", "cpub")?.label).toBe("Corporation controlled by a public corporation");
  });

  it("puts LLC under the US corporation, not under the US partnership (Benefit removed, Dec 24)", () => {
    expect(acronyms("us-corporation")).toEqual(["C Corp", "S Corp", "LLC"]);
    expect(acronyms("us-partnership")).toEqual(["GP", "LP", "LLP"]);
    expect(isValidSubType("us", "partnership", "llc")).toBe(false);
  });

  it("lists the trust types of both countries", () => {
    expect(acronyms("ca-trust")).toEqual(["GRE", "TT", "AET", "SPT", "JSPT", "FDT"]);
    expect(acronyms("us-trust")).toEqual(["RLT", "IRT", "TT", "SNT"]);
  });

  it("keeps the group labels, and gives sole proprietor an acronym only where its label had one", () => {
    expect(getSubTypeGroup("ca", "corporation")?.label).toBe("Corporation Type");
    expect(getSubTypeGroup("us", "trust")?.label).toBe("Trust Type");
    expect(getSubTypeGroup("ca", "sole-proprietor")?.options.map(o => o.acronym)).toEqual([undefined, undefined]);
    expect(getSubTypeGroup("us", "sole-proprietor")?.options.map(o => o.acronym)).toEqual([undefined, "SMLLC"]);
  });

  it("has no acronym that repeats inside a group and none with a country prefix", () => {
    for (const [key, group] of Object.entries(ENTITY_SUB_TYPES)) {
      const list = group.options.map(o => o.acronym).filter(Boolean);
      expect(new Set(list).size, key).toBe(list.length);
      for (const a of list) expect(a, key).not.toMatch(/^(CA|US)[-\s]/i);
    }
  });

  it("knows no group for a missing entity type", () => {
    expect(getSubTypeGroup("ca", "")).toBeNull();
    expect(findSubType("ca", "corporation", "")).toBeNull();
    expect(isValidSubType("ca", "partnership", "ccpc")).toBe(false);
  });
});

describe("entityTypeKeyFromStored", () => {
  it("reads the form value, the built-in spellings and the bracketed one", () => {
    expect(entityTypeKeyFromStored("corporation")).toBe("corporation");
    expect(entityTypeKeyFromStored("Corporation")).toBe("corporation");
    expect(entityTypeKeyFromStored("Corporation (CCPC)")).toBe("corporation");
    expect(entityTypeKeyFromStored("Sole Proprietor")).toBe("sole-proprietor");
    expect(entityTypeKeyFromStored("Non-profit")).toBe("");
    expect(entityTypeKeyFromStored(undefined)).toBe("");
  });
});

describe("resolveEntityType", () => {
  it("reads a saved Add Client V2 client", () => {
    const r = resolveEntityType({ entityType: "corporation", clientCountry: "ca", subCorpType: "opc" });
    expect(r.typeLabel).toBe("Corporation");
    expect(r.subType).toMatchObject({ acronym: "OPC", label: "Other private corporation" });
  });

  it("reads the sub-type an Add Client V3 client saved as subType", () => {
    expect(resolveEntityType({ entityType: "trust", clientCountry: "us", subType: "revocable" }).subType?.acronym).toBe("RLT");
  });

  it('maps the built-in "Corporation (CCPC)" to Corporation + CCPC', () => {
    const r = resolveEntityType({ entityType: "Corporation (CCPC)", clientCountry: "ca" });
    expect(r.typeKey).toBe("corporation");
    expect(r.typeLabel).toBe("Corporation");
    expect(r.subType?.acronym).toBe("CCPC");
  });

  it("shows the entity type alone for a built-in client without a sub-type", () => {
    expect(resolveEntityType({ entityType: "Corporation", clientCountry: "ca" })).toMatchObject({ typeLabel: "Corporation", subType: null });
  });

  it('shows the entity type alone for the retired "non-ccpc" and "professional-corp"', () => {
    for (const subCorpType of ["non-ccpc", "professional-corp"]) {
      expect(resolveEntityType({ entityType: "corporation", clientCountry: "ca", subCorpType })).toMatchObject({ typeLabel: "Corporation", subType: null });
    }
  });

  it("does not let the bracketed text override a retired sub-type that was saved", () => {
    expect(resolveEntityType({ entityType: "Corporation (CCPC)", clientCountry: "ca", subCorpType: "non-ccpc" }).subType).toBeNull();
  });

  it('treats "llc" saved on a US partnership as a US corporation LLC', () => {
    const r = resolveEntityType({ entityType: "partnership", clientCountry: "us", subCorpType: "llc" });
    expect(r.typeKey).toBe("corporation");
    expect(r.typeLabel).toBe("Corporation");
    expect(r.subType?.acronym).toBe("LLC");
  });

  it("never shows a sub-type under a type or country it does not belong to", () => {
    expect(resolveEntityType({ entityType: "partnership", clientCountry: "ca", subCorpType: "llc" }).subType).toBeNull();
    expect(resolveEntityType({ entityType: "corporation", clientCountry: "us", subCorpType: "ccpc" }).subType).toBeNull();
    expect(resolveEntityType({ entityType: "Corporation (CCPC)", clientCountry: "us" }).subType).toBeNull();
  });

  it("does not crash on an unknown or empty entity type", () => {
    expect(resolveEntityType({})).toEqual({ typeKey: "", typeLabel: "", subType: null });
    expect(resolveEntityType({ entityType: "non-profit organization", clientCountry: "ca", subCorpType: "ccpc" })).toEqual({ typeKey: "", typeLabel: "Non-Profit Organization", subType: null });
    expect(resolveEntityType({ entityType: "Non-Profit", clientCountry: "ca" }).typeLabel).toBe("Non-Profit");
  });

  it("gives the title-case entity type of a sole proprietor and keeps an option without an acronym as its label", () => {
    const r = resolveEntityType({ entityType: "sole-proprietor", clientCountry: "ca", subType: "professional" });
    expect(r.typeLabel).toBe("Sole Proprietor");
    expect(r.subType).toEqual({ value: "professional", label: "Professional Practice" });
  });
});
