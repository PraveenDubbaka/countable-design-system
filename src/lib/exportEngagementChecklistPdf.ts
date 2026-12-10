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
import { readAttribution, attributionText } from '@/components/ui/AttributedComment';

export interface ChecklistExportMeta {
  clientName: string;
  engagementId: string;
  yearEnd?: string;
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
const SECTION_PT = 10;
const LINE_H = 4.2;
const ROW_PAD = 2;
const BOX = 2.6; // checkbox size

// # | Question | Response | Explanation | Reference
const COLS = [
  { key: 'num', w: 12 },
  { key: 'q', w: 76 },
  { key: 'resp', w: 30 },
  { key: 'expl', w: 42 },
  { key: 'ref', w: 20 },
] as const;
const CELL_PAD = 1.5;
const colX = (i: number) => MARGIN + COLS.slice(0, i).reduce((s, c) => s + c.w, 0);
const colInnerW = (i: number) => COLS[i].w - CELL_PAD * 2;

// One printed line inside a cell
interface Line {
  text: string;
  dx?: number; // indent from the cell's inner left edge
  bold?: boolean;
  italic?: boolean;
  box?: 'checked' | 'empty'; // checkbox drawn before the text
  sameRow?: boolean; // prints on the previous line's row (list text after its marker)
  muted?: boolean; // placeholder text for an empty field, printed in grey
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

/** A block of text from rich-text HTML: a paragraph or a list item with its marker */
interface TextBlock { text: string; marker?: string; level: number; bold?: boolean }

function htmlToBlocks(html: string): TextBlock[] {
  if (!html) return [];
  if (!/<[a-z][\s\S]*>/i.test(html) || typeof DOMParser === 'undefined') {
    return stripHtml(html).split('\n').filter(l => l.trim()).map(text => ({ text, level: 0 }));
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

  const walk = (node: Element, level: number) => {
    let inline = '';
    const flush = (bold = false) => {
      const t = clean(inline);
      if (t) blocks.push({ text: t, level, bold });
      inline = '';
    };
    node.childNodes.forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) { inline += child.textContent; return; }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') { flush(); return; }
      if (tag === 'ol' || tag === 'ul') {
        flush();
        const ordered = tag === 'ol';
        const type = el.getAttribute('type') || '1';
        let n = parseInt(el.getAttribute('start') || '1', 10) || 1;
        Array.from(el.children).forEach(li => {
          if (li.tagName.toLowerCase() !== 'li') return;
          // Text of the item without nested lists; nested lists follow as deeper blocks
          const clone = li.cloneNode(true) as Element;
          clone.querySelectorAll('ol,ul').forEach(x => x.remove());
          blocks.push({ text: clean(clone.textContent || ''), marker: listMarker(type, n, ordered), level, bold: isAllBold(clone) });
          li.querySelectorAll(':scope > ol, :scope > ul').forEach(sub => walk(Object.assign(document.createElement('div'), { innerHTML: sub.outerHTML }), level + 1));
          n += 1;
        });
        return;
      }
      if (['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'].includes(tag)) {
        flush();
        if (el.querySelector('ol,ul,p,div')) { walk(el, level); return; }
        const t = clean(el.textContent || '');
        if (t) blocks.push({ text: t, level, bold: /^h[1-6]$/.test(tag) || isAllBold(el) });
        return;
      }
      inline += el.textContent || '';
    });
    flush();
  };
  walk(root, 0);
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
  htmlToBlocks(html || '').forEach(b => {
    const indent = b.level * 4;
    if (b.marker) {
      setBody(doc, b.bold, italic);
      const markerW = Math.max(doc.getTextWidth(b.marker) + 1.5, 4);
      const wrapped = wrap(doc, b.text, width - indent - markerW, b.bold, italic);
      wrapped.forEach((t, i) => {
        if (i === 0) lines.push({ text: b.marker!, dx: indent, bold: b.bold, italic });
        // Text lines share the marker's top line on the first row
        lines.push({ text: t, dx: indent + markerW, bold: b.bold, italic, sameRow: i === 0 });
      });
    } else {
      wrap(doc, b.text, width - indent, b.bold, italic).forEach(t => lines.push({ text: t, dx: indent, bold: b.bold, italic }));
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

function responseLines(doc: jsPDF, q: Question): Line[] {
  const width = colInnerW(2);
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
function explanationLines(doc: jsPDF, q: Question): Line[] {
  const width = colInnerW(3);
  const lines = htmlToLines(doc, q.explanation, width);
  const stamp = attributionText(readAttribution(`dv-exp-${q.id}`));
  return stamp ? lines.concat(placeholderLines(doc, stamp, width)) : lines;
}

function questionLines(doc: jsPDF, q: Question): Line[] {
  const width = colInnerW(1);
  let lines: Line[];
  if (q.columnLayout?.cells?.length) {
    lines = q.columnLayout.cells.flatMap(c =>
      stripHtml(c.content)
        ? htmlToLines(doc, c.content, width)
        : placeholderLines(doc, c.placeholder || CELL_PLACEHOLDER[c.blockType ?? ''] || 'Enter text...', width),
    );
  } else if (q.labelPlaceholder) {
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
const TABLE_XS = [...COLS.map((_, i) => colX(i)), MARGIN + CONTENT_W];
const OUTER_XS = [MARGIN, MARGIN + CONTENT_W];

function drawRow(doc: jsPDF, y: number, cols: Line[][], opts: { merged?: boolean } = {}): number {
  const rowsPerCol = cols.map(toRows);
  const total = Math.max(1, ...rowsPerCol.map(r => r.length));
  // Keep short rows together; long rows may split
  const fullH = total * LINE_H + ROW_PAD * 2;
  if (y + Math.min(fullH, LINE_H * 3 + ROW_PAD * 2) > PAGE_BOTTOM) y = newPage(doc);

  let idx = 0;
  let first = true;
  while (idx < total) {
    const avail = Math.floor((PAGE_BOTTOM - y - ROW_PAD * 2) / LINE_H);
    const take = Math.max(1, Math.min(total - idx, avail));
    const chunkTop = y;
    doc.setDrawColor(BORDER_GREY);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    const top = y + ROW_PAD;
    rowsPerCol.forEach((rows, ci) => {
      rows.slice(idx, idx + take).forEach((row, ri) => row.forEach(l => drawLine(doc, l, colX(ci), top + ri * LINE_H)));
    });
    y = top + take * LINE_H + ROW_PAD;
    drawVerticals(doc, chunkTop, y, opts.merged ? OUTER_XS : TABLE_XS);
    idx += take;
    first = false;
    if (idx < total) {
      // Close the box before the row continues on the next page
      doc.setDrawColor(BORDER_GREY);
      doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
      y = newPage(doc);
    }
  }
  return y;
}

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

function drawPageHeader(doc: jsPDF, meta: ChecklistExportMeta, title: string, page: number, total: number) {
  const right = PAGE_W - MARGIN;
  doc.setTextColor(20);
  doc.setFont(FONT, 'bold');
  doc.setFontSize(BODY_PT);
  const leftW = CONTENT_W * 0.62;
  const client = (doc.splitTextToSize(meta.clientName, leftW) as string[])[0];
  doc.text(client, MARGIN, 11, { baseline: 'top' });
  doc.setFont(FONT, 'normal');
  const t = (doc.splitTextToSize(title, leftW) as string[])[0];
  doc.text(t, MARGIN, 11 + LINE_H + 0.6, { baseline: 'top' });

  doc.text(meta.engagementId, right, 11, { baseline: 'top', align: 'right' });
  if (meta.yearEnd) doc.text(`Year end: ${meta.yearEnd}`, right, 11 + LINE_H + 0.6, { baseline: 'top', align: 'right' });
  doc.text(`Page ${page} of ${total}`, right, 11 + (LINE_H + 0.6) * 2, { baseline: 'top', align: 'right' });

  doc.setDrawColor(120);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, HEADER_RULE_Y, right, HEADER_RULE_Y);
}

// ─── Sign-off ───

const SIGNOFF_ROLES = [
  { id: 'preparer', label: 'Preparer' },
  { id: 'reviewer-1', label: '1st Reviewer' },
  { id: 'reviewer-2', label: '2nd Reviewer' },
  { id: 'admin', label: 'Admin' },
];

interface StoredSign { roleId: string; signedBy?: string; signedAt?: string; signedTitle?: string }
interface StoredSignOff { entries?: StoredSign[]; extraRows?: (StoredSign & { id: string })[]; title?: string }

function loadSignOff(checklistId: string): StoredSignOff {
  try {
    const raw = localStorage.getItem(`checklist-signoff-v2:${checklistId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const fmtDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Sign-off table columns: Role | Name | Title | Date
const SIGN_COLS = [40, 60, 50, 30];

function drawSignOff(doc: jsPDF, y: number, checklist: Checklist): number {
  const data = loadSignOff(checklist.id);
  const title = stripHtml(data.title ?? checklist.conclusionTitle) || 'Conclusion';
  y += 4;

  const rows: string[][] = [['Role', 'Name', 'Title', 'Date']];
  SIGNOFF_ROLES.forEach(r => {
    const e = data.entries?.find(x => x.roleId === r.id);
    rows.push([r.label, e?.signedBy ?? '', e?.signedTitle ?? '', fmtDate(e?.signedAt)]);
    (data.extraRows ?? []).filter(x => x.roleId === r.id).forEach(x => {
      rows.push([r.label, x.signedBy ?? '', x.signedTitle ?? '', fmtDate(x.signedAt)]);
    });
  });

  // Keep the sign-off block (title + table) on one page when it fits
  const prepared = rows.map((cells, ri) => {
    const wrapped = cells.map((c, ci) => wrap(doc, c, SIGN_COLS[ci] - CELL_PAD * 2, ri === 0));
    return { wrapped, h: Math.max(1, ...wrapped.map(w => w.length)) * LINE_H + ROW_PAD * 2 };
  });
  const blockH = LINE_H + 4 + prepared.reduce((s, r) => s + r.h, 0);
  if (y + blockH > PAGE_BOTTOM && blockH < PAGE_BOTTOM - CONTENT_TOP) y = newPage(doc);
  y = drawSectionTitle(doc, y, title);

  prepared.forEach(({ wrapped, h }, ri) => {
    const isHead = ri === 0;
    if (y + h > PAGE_BOTTOM) y = newPage(doc);
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    let x = MARGIN;
    wrapped.forEach((lines, ci) => {
      setBody(doc, isHead);
      doc.setTextColor(20);
      lines.forEach((t, li) => doc.text(t, x + CELL_PAD, y + ROW_PAD + li * LINE_H, { baseline: 'top' }));
      x += SIGN_COLS[ci];
    });
    let vx = MARGIN;
    drawVerticals(doc, y, y + h, [MARGIN, ...SIGN_COLS.map(w => (vx += w))]);
    y += h;
  });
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
    y = drawRow(doc, y, [[], htmlToLines(doc, checklist.objective, CONTENT_W - COLS[0].w - CELL_PAD * 2), [], [], []], { merged: true });
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y);
    y += 2;
  }

  let sectionNo = 0;
  checklist.sections.forEach(section => {
    sectionNo += 1;
    const showNum = !section.hideNumbering;
    const sTitle = stripHtml(section.title).replace(/^\s*\d+[.)]\s*/, '');
    if (!section.hideTitle && sTitle) {
      y += 2;
      y = drawSectionTitle(doc, y, showNum ? `${sectionNo}. ${sTitle}` : sTitle);
    } else {
      y += 2;
    }
    if (section.note && stripHtml(section.note)) {
      y = drawRow(doc, y, [[], htmlToLines(doc, section.note, CONTENT_W - COLS[0].w - CELL_PAD * 2, true), [], [], []], { merged: true });
    }

    const drawQ = (q: Question, num: string, depth: number) => {
      const indent = depth * 3;
      const numLines: Line[] = showNum ? [{ text: num, dx: 0 }] : [];
      const qLines = questionLines(doc, q).map(l => ({ ...l, dx: (l.dx ?? 0) + indent }));
      y = drawRow(
        doc,
        y,
        [
          numLines,
          qLines,
          responseLines(doc, q),
          q.showExplanation === false
            ? []
            : stripHtml(q.explanation)
              ? explanationLines(doc, q)
              : placeholderLines(doc, q.explanationPlaceholder || 'Explanation', colInnerW(3)),
          q.showReference === false
            ? []
            : stripHtml(q.reference)
              ? wrap(doc, stripHtml(q.reference), colInnerW(4)).filter(Boolean).map(t => ({ text: t }))
              : placeholderLines(doc, 'Ref', colInnerW(4)),
        ],
      );
    };

    section.questions.forEach((q, qi) => {
      const n = `${sectionNo}.${qi + 1}`;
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

  drawSignOff(doc, y, checklist);

  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    drawPageHeader(doc, meta, title, p, total);
  }
  return doc;
}

export function exportEngagementChecklistAsPDF(checklist: Checklist, meta: ChecklistExportMeta) {
  const doc = buildEngagementChecklistPdf(checklist, meta);
  const title = stripHtml(checklist.title) || 'Checklist';
  doc.save(`${meta.engagementId}_${title}`.replace(/[^a-zA-Z0-9]+/g, '_').replace(/_+$/, '') + '.pdf');
}
