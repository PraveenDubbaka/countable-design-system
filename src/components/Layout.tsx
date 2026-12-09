import { Sidebar } from '@/components/Sidebar';
import { GlobalHeader } from '@/components/GlobalHeader';
import { PegPactLicenseMessage } from '@/components/PegPactLicenseMessage';
import { usePegPactSubscribed, useTemplatesGlobalTabActive } from '@/lib/pegPact';


interface LayoutProps {
 children: React.ReactNode;
 title?: string;
 headerContent?: React.ReactNode;
 showActions?: boolean;
 showBackButton?: boolean;
 onBack?: () => void;
 hideSidebar?: boolean;
}

export function Layout({ children, title, headerContent, showActions = false, showBackButton = false, onBack, hideSidebar = false }: LayoutProps) {
 // Templates page on a Global Templates tab while the firm has no PEG/PACT licence: the content area shows the licence
 // message instead of the template (the page stays mounted underneath so its state survives switching tabs).
 const pegPactSubscribed = usePegPactSubscribed();
 const globalTabActive = useTemplatesGlobalTabActive();
 const showPegPactMessage = !hideSidebar && !pegPactSubscribed && globalTabActive;
 return (
 <div className="flex h-screen" style={{ backgroundImage: 'url(/portal-bg.svg)', backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }}>
 {!hideSidebar && (
 <Sidebar
 pageTitle={title}
 showBackButton={showBackButton}
 onBack={onBack}
 />
 )}

 <div className="layout-content flex-1 flex flex-col overflow-hidden">
 {/* Global Header - transparent so gradient shows through */}
 <div className="header-wrapper overflow-hidden">
 <GlobalHeader title={title} headerContent={headerContent} />
 </div>

 {/* Content area: transparent flex row — each card floats on gradient */}
 <div className="content-wrapper flex flex-1 overflow-hidden">
 <div id="sidebar-secondary-portal" className="flex shrink-0 h-full" />
 <main className={`app-main flex-1 overflow-auto text-foreground rounded-xl bg-background shadow-[0_4px_24px_rgba(0,0,0,0.35)] mb-1 ${hideSidebar ? '' : 'mr-1'}`}>
 {showPegPactMessage && <PegPactLicenseMessage size="page" />}
 <div className={showPegPactMessage ? 'hidden' : 'contents'}>{children}</div>
 </main>
 <div id="right-panel-portal" className="flex shrink-0 h-full pb-1" />
 </div>
 </div>
 </div>
 );
}
