import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act } from "react";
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
const OLD_ENTITY_NAME_CHIP =
  '<span contenteditable="false" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5">Entity Name</span>';

// Shaped like the demo engagement letter: an address block, a body sentence with the plain-text name, a signature line, then the elements inside a sentence.
const LETTER_HTML =
  `<p>Mr. Robert Morrison<br/>Chief Executive Officer<br/>${BOTH}<br/>123 Harbour Drive</p>` +
  `<p>We will audit the financial statements of Shipping Line Inc., which comprise the balance sheet.</p>` +
  `<p>Robert Morrison — Chief Executive Officer — ${CLIENT}</p>` +
  `<p>Legal ${CLIENT}; operating ${OPERATING}; both ${BOTH}&nbsp;end.</p>`;

function letter(html: string): Checklist {
  return {
    id: "letter-1",
    title: "Engagement Letter",
    sections: [{ id: "s1", title: "Letter", questions: [{ id: "q1", text: html, answerType: "none", required: false }] }],
  } as unknown as Checklist;
}

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(html: string, props: { clientName?: string; legalName?: string; isEditing?: boolean; variant?: "letter" | "report" } = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<LetterView checklist={letter(html)} onUpdate={() => {}} {...props} />));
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

  it("shows an old saved 'Entity Name' chip as the Client Name (the legal name)", () => {
    const c = mount(`<p>On behalf of ${OLD_ENTITY_NAME_CHIP}.</p>`, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE });
    expect(paragraphs(c)).toEqual(["On behalf of Shipping Line Inc.."]);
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

  it("opens an old 'Entity Name' chip as the Client Name element", () => {
    const c = mount(`<p>On behalf of ${OLD_ENTITY_NAME_CHIP}.</p>`, { clientName: SHIPPING_LINE_BOTH, legalName: SHIPPING_LINE, isEditing: true });
    const editor = c.querySelector<HTMLElement>('[contenteditable="true"]')!;
    expect(editor.querySelector('[data-field="client-name"]')?.textContent).toBe("Client Name");
    expect(editor.innerHTML).not.toContain("Entity Name");
  });
});
