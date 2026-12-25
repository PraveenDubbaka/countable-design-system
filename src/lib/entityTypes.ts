// Entity sub-types (Atin, Dec 4): ONE shared list for Canada and the US, an acronym for every type, shown outside (the type-of-entity field, the
// Clients list, Client Detail) with the full name on hover. "We should be able to change it" later (entity templates), so the lists live here, not in a page.
// Keep the acronyms consistent: none of them carries a country prefix ("CCPC" is an option of the Canadian corporation list, not a prefix on some others).
//
// Add Client / Edit Client (AddNewClientV2) pick from ENTITY_SUB_TYPES; Clients and Client Detail read a stored client through resolveEntityType().
// AddNewClientV3 and AddNewClient keep their own older lists on purpose.

export type EntitySubTypeOption = {
  /** What is stored: Client.subCorpType (AddNewClientV2); AddNewClientV3 saves its own choice as Client.subType. */
  value: string;
  /** Shown outside, in place of the full name. An option without one shows its label. */
  acronym?: string;
  /** The full name: the dropdown list, the hover and the aria-label. */
  label: string;
};

export type EntitySubTypeGroup = { label: string; hint: string; options: EntitySubTypeOption[] };

// Same three partnership types in both countries (the group hints differ).
const PARTNERSHIP_TYPES: EntitySubTypeOption[] = [
  { value: "gp", acronym: "GP", label: "General partnership" },
  { value: "lp", acronym: "LP", label: "Limited partnership" },
  { value: "llp", acronym: "LLP", label: "Limited liability partnership" },
];

/** Keyed `${country}-${entityType}`: country "ca" | "us", entity type "corporation" | "partnership" | "trust" | "sole-proprietor". */
export const ENTITY_SUB_TYPES: Record<string, EntitySubTypeGroup> = {
  // The five corporation types of T2 line 040
  "ca-corporation": {
    label: "Corporation Type",
    hint: "Determines applicable tax rules under the Income Tax Act.",
    options: [
      { value: "ccpc", acronym: "CCPC", label: "Canadian-controlled private corporation" },
      { value: "opc", acronym: "OPC", label: "Other private corporation" },
      { value: "pub", acronym: "PUB", label: "Public corporation" },
      { value: "cpub", acronym: "CPUB", label: "Corporation controlled by a public corporation" },
      { value: "oth", acronym: "OTH", label: "Other corporation" },
    ],
  },
  "us-corporation": {
    label: "Corporation Type",
    hint: "A C corporation is taxed as a separate entity; S corporation income passes through to shareholders.",
    // Atin, Dec 24: no dash ("C Corp", "S Corp"), C and S stay separate options; Benefit corporation out for now
    options: [
      { value: "c-corp", acronym: "C Corp", label: "C corporation" },
      { value: "s-corp", acronym: "S Corp", label: "S corporation" },
      { value: "llc", acronym: "LLC", label: "Limited liability corporation" }, // Atin, Dec 24: "Limited Liability Corporation"
    ],
  },
  "ca-partnership": {
    label: "Partnership Type",
    hint: "Determines liability exposure and T5013 filing requirements.",
    options: PARTNERSHIP_TYPES,
  },
  "us-partnership": {
    label: "Partnership Type",
    hint: "Determines liability exposure and filing requirements.",
    options: PARTNERSHIP_TYPES,
  },
  "ca-trust": {
    label: "Trust Type",
    hint: "Determines trust taxation rules and T3 filing obligations.",
    options: [
      { value: "gre", acronym: "GRE", label: "Graduated rate estate" },
      { value: "testamentary", acronym: "TT", label: "Testamentary trust" },
      { value: "alter-ego", acronym: "AET", label: "Alter ego trust" },
      { value: "spousal", acronym: "SPT", label: "Spousal trust" },
      { value: "joint-spousal", acronym: "JSPT", label: "Joint spousal trust" },
      { value: "family", acronym: "FDT", label: "Family / discretionary trust" },
    ],
  },
  "us-trust": {
    label: "Trust Type",
    hint: "Determines revocability, filing, and tax treatment.",
    options: [
      { value: "revocable", acronym: "RLT", label: "Revocable living trust" },
      { value: "irrevocable", acronym: "IRT", label: "Irrevocable trust" },
      { value: "testamentary", acronym: "TT", label: "Testamentary trust" },
      { value: "special-needs", acronym: "SNT", label: "Special needs trust" },
    ],
  },
  // Sole proprietor: unchanged; only the one option whose label already carried an acronym gets one
  "ca-sole-proprietor": {
    label: "Structure",
    hint: "Determines applicable deductions and T1 reporting schedule.",
    options: [
      { value: "individual", label: "Individual / Sole Proprietor" },
      { value: "professional", label: "Professional Practice" },
    ],
  },
  "us-sole-proprietor": {
    label: "Structure",
    hint: "Determines Schedule C filing and self-employment tax treatment.",
    options: [
      { value: "individual", label: "Individual / Sole Proprietor" },
      { value: "smllc", acronym: "SMLLC", label: "Single-Member LLC" },
    ],
  },
};

/** The sub-type group of a country and entity type ("ca", "corporation"), or null when that type has none. */
export const getSubTypeGroup = (country: string, entityType: string): EntitySubTypeGroup | null =>
  (entityType && ENTITY_SUB_TYPES[`${country}-${entityType}`]) || null;

/** One option of that group by its stored value, or null. */
export const findSubType = (country: string, entityType: string, value?: string | null): EntitySubTypeOption | null =>
  (value && getSubTypeGroup(country, entityType)?.options.find(o => o.value === value)) || null;

/** True when `value` is on the list of that country and entity type (what Add / Edit Client clears when the country or the entity type changes). */
export const isValidSubType = (country: string, entityType: string, value?: string | null): boolean =>
  findSubType(country, entityType, value) !== null;

const ENTITY_TYPE_LABELS: Record<string, string> = {
  corporation: "Corporation",
  partnership: "Partnership",
  trust: "Trust",
  "sole-proprietor": "Sole Proprietor",
};
const ENTITY_TYPE_KEYS = Object.keys(ENTITY_TYPE_LABELS);

/** A stored entity type as a form value: "corporation" (Add Client), "Corporation" and "Corporation (CCPC)" (built-in clients) all give "corporation"; "" when it is none of the four. */
export const entityTypeKeyFromStored = (stored?: string | null): string => {
  const t = (stored ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  return ENTITY_TYPE_KEYS.find(k => t === k) ?? ENTITY_TYPE_KEYS.find(k => t.startsWith(k)) ?? "";
};

/** The fields of a stored Client that say what kind of entity it is. */
export type StoredEntityFields = {
  entityType?: string | null;
  clientCountry?: string | null;
  /** Saved by AddNewClientV2 */
  subCorpType?: string | null;
  /** Saved by AddNewClientV3 */
  subType?: string | null;
};

export type ResolvedEntityType = {
  /** The entity type as a form value ("corporation" ...); "" when the stored text is none of the four types. */
  typeKey: string;
  /** The entity type in title case ("Corporation", "Sole Proprietor"). */
  typeLabel: string;
  /** The sub-type, or null when the client has none or the stored one is no longer on the list. */
  subType: EntitySubTypeOption | null;
};

const titleCase = (s: string) => (s === s.toLowerCase() ? s.replace(/(^|[\s-])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase()) : s);

/**
 * A stored client's entity type and sub-type as they are shown (Clients list, Client Detail) and as Edit Client fills its form. Old values are mapped on READ only; stored data is never rewritten:
 *  - "Corporation (CCPC)" (built-in clients): entity type "Corporation", sub-type CCPC.
 *  - sub-type "non-ccpc" or "professional-corp" (no longer on the list): no sub-type, the entity type alone.
 *  - sub-type "llc" on a US partnership (LLC used to sit there): a US corporation, sub-type LLC.
 * Anything else that is not on the list of its country and entity type has no sub-type; it is never shown under a wrong name.
 */
export function resolveEntityType(stored: StoredEntityFields): ResolvedEntityType {
  const country = stored.clientCountry === "us" ? "us" : "ca";
  const text = (stored.entityType ?? "").trim();
  const savedSubType = (stored.subCorpType || stored.subType || "").trim();
  let typeKey = entityTypeKeyFromStored(text);
  if (country === "us" && typeKey === "partnership" && savedSubType === "llc") typeKey = "corporation";
  let subType = findSubType(country, typeKey, savedSubType);
  if (!subType && !savedSubType) {
    // The sub-type of a built-in client is the acronym in brackets after the entity type
    const bracketed = /\(([^()]+)\)\s*$/.exec(text)?.[1].trim().toLowerCase();
    subType = (bracketed && getSubTypeGroup(country, typeKey)?.options.find(o => o.acronym?.toLowerCase() === bracketed)) || null;
  }
  return { typeKey, typeLabel: ENTITY_TYPE_LABELS[typeKey] ?? titleCase(text), subType };
}
