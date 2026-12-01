# Microsoft 365 application icons — files still needed

The official icon files are **not in this repo yet**. Until they are added,
`EditButtonMicrosoft365` (`src/components/ui/edit-button-microsoft-365.tsx`) shows a
dashed placeholder slot, and the Components page shows a warning listing what is missing.

Add these three files to this folder. Nothing else has to change: Vite picks them up at
build time, and the placeholders and the warning go away on their own.

| File             | Icon                                  | Format                                  | Size       |
| ---------------- | ------------------------------------- | --------------------------------------- | ---------- |
| `word.svg`       | Microsoft Word application icon       | SVG, Microsoft's unmodified vector file | 20 × 20 px |
| `excel.svg`      | Microsoft Excel application icon      | SVG, Microsoft's unmodified vector file | 20 × 20 px |
| `powerpoint.svg` | Microsoft PowerPoint application icon | SVG, Microsoft's unmodified vector file | 20 × 20 px |

The button renders the icon at 20 px (`h-5 w-5`). Microsoft draws these icons separately for
each size below 48 px, so use its 20 px version instead of scaling another one. If the pack
has no 20 px version, use the nearest size (16 or 24) and change `h-5 w-5` in the component
to match.

## Rules from Microsoft's CSPP guidance

- Use the **application** icons (Word, Excel, PowerPoint). They are for a button or control
  that opens the app. The file-type icons (docx / xlsx / pptx) are for showing a file in a list.
- Get the files from Microsoft only (Fluent 2 iconography → product launch icons, or the CSPP
  branding toolkit). Microsoft changes these icons over time, so always use the current set.
- Do not edit, recolor, crop, distort, add shadows or filters, or redraw / trace them. If an
  icon has to be resized or modified, Microsoft requires working from its vector source files.
- Do not drop the hand-drawn `WordDocIcon` / `XlsxIcon` (`src/components/icons/`) in here.
  They are not official Microsoft assets.

Sources:
[CSPP UI guidelines](https://learn.microsoft.com/microsoft-365/cloud-storage-partner-program/online/build-test-ship/ui-guidelines) ·
[CSPP trademarks and branding](https://learn.microsoft.com/en-us/microsoft-365/cloud-storage-partner-program/online/branding) ·
[Fluent 2 iconography](https://fluent2.microsoft.design/iconography)
