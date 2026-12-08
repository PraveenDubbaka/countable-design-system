import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, type MutableRefObject } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LetterView } from "./LetterView";
import { letterFieldChipHtml } from "@/lib/letterNameElements";
import type { Checklist } from "@/types/checklist";

// React's act() only works with this flag set (Testing Library normally sets it).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Radix pieces rendered by the letter (tooltips, the closed dialog) measure themselves with a ResizeObserver, which jsdom does not have.
beforeAll(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

// Shipping Line Inc. is the seeded client SL001: operating name "Shipping Line", "Name on deliverables" = both. Nobody Stored Ltd. has no record at all.
const SHIPPING_LINE = "Shipping Line Inc.";
const SHIPPING_LINE_BOTH = "Shipping Line Inc., operating as Shipping Line";
const NO_OPERATING = "Nobody Stored Ltd.";

const CLIENT = letterFieldChipHtml("Client Name");
const BOTH = letterFieldChipHtml("Client + Operating Name");
const OPERATING = letterFieldChipHtml("Operating Name");
// The three kinds of chip an old letter or report holds for the single "Entity Name" element (the Elements panel's, the letter template's, and the report
// templates' chip() placeholder, which is a plain span with no contenteditable).
const OLD_PANEL_CHIP =
  '<span contenteditable="false" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5">Entity Name</span>';
const OLD_TEMPLATE_CHIP = '<span class="template-field" contenteditable="false">Entity Name</span>';
const OLD_REPORT_CHIP =
  '<span class="inline-flex items-center px-2.5 py-0.5 rounded-md border border-primary/40 text-primary bg-primary/5 text-xs font-medium mx-0.5">Entity Name</span>';
const OLD_CHIPS = [OLD_PANEL_CHIP, OLD_TEMPLATE_CHIP, OLD_REPORT_CHIP];
// The stacked form of the engagement's choice Both, which EngagementDetail passes as entityLines (Legal / Operating are one line, the same as clientName).
const BOTH_LINES = { line1: SHIPPING_LINE, line2: "Operating as Shipping Line" };

// Shaped like the demo engagement letter: an address block, a body sentence with the plain-text name, a signature line, then the elements inside a sentence.
const LETTER_HTML =
  `<p>Mr. Robert Morrison<br/>Chief Executive Officer<br/>${BOTH}<br/>123 Harbour Drive</p>` +
  `<p>We will audit the financial statements of Shipping Line Inc., which comprise the balance sheet.</p>` +
  `<p>Robert Morrison — Chief Executive Officer — ${CLIENT}</p>` +
  `<p>Legal ${CLIENT}; operating ${OPERATING}; both ${BOTH}&nbsp;end.</p>`;

function letter(html: string, extra: Partial<Checklist> = {}): Checklist {
  return {
    id: "letter-1",
    title: "Engagement Letter",
    sections: [{ id: "s1", title: "Letter", questions: [{ id: "q1", text: html, answerType: "none", required: false }] }],
    ...extra,
  } as unknown as Checklist;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

interface MountProps {
  clientName?: string;
  legalName?: string;
  entityLines?: { line1: string; line2?: string };
  isEditing?: boolean;
  variant?: "letter" | "report";
  onUpdate?: (updated: Checklist) => void;
  saveRef?: MutableRefObject<(() => void) | null>;
  /** The stored letter is already marked as edited (a kept copy). */
  letterEdited?: boolean;
}

function mount(html: string, { onUpdate = () => {}, letterEdited, ...props }: MountProps = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<LetterView checklist={letter(html, letterEdited ? { letterEdited } : {})} onUpdate={onUpdate} {...props} />));
  mounted.push({ root, container });
  return container;
}

afterEach(() => {
  while (mounted.length) {
    const { root, container } = mounted.pop()!;
    act(() => root.unmount());
    container.remove();
  }
});

// The letter's own HTML: the rendered div (view) or the editable div (edit), without the letterhead, signature block or stamp.
const letterBody = (c: HTMLElement) => c.querySelector<HTMLElement>(".letter-body > div")!;
const paragraphs = (c: HTMLElement) => Array.from(letterBody(c).querySelectorAll("p")).map(p => p.innerHTML);
const count = (haystack: string, needle: string) => haystack.split(needle).length - 1;

describe("LetterView, viewing a letter with the client name elements", () => {
  it("shows the real names: two lines in the address block, the name in the signature line and the three forms in a sentence", () => {
    const c = mount(LETTER_HTML, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    expect(paragraphs(c)).toEqual([
      "Mr. Robert Morrison<br>Chief Executive Officer<br>Shipping Line Inc.<br>Operating as Shipping Line<br>123 Harbour Drive",
      // The plain-text name follows the engagement's choice, as it did before the elements existed.
      "We will audit the financial statements of Shipping Line Inc., operating as Shipping Line, which comprise the balance sheet.",
      "Robert Morrison — Chief Executive Officer — Shipping Line Inc.",
      "Legal Shipping Line Inc.; operating Shipping Line; both Shipping Line Inc., operating as Shipping Line&nbsp;end.",
    ]);
    expect(letterBody(c).querySelector("[data-field]")).toBeNull();
  });

  it("never writes 'operating as' twice for one name", () => {
    const c = mount(LETTER_HTML, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    const html = letterBody(c).innerHTML;
    // Once for the address block, once for the plain-text body sentence, once for the element inside the last sentence.
    expect(count(html, "perating as")).toBe(3);
    expect(html).not.toContain("operating as Shipping Line, operating as");
    expect(html).not.toContain("Operating as Shipping Line, operating as");
    expect(html).not.toContain("operating as Shipping Line<br>Operating as");
  });

  it("does not follow the engagement's Name on deliverables choice: the element picked decides", () => {
    // Choice = legal name only: the plain-text name is the legal name, and the Client + Operating Name element still shows both.
    const c = mount(LETTER_HTML, { clientName: SHIPPING_LINE, legalName: SHIPPING_LINE });
    expect(paragraphs(c)[0]).toBe("Mr. Robert Morrison<br>Chief Executive Officer<br>Shipping Line Inc.<br>Operating as Shipping Line<br>123 Harbour Drive");
    expect(paragraphs(c)[1]).toBe("We will audit the financial statements of Shipping Line Inc., which comprise the balance sheet.");
    expect(paragraphs(c)[3]).toBe("Legal Shipping Line Inc.; operating Shipping Line; both Shipping Line Inc., operating as Shipping Line&nbsp;end.");
    // Choice = operating name only: the plain-text name is the operating name, the elements still show what was picked.
    const c2 = mount(LETTER_HTML, { clientName: "Shipping Line", legalName: SHIPPING_LINE });
    expect(paragraphs(c2)[1]).toBe("We will audit the financial statements of Shipping Line, which comprise the balance sheet.");
    expect(paragraphs(c2)[2]).toBe("Robert Morrison — Chief Executive Officer — Shipping Line Inc.");
  });

  it("shows the legal name for all three elements, on one line, when the client has no operating name", () => {
    const c = mount(LETTER_HTML, { clientName: NO_OPERATING, legalName: NO_OPERATING });
    expect(paragraphs(c)[0]).toBe("Mr. Robert Morrison<br>Chief Executive Officer<br>Nobody Stored Ltd.<br>123 Harbour Drive");
    expect(paragraphs(c)[2]).toBe("Robert Morrison — Chief Executive Officer — Nobody Stored Ltd.");
    expect(paragraphs(c)[3]).toBe("Legal Nobody Stored Ltd.; operating Nobody Stored Ltd.; both Nobody Stored Ltd.&nbsp;end.");
    expect(letterBody(c).innerHTML).not.toContain("perating as");
  });

  it("shows an old 'Entity Name' chip as the engagement's Name on deliverables choice, inside a sentence", () => {
    for (const chip of OLD_CHIPS) {
      const html = `<p>On behalf of ${chip}.</p>`;
      const both = mount(html, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, entityLines: BOTH_LINES });
      expect(paragraphs(both)).toEqual(["On behalf of Shipping Line Inc., operating as Shipping Line."]);
      const legal = mount(html, { clientName: SHIPPING_LINE, legalName: SHIPPING_LINE, entityLines: { line1: SHIPPING_LINE } });
      expect(paragraphs(legal)).toEqual(["On behalf of Shipping Line Inc.."]);
      const operating = mount(html, { clientName: "Shipping Line", legalName: SHIPPING_LINE, entityLines: { line1: "Shipping Line" } });
      expect(paragraphs(operating)).toEqual(["On behalf of Shipping Line."]);
    }
  });

  it("stacks an old 'Entity Name' chip that is alone on its line when the choice is Both, and keeps one line for Legal and Operating", () => {
    for (const chip of OLD_CHIPS) {
      const html = `<p>Mr. Robert Morrison<br/>${chip}<br/>123 Harbour Drive</p>`;
      const both = mount(html, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, entityLines: BOTH_LINES });
      expect(paragraphs(both)).toEqual(["Mr. Robert Morrison<br>Shipping Line Inc.<br>Operating as Shipping Line<br>123 Harbour Drive"]);
      const legal = mount(html, { clientName: SHIPPING_LINE, legalName: SHIPPING_LINE, entityLines: { line1: SHIPPING_LINE } });
      expect(paragraphs(legal)).toEqual(["Mr. Robert Morrison<br>Shipping Line Inc.<br>123 Harbour Drive"]);
      const operating = mount(html, { clientName: "Shipping Line", legalName: SHIPPING_LINE, entityLines: { line1: "Shipping Line" } });
      expect(paragraphs(operating)).toEqual(["Mr. Robert Morrison<br>Shipping Line<br>123 Harbour Drive"]);
    }
  });

  it("never writes 'operating as' twice for an old chip beside the plain-text name", () => {
    const c = mount(`<p>We audit Shipping Line Inc. for ${OLD_PANEL_CHIP}.</p>`, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, entityLines: BOTH_LINES });
    expect(paragraphs(c)).toEqual(["We audit Shipping Line Inc., operating as Shipping Line for Shipping Line Inc., operating as Shipping Line."]);
    expect(count(letterBody(c).innerHTML, "perating as")).toBe(2);
    expect(letterBody(c).innerHTML).not.toContain("operating as Shipping Line, operating as");
  });

  it("keeps the three elements' fixed meaning beside an old chip, whatever the choice is", () => {
    const c = mount(`<p>${OPERATING} | ${OLD_REPORT_CHIP} | ${BOTH} | ${CLIENT}</p>`, { clientName: SHIPPING_LINE, legalName: SHIPPING_LINE, entityLines: { line1: SHIPPING_LINE } });
    expect(paragraphs(c)).toEqual(["Shipping Line | Shipping Line Inc. | Shipping Line Inc., operating as Shipping Line | Shipping Line Inc."]);
  });

  it("falls back to the name it was given when the stacked form is not passed: clientName on one line, else the legal name", () => {
    const alone = mount(`<p>Mr. X<br/>${OLD_PANEL_CHIP}<br/>Halifax</p>`, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    expect(paragraphs(alone)).toEqual(["Mr. X<br>Shipping Line Inc., operating as Shipping Line<br>Halifax"]);
    const noChoice = mount(`<p>On behalf of ${OLD_PANEL_CHIP}.</p>`, { legalName: SHIPPING_LINE });
    expect(paragraphs(noChoice)).toEqual(["On behalf of Shipping Line Inc.."]);
  });

  it("leaves a name that is already saved in the comma form alone (the plain-text guard)", () => {
    const html = `<p>Audit of ${SHIPPING_LINE_BOTH}, which comprise it. ${BOTH}</p>`;
    const c = mount(html, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    expect(paragraphs(c)).toEqual([`Audit of ${SHIPPING_LINE_BOTH}, which comprise it. ${SHIPPING_LINE_BOTH}`]);
  });

  it("resolves the same way in the read-only report variant", () => {
    const c = mount(LETTER_HTML, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, variant: "report" });
    expect(paragraphs(c)[0]).toContain("Shipping Line Inc.<br>Operating as Shipping Line");
    expect(letterBody(c).querySelector("[data-field]")).toBeNull();
  });
});

describe("LetterView, when there is no client to name", () => {
  it("keeps every element as its chip (templates, custom letters, the report preview)", () => {
    const c = mount(LETTER_HTML);
    expect(letterBody(c).innerHTML).toContain('data-field="client-name"');
    expect(letterBody(c).innerHTML).toContain('data-field="client-operating-name"');
    expect(letterBody(c).innerHTML).toContain('data-field="operating-name"');
    expect(Array.from(letterBody(c).querySelectorAll("[data-field]")).map(e => e.textContent)).toEqual([
      "Client + Operating Name", "Client Name", "Client Name", "Operating Name", "Client + Operating Name",
    ]);
  });

  it("shows the 'Client Name' chip in the signature block", () => {
    const c = mount("<p>Hello</p>");
    expect(c.textContent).toContain("Acknowledged and agreed on behalf of the management of Client Name");
  });
});

describe("LetterView, the signature block", () => {
  it("shows the client's legal name where the hardcoded chip was", () => {
    const c = mount("<p>Hello</p>", { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    expect(c.textContent).toContain("Acknowledged and agreed on behalf of the management of Shipping Line Inc.");
    expect(c.textContent).not.toContain("management of Client Name");
    expect(c.textContent).not.toContain("Entity Name");
  });
});

describe("LetterView, editing a letter", () => {
  it("keeps the elements as chips so they can be moved or deleted", () => {
    const c = mount(LETTER_HTML, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, isEditing: true });
    const editor = c.querySelector<HTMLElement>('[contenteditable="true"]')!;
    expect(Array.from(editor.querySelectorAll("[data-field]")).map(e => e.getAttribute("data-field"))).toEqual([
      "client-operating-name", "client-name", "client-name", "operating-name", "client-operating-name",
    ]);
    // The plain-text name is already the name the engagement shows; only the elements stay unresolved.
    expect(editor.innerHTML).toContain("operating as Shipping Line, which comprise");
    expect(editor.innerHTML).not.toContain("Operating as Shipping Line");
  });

  it("opens an old 'Entity Name' chip as it is: still labelled Entity Name, so it can be told apart from the three elements", () => {
    for (const chip of OLD_CHIPS) {
      const c = mount(`<p>On behalf of ${chip}.</p>`, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, entityLines: BOTH_LINES, isEditing: true });
      const editor = c.querySelector<HTMLElement>('[contenteditable="true"]')!;
      expect(editor.querySelector("[data-field]")).toBeNull();
      expect(editor.querySelector("span")?.textContent).toBe("Entity Name");
      expect(editor.textContent).toBe("On behalf of Entity Name.");
    }
  });
});

// Edit a letter and press Save. `change` stands in for the user's typing or an Elements panel insert; null = open it and save without touching it.
function editAndSave(html: string, change: ((editor: HTMLElement) => void) | null, extra: MountProps = {}) {
  const updates: Checklist[] = [];
  const saveRef: MutableRefObject<(() => void) | null> = { current: null };
  const c = mount(html, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, isEditing: true, onUpdate: u => updates.push(u), saveRef, ...extra });
  const editor = c.querySelector<HTMLElement>('[contenteditable="true"]')!;
  if (change) change(editor);
  act(() => saveRef.current!());
  return updates;
}
const savedText = (checklist: Checklist) => checklist.sections[0].questions[0].text;

describe("LetterView, saving an edited letter", () => {
  it("marks the stored letter as edited when its text changed, and saves the new text", () => {
    const updates = editAndSave(LETTER_HTML, editor => editor.insertAdjacentHTML("beforeend", "<p>A new paragraph</p>"));
    expect(updates).toHaveLength(1);
    expect(updates[0].letterEdited).toBe(true);
    expect(savedText(updates[0])).toContain("<p>A new paragraph</p>");
  });

  it("marks it when only an element was inserted", () => {
    const updates = editAndSave(LETTER_HTML, editor => editor.querySelector("p")!.insertAdjacentHTML("beforeend", ` ${OPERATING}`));
    expect(updates[0].letterEdited).toBe(true);
  });

  it("does not mark a letter that was opened and saved without a change, so it keeps getting the seeded template", () => {
    const updates = editAndSave(LETTER_HTML, null);
    expect(updates).toHaveLength(1);
    expect(updates[0]).not.toHaveProperty("letterEdited");
  });

  it("does not mark a change that was undone before Save", () => {
    const updates = editAndSave(LETTER_HTML, editor => {
      const before = editor.innerHTML;
      editor.insertAdjacentHTML("beforeend", "<p>Typed, then deleted</p>");
      editor.innerHTML = before;
    });
    expect(updates[0]).not.toHaveProperty("letterEdited");
  });

  it("keeps the mark of a letter that is already marked edited, even when this Save changes nothing", () => {
    const updates = editAndSave(LETTER_HTML, null, { letterEdited: true });
    expect(updates[0].letterEdited).toBe(true);
  });

  it("saves an old 'Entity Name' chip as it was, so it keeps following the engagement's choice", () => {
    const updates = editAndSave(`<p>On behalf of ${OLD_PANEL_CHIP}.</p>`, editor => editor.insertAdjacentHTML("beforeend", "<p>More</p>"), { entityLines: BOTH_LINES });
    expect(savedText(updates[0])).toContain(">Entity Name</span>");
    expect(savedText(updates[0])).not.toContain("data-field");
  });
});
