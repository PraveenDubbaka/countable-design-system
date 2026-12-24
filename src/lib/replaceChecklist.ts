import type { Checklist, Question } from '@/types/checklist';

// Replace checklist inside an engagement (CPT-19450): answers, explanations and references carry forward for matching questions only.
// Matching (confirmed by Praveen, Dec 24 2026) means the same question text (formatting and case ignored) and the same answer type.

type Refs = { references?: unknown[]; reference?: unknown };

const plain = (html?: string) => {
  const el = document.createElement('div');
  el.innerHTML = html ?? '';
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
};

const hasText = (html?: string) => plain(html) !== '';
const hasRef = (q: Question) => { const r = q as Refs; return !!(r.references?.length || r.reference); };
/** A question the user has worked on: it has any of an answer, an explanation or a reference */
const hasWork = (q: Question) => q.answerType !== 'none' && (hasText(q.answer) || hasText(q.explanation) || hasRef(q));

const matchKey = (q: Question) => `${q.answerType}|${plain(q.text)}`;

interface Entry { q: Question; path: string; key: string }

const flatten = (checklist: Checklist): Entry[] => {
  const out: Entry[] = [];
  const walk = (qs: Question[], parent: string) => qs.forEach(q => {
    const key = matchKey(q);
    const path = `${parent}>${key}`;
    out.push({ q, path, key });
    if (q.subQuestions) walk(q.subQuestions, path);
  });
  checklist.sections.forEach(s => walk(s.questions, plain(s.title)));
  return out;
};

export interface ChecklistReplacement {
  /** The new checklist, with the matching answers filled in */
  checklist: Checklist;
  carried: number;
  notCarried: number;
}

export function buildChecklistReplacement(current: Checklist, next: Checklist): ChecklistReplacement {
  const worked = flatten(current).filter(e => hasWork(e.q));
  const targets = flatten(next).filter(e => plain(e.q.text) !== '');
  const source = new Map<Question, Question>(); // new question -> current question
  const used = new Set<Question>();

  // Same place in the checklist first, then the same question wherever it moved to
  (['path', 'key'] as const).forEach(by => worked.forEach(w => {
    if (used.has(w.q)) return;
    const target = targets.find(t => !source.has(t.q) && t[by] === w[by]);
    if (target) { source.set(target.q, w.q); used.add(w.q); }
  }));

  const fill = (qs: Question[]): Question[] => qs.map(q => {
    const from = source.get(q);
    const subQuestions = q.subQuestions ? fill(q.subQuestions) : q.subQuestions;
    if (q.answerType === 'none') return { ...q, subQuestions };
    const refs = from as (Question & Refs) | undefined;
    // The template itself starts blank: sample answers stored in the prototype's library are not part of it
    return {
      ...q,
      subQuestions,
      answer: from?.answer ?? '',
      explanation: from?.explanation ?? '',
      reference: refs?.reference,
      references: refs?.references ?? [],
      ...(from?.showExplanation !== undefined ? { showExplanation: from.showExplanation } : {}),
      ...(from?.showReference !== undefined ? { showReference: from.showReference } : {}),
    } as Question;
  });

  return {
    checklist: { ...next, sections: next.sections.map(s => ({ ...s, questions: fill(s.questions) })) },
    carried: used.size,
    notCarried: worked.length - used.size,
  };
}
