import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { openPegPactSettings } from "@/lib/pegPact";

// Shown in place of Global Templates when the firm is not a PEG/PACT subscriber (Settings › My Account › Firm Info).
// Same message and link as prod (Templates › Letters › Global Templates). "page" fills a content area; "panel" fits a side panel.
interface PegPactLicenseMessageProps {
  size?: "page" | "panel";
  hasDarkSecondary?: boolean;
  className?: string;
  // Called before Settings opens, so a side panel or sheet can close itself first.
  onBeforeOpenSettings?: () => void;
  // For pages outside the app shell (no Settings panel), e.g. the Workbook window: open Settings in a new tab.
  openSettingsInNewWindow?: boolean;
}

function Illustration({ size }: { size: "page" | "panel" }) {
  const s = size === "page" ? 1 : 0.55;
  const px = (n: number) => `${Math.round(n * s)}px`;
  const doc = "absolute rounded-[10px] bg-gradient-to-b from-white to-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.10)] dark:from-slate-700 dark:to-slate-800";
  const bubble = "absolute rounded-full bg-slate-200/80 dark:bg-slate-700/60";
  return (
    <div aria-hidden className="relative shrink-0" style={{ width: px(420), height: px(330) }}>
      {/* Backdrop circle */}
      <div className="absolute rounded-full bg-slate-200/70 dark:bg-slate-700/40" style={{ width: px(320), height: px(320), left: px(50), top: px(0) }} />
      {/* Bubbles */}
      <div className={bubble} style={{ width: px(32), height: px(32), left: px(18), top: px(30) }} />
      <div className={bubble} style={{ width: px(40), height: px(40), left: px(10), top: px(255) }} />
      <div className={bubble} style={{ width: px(28), height: px(28), right: px(60), top: px(10) }} />
      <div className={bubble} style={{ width: px(40), height: px(40), right: px(0), top: px(55) }} />
      <div className={bubble} style={{ width: px(24), height: px(24), right: px(30), top: px(240) }} />
      {/* Three documents */}
      <div className={doc} style={{ width: px(150), height: px(200), left: px(30), top: px(55), transform: "rotate(-24deg)" }} />
      <div className={doc} style={{ width: px(150), height: px(200), right: px(30), top: px(55), transform: "rotate(24deg)" }} />
      <div className={doc} style={{ width: px(150), height: px(210), left: px(135), top: px(25) }} />
      {/* Alert badge */}
      <div
        className="absolute flex items-center justify-center rounded-full bg-slate-500 dark:bg-slate-600"
        style={{ width: px(110), height: px(110), left: px(155), top: px(175) }}
      >
        <CircleAlert className="text-white" style={{ width: px(52), height: px(52) }} strokeWidth={1.75} />
      </div>
    </div>
  );
}

export function PegPactLicenseMessage({ size = "page", hasDarkSecondary = false, className, onBeforeOpenSettings, openSettingsInNewWindow = false }: PegPactLicenseMessageProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        size === "page" ? "h-full w-full gap-6 px-6 py-10" : "gap-3 px-4 py-8",
        className,
      )}
      data-testid="peg-pact-license-message"
    >
      <Illustration size={size} />
      <div className={cn("flex flex-col items-center", size === "page" ? "gap-2 max-w-md" : "gap-1.5 max-w-[300px]")}>
        <button
          type="button"
          onClick={() => { onBeforeOpenSettings?.(); openPegPactSettings(openSettingsInNewWindow); }}
          className={cn(
            "whitespace-nowrap font-semibold hover:underline focus:outline-none focus-visible:underline",
            size === "page" ? "text-base" : "text-[13px]",
            hasDarkSecondary ? "text-sky-300" : "text-[#1C63A6]",
          )}
        >
          Update PEG/PACT license information
        </button>
        <p
          className={cn(
            size === "page" ? "text-sm" : "text-xs",
            hasDarkSecondary ? "text-white/80" : "text-foreground",
          )}
        >
          for access to the Global Templates letters, checklists, notes to financial statements and reports
        </p>
      </div>
    </div>
  );
}
