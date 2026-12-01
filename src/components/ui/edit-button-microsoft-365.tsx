import * as React from "react";
import { Button, type ButtonProps } from "./button";
import {
  MICROSOFT_365_APPS,
  MICROSOFT_365_ICON_DIR,
  getMicrosoft365IconUrl,
  type Microsoft365FileType,
} from "@/data/microsoft365Icons";

export interface EditButtonMicrosoft365Props
  extends Omit<ButtonProps, "variant" | "size" | "asChild" | "children"> {
  /** Which Microsoft 365 app the file opens in. Picks the official icon and the label. */
  fileType: Microsoft365FileType;
  /**
   * Visible label. Defaults to the full Microsoft 365 product name:
   * "Edit in Microsoft Word for the web", "Edit in Microsoft Excel for the web",
   * "Edit in Microsoft PowerPoint for the web".
   */
  label?: React.ReactNode;
}

/**
 * Edit button – Microsoft 365.
 * Use when opening a file in Microsoft 365 for the web (WOPI).
 *
 * Built on the secondary Button variant, with no style overrides, so size (h-9), radius
 * (10px), typography and the default / hover / focus / disabled states all come from the
 * existing design-system tokens.
 *
 * The icon is Microsoft's own application icon (src/assets/microsoft-365/, see its README),
 * rendered as an unmodified <img>: never inlined, redrawn, recolored, cropped or filtered.
 * If an icon file is ever missing, a dashed placeholder slot is rendered instead.
 */
const EditButtonMicrosoft365 = React.forwardRef<HTMLButtonElement, EditButtonMicrosoft365Props>(
  ({ fileType, label, className, ...props }, ref) => {
    const { appName, file } = MICROSOFT_365_APPS[fileType];
    const iconUrl = getMicrosoft365IconUrl(fileType);

    return (
      <Button
        ref={ref}
        type="button"
        variant="secondary"
        className={className}
        data-file-type={fileType}
        {...props}
      >
        {iconUrl ? (
          <img src={iconUrl} alt="" aria-hidden="true" draggable={false} className="h-5 w-5 shrink-0" />
        ) : (
          <span
            aria-hidden="true"
            data-placeholder="true"
            title={`Placeholder: add the official ${appName} icon at ${MICROSOFT_365_ICON_DIR}/${file}`}
            className="h-5 w-5 shrink-0 rounded-sm border border-dashed border-muted-foreground/60"
          />
        )}
        {label ?? `Edit in Microsoft ${appName} for the web`}
      </Button>
    );
  },
);
EditButtonMicrosoft365.displayName = "EditButtonMicrosoft365";

export { EditButtonMicrosoft365 };
