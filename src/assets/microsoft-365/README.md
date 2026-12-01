# Microsoft 365 application icons

Microsoft's official application (product) icons for Word, Excel and PowerPoint, used by
`EditButtonMicrosoft365` (`src/components/ui/edit-button-microsoft-365.tsx`). They are
Microsoft's own files, saved unchanged.

**Do not edit, recolor, optimize, crop or redraw them.**

| File             | Downloaded from (Microsoft Fluent UI, on Microsoft's Office CDN)                                                              | Size       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `word.svg`       | https://res-1.cdn.office.net/files/fabric-cdn-prod_20251008.001/assets/brand-icons/product/svg/word_20x1.svg                  | 20 × 20 px |
| `excel.svg`      | https://res-1.cdn.office.net/files/fabric-cdn-prod_20251008.001/assets/brand-icons/product/svg/excel_20x1.svg                 | 20 × 20 px |
| `powerpoint.svg` | https://res-1.cdn.office.net/files/fabric-cdn-prod_20251008.001/assets/brand-icons/product/svg/powerpoint_20x1.svg            | 20 × 20 px |

Downloaded 2026-12-01 and saved byte-for-byte. Check with `shasum -a 256 *.svg` in this folder:

```
66a0eff48e679e65d01d7d3aca50b85383a3f9104d183eb68af9f6d3969bf07b  word.svg
199d958737de52d7c9dbd10abaefb4186271fe467816b7ceb0768fed11370945  excel.svg
92b8131fe63cc3b14995b8e815235682bad11a952ea9501de8ab0eb1fe4187bb  powerpoint.svg
```

The domain is Microsoft's (`res-1.cdn.office.net`; its TLS certificate is issued to Microsoft
Corporation). The build is the one that Microsoft's
[Fluent UI "Microsoft 365 Product Icons"](https://developer.microsoft.com/en-us/fluentui#/styles/web/m365-product-icons)
page links to, and that page lists 20 × 20 px SVGs. The button renders them at 20 px (`h-5 w-5`).

## This is the current set (October 2025 redesign)

Microsoft introduced redesigned Microsoft 365 app icons in October 2025
([announcement, 16 Oct 2025](https://techcommunity.microsoft.com/blog/microsoft365insiderblog/new-microsoft-365-icons-for-the-ai-era/4458674)).
These files are that set, not the 2018–2024 one:

- the CDN build is dated 2025-10-08 (files last modified 2025-10-09), after the redesign launched;
- all three differ from the September 2024 build (`fabric-cdn-prod_20240925.001`), which is the old flat design;
- they match the artwork in the announcement: Word as a "W" on blue-violet gradient layers, Excel in
  layered greens, PowerPoint as a "P" over a circle.

## Rules (Microsoft CSPP)

- Use the **application** icons, and only on a control that opens the app. The file-type icons
  (docx / xlsx / pptx) are for showing a file in a list.
- Do not edit, recolor, crop, distort, add shadows or filters, or redraw / trace them. If an icon
  has to be resized or modified, Microsoft requires working from its vector source files.
- The build must serve them exactly as saved. Vite would otherwise rewrite small SVGs (whitespace,
  quotes) when inlining them as data URIs, so `vite.config.ts` opts this folder out of inlining.
- Use is subject to Microsoft's [assets license agreement](https://aka.ms/fluentui-assets-license) (PDF).
- Do not put the hand-drawn `WordDocIcon` / `XlsxIcon` (`src/components/icons/`) in here.
  They are not official Microsoft assets.

## Updating

Microsoft changes these icons over time. To update, take the new files from the same Fluent UI page,
replace the three files byte-for-byte, and update the URLs and checksums above. If a file is ever
missing, the button shows a dashed placeholder instead of an icon, and the Components page shows a warning.

Sources:
[CSPP UI guidelines](https://learn.microsoft.com/microsoft-365/cloud-storage-partner-program/online/build-test-ship/ui-guidelines) ·
[CSPP trademarks and branding](https://learn.microsoft.com/en-us/microsoft-365/cloud-storage-partner-program/online/branding) ·
[Fluent UI product icons](https://developer.microsoft.com/en-us/fluentui#/styles/web/m365-product-icons)
