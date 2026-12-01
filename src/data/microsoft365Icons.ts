// Registry for the official Microsoft 365 application icons used by
// <EditButtonMicrosoft365 />.
//
// The icons are Microsoft's own, unmodified SVG files in src/assets/microsoft-365/ under
// the file names below; the source URLs and checksums are in that folder's README.md. Vite
// picks them up at build time. If one is ever missing, the button shows a dashed
// placeholder instead of failing the build.
// Never draw, trace, recolor, optimize or crop these icons.

export type Microsoft365FileType = "word" | "excel" | "powerpoint";

export interface Microsoft365App {
  /** Product name that follows "Microsoft" in the label ("Edit in Microsoft Word for the web"). Also the docs column heading. */
  appName: string;
  /** File name expected in MICROSOFT_365_ICON_DIR. */
  file: string;
}

/** Repo-relative folder that holds the official icon files (shown in placeholder labels). */
export const MICROSOFT_365_ICON_DIR = "src/assets/microsoft-365";

export const MICROSOFT_365_APPS: Record<Microsoft365FileType, Microsoft365App> = {
  word: { appName: "Word", file: "word.svg" },
  excel: { appName: "Excel", file: "excel.svg" },
  powerpoint: { appName: "PowerPoint", file: "powerpoint.svg" },
};

// import.meta.glob needs a literal pattern, so this path repeats MICROSOFT_365_ICON_DIR.
// If the folder has no SVGs the result is simply an empty object — the build never fails.
const officialIcons = import.meta.glob<string>("/src/assets/microsoft-365/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** URL of the official icon for a file type, or undefined if the file is missing. */
export function getMicrosoft365IconUrl(fileType: Microsoft365FileType): string | undefined {
  const { file } = MICROSOFT_365_APPS[fileType];
  const path = Object.keys(officialIcons).find((p) => p.endsWith(`/${file}`));
  return path ? officialIcons[path] : undefined;
}
