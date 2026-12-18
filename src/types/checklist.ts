export type AnswerType = 'none' | 'yes-no' | 'yes-no-na' | 'multiple-choice' | 'date' | 'long-answer' | 'answer' | 'reference' | 'amount' | 'follow-up' | 'dropdown' | 'file-upload' | 'toggle';

export type CellBlockType = 'text' | 'heading' | 'small-text' | 'question-number' | 'response' | 'reference-number' | 'sub-items' | 'yes-no' | 'yes-no-na' | 'multiple-choice' | 'date' | 'long-answer' | 'answer' | 'amount' | 'dropdown' | 'toggle' | 'free-text' | 'explanation' | 'signoff';

export interface ColumnCell {
 id: string;
 content: string;
 blockType?: CellBlockType;
 subItems?: string[]; // for sub-items type
 placeholder?: string; // custom placeholder text
}

export type BorderStyle = 'none' | 'all' | 'separator' | 'top' | 'right' | 'bottom' | 'left';

export interface ColumnLayout {
 columns: number;
 cells: ColumnCell[];
 borders?: BorderStyle[];
 columnWidths?: number[]; // fractional widths, should sum to 1
}

export interface Assignee {
 id: string;
 name: string;
 initials: string;
 role: string;
 type: 'client' | 'staff';
 at?: string;
}

export interface Question {
 id: string;
 text: string;
 answerType: AnswerType;
 answer?: string;
 options?: string[];
 required: boolean;
 subQuestions?: Question[];
 note?: string;
 explanation?: string;
 reference?: string;
 assignedTo?: Assignee;
 answeredBy?: Assignee;
 isExpanded?: boolean;
 isUserAdded?: boolean; // Track if question was added by user in engagement mode
 showResponse?: boolean; // UI flag to show/hide response field
 showExplanation?: boolean; // UI flag to show/hide explanation field
 showReference?: boolean; // UI flag to show/hide reference field
 columnLayout?: ColumnLayout; // If present, renders as a column block row
 carriedForward?: boolean; // true when populated from prior year file via Luka
 placeholder?: string; // Custom placeholder text for the answer field
 explanationPlaceholder?: string; // Custom placeholder text for the explanation field
 labelPlaceholder?: string; // When set, renders the first (question text) column as an answer input
 labelAnswer?: string; // Stores the value typed when first column acts as answer input
}

export interface FormElement {
 id: string;
 type: 'empty' | 'text-input' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'button' | 'date';
 label?: string;
 placeholder?: string;
 options?: string[];
 buttonStyle?: 'icon-text' | 'text-only' | 'icon-only';
 icon?: string;
 value?: string;
}

export interface FormLayout {
 columns: number;
 elements: FormElement[];
}

export interface Section {
 id: string;
 title: string;
 questions: Question[];
 isExpanded: boolean;
 formLayout?: FormLayout;
 note?: string;
 isUserAdded?: boolean; // Track if section was added by user in engagement mode (absent = template section)
 hideNumbering?: boolean; // Per-section: hide this section's header number and its rows' numbers (absent = shown)
 hideTitle?: boolean; // Per-section: hide this section's title text (absent = shown)
 hideHeader?: boolean; // Per-section: hide the whole header bar in preview and inside an engagement; still shown in the template edit mode (absent = shown)
}

/** Optional column-header / select-option overrides for WorksheetView */
export interface WorksheetColumnConfig {
 col3Label?: string; // "Description" column header
 col3Editable?: boolean; // When true, col3 renders as a Textarea the user can type into
 col4Label?: string; // PSC / Status column header
 col4Options?: string[]; // Options for the status Select dropdown
 col5Label?: string; // Responses / Notes column header
}

export interface Checklist {
 id: string;
 title: string;
 description?: string;
 objective?: string;
 note?: string;
 conclusionTitle?: string; // HTML for the sign-off section header
 hideConclusion?: boolean; // The Conclusion (sign-off) section was deleted in the template builder; Add section > Conclusion brings it back (absent = shown, one per checklist)
 letterEdited?: boolean; // The letter's text was edited and saved in an engagement: the stored copy is kept on load, not replaced by the seeded letter
 sections: Section[];
 createdAt: Date;
 updatedAt: Date;
 /** If present, WorksheetView uses these column labels / options */
 worksheetConfig?: WorksheetColumnConfig;
}

export type GenerationScope = 'standard' | 'detailed';

export type NumberingFormat = 'number' | 'number-alphabet' | 'alphabet-number';

/** Format a question number based on the selected numbering format */
export const formatQuestionNumber = (
 format: NumberingFormat,
 sectionNumber: number,
 itemIndex: number,
 subItemIndex?: number,
 subSubItemIndex?: number
): string => {
 const toUpperAlpha = (num: number): string => {
 const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 return letters[(num - 1) % 26] || 'A';
 };
 const toLowerAlpha = (num: number): string => {
 const letters = 'abcdefghijklmnopqrstuvwxyz';
 return letters[(num - 1) % 26] || 'a';
 };

 switch (format) {
 case 'number':
 if (subSubItemIndex !== undefined && subItemIndex !== undefined) return `${sectionNumber}.${itemIndex + 1}.${subItemIndex + 1}.${subSubItemIndex + 1}`;
 if (subItemIndex !== undefined) return `${sectionNumber}.${itemIndex + 1}.${subItemIndex + 1}`;
 return `${sectionNumber}.${itemIndex + 1}`;
 case 'number-alphabet':
 if (subSubItemIndex !== undefined && subItemIndex !== undefined) return `${sectionNumber}.${toUpperAlpha(itemIndex + 1)}.${toLowerAlpha(subItemIndex + 1)}.${subSubItemIndex + 1}`;
 if (subItemIndex !== undefined) return `${sectionNumber}.${toUpperAlpha(itemIndex + 1)}.${toLowerAlpha(subItemIndex + 1)}`;
 return `${sectionNumber}.${toUpperAlpha(itemIndex + 1)}`;
 case 'alphabet-number':
 if (subSubItemIndex !== undefined && subItemIndex !== undefined) return `${toUpperAlpha(sectionNumber)}.${itemIndex + 1}.${toLowerAlpha(subItemIndex + 1)}.${subSubItemIndex + 1}`;
 if (subItemIndex !== undefined) return `${toUpperAlpha(sectionNumber)}.${itemIndex + 1}.${toLowerAlpha(subItemIndex + 1)}`;
 return `${toUpperAlpha(sectionNumber)}.${itemIndex + 1}`;
 default:
 if (subSubItemIndex !== undefined && subItemIndex !== undefined) return `${sectionNumber}.${itemIndex + 1}.${subItemIndex + 1}.${subSubItemIndex + 1}`;
 if (subItemIndex !== undefined) return `${sectionNumber}.${itemIndex + 1}.${subItemIndex + 1}`;
 return `${sectionNumber}.${itemIndex + 1}`;
 }
};

/**
 * Section numbering with hidden headers (CR, Dec 17 2026 - Praveen): a section whose header is hidden takes no number of its
 * own; its questions become top-level numbers that continue the count (section 2 hidden with 3 questions -> 2, 3, 4; the next
 * section is 5). Sub-questions follow (2.1, 2.1.1). Column-layout rows have no number and don't count. A hidden-header section
 * with Hide numbering uses no numbers. Sections with a header take one number each, as before.
 */
export interface SectionNumbering { sectionNumber: number; flatStart?: number; }
export const getSectionNumbering = (sections: Section[]): SectionNumbering[] => {
 let next = 1;
 return sections.map((s) => {
 if (s.hideHeader) {
 const start = next;
 if (!s.hideNumbering) next += s.questions.filter((q) => q && !q.columnLayout).length;
 return { sectionNumber: start, flatStart: start };
 }
 const n = next;
 next += 1;
 return { sectionNumber: n };
 });
};

/** Number of a row in a hidden-header section: the question itself is top level (2), its subs 2.1, 2.1.1 */
export const formatFlatQuestionNumber = (format: NumberingFormat, flatNumber: number, subIndex?: number, subSubIndex?: number): string => {
 if (subIndex === undefined) return format === 'alphabet-number' ? (('ABCDEFGHIJKLMNOPQRSTUVWXYZ')[(flatNumber - 1) % 26] || 'A') : `${flatNumber}`;
 return formatQuestionNumber(format, flatNumber, subIndex, subSubIndex);
};

/** Top-level number for each numbered row (non-column-layout) of a hidden-header section, keyed by question index */
export const flatNumbersFor = (section: Section, flatStart: number): (number | undefined)[] => {
 let n = flatStart;
 return section.questions.map((q) => (q && !q.columnLayout ? n++ : undefined));
};

/** Build a map of question ID → formatted number string from a checklist */
export const buildQuestionNumberMap = (
 checklist: Checklist,
 format: NumberingFormat = 'number'
): Map<string, string> => {
 const map = new Map<string, string>();
 const numbering = getSectionNumbering(checklist.sections);
 checklist.sections.forEach((section, sectionIdx) => {
 const { sectionNumber, flatStart } = numbering[sectionIdx];
 if (flatStart !== undefined) {
 const flat = flatNumbersFor(section, flatStart);
 section.questions.forEach((question, questionIdx) => {
 const fn = flat[questionIdx];
 if (fn === undefined) return;
 map.set(question.id, formatFlatQuestionNumber(format, fn));
 question.subQuestions?.forEach((sub, subIdx) => {
 map.set(sub.id, formatFlatQuestionNumber(format, fn, subIdx));
 sub.subQuestions?.forEach((subSub, subSubIdx) => map.set(subSub.id, formatFlatQuestionNumber(format, fn, subIdx, subSubIdx)));
 });
 });
 return;
 }
 section.questions.forEach((question, questionIdx) => {
 map.set(question.id, formatQuestionNumber(format, sectionNumber, questionIdx));
 if (question.subQuestions) {
 question.subQuestions.forEach((sub, subIdx) => {
 map.set(sub.id, formatQuestionNumber(format, sectionNumber, questionIdx, subIdx));
 if (sub.subQuestions) {
 sub.subQuestions.forEach((subSub, subSubIdx) => {
 map.set(subSub.id, formatQuestionNumber(format, sectionNumber, questionIdx, subIdx, subSubIdx));
 });
 }
 });
 }
 });
 });
 return map;
};

export interface AIEditOption {
 id: string;
 label: string;
 icon: string;
 action: (text: string) => string;
}
