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
 /** The engagement's client name as the deliverables show it (entityNameFor "inline"); a preview keeps its own sample name when this is not given. */
 entityName?: string;
}

const FSPageContent = ({ pageType, isEditing, isCompilation, entityName }: FSPageViewerProps) => {
 const templateType = isCompilation ? 'compilation' : null;

 switch (pageType) {
 case 'cover':
 return <CoverPagePreview isEditMode={isEditing} templateType={templateType} entityName={entityName} />;
 case 'toc':
 return <TableOfContentsPreview />;
 case 'comp-report':
 return <CompilationReportPreview isEditMode={isEditing} entityName={entityName} />;
 case 'auditor-report':
 return <AuditorReportPreview entityName={entityName} />;
 case 'bs':
 return <BalanceSheetPreview isEditMode={isEditing} entityName={entityName} />;
 case 'is':
 case 'eq':
 return <IncomeStatementPreview isEditMode={isEditing} entityName={entityName} />;
 case 'cf':
 return <CashFlowsPreview isEditMode={isEditing} entityName={entityName} />;
 case 'notes':
 return <NotesPreview isEditMode={isEditing} entityName={entityName} />;
 default:
 return null;
 }
};

// Keyed by the name: the previews keep it in state, so another engagement's (or another choice's) name needs a fresh mount.
const FSPageViewer = (props: FSPageViewerProps) => <FSPageContent key={props.entityName} {...props} />;

export default FSPageViewer;
