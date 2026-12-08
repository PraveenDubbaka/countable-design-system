import { describe, expect, it } from "vitest";
import { LETTER_FIELDS } from "@/lib/letterTemplate";
import { LETTER_NAME_ELEMENTS, letterFieldChipHtml, relabelLegacyNameChips, resolveLetterNameElements, type LetterNames } from "@/lib/letterNameElements";

const WITH_OPERATING: LetterNames = {
  client: "Shipping Line Inc.",
  operating: "Shipping Line",
  inline: "Shipping Line Inc., operating as Shipping Line",
  line1: "Shipping Line Inc.",
  line2: "Operating as Shipping Line",
};
const LEGAL_ONLY: LetterNames = { client: "Acme Ltd.", operating: "Acme Ltd.", inline: "Acme Ltd.", line1: "Acme Ltd." };

const CLIENT = letterFieldChipHtml("Client Name");
const BOTH = letterFieldChipHtml("Client + Operating Name");
const OPERATING = letterFieldChipHtml("Operating Name");

// The two chips an old letter can hold for the single "Entity Name" element: the Elements panel's inline-styled chip and the template chip.
const OLD_PANEL_CHIP =
  '<span contenteditable="false" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5">Entity Name</span>';
const OLD_TEMPLATE_CHIP = '<span class="template-field" contenteditable="false">Entity Name</span>';

describe("the Elements list", () => {
  it("offers Client Name, Client + Operating Name and Operating Name where Entity Name was, and no Entity Name", () => {
    expect(LETTER_FIELDS.slice(2, 6)).toEqual(["Engagement Letter Date", "Client Name", "Client + Operating Name", "Operating Name"]);
    expect(LETTER_FIELDS[6]).toBe("Addresse - Management");
    expect(LETTER_FIELDS).not.toContain("Entity Name");
    expect(LETTER_NAME_ELEMENTS.map(e => e.label)).toEqual(["Client Name", "Client + Operating Name", "Operating Name"]);
  });

  it("gives each name element's chip its data-field and keeps the chip look", () => {
    expect(CLIENT).toContain('data-field="client-name"');
    expect(BOTH).toContain('data-field="client-operating-name"');
    expect(OPERATING).toContain('data-field="operating-name"');
    for (const chip of [CLIENT, BOTH, OPERATING]) {
      expect(chip).toContain('contenteditable="false"');
      expect(chip).toContain("inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5");
    }
    expect(BOTH).toContain(">Client + Operating Name</span>");
  });

  it("inserts every other element exactly as before", () => {
    expect(letterFieldChipHtml("Date")).toBe(
      '<span contenteditable="false" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5">Date</span>',
    );
  });
});

describe("resolveLetterNameElements", () => {
  it("Client Name is the legal name and Operating Name the operating name, wherever they sit", () => {
    const html = `<p>Dear ${CLIENT}, about ${OPERATING}&nbsp;today.</p>`;
    expect(resolveLetterNameElements(html, WITH_OPERATING)).toBe("<p>Dear Shipping Line Inc., about Shipping Line&nbsp;today.</p>");
  });

  it("Client + Operating Name alone on its line in an address block is two lines: legal name, then Operating as <Operating>", () => {
    const html = `<p>Mr. Robert Morrison<br/>Chief Executive Officer<br/>${BOTH}<br/>123 Harbour Drive</p>`;
    expect(resolveLetterNameElements(html, WITH_OPERATING)).toBe(
      "<p>Mr. Robert Morrison<br>Chief Executive Officer<br>Shipping Line Inc.<br>Operating as Shipping Line<br>123 Harbour Drive</p>",
    );
  });

  it("is also two lines as the only content of a block, and the Elements panel's trailing space does not count as text", () => {
    expect(resolveLetterNameElements(`<p>${BOTH}&nbsp;</p>`, WITH_OPERATING)).toBe("<p>Shipping Line Inc.<br>Operating as Shipping Line&nbsp;</p>");
    expect(resolveLetterNameElements(`<h2><strong>${BOTH}</strong></h2>`, WITH_OPERATING)).toBe(
      "<h2><strong>Shipping Line Inc.<br>Operating as Shipping Line</strong></h2>",
    );
  });

  it("is the inline comma form inside a sentence, also inside a bold run of that sentence", () => {
    const sentence = resolveLetterNameElements(`<p>We will audit ${BOTH}&nbsp;which comprise the statement.</p>`, WITH_OPERATING);
    expect(sentence).toBe("<p>We will audit Shipping Line Inc., operating as Shipping Line&nbsp;which comprise the statement.</p>");
    expect(sentence).not.toContain("<br>");
    expect(resolveLetterNameElements(`<p>for <strong>${BOTH}</strong> for the year</p>`, WITH_OPERATING)).toBe(
      "<p>for <strong>Shipping Line Inc., operating as Shipping Line</strong> for the year</p>",
    );
  });

  it("decides line by line: after a <br> it can be alone while the line before it is a sentence", () => {
    const html = `<p>Dear ${BOTH}<br/>${BOTH}</p>`;
    expect(resolveLetterNameElements(html, WITH_OPERATING)).toBe(
      "<p>Dear Shipping Line Inc., operating as Shipping Line<br>Shipping Line Inc.<br>Operating as Shipping Line</p>",
    );
  });

  it("is inline when another element shares the line", () => {
    expect(resolveLetterNameElements(`<p>${CLIENT} ${BOTH}</p>`, WITH_OPERATING)).toBe(
      "<p>Shipping Line Inc. Shipping Line Inc., operating as Shipping Line</p>",
    );
  });

  it("shows only the legal name, on one line, when there is no operating name", () => {
    expect(resolveLetterNameElements(`<p>Acme<br/>${BOTH}<br/>Halifax</p>`, LEGAL_ONLY)).toBe("<p>Acme<br>Acme Ltd.<br>Halifax</p>");
    expect(resolveLetterNameElements(`<p>of ${BOTH}.</p>`, LEGAL_ONLY)).toBe("<p>of Acme Ltd..</p>");
    expect(resolveLetterNameElements(`<p>${CLIENT} / ${OPERATING}</p>`, LEGAL_ONLY)).toBe("<p>Acme Ltd. / Acme Ltd.</p>");
  });

  it("treats an old Entity Name chip as the Client Name element", () => {
    expect(resolveLetterNameElements(`<p>of ${OLD_PANEL_CHIP}&nbsp;and ${OLD_TEMPLATE_CHIP}</p>`, WITH_OPERATING)).toBe(
      "<p>of Shipping Line Inc.&nbsp;and Shipping Line Inc.</p>",
    );
  });

  it("writes the names as text, never as markup", () => {
    const names: LetterNames = { ...LEGAL_ONLY, client: "A & B <i>Co</i>" };
    const out = resolveLetterNameElements(`<p>${CLIENT}</p>`, names);
    expect(out).toBe("<p>A &amp; B &lt;i&gt;Co&lt;/i&gt;</p>");
  });

  it("returns a letter without name chips untouched, other chips included", () => {
    const plain = "<p>Dear X<br/>Shipping Line Inc.</p>";
    expect(resolveLetterNameElements(plain, WITH_OPERATING)).toBe(plain);
    const others = `<p>${letterFieldChipHtml("Date")} <span class="letter-placeholder" data-field="engagement-letter-date">Engagement Letter Date</span></p>`;
    expect(resolveLetterNameElements(others, WITH_OPERATING)).toBe(others);
  });

  it("leaves the other chips of a letter that has name chips as they are", () => {
    const out = resolveLetterNameElements(`<p>${letterFieldChipHtml("Date")} ${CLIENT}</p>`, WITH_OPERATING);
    expect(out).toContain(">Date</span>");
    expect(out).toContain("Shipping Line Inc.");
    expect(out).not.toContain("data-field");
  });

  it("is idempotent, so a resolved name is never expanded or written twice", () => {
    const html = `<p>Mr. X<br/>${BOTH}<br/>Halifax</p><p>We audit ${BOTH}&nbsp;which comprise ${CLIENT}.</p>`;
    const once = resolveLetterNameElements(html, WITH_OPERATING);
    expect(resolveLetterNameElements(once, WITH_OPERATING)).toBe(once);
    expect(once.match(/perating as/g)).toHaveLength(2);
  });
});

describe("relabelLegacyNameChips", () => {
  it("makes an old Entity Name chip the Client Name element (label and data-field) while the letter is edited", () => {
    const out = relabelLegacyNameChips(`<p>of ${OLD_PANEL_CHIP}&nbsp;and ${OLD_TEMPLATE_CHIP}</p>`);
    expect(out).not.toContain("Entity Name");
    expect(out.match(/data-field="client-name"/g)).toHaveLength(2);
    expect(out.match(/>Client Name<\/span>/g)).toHaveLength(2);
    expect(out).toContain("&nbsp;and ");
  });

  it("returns the same string when there is nothing to relabel, and keeps the new chips as chips", () => {
    const html = `<p>of ${BOTH} and ${CLIENT}</p>`;
    expect(relabelLegacyNameChips(html)).toBe(html);
    const plain = "<p>Prepared for the Entity Name team</p>";
    expect(relabelLegacyNameChips(plain)).toBe(plain);
  });
});
