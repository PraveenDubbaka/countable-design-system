// What a checklist's Conclusion (sign-off) block shows on screen, kept per checklist so the PDF export prints exactly
// the same rows: role, the assigned or signing person, their title, and the sign-off date once signed.
// ChecklistSignOff publishes it whenever it renders; the export reads it.

export interface SignOffExportRow {
  role: string; // "Preparer", "1st Reviewer", …
  name: string; // signer, else the assigned team member, else "Unassigned"
  title: string; // their role/title, may be empty
  signedAt?: string; // formatted date when signed
}

export interface SignOffExport {
  title: string; // header HTML ("Conclusion" or the checklist's own)
  rows: SignOffExportRow[];
}

const store = new Map<string, SignOffExport>();

export function publishSignOff(checklistId: string, data: SignOffExport) {
  store.set(checklistId, data);
}

export function getSignOff(checklistId: string): SignOffExport | undefined {
  return store.get(checklistId);
}
