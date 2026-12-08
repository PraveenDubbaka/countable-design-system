import { describe, expect, it } from "vitest";
import { LETTER_FIELDS } from "@/lib/letterTemplate";
import {
  LETTER_NAME_ELEMENTS, addSpacesAround, letterFieldChipHtml, needsSpaceAfter, needsSpaceBefore, resolveLetterNameElements, type LetterNames,
} from "@/lib/letterNameElements";

// What an old "Entity Name" chip shows is the engagement's "Name on deliverables" choice: Both, Legal or Operating.
const CHOICE_BOTH = { inline: "Shipping Line Inc., operating as Shipping Line", line1: "Shipping Line Inc.", line2: "Operating as Shipping Line" };
const CHOICE_LEGAL = { inline: "Shipping Line Inc.", line1: "Shipping Line Inc." };
const CHOICE_OPERATING = { inline: "Shipping Line", line1: "Shipping Line" };

const WITH_OPERATING: LetterNames = {
  client: "Shipping Line Inc.",
  operating: "Shipping Line",
  inline: "Shipping Line Inc., operating as Shipping Line",
  line1: "Shipping Line Inc.",
  line2: "Operating as Shipping Line",
  chosen: CHOICE_BOTH,
};
const LEGAL_ONLY: LetterNames = {
  client: "Acme Ltd.", operating: "Acme Ltd.", inline: "Acme Ltd.", line1: "Acme Ltd.", chosen: { inline: "Acme Ltd.", line1: "Acme Ltd." },
};

const CLIENT = letterFieldChipHtml("Client Name");
const BOTH = letterFieldChipHtml("Client + Operating Name");
const OPERATING = letterFieldChipHtml("Operating Name");

// The three kinds of chip an old letter or report can hold for the single "Entity Name" element: the Elements panel's inline-styled chip, the letter
// template's chip, and the report templates' chip() placeholder (about 90 of them), which is a plain span: no contenteditable, no data-field.
const OLD_PANEL_CHIP =
  '<span contenteditable="false" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5">Entity Name</span>';
const OLD_TEMPLATE_CHIP = '<span class="template-field" contenteditable="false">Entity Name</span>';
const chipPlaceholder = (label: string) =>
  `<span class="inline-flex items-center px-2.5 py-0.5 rounded-md border border-primary/40 text-primary bg-primary/5 text-xs font-medium mx-0.5">${label}</span>`;
const OLD_REPORT_CHIP = chipPlaceholder("Entity Name");
const OLD_CHIPS = [OLD_PANEL_CHIP, OLD_TEMPLATE_CHIP, OLD_REPORT_CHIP];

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

  it("an old Entity Name chip follows the engagement's choice, whichever of the three old markups it is", () => {
    for (const chip of OLD_CHIPS) {
      const html = `<p>On behalf of ${chip}&nbsp;today.</p>`;
      expect(resolveLetterNameElements(html, WITH_OPERATING)).toBe("<p>On behalf of Shipping Line Inc., operating as Shipping Line&nbsp;today.</p>");
      expect(resolveLetterNameElements(html, { ...WITH_OPERATING, chosen: CHOICE_LEGAL })).toBe("<p>On behalf of Shipping Line Inc.&nbsp;today.</p>");
      expect(resolveLetterNameElements(html, { ...WITH_OPERATING, chosen: CHOICE_OPERATING })).toBe("<p>On behalf of Shipping Line&nbsp;today.</p>");
    }
  });

  it("an old Entity Name chip alone on its line is stacked when the choice is Both, and one line for Legal or Operating", () => {
    for (const chip of OLD_CHIPS) {
      const block = `<p>${chipPlaceholder("Contact Name")}<br/>${chip}<br/>${chipPlaceholder("Address")}</p>`;
      expect(resolveLetterNameElements(block, WITH_OPERATING)).toBe(
        `<p>${chipPlaceholder("Contact Name")}<br>Shipping Line Inc.<br>Operating as Shipping Line<br>${chipPlaceholder("Address")}</p>`,
      );
      expect(resolveLetterNameElements(block, { ...WITH_OPERATING, chosen: CHOICE_LEGAL })).toContain("<br>Shipping Line Inc.<br>");
      expect(resolveLetterNameElements(block, { ...WITH_OPERATING, chosen: CHOICE_OPERATING })).toContain("<br>Shipping Line<br>");
      expect(resolveLetterNameElements(block, { ...WITH_OPERATING, chosen: CHOICE_OPERATING })).not.toContain("perating as");
    }
  });

  it("an old chip is inline when it shares its line, also inside a bold run, and decides line by line like the new element", () => {
    expect(resolveLetterNameElements(`<p>To the Board of <strong>${OLD_REPORT_CHIP}</strong>:</p>`, WITH_OPERATING)).toBe(
      "<p>To the Board of <strong>Shipping Line Inc., operating as Shipping Line</strong>:</p>",
    );
    expect(resolveLetterNameElements(`<p>Dear ${OLD_REPORT_CHIP}<br/>${OLD_REPORT_CHIP}</p>`, WITH_OPERATING)).toBe(
      "<p>Dear Shipping Line Inc., operating as Shipping Line<br>Shipping Line Inc.<br>Operating as Shipping Line</p>",
    );
  });

  it("the three new elements keep their fixed meaning whatever the choice is, beside an old chip that follows it", () => {
    const html = `<p>${CLIENT} | ${OPERATING} | ${OLD_REPORT_CHIP}</p><p>${BOTH}</p>`;
    expect(resolveLetterNameElements(html, { ...WITH_OPERATING, chosen: CHOICE_LEGAL })).toBe(
      "<p>Shipping Line Inc. | Shipping Line | Shipping Line Inc.</p><p>Shipping Line Inc.<br>Operating as Shipping Line</p>",
    );
    expect(resolveLetterNameElements(html, { ...WITH_OPERATING, chosen: CHOICE_OPERATING })).toBe(
      "<p>Shipping Line Inc. | Shipping Line | Shipping Line</p><p>Shipping Line Inc.<br>Operating as Shipping Line</p>",
    );
  });

  it("only a chip labelled exactly Entity Name with no data-field counts: other placeholders, other labels and other data-fields stay as they are", () => {
    const others =
      `<p>${chipPlaceholder("Contact Name")} ${chipPlaceholder("Address")} <span>Entity Name:</span> <span class="x">Entity Name Holdings</span> ` +
      '<span data-field="entity-name">Entity Name</span> <strong>Entity Name</strong></p>';
    expect(resolveLetterNameElements(others, WITH_OPERATING)).toBe(others);
  });

  it("without an operating name an old chip is the legal name on one line, as every choice is", () => {
    expect(resolveLetterNameElements(`<p>Acme<br/>${OLD_REPORT_CHIP}<br/>Halifax</p>`, LEGAL_ONLY)).toBe("<p>Acme<br>Acme Ltd.<br>Halifax</p>");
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

// The caret of the letter editor: "|" in the HTML marks it inside a text node (the marker is removed); caretAt puts it between two children.
function caretIn(html: string): Range {
  const editor = document.createElement("div");
  editor.innerHTML = html;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const at = node.data.indexOf("|");
    if (at < 0) continue;
    node.data = node.data.slice(0, at) + node.data.slice(at + 1);
    const range = document.createRange();
    range.setStart(node, at);
    range.collapse(true);
    return range;
  }
  throw new Error("no caret marker in " + html);
}
function caretAt(parent: Node, index: number): Range {
  const range = document.createRange();
  range.setStart(parent, index);
  range.collapse(true);
  return range;
}
const element = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host;
};
const CHIP = '<span contenteditable="false" class="inline-flex">Client Name</span>';

describe("needsSpaceBefore", () => {
  it("is true right after a letter, a digit or punctuation, even in the middle of a word", () => {
    expect(needsSpaceBefore(caretIn("<p>We confirm our acceptance|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>We confirm our acceptance| of the engagement</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>our acc|eptance</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>March 31, 2024|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>Dear Sirs,|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>We audit.|</p>"))).toBe(true);
  });

  it("is false after a space or a non-breaking space, so the existing spacing is kept", () => {
    expect(needsSpaceBefore(caretIn("<p>We confirm our |acceptance</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>We confirm our&nbsp;|acceptance</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Dear\n  |Sirs</p>"))).toBe(false);
  });

  it("is false at the start of a block and at the start of a line after a <br>", () => {
    expect(needsSpaceBefore(caretIn("<p>|We confirm our acceptance</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>\n  |We confirm</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Mr. Morrison<br>|Chief Executive Officer</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<div><p>One</p>|Two</div>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Mr. Morrison<br><strong>|Chief</strong></p>"))).toBe(false);
  });

  it("looks through an inline wrapper to the text before it", () => {
    expect(needsSpaceBefore(caretIn("<p><strong>Dear</strong>|text</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p><strong>Dear </strong>|text</p>"))).toBe(false);
    const p = element("<p>for <strong>bold</strong></p>").firstElementChild!;
    expect(needsSpaceBefore(caretAt(p, 2))).toBe(true);
    const q = element("<p>for <strong>bold </strong></p>").firstElementChild!;
    expect(needsSpaceBefore(caretAt(q, 2))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>for <strong>|bold</strong></p>"))).toBe(false);
  });

  it("counts an element right before the caret as text, and the space the Elements panel adds after one as a space", () => {
    const afterChip = element(`<p>Dear ${CHIP}</p>`).firstElementChild!;
    expect(needsSpaceBefore(caretAt(afterChip, 2))).toBe(true);
    expect(needsSpaceBefore(caretIn(`<p>Dear ${CHIP}&nbsp;|</p>`))).toBe(false);
  });

  it("is false in an empty editor, and at the end of the editor after a whole block", () => {
    expect(needsSpaceBefore(caretAt(element(""), 0))).toBe(false);
    const editor = element("<p>Last paragraph.</p>");
    expect(needsSpaceBefore(caretAt(editor, 1))).toBe(false);
    expect(needsSpaceBefore(caretAt(editor, 0))).toBe(false);
  });

  it("is true after an element that was inserted straight after a sentence at the end of the editor", () => {
    const editor = element(`<p>Done.</p>${CHIP}`);
    expect(needsSpaceBefore(caretAt(editor, 2))).toBe(true);
    const withSpace = element(`<p>Done.</p>${CHIP}&nbsp;`);
    expect(needsSpaceBefore(caretAt(withSpace, 3))).toBe(false);
  });

  // An opening bracket or quote has nothing to be separated from, so "(" + element reads "(Shipping Line".
  it("is false right after an opening bracket or quote, so the element sits tight against it", () => {
    expect(needsSpaceBefore(caretIn("<p>Our client (|</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Our client [|</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Our client \u201c|</p>"))).toBe(false);
    // The straight quotes are in the list as opening marks; they cannot tell an opening quote from a closing one, so they never get a space either.
    expect(needsSpaceBefore(caretIn('<p>Our client "|</p>'))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Our client '|</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>Our client (|)</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>(|</p>"))).toBe(false);
  });

  it("still needs the space after a closing bracket and after other punctuation", () => {
    expect(needsSpaceBefore(caretIn("<p>(see below)|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>See [1]|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>Dear Sirs:|</p>"))).toBe(true);
    expect(needsSpaceBefore(caretIn("<p>Dear Sirs;|</p>"))).toBe(true);
  });

  it("reads an opening bracket through an inline wrapper, and from a position between two nodes", () => {
    expect(needsSpaceBefore(caretIn("<p><strong>(</strong>|text</p>"))).toBe(false);
    expect(needsSpaceBefore(caretIn("<p>(<strong>|text</strong></p>"))).toBe(false);
    const p = element("<p>See (</p>").firstElementChild!;
    expect(needsSpaceBefore(caretAt(p, 1))).toBe(false);
  });
});

// The space after an inserted element is only needed when it would otherwise run into what follows.
describe("needsSpaceAfter", () => {
  it("is true when a word, a digit or an opening bracket follows straight away, so the element keeps its trailing space", () => {
    expect(needsSpaceAfter(caretIn("<p>our acceptance|of the engagement</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>our acc|eptance</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>March |31, 2024</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>Dear |Sirs</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>Dear |(Sirs)</p>"))).toBe(true);
  });

  it("is false when whitespace follows, so the space that is already there does the job", () => {
    expect(needsSpaceAfter(caretIn("<p>our acceptance| of the engagement</p>"))).toBe(false);
    expect(needsSpaceAfter(caretIn("<p>our acceptance|&nbsp;of the engagement</p>"))).toBe(false);
    expect(needsSpaceAfter(caretIn("<p>our acceptance|\n  of the engagement</p>"))).toBe(false);
  });

  it.each([".", ",", ";", ":", ")", "]", "'", '"'])("is false when %s follows, so the element stays tight against it", mark => {
    expect(needsSpaceAfter(caretIn(`<p>Dear Sirs|${mark}</p>`))).toBe(false);
  });

  it("is true at the end of a line, where nothing visible follows and the space is where typing goes on", () => {
    expect(needsSpaceAfter(caretIn("<p>We confirm our acceptance|</p>"))).toBe(true);
    // The seeded letters indent their HTML, so the text node after the caret can hold only a newline and spaces: not text the reader sees.
    expect(needsSpaceAfter(caretIn("<p>We confirm our acceptance|\n  </p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>Mr. Morrison|<br>Chief Executive Officer</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>We confirm our acceptance|<strong> </strong></p>"))).toBe(true);
  });

  it("only looks at the caret's own line: punctuation on the next line does not count", () => {
    expect(needsSpaceAfter(caretIn("<p>One|<br>).</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>One|</p><p>).</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<div><p>One|</p>.</div>"))).toBe(true);
  });

  it("is true in an empty editor, at the end of the editor, and before a block", () => {
    expect(needsSpaceAfter(caretAt(element(""), 0))).toBe(true);
    const editor = element("<p>Last paragraph.</p>");
    expect(needsSpaceAfter(caretAt(editor, 1))).toBe(true);
    expect(needsSpaceAfter(caretAt(editor, 0))).toBe(true);
  });

  it("reads through an inline wrapper after the caret, and counts an element after the caret as text", () => {
    expect(needsSpaceAfter(caretIn("<p>acceptance|<strong> of</strong> the engagement</p>"))).toBe(false);
    expect(needsSpaceAfter(caretIn("<p>acceptance|<strong>of</strong> the engagement</p>"))).toBe(true);
    expect(needsSpaceAfter(caretIn("<p>(Client|<strong>)</strong></p>"))).toBe(false);
    const p = element(`<p>Dear ${CHIP}</p>`).firstElementChild!;
    expect(needsSpaceAfter(caretAt(p, 1))).toBe(true);
  });
});

// What the letter editor reads after an inline element goes in at the caret ("|" in the html): the fragment gets its spaces, then goes in at the caret.
// "\u00a0" is the non-breaking space kept after the element.
function readAfterInsert(html: string): string {
  const caret = caretIn(html);
  const template = document.createElement("template");
  template.innerHTML = CHIP;
  addSpacesAround(template.content, caret);
  caret.insertNode(template.content);
  return caret.startContainer.getRootNode().textContent ?? "";
}

describe("addSpacesAround", () => {
  it("mid-sentence: one space on each side, not two", () => {
    expect(readAfterInsert("<p>We confirm our acceptance| of the engagement</p>")).toBe("We confirm our acceptance Client Name of the engagement");
    // Source whitespace after the caret (the seeded letters indent their HTML) separates the element from "of" already: nothing is added after it.
    expect(readAfterInsert("<p>We confirm our acceptance|\n  of the engagement</p>")).toBe("We confirm our acceptance Client Name\n  of the engagement");
  });

  it("inside brackets: tight on both sides", () => {
    expect(readAfterInsert("<p>(|)</p>")).toBe("(Client Name)");
    expect(readAfterInsert("<p>See [|]</p>")).toBe("See [Client Name]");
  });

  it("before closing punctuation: a space before it, none after", () => {
    expect(readAfterInsert("<p>Dear|, Sirs</p>")).toBe("Dear Client Name, Sirs");
    expect(readAfterInsert("<p>We audit|.</p>")).toBe("We audit Client Name.");
  });

  it("after an opening bracket at the end of a line: no space before, the trailing space stays", () => {
    expect(readAfterInsert("<p>See (|</p>")).toBe("See (Client Name\u00a0");
  });

  it("at the end of a line: a space before after a word, the trailing space to go on typing", () => {
    expect(readAfterInsert("<p>We confirm our acceptance|</p>")).toBe("We confirm our acceptance Client Name\u00a0");
  });

  it("where a word follows: the trailing space stays, as before", () => {
    expect(readAfterInsert("<p>Dear |Sirs</p>")).toBe("Dear Client Name\u00a0Sirs");
    expect(readAfterInsert("<p>Dear|Sirs</p>")).toBe("Dear Client Name\u00a0Sirs");
  });
});
