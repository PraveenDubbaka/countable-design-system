// Sample Global Templates for Notes to Financial Statements (prototype data). Used on the Templates page
// (Notes to Financial Statements › Global Templates) and in the Workbook's Notes to Financial Information › Add notes panel.
export interface NoteTemplate {
  id: string;
  name: string;
  body: string;
}

export const GLOBAL_NOTE_TEMPLATES: NoteTemplate[] = [
  { id: "gn-nature", name: "Nature of operations", body: "The Entity is incorporated under the laws of the Province and carries on business as described in these financial statements." },
  { id: "gn-basis", name: "Basis of accounting", body: "The financial information has been prepared on the historical cost basis, as described in the accompanying compilation engagement report." },
  { id: "gn-policies", name: "Significant accounting policies", body: "Revenue is recognized when services are rendered and collection is reasonably assured. Estimates are reviewed periodically." },
  { id: "gn-ppe", name: "Property, Plant & Equipment", body: "Property, plant and equipment are recorded at cost less accumulated amortization, using the rates and methods set out below." },
  { id: "gn-debt", name: "Long-term debt", body: "Long-term debt bears interest at the rates shown below and is repayable in monthly blended instalments." },
  { id: "gn-related", name: "Related party transactions", body: "Transactions with related parties are in the normal course of operations and are measured at the exchange amount." },
  { id: "gn-subsequent", name: "Subsequent events", body: "No significant events have occurred after the year end that require disclosure in these financial statements." },
];

// Firm ("My Templates") notes, prototype data.
export const MY_NOTE_TEMPLATES: NoteTemplate[] = [
  { id: "mn-basis", name: "Basis of accounting – Note 4", body: "The financial information is prepared using the basis of accounting agreed with management." },
  { id: "mn-ppe", name: "Property, Plant & Equipment", body: "Capital assets are amortized on a declining balance basis at the firm's standard rates." },
];
