// The three client-name elements of the engagement-letter Elements panel (Atin, Dec 4: "client name, client and operating name, and then only
// operating name ... once you've made it applicable, it'll show up"). Each is a chip that carries a `data-field`. LetterView swaps the chip for the
// real name when it shows an engagement letter; while the letter is edited the chips stay chips, so they can be moved or deleted.
// The single "Entity Name" chip these replaced (letters and about 90 report placeholders already made with it) is not one of the three: it follows the
// engagement's "Name on deliverables" choice instead (`LetterNames.chosen`), and keeps its label while the letter is edited.
// `addSpacesAround` is the other half of inserting one: the space before it when the caret sits right after a word, and the space after it unless the text
// that follows is already separated from it (a space, or closing punctuation).
// This file has no imports on purpose: the letter templates and the Elements list both use it.

export const LETTER_NAME_ELEMENTS = [
  { label: "Client Name", field: "client-name" },
  { label: "Client + Operating Name", field: "client-operating-name" },
  { label: "Operating Name", field: "operating-name" },
] as const;

export type LetterNameField = (typeof LETTER_NAME_ELEMENTS)[number]["field"];

/** A name in the two places a letter can show one: inside a sentence, and alone on its line (`line2` only exists when a second line is shown). */
export interface NameForms {
  inline: string;
  line1: string;
  line2?: string;
}

/**
 * What each element shows, as plain strings built with the entityName.ts helpers. The element the user picked decides the form, not the engagement's
 * "Name on deliverables" choice; only an old "Entity Name" chip follows that choice (`chosen`).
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
  /** An old "Entity Name" chip: the engagement's "Name on deliverables" choice (Legal -> legal, Operating -> operating, Both -> "<Legal>, operating as <Operating>" / two lines). */
  chosen: NameForms;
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
const CHIP_SELECTOR = "[data-field], span";
const BLOCK_TAGS = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DD", "DIV", "DL", "DT", "FIGURE", "FOOTER", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR",
  "LI", "MAIN", "OL", "P", "PRE", "SECTION", "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL",
]);

// An "Entity Name" chip from before the three elements existed: a span with no data-field and exactly that label. Three old markups carry it: the Elements
// panel's inline-styled chip and the letter template's chip (both contenteditable="false"), and the report templates' chip() placeholder, a plain span.
const isLegacyChip = (el: Element) => el.tagName === "SPAN" && !el.hasAttribute("data-field") && el.textContent?.trim() === LEGACY_LABEL;

function nameFieldOf(el: Element): LetterNameField | "legacy" | undefined {
  const field = el.getAttribute("data-field");
  if (field && NAME_FIELDS.has(field)) return field as LetterNameField;
  return isLegacyChip(el) ? "legacy" : undefined;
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

function nodesFor(chip: Element, field: LetterNameField | "legacy", names: LetterNames): Node[] {
  if (field === "client-name") return [document.createTextNode(names.client)];
  if (field === "operating-name") return [document.createTextNode(names.operating)];
  // Client + Operating Name always shows both names; an old chip shows what the engagement's choice shows. Both go on two lines when alone on theirs.
  const forms: NameForms = field === "legacy" ? names.chosen : names;
  if (!isAloneOnLine(chip)) return [document.createTextNode(forms.inline)];
  return forms.line2
    ? [document.createTextNode(forms.line1), document.createElement("br"), document.createTextNode(forms.line2)]
    : [document.createTextNode(forms.line1)];
}

/**
 * Swaps every name chip of a letter for the real name (view mode). Client Name -> the legal name; Operating Name -> the operating name; Client + Operating
 * Name -> two lines (legal name, then "Operating as <Operating>") when it is alone on its line, else the inline "<Legal>, operating as <Operating>". An old
 * "Entity Name" chip shows what the engagement's choice shows (`names.chosen`), stacked when alone on its line and inline otherwise. The names go in as
 * text. Other chips, and a letter without any name chip, come back untouched.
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

// The last character a node shows. undefined: no text at all (an empty text node or span, a comment), so look further back. "": the node ends a line (a <br> or a block).
function lastCharOf(node: Node): string | undefined {
  if (node.nodeType === 3) return (node as Text).data.slice(-1) || undefined;
  if (node.nodeType !== 1) return undefined;
  const el = node as Element;
  if (el.tagName === "BR" || BLOCK_TAGS.has(el.tagName)) return "";
  for (let i = el.childNodes.length - 1; i >= 0; i--) {
    const found = lastCharOf(el.childNodes[i]);
    if (found !== undefined) return found;
  }
  return undefined;
}

const indexIn = (node: Node): number => (node.parentNode ? Array.prototype.indexOf.call(node.parentNode.childNodes, node) : -1);

// The marks an inserted element sits tight against: no space after an opening bracket or quote, none before closing punctuation. The straight quotes are in both
// lists: they cannot tell an opening quote from a closing one, so the element gets no space against them on either side.
const OPENING_MARKS: ReadonlySet<string> = new Set(["(", "[", "\u201c", '"', "'"]);
const CLOSING_MARKS: ReadonlySet<string> = new Set([".", ",", ";", ":", ")", "]", "'", '"']);

// A character an element put right after it would run into: a letter, a digit or punctuation, but not a space and not an opening bracket or quote.
const endsAWord = (c: string) => c !== "" && !/\s/.test(c) && !OPENING_MARKS.has(c);

/**
 * True when an element put at the caret would run into the word before it: the character just before the caret is a letter, a digit or punctuation. False after
 * a space (a non-breaking one too), after an opening bracket or quote ( [ " ' and at the start of a block, of a line (after a <br>) or of the editor, so nothing
 * gets a gap there. An inline wrapper (strong, em, span, another chip) is read through to the text before it, and a chip counts as text.
 */
export function needsSpaceBefore(range: Range): boolean {
  let parent: Node | null = range.startContainer;
  let index = range.startOffset;
  if (parent.nodeType === 3) {
    const before = (parent as Text).data.slice(0, index);
    if (before) return endsAWord(before.slice(-1));
    index = indexIn(parent);
    parent = parent.parentNode;
  }
  while (parent) {
    for (let i = index - 1; i >= 0; i--) {
      const found = lastCharOf(parent.childNodes[i]);
      if (found !== undefined) return endsAWord(found);
    }
    if (parent.nodeType !== 1 || BLOCK_TAGS.has((parent as Element).tagName) || !parent.parentNode) return false;
    index = indexIn(parent);
    parent = parent.parentNode;
  }
  return false;
}

// The text a node shows in reading order, up to the end of the line. ended: a <br> or a block was met, so nothing after this node is on the same line.
function lineTextOf(node: Node): { text: string; ended: boolean } {
  if (node.nodeType === 3) return { text: (node as Text).data, ended: false };
  if (node.nodeType !== 1) return { text: "", ended: false };
  const el = node as Element;
  if (el.tagName === "BR" || BLOCK_TAGS.has(el.tagName)) return { text: "", ended: true };
  let text = "";
  for (const child of Array.from(el.childNodes)) {
    const part = lineTextOf(child);
    text += part.text;
    if (part.ended) return { text, ended: true };
  }
  return { text, ended: false };
}

// The text between the caret and the end of its line (a <br>, the end of its block, the end of the editor); inline wrappers and elements are read through.
function lineTextAfter(range: Range): string {
  let parent: Node | null = range.startContainer;
  let index = range.startOffset;
  let text = "";
  if (parent.nodeType === 3) {
    text = (parent as Text).data.slice(index);
    index = indexIn(parent) + 1;
    parent = parent.parentNode;
  }
  while (parent) {
    for (let i = index; i < parent.childNodes.length; i++) {
      const part = lineTextOf(parent.childNodes[i]);
      text += part.text;
      if (part.ended) return text;
    }
    if (parent.nodeType !== 1 || BLOCK_TAGS.has((parent as Element).tagName) || !parent.parentNode) return text;
    index = indexIn(parent) + 1;
    parent = parent.parentNode;
  }
  return text;
}

/**
 * True when an element put at the caret needs a space after it: the character right after the caret is a letter, a digit or an opening bracket or quote, so the
 * element would run into it. False when that character is already a space (a non-breaking one too) or closing punctuation . , ; : ) ] ' " ("acceptance Shipping
 * Line of", "(Shipping Line)"). True when nothing but whitespace follows on the caret's line, which the reader does not see: the space is where the next word goes.
 * An inline wrapper or element after the caret is read through; the next line does not count.
 */
export function needsSpaceAfter(range: Range): boolean {
  const rest = lineTextAfter(range);
  if (!/\S/.test(rest)) return true;
  return !/\s/.test(rest[0]) && !CLOSING_MARKS.has(rest[0]);
}

/**
 * Gives an element about to go in at the caret the spaces it needs: a regular one before it (`needsSpaceBefore`) and a non-breaking one after it
 * (`needsSpaceAfter`; the non-breaking kind holds at the end of a line, where the caret goes on). Call it before the fragment is inserted.
 */
export function addSpacesAround(fragment: DocumentFragment, caret: Range): void {
  if (needsSpaceBefore(caret)) fragment.prepend(" ");
  if (needsSpaceAfter(caret)) fragment.append("\u00a0");
}
