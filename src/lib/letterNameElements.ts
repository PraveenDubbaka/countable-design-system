// The three client-name elements of the engagement-letter Elements panel (Atin, Dec 4: "client name, client and operating name, and then only
// operating name ... once you've made it applicable, it'll show up"). Each is a chip that carries a `data-field`. LetterView swaps the chip for the
// real name when it shows an engagement letter; while the letter is edited the chips stay chips, so they can be moved or deleted.
// This file has no imports on purpose: the letter templates and the Elements list both use it.

export const LETTER_NAME_ELEMENTS = [
  { label: "Client Name", field: "client-name" },
  { label: "Client + Operating Name", field: "client-operating-name" },
  { label: "Operating Name", field: "operating-name" },
] as const;

export type LetterNameField = (typeof LETTER_NAME_ELEMENTS)[number]["field"];

/**
 * What each element shows, as plain strings built with the entityName.ts helpers. The element the user picked decides the form, not the engagement's
 * "Name on deliverables" choice.
 */
export interface LetterNames {
  /** Client Name: the legal name. */
  client: string;
  /** Operating Name: the operating name, the legal name when there is none. */
  operating: string;
  /** Client + Operating Name inside a sentence: "<Legal>, operating as <Operating>" (the legal name alone when there is no operating name). */
  inline: string;
  /** Client + Operating Name alone on its line: the legal name, then "Operating as <Operating>" (`line2` only exists with an operating name). */
  line1: string;
  line2?: string;
}

const CHIP_CLASS =
  "inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-medium w-fit border-primary/40 text-primary bg-primary/5";

/** The chip the Elements panel inserts. Every element looks the same; the three name elements also carry the `data-field` that LetterView resolves. */
export function letterFieldChipHtml(label: string): string {
  const element = LETTER_NAME_ELEMENTS.find(e => e.label === label);
  return `<span contenteditable="false"${element ? ` data-field="${element.field}"` : ""} class="${CHIP_CLASS}">${label}</span>`;
}

const NAME_FIELDS: ReadonlySet<string> = new Set(LETTER_NAME_ELEMENTS.map(e => e.field));
/** The label of the single element these three replaced. */
const LEGACY_LABEL = "Entity Name";
const CHIP_SELECTOR = "[data-field], span[contenteditable='false']";
const BLOCK_TAGS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT", "FIGURE", "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR",
  "LI", "MAIN", "OL", "P", "PRE", "SECTION", "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
]);

// A chip in a letter saved before the three elements existed: no data-field, labelled "Entity Name". It is the Client Name element now.
const isLegacyChip = (el: Element) =>
  el.tagName === "SPAN" && el.getAttribute("contenteditable") === "false" && !el.hasAttribute("data-field") && el.textContent?.trim() === LEGACY_LABEL;

function nameFieldOf(el: Element): LetterNameField | undefined {
  const field = el.getAttribute("data-field");
  if (field && NAME_FIELDS.has(field)) return field as LetterNameField;
  return isLegacyChip(el) ? "client-name" : undefined;
}

const parse = (html: string) => {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template;
};

const BREAK = Symbol("line break");
const SELF = Symbol("the chip");
type LineToken = string | typeof BREAK | typeof SELF;

// The text of one block in reading order, cut at every <br> and nested block; an inline wrapper (strong, em, span, another chip) is read through.
function collectLine(node: Node, chip: Element, out: LineToken[]) {
  node.childNodes.forEach(child => {
    if (child === chip) out.push(SELF);
    else if (child.nodeType === 3) out.push(child.textContent ?? "");
    else if (child.nodeType === 1) {
      const el = child as Element;
      if (el.tagName === "BR" || BLOCK_TAGS.has(el.tagName)) out.push(BREAK);
      else collectLine(el, chip, out);
    }
  });
}

// \s covers the non-breaking space the Elements panel puts after an inserted element, so that space does not count as text.
const hasText = (token: LineToken) => typeof token === "string" && token.replace(/\s+/g, "") !== "";

/** True when nothing but whitespace shares the chip's line: its block or <br>-separated line (an address block, a heading line) holds no other text or chip. */
function isAloneOnLine(chip: Element): boolean {
  let block: Node = chip.parentNode as Node;
  while (block.nodeType === 1 && !BLOCK_TAGS.has((block as Element).tagName) && block.parentNode) block = block.parentNode;
  const tokens: LineToken[] = [];
  collectLine(block, chip, tokens);
  const at = tokens.indexOf(SELF);
  for (let i = at - 1; i >= 0 && tokens[i] !== BREAK; i--) if (hasText(tokens[i])) return false;
  for (let i = at + 1; i < tokens.length && tokens[i] !== BREAK; i++) if (hasText(tokens[i])) return false;
  return true;
}

function nodesFor(chip: Element, field: LetterNameField, names: LetterNames): Node[] {
  if (field === "client-name") return [document.createTextNode(names.client)];
  if (field === "operating-name") return [document.createTextNode(names.operating)];
  if (!isAloneOnLine(chip)) return [document.createTextNode(names.inline)];
  return names.line2
    ? [document.createTextNode(names.line1), document.createElement("br"), document.createTextNode(names.line2)]
    : [document.createTextNode(names.line1)];
}

/**
 * Swaps every name chip of a letter for the real name (view mode). Client Name -> the legal name; Operating Name -> the operating name; Client + Operating
 * Name -> two lines (legal name, then "Operating as <Operating>") when it is alone on its line, else the inline "<Legal>, operating as <Operating>". The
 * names go in as text. An old "Entity Name" chip is the Client Name element. Other chips, and a letter without any name chip, come back untouched.
 */
export function resolveLetterNameElements(html: string, names: LetterNames): string {
  if (!html.includes("data-field=") && !html.includes(LEGACY_LABEL)) return html;
  const template = parse(html);
  let changed = false;
  template.content.querySelectorAll(CHIP_SELECTOR).forEach(chip => {
    const field = nameFieldOf(chip);
    if (!field) return;
    chip.replaceWith(...nodesFor(chip, field, names));
    changed = true;
  });
  return changed ? template.innerHTML : html;
}

/** Edit mode keeps the chips, so an old "Entity Name" chip is relabelled "Client Name" and gets that element's data-field. Nothing to relabel: the same string. */
export function relabelLegacyNameChips(html: string): string {
  if (!html.includes(LEGACY_LABEL)) return html;
  const template = parse(html);
  let changed = false;
  template.content.querySelectorAll("span[contenteditable='false']").forEach(chip => {
    if (!isLegacyChip(chip)) return;
    chip.setAttribute("data-field", "client-name");
    chip.textContent = LETTER_NAME_ELEMENTS[0].label;
    changed = true;
  });
  return changed ? template.innerHTML : html;
}
