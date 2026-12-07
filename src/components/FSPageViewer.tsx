import CoverPagePreview from "@/components/dashboard/workspace/CoverPagePreview";
import TableOfContentsPreview from "@/components/dashboard/workspace/TableOfContentsPreview";
import CompilationReportPreview from "@/components/dashboard/workspace/CompilationReportPreview";
import AuditorReportPreview from "@/components/dashboard/workspace/AuditorReportPreview";
import BalanceSheetPreview from "@/components/dashboard/workspace/BalanceSheetPreview";
import IncomeStatementPreview from "@/components/dashboard/workspace/IncomeStatementPreview";
import CashFlowsPreview from "@/components/dashboard/workspace/CashFlowsPreview";
import NotesPreview from "@/components/dashboard/workspace/NotesPreview";

export type FSPageType = 'cover' | 'toc' | 'bs' | 'is' | 'cf' | 'eq' | 'notes' | 'comp-report' | 'auditor-report';

interface FSPageViewerProps {
 pageType: FSPageType;
 isEditing?: boolean;
 isCompilation?: boolean;
 isUS?: boolean;
 engagementId?: string;
 /** The engagement's client name as a sentence shows it (entityNameFor "inline"): the report previews write it into their text. A preview keeps its own sample name when this is not given. */
 entityName?: string;
 /** The same name as a heading shows it (entityLinesFor): the cover and the statement headers hold `line1` as their editable name and write `line2` ("Operating as <Operating>") under it. */
 entityHeading?: { line1: string; line2?: string };
}

const FSPageContent = ({ pageType, isEditing, isCompilation, entityName, entityHeading }: FSPageViewerProps) => {
 const templateType = isCompilation ? 'compilation' : null;
 const headingName = entityHeading?.line1 ?? entityName;
 const headingLine2 = entityHeading?.line2;

 switch (pageType) {
 case 'cover':
 return <CoverPagePreview isEditMode={isEditing} templateType={templateType} entityName={headingName} entityLine2={headingLine2} />;
 case 'toc':
 return <TableOfContentsPreview />;
 case 'comp-report':
 return <CompilationReportPreview isEditMode={isEditing} entityName={entityName} />;
 case 'auditor-report':
 return <AuditorReportPreview entityName={entityName} />;
 case 'bs':
 return <BalanceSheetPreview isEditMode={isEditing} entityName={headingName} entityLine2={headingLine2} />;
 case 'is':
 case 'eq':
 return <IncomeStatementPreview isEditMode={isEditing} entityName={headingName} entityLine2={headingLine2} />;
 case 'cf':
 return <CashFlowsPreview isEditMode={isEditing} entityName={headingName} entityLine2={headingLine2} />;
 case 'notes':
 return <NotesPreview isEditMode={isEditing} entityName={headingName} entityLine2={headingLine2} />;
 default:
 return null;
 }
};

// Keyed by the name: the previews keep it in state, so another engagement's (or another choice's) name needs a fresh mount (the heading lines follow the same name, so the key covers them too).
const FSPageViewer = (props: FSPageViewerProps) => <FSPageContent key={props.entityName} {...props} />;

export default FSPageViewer;
