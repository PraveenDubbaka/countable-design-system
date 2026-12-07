import { describe, it, expect, beforeEach } from "vitest";
import { defaultTemplateCountries, showsCountry, readTemplateCountries, TEMPLATE_COUNTRIES_OPTIONS } from "./templateCountries";

// Settings saves a firm's details under "firmDetails-<firmId>"; the active firm is the main one while multi-office is hidden.
const MAIN = "firm-ca-1";
const saveDetails = (firmId: string, details: object) => localStorage.setItem(`firmDetails-${firmId}`, JSON.stringify(details));
const saveProfiles = (profiles: { id: string; region: "ca" | "us" }[]) => localStorage.setItem("firmProfiles", JSON.stringify(profiles));

beforeEach(() => localStorage.clear());

describe("Template countries", () => {
  it("offers Canada, United States and Both", () => {
    expect(TEMPLATE_COUNTRIES_OPTIONS).toEqual(["Canada", "United States", "Both"]);
  });

  it("follows the firm's country until someone picks one", () => {
    expect(defaultTemplateCountries("Canada")).toBe("Canada");
    expect(defaultTemplateCountries("United States")).toBe("United States");
  });

  it("shows a country's templates when the setting is that country or Both", () => {
    expect(showsCountry("Canada", "Canada")).toBe(true);
    expect(showsCountry("Canada", "United States")).toBe(false);
    expect(showsCountry("United States", "United States")).toBe(true);
    expect(showsCountry("United States", "Canada")).toBe(false);
    expect(showsCountry("Both", "Canada")).toBe(true);
    expect(showsCountry("Both", "United States")).toBe(true);
  });
});

describe("readTemplateCountries", () => {
  it("is Canada for the default Canadian firm with nothing saved", () => {
    expect(readTemplateCountries()).toBe("Canada");
  });

  it("returns the choice saved with the firm's details, for each of the three values", () => {
    for (const choice of TEMPLATE_COUNTRIES_OPTIONS) {
      saveDetails(MAIN, { firmName: "Maple Grove Accounting PC", country: "Canada", templateCountries: choice });
      expect(readTemplateCountries()).toBe(choice);
    }
  });

  it("keeps the choice even when the firm's country says otherwise", () => {
    saveDetails(MAIN, { firmName: "Maple Grove Accounting PC", country: "United States", templateCountries: "Canada" });
    expect(readTemplateCountries()).toBe("Canada");
  });

  it("follows the saved Country while no choice was made", () => {
    saveDetails(MAIN, { firmName: "Maple Grove Accounting PC", country: "United States" });
    expect(readTemplateCountries()).toBe("United States");
    saveDetails(MAIN, { firmName: "Maple Grove Accounting PC", country: "Canada" });
    expect(readTemplateCountries()).toBe("Canada");
  });

  it("defaults a US firm with no saved details to United States, from the region it was registered in", () => {
    saveProfiles([{ id: MAIN, region: "ca" }, { id: "firm-us-1", region: "us" }]);
    expect(readTemplateCountries("firm-us-1")).toBe("United States");
    expect(readTemplateCountries(MAIN)).toBe("Canada");
  });

  it("keeps one value per firm", () => {
    saveProfiles([{ id: MAIN, region: "ca" }, { id: "firm-us-1", region: "us" }]);
    saveDetails("firm-us-1", { firmName: "Maple Grove Accounting PC", country: "United States", templateCountries: "Both" });
    expect(readTemplateCountries("firm-us-1")).toBe("Both");
    expect(readTemplateCountries(MAIN)).toBe("Canada");
  });

  it("ignores a value that is not one of the three, and unreadable storage", () => {
    saveDetails(MAIN, { firmName: "Maple Grove Accounting PC", country: "United States", templateCountries: "Mexico" });
    expect(readTemplateCountries()).toBe("United States");
    localStorage.setItem(`firmDetails-${MAIN}`, "{not json");
    expect(readTemplateCountries()).toBe("Canada");
  });
});
