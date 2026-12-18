// Engagement checklist → PDF export (Dec 10 2026 UAT review fixes)
// - Page header on every page (client, checklist, engagement, year end, page X of Y)
// - One standard font and size: nothing set in the UI changes the export
// - Every row has # | Question | Response | Explanation | Reference, empty or filled
// - Answer options are all printed, with a box per option and a check on the selected one
// - Number and every column start at the same top line
// - Sign-off: unsigned roles print the role only, other cells blank (never "Not signed")
// - Empty fields print their placeholder text in grey, as on screen
// - Explanations keep their "Last updated by … on … at …" line

import jsPDF from 'jspdf';
import type { Checklist, Question } from '@/types/checklist';
import { getSectionNumbering, flatNumbersFor } from '@/types/checklist';
import { readAttribution, attributionText } from '@/components/ui/AttributedComment';
import { getSignOff, type SignOffExportRow } from '@/lib/signOffExportStore';

export interface ChecklistExportMeta {
  clientName: string;
  engagementId: string; // file name only
  yearEnd?: string;
  code?: string; // the checklist's code in the left nav (e.g. "410"), printed before its title
}

// ─── Page + type constants (A4 portrait, mm) ───
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15;
const CONTENT_W = PAGE_W - MARGIN * 2;
const HEADER_RULE_Y = 25;
const CONTENT_TOP = 31;
const PAGE_BOTTOM = PAGE_H - MARGIN;

const FONT = 'helvetica';
const BODY_PT = 9;
const SMALL_PT = 7;
const SECTION_PT = 10;
const LINE_H = 4.2;
const ROW_PAD = 2;
const BOX = 2.6; // checkbox size

const CELL_PAD = 1.5;
const NUM_W = 12;

type RowCol = 'question' | 'response' | 'explanation' | 'reference';
/**
 * Fractions of the row (after the number column) per visible column, the same as DocumentView's getWidths: Reference
 * 10%, Response 15%, the rest split Question 46% / Explanation 54%; a question's own resized widths win.
 */
function rowColumnWidths(q: Question): { cols: RowCol[]; widths: number[] } {
  const cols: RowCol[] = ['question'];
  if (q.showResponse !== false) cols.push('response');
  if (q.showExplanation !== false) cols.push('explanation');
  if (q.showReference !== false) cols.push('reference');
  const stored = (q as Question & { inlineColumnWidths?: number[] }).inlineColumnWidths;
  if (stored && stored.length === cols.length) {
    const sum = stored.reduce((a, b) => a + b, 0) || 1;
    return { cols, widths: stored.map(w => w / sum) };
  }
  if (cols.length === 1) return { cols, widths: [1] };
  const refW = 0.10;
  const hasRef = cols.includes('reference');
  if (cols.length === 2 && hasRef) return { cols, widths: [1 - refW, refW] };
  const respW = 0.15;
  const hasExpl = cols.includes('explanation');
  const qe = 1 - (hasRef ? refW : 0) - (cols.includes('response') ? respW : 0);
  const qW = hasExpl ? qe * 0.46 : qe;
  const eW = hasExpl ? qe * 0.54 : 0;
  return { cols, widths: cols.map(c => (c === 'question' ? qW : c === 'response' ? respW : c === 'explanation' ? eW : refW)) };
}

// One printed line inside a cell
interface Line {
  text: string;
  dx?: number; // indent from the cell's inner left edge
  bold?: boolean;
  italic?: boolean;
  box?: 'checked' | 'empty'; // checkbox drawn before the text
  sameRow?: boolean; // prints on the previous line's row (list text after its marker)
  muted?: boolean; // placeholder text for an empty field, printed in grey
  small?: boolean; // smaller type (the Last updated line)
}

// ─── HTML → plain lines ───

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function stripHtml(html: string | undefined): string {
  if (!html) return '';
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const toRoman = (n: number): string => {
  const map: [number, string][] = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  for (const [v, r] of map) while (n >= v) { out += r; n -= v; }
  return out;
};

function listMarker(type: string, n: number, ordered: boolean): string {
  if (!ordered) return '•';
  switch (type) {
    case 'a': return `${String.fromCharCode(96 + ((n - 1) % 26) + 1)}.`;
    case 'A': return `${String.fromCharCode(64 + ((n - 1) % 26) + 1)}.`;
    case 'i': return `${toRoman(n)}.`;
    case 'I': return `${toRoman(n).toUpperCase()}.`;
    default: return `${n}.`;
  }
}

/** A block of text from rich-text HTML: a paragraph, a line ended by <br>, or a list item with its marker. text '' = blank line */
interface TextBlock { text: string; marker?: string; level: number; bold?: boolean; italic?: boolean }

function htmlToBlocks(html: string): TextBlock[] {
  if (!html) return [];
  if (!/<[a-z][\s\S]*>/i.test(html) || typeof DOMParser === 'undefined') {
    return stripHtml(html).split('\n').map(text => ({ text: text.trim(), level: 0 }));
  }
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstElementChild!;
  const blocks: TextBlock[] = [];
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  const isAllBold = (el: Element) => {
    const t = clean(el.textContent || '');
    if (!t) return false;
    const boldText = Array.from(el.querySelectorAll('strong,b')).map(b => clean(b.textContent || '')).join(' ');
    return clean(boldText) === t;
  };
  const BLOCK_TAGS = ['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'];

  const walk = (node: Element, level: number, bold: boolean, italic: boolean) => {
    let segs: { t: string; b: boolean; i: boolean }[] = [];
    const flush = () => {
      const text = clean(segs.map(x => x.t).join(''));
      if (text) {
        const content = segs.filter(x => x.t.trim());
        blocks.push({ text, level, bold: content.every(x => x.b), italic: content.every(x => x.i) });
      }
      segs = [];
    };
    // A <br> ends the current line; a <br> on an empty line leaves a blank line, as on screen
    const lineBreak = () => {
      if (segs.some(x => x.t.trim())) flush();
      else if (blocks.length && blocks[blocks.length - 1].text !== '') blocks.push({ text: '', level });
    };
    const inline = (n: Node, b: boolean, i: boolean) => {
      if (n.nodeType === Node.TEXT_NODE) { segs.push({ t: n.textContent || '', b, i }); return; }
      if (n.nodeType !== Node.ELEMENT_NODE) return;
      const el = n as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') { lineBreak(); return; }
      if (tag === 'ol' || tag === 'ul') {
        flush();
        const ordered = tag === 'ol';
        const type = el.getAttribute('type') || '1';
        let num = parseInt(el.getAttribute('start') || '1', 10) || 1;
        Array.from(el.children).forEach(li => {
          if (li.tagName.toLowerCase() !== 'li') return;
          // Text of the item without nested lists; nested lists follow as deeper blocks
          const clone = li.cloneNode(true) as Element;
          clone.querySelectorAll('ol,ul').forEach(x => x.remove());
          blocks.push({ text: clean(clone.textContent || ''), marker: listMarker(type, num, ordered), level, bold: b || isAllBold(clone), italic: i });
          li.querySelectorAll(':scope > ol, :scope > ul').forEach(sub => walk(Object.assign(document.createElement('div'), { innerHTML: sub.outerHTML }), level + 1, b, i));
          num += 1;
        });
        return;
      }
      if (BLOCK_TAGS.includes(tag)) {
        flush();
        walk(el, level, b || /^h[1-6]$/.test(tag), i);
        return;
      }
      const nb = b || tag === 'strong' || tag === 'b';
      const ni = i || tag === 'em' || tag === 'i';
      el.childNodes.forEach(c => inline(c, nb, ni));
    };
    node.childNodes.forEach(c => inline(c, bold, italic));
    flush();
  };
  walk(root, 0, false, false);
  // No blank lines at the start or end of a cell
  while (blocks.length && blocks[0].text === '') blocks.shift();
  while (blocks.length && blocks[blocks.length - 1].text === '') blocks.pop();
  return blocks;
}

// ─── Line builders ───

function setBody(doc: jsPDF, bold = false, italic = false) {
  doc.setFont(FONT, bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal');
  doc.setFontSize(BODY_PT);
}

function wrap(doc: jsPDF, text: string, width: number, bold = false, italic = false): string[] {
  setBody(doc, bold, italic);
  return doc.splitTextToSize(text, Math.max(width, 5)) as string[];
}

function htmlToLines(doc: jsPDF, html: string | undefined, width: number, italic = false): Line[] {
  const lines: Line[] = [];
  htmlToBlocks(html || '').forEach(blk => {
    const b = blk;
    const it = blk.italic || italic;
    const indent = b.level * 4;
    if (!b.text) { lines.push({ text: '' }); return; }
    if (b.marker) {
      setBody(doc, b.bold, it);
      const markerW = Math.max(doc.getTextWidth(b.marker) + 1.5, 4);
      const wrapped = wrap(doc, b.text, width - indent - markerW, b.bold, it);
      wrapped.forEach((t, i) => {
        if (i === 0) lines.push({ text: b.marker!, dx: indent, bold: b.bold, italic: it });
        // Text lines share the marker's top line on the first row
        lines.push({ text: t, dx: indent + markerW, bold: b.bold, italic: it, sameRow: i === 0 });
      });
    } else {
      wrap(doc, b.text, width - indent, b.bold, it).forEach(t => lines.push({ text: t, dx: indent, bold: b.bold, italic: it }));
    }
  });
  return lines;
}

// A list marker and its first text line share one printed row
type Row = Line[];
function toRows(lines: Line[]): Row[] {
  const rows: Row[] = [];
  lines.forEach(l => {
    if (l.sameRow && rows.length) rows[rows.length - 1].push(l);
    else rows.push([l]);
  });
  return rows;
}

/** Placeholder text for an empty field, printed in grey (same text the checklist shows on screen) */
function placeholderLines(doc: jsPDF, text: string | undefined, width: number): Line[] {
  if (!text) return [];
  return wrap(doc, text, width).map(t => ({ text: t, muted: true }));
}

// Same defaults DocumentView uses for column-block cells
const CELL_PLACEHOLDER: Record<string, string> = {
  heading: 'Heading...',
  'small-text': 'Small text...',
  'question-number': 'Q1, Q2...',
  'reference-number': 'Ref #...',
  explanation: 'Additional Explanation',
  'long-answer': 'Enter answer...',
  response: 'Enter response...',
};

const displayOption = (opt: string) => (opt === 'Not Applicable' ? 'NA' : opt);

function optionsFor(q: Question): { options: string[]; selected: string[] } | null {
  switch (q.answerType) {
    case 'yes-no':
    case 'yes-no-na': {
      const opts = q.options?.length ? q.options : q.answerType === 'yes-no' ? ['Yes', 'No'] : ['Yes', 'No', 'NA'];
      return { options: opts, selected: q.answer ? [q.answer] : [] };
    }
    case 'multiple-choice':
      return { options: q.options?.length ? q.options : [], selected: q.answer ? q.answer.split('|||').filter(Boolean) : [] };
    case 'dropdown':
      return { options: q.options?.length ? q.options : [], selected: q.answer ? [q.answer] : [] };
    case 'toggle':
      return { options: ['Yes', 'No'], selected: q.answer === 'true' ? ['Yes'] : q.answer === 'false' ? ['No'] : [] };
    default:
      return null;
  }
}

function responseLines(doc: jsPDF, q: Question, width: number): Line[] {
  const opt = optionsFor(q);
  if (opt) {
    const lines: Line[] = [];
    opt.options.forEach(o => {
      const isSel = opt.selected.includes(o);
      wrap(doc, displayOption(o), width - BOX - 1.5).forEach((t, i) => {
        lines.push(i === 0 ? { text: t, box: isSel ? 'checked' : 'empty' } : { text: t, dx: BOX + 1.5 });
      });
    });
    return lines;
  }
  if (q.showResponse === false) return [];
  if (q.answer && stripHtml(q.answer)) return htmlToLines(doc, q.answer, width);
  switch (q.answerType) {
    case 'none':
    case 'date':
    case 'file-upload':
      return [];
    case 'long-answer':
    case 'answer':
      return placeholderLines(doc, q.placeholder || 'Answer...', width);
    case 'amount':
      return placeholderLines(doc, '0.00', width);
    default:
      return placeholderLines(doc, 'Enter response...', width);
  }
}

// Explanation text, then the same "Last updated by … on … at …" line the checklist shows under it (DocumentView stores it
// under dv-exp-<question id>)
function explanationLines(doc: jsPDF, q: Question, width: number): Line[] {
  const lines = htmlToLines(doc, q.explanation, width);
  const stamp = attributionText(readAttribution(`dv-exp-${q.id}`));
  if (!stamp) return lines;
  setBody(doc);
  doc.setFontSize(SMALL_PT);
  const stampLines = (doc.splitTextToSize(stamp, width) as string[]).map(t => ({ text: t, muted: true, small: true }));
  return lines.concat(stampLines);
}

function columnCellLines(doc: jsPDF, c: { content: string; placeholder?: string; blockType?: string }, width: number): Line[] {
  return stripHtml(c.content)
    ? htmlToLines(doc, c.content, width)
    : placeholderLines(doc, c.placeholder || CELL_PLACEHOLDER[c.blockType ?? ''] || 'Enter text...', width);
}

function questionLines(doc: jsPDF, q: Question, width: number): Line[] {
  let lines: Line[];
  if (q.labelPlaceholder) {
    lines = stripHtml(q.labelAnswer)
      ? htmlToLines(doc, q.labelAnswer, width)
      : placeholderLines(doc, q.labelPlaceholder, width);
  } else {
    lines = htmlToLines(doc, q.text, width);
  }
  if (q.note) {
    lines = lines.concat(wrap(doc, `Note: ${stripHtml(q.note)}`, width, false, true).map(t => ({ text: t, italic: true })));
  }
  return lines;
}

// ─── Drawing ───

function drawCheckbox(doc: jsPDF, x: number, yTop: number, checked: boolean) {
  const by = yTop + (LINE_H - BOX) / 2 - 0.4;
  doc.setDrawColor(60);
  doc.setLineWidth(0.25);
  doc.rect(x, by, BOX, BOX);
  if (checked) {
    doc.setLineWidth(0.45);
    doc.line(x + 0.5, by + BOX * 0.55, x + BOX * 0.42, by + BOX - 0.5);
    doc.line(x + BOX * 0.42, by + BOX - 0.5, x + BOX - 0.4, by + 0.45);
  }
}

function drawLine(doc: jsPDF, l: Line, cellX: number, yTop: number) {
  setBody(doc, l.bold, l.italic);
  if (l.small) doc.setFontSize(SMALL_PT);
  doc.setTextColor(l.muted ? 150 : 20);
  let x = cellX + CELL_PAD + (l.dx ?? 0);
  if (l.box) {
    drawCheckbox(doc, x, yTop, l.box === 'checked');
    x += BOX + 1.5;
  }
  doc.text(l.text, x, yTop, { baseline: 'top' });
}

function newPage(doc: jsPDF): number {
  doc.addPage();
  return CONTENT_TOP;
}

/**
 * Draws one table row. All five columns start on the same top line. A row that
 * doesn't fit on the page continues on the next page.
 */
const BORDER_GREY = 200;

/** Left/right borders: every column edge, or only the outer edges for a full-width row */
function drawVerticals(doc: jsPDF, yFrom: number, yTo: number, xs: number[]) {
  doc.setDrawColor(BORDER_GREY);
  doc.setLineWidth(0.2);
  xs.forEach(x => doc.line(x, yFrom, x, yTo));
}

interface Cell { x: number; w: number; lines: Line[] }

/**
 * Draws one table row from its cells. Every cell starts on the same top line, and a left/right border is drawn at each
 * cell edge, so a merged cell (one spanning several columns) has none inside it. A row that doesn't fit on the page
 * continues on the next page.
 */
function drawRow(doc: jsPDF, y: number, cells: Cell[], opts: { innerBorders?: boolean } = {}): number {
  const rowsPerCell = cells.map(c => toRows(c.lines));
  const total = Math.max(1, ...rowsPerCell.map(r => r.length));
  const xs = opts.innerBorders === false ? [MARGIN, MARGIN + CONTENT_W] : [...cells.map(c => c.x), MARGIN + CONTENT_W];
  // Keep short rows together; long rows may split
  const fullH = total * LINE_H + ROW_PAD * 2;
  if (y + Math.min(fullH, LINE_H * 3 + ROW_PAD * 2) > PAGE_BOTTOM) y = newPage(doc);

  let idx = 0;
  while (idx < total) {
    const avail = Math.floor((PAGE_BOTTOM - y - ROW_PAD * 2) / LINE_H);
    const take = Math.max(1, Math.min(total - idx, avail));
    const chunkTop = y;
    doc.setDrawColor(BORDER_GREY);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    const top = y + ROW_PAD;
    rowsPerCell.forEach((rows, ci) => {
      rows.slice(idx, idx + take).forEach((row, ri) => row.forEach(l => drawLine(doc, l, cells[ci].x, top + ri * LINE_H)));
    });
    y = top + take * LINE_H + ROW_PAD;
    drawVerticals(doc, chunkTop, y, xs);
    idx += take;
    if (idx < total) {
      // Close the box before the row continues on the next page
      doc.setDrawColor(BORDER_GREY);
      doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
      y = newPage(doc);
    }
  }
  return y;
}

/** One full-width cell, for rows that are a single merged line (objective, section note) */
const fullWidthRow = (doc: jsPDF, html: string | undefined, italic = false): Cell[] =>
  [{ x: MARGIN, w: CONTENT_W, lines: htmlToLines(doc, html, CONTENT_W - CELL_PAD * 2, italic) }];

function drawSectionTitle(doc: jsPDF, y: number, text: string): number {
  doc.setFont(FONT, 'bold');
  doc.setFontSize(SECTION_PT);
  const lines = doc.splitTextToSize(text, CONTENT_W - 4) as string[];
  const h = lines.length * (LINE_H + 0.4) + 3;
  if (y + h + LINE_H * 3 > PAGE_BOTTOM) y = newPage(doc);
  doc.setFillColor(242, 242, 242);
  doc.setDrawColor(BORDER_GREY);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN, y, CONTENT_W, h, 'FD');
  doc.setTextColor(20);
  lines.forEach((t, i) => doc.text(t, MARGIN + 2, y + 1.5 + i * (LINE_H + 0.4), { baseline: 'top' }));
  return y + h;
}

/** "Dec 31, 2025" → "December 31, 2025", as prod prints it; anything unparseable is kept as is */
function longYearEnd(v: string): string {
  const d = new Date(v);
  return isNaN(d.getTime()) ? v : d.toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' });
}

// Prod's export header: client, "<code>-<checklist>", "Year ended: <date>", bold and left-aligned, then a rule. No page number.
function drawPageHeader(doc: jsPDF, meta: ChecklistExportMeta, title: string) {
  doc.setTextColor(20);
  doc.setFont(FONT, 'bold');
  doc.setFontSize(BODY_PT);
  const lines = [
    meta.clientName,
    meta.code ? `${meta.code}-${title}` : title,
    meta.yearEnd ? `Year ended: ${longYearEnd(meta.yearEnd)}` : '',
  ].filter(Boolean);
  lines.forEach((t, i) => doc.text((doc.splitTextToSize(t, CONTENT_W) as string[])[0], MARGIN, 10 + i * (LINE_H + 0.3), { baseline: 'top' }));
  doc.setDrawColor(20);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, HEADER_RULE_Y, PAGE_W - MARGIN, HEADER_RULE_Y);
}

// ─── Sign-off ───
// Same layout as the Conclusion block on screen: no column headings; each row is the role, then the person in bold with
// their title (and the sign-off date once signed) under the name. Unassigned roles read "Unassigned", as on screen.

const SIGNOFF_ROLES = [
  { id: 'preparer', label: 'Preparer' },
  { id: 'reviewer-1', label: '1st Reviewer' },
  { id: 'reviewer-2', label: '2nd Reviewer' },
  { id: 'admin', label: 'Admin' },
];

interface StoredSign { roleId: string; signedBy?: string; signedAt?: string; signedTitle?: string }
interface StoredSignOff { entries?: StoredSign[]; extraRows?: (StoredSign & { id: string })[]; title?: string }

// Used only when the Conclusion block hasn't rendered yet (no team names are known then)
function signOffFromStorage(checklist: Checklist): { title: string; rows: SignOffExportRow[] } {
  let data: StoredSignOff = {};
  try {
    const raw = localStorage.getItem(`checklist-signoff-v2:${checklist.id}`);
    data = raw ? JSON.parse(raw) : {};
  } catch { /* unreadable: empty sign-off */ }
  const fmt = (iso?: string) => {
    if (!iso) return undefined;
    const d = new Date(iso);
    return isNaN(d.getTime()) ? undefined : d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const toRow = (roleId: string, x?: StoredSign): SignOffExportRow => ({
    role: SIGNOFF_ROLES.find(r => r.id === roleId)?.label ?? roleId,
    name: x?.signedAt && x.signedBy ? x.signedBy : 'Unassigned',
    title: x?.signedAt ? x.signedTitle ?? '' : '',
    signedAt: fmt(x?.signedAt),
  });
  return {
    title: data.title ?? checklist.conclusionTitle ?? 'Conclusion',
    rows: [
      ...SIGNOFF_ROLES.map(r => toRow(r.id, data.entries?.find(e => e.roleId === r.id))),
      ...(data.extraRows ?? []).map(x => toRow(x.roleId, x)),
    ],
  };
}

const SIGN_ROLE_W = 40;

function drawSignOff(doc: jsPDF, y: number, checklist: Checklist): number {
  const data = getSignOff(checklist.id) ?? signOffFromStorage(checklist);
  const title = stripHtml(data.title) || 'Conclusion';
  y += 4;

  const nameW = CONTENT_W - SIGN_ROLE_W - CELL_PAD * 2;
  const rows: Cell[][] = data.rows.map(r => {
    const lines: Line[] = wrap(doc, r.name, nameW, true).map(t => ({ text: t, bold: true }));
    if (r.title) lines.push(...wrap(doc, r.title, nameW).map(t => ({ text: t, muted: true })));
    if (r.signedAt) lines.push(...wrap(doc, r.signedAt, nameW).map(t => ({ text: t, muted: true })));
    return [
      { x: MARGIN, w: SIGN_ROLE_W, lines: wrap(doc, r.role, SIGN_ROLE_W - CELL_PAD * 2).map(t => ({ text: t, muted: true })) },
      { x: MARGIN + SIGN_ROLE_W, w: CONTENT_W - SIGN_ROLE_W, lines },
    ];
  });

  // Keep the block (title + rows) on one page when it fits
  const blockH = LINE_H + 4 + rows.reduce((h, cells) => h + Math.max(...cells.map(c => c.lines.length)) * LINE_H + ROW_PAD * 2, 0);
  if (y + blockH > PAGE_BOTTOM && blockH < PAGE_BOTTOM - CONTENT_TOP) y = newPage(doc);
  y = drawSectionTitle(doc, y, title);
  rows.forEach(cells => { y = drawRow(doc, y, cells, { innerBorders: false }); });
  doc.setDrawColor(BORDER_GREY);
  doc.setLineWidth(0.2);
  doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
  return y;
}

// ─── Main ───

export function buildEngagementChecklistPdf(checklist: Checklist, meta: ChecklistExportMeta): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const title = stripHtml(checklist.title) || 'Checklist';
  let y = CONTENT_TOP;

  if (checklist.objective && stripHtml(checklist.objective)) {
    y = drawSectionTitle(doc, y, 'Objective');
    y = drawRow(doc, y, fullWidthRow(doc, checklist.objective));
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    y += 2;
  }

  const numbering = getSectionNumbering(checklist.sections);
  checklist.sections.forEach((section, sectionIdx) => {
    const { sectionNumber: sectionNo, flatStart } = numbering[sectionIdx];
    const flat = flatStart !== undefined ? flatNumbersFor(section, flatStart) : undefined;
    const showNum = !section.hideNumbering;
    const sTitle = stripHtml(section.title).replace(/^\s*\d+[.)]\s*/, '');
    // Hidden header (CR Dec 14): no section bar in the export either, as inside the engagement
    if (!section.hideHeader && !section.hideTitle && sTitle) {
      y += 2;
      y = drawSectionTitle(doc, y, showNum ? `${sectionNo}. ${sTitle}` : sTitle);
    } else {
      y += 2;
    }
    if (section.note && stripHtml(section.note)) {
      y = drawRow(doc, y, fullWidthRow(doc, section.note, true));
    }

    const drawQ = (q: Question, num: string, depth: number) => {
      const indent = depth * 3;

      // Column-block row: its own cells across the full width, as on screen (no number column)
      if (q.columnLayout?.cells?.length) {
        const cl = q.columnLayout;
        const n = cl.cells.length;
        const fr = cl.columnWidths?.length === n ? cl.columnWidths : Array(n).fill(1 / n);
        const sum = fr.reduce((a, b) => a + b, 0) || 1;
        let x = MARGIN;
        const cells: Cell[] = cl.cells.map((c, i) => {
          const w = (CONTENT_W * fr[i]) / sum;
          const cell = { x, w, lines: columnCellLines(doc, c, w - CELL_PAD * 2) };
          x += w;
          return cell;
        });
        y = drawRow(doc, y, cells);
        return;
      }

      // Same column widths as the checklist on screen; hidden columns are left out and the others widen, so a question
      // with only its text spans the whole row
      const { cols: visibleCols, widths } = rowColumnWidths(q);
      const colIndex: Record<RowCol, number> = { question: 1, response: 2, explanation: 3, reference: 4 };
      const spans: { col: number; x: number; w: number }[] = [{ col: 0, x: MARGIN, w: NUM_W }];
      let sx = MARGIN + NUM_W;
      visibleCols.forEach((c, i) => {
        const w = (CONTENT_W - NUM_W) * widths[i];
        spans.push({ col: colIndex[c], x: sx, w });
        sx += w;
      });
      const inner = (sp: { w: number }) => sp.w - CELL_PAD * 2;
      const cells: Cell[] = spans.map(sp => {
        let lines: Line[] = [];
        switch (sp.col) {
          case 0:
            lines = showNum ? [{ text: num }] : [];
            break;
          case 1:
            lines = questionLines(doc, q, inner(sp) - indent).map(l => ({ ...l, dx: (l.dx ?? 0) + indent }));
            break;
          case 2:
            lines = responseLines(doc, q, inner(sp));
            break;
          case 3:
            lines = stripHtml(q.explanation)
              ? explanationLines(doc, q, inner(sp))
              : placeholderLines(doc, q.explanationPlaceholder || 'Explanation', inner(sp));
            break;
          case 4:
            lines = stripHtml(q.reference)
              ? wrap(doc, stripHtml(q.reference), inner(sp)).filter(Boolean).map(t => ({ text: t }))
              : placeholderLines(doc, 'Ref', inner(sp));
            break;
        }
        return { x: sp.x, w: sp.w, lines };
      });
      y = drawRow(doc, y, cells);
    };

    section.questions.forEach((q, qi) => {
      // Hidden header: the question is a top-level number (2), subs 2.1
      const n = flat ? `${flat[qi] ?? ''}` : `${sectionNo}.${qi + 1}`;
      drawQ(q, n, 0);
      q.subQuestions?.forEach((sq, si) => {
        const sn = `${n}.${si + 1}`;
        drawQ(sq, sn, 1);
        sq.subQuestions?.forEach((ssq, ssi) => drawQ(ssq, `${sn}.${ssi + 1}`, 2));
      });
    });
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
  });

  if (!checklist.hideConclusion) drawSignOff(doc, y, checklist);

  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    drawPageHeader(doc, meta, title);
  }
  return doc;
}

export function exportEngagementChecklistAsPDF(checklist: Checklist, meta: ChecklistExportMeta) {
  const doc = buildEngagementChecklistPdf(checklist, meta);
  const title = stripHtml(checklist.title) || 'Checklist';
  doc.save(`${meta.engagementId}_${title}`.replace(/[^a-zA-Z0-9]+/g, '_').replace(/_+$/, '') + '.pdf');
}
