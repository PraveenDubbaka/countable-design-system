import { afterEach, describe, it, expect, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditButtonMicrosoft365, type EditButtonMicrosoft365Props } from "./edit-button-microsoft-365";
import { buttonVariants } from "./button";
import { cn } from "@/lib/utils";
import { MICROSOFT_365_APPS, type Microsoft365FileType } from "@/data/microsoft365Icons";

// React's act() only works with this flag set (Testing Library normally sets it).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FILE_TYPES = Object.keys(MICROSOFT_365_APPS) as Microsoft365FileType[];

// Written out in full on purpose: these are the exact labels the product asked for.
const EXPECTED_LABELS: Record<Microsoft365FileType, string> = {
  word: "Edit in Microsoft Word for the web",
  excel: "Edit in Microsoft Excel for the web",
  powerpoint: "Edit in Microsoft PowerPoint for the web",
};

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(props: EditButtonMicrosoft365Props) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<EditButtonMicrosoft365 {...props} />));
  mounted.push({ root, container });
  return { container, button: container.querySelector("button") as HTMLButtonElement };
}

afterEach(() => {
  while (mounted.length) {
    const { root, container } = mounted.pop()!;
    act(() => root.unmount());
    container.remove();
  }
});

describe("EditButtonMicrosoft365", () => {
  it.each(FILE_TYPES)("%s: the default label is the full Microsoft 365 product name", (fileType) => {
    const { button } = mount({ fileType });
    expect(button.textContent).toBe(EXPECTED_LABELS[fileType]);
  });

  it.each(FILE_TYPES)("%s: the label stays on one line (no wrapping)", (fileType) => {
    const { button } = mount({ fileType });
    expect(button.className).toContain("whitespace-nowrap");
  });

  it.each(FILE_TYPES)(
    "%s: shows Microsoft's official icon file (not a placeholder), decorative, never an inline <svg>",
    (fileType) => {
      const { container } = mount({ fileType });
      const icons = container.querySelectorAll("img");
      expect(icons).toHaveLength(1);
      // The official file must be present in src/assets/microsoft-365/ (a missing file
      // would silently fall back to the dashed placeholder, which must never ship).
      expect(container.querySelector("[data-placeholder]")).toBeNull();
      expect(icons[0].getAttribute("src")?.endsWith(`/${MICROSOFT_365_APPS[fileType].file}`)).toBe(true);
      expect(icons[0].getAttribute("aria-hidden")).toBe("true");
      // The artwork must come from Microsoft's file, never from hand-drawn inline SVG.
      expect(container.querySelector("svg")).toBeNull();
    },
  );

  it("is exactly the secondary Button variant, with no style overrides", () => {
    const { button } = mount({ fileType: "word" });
    expect(button.className).toBe(cn(buttonVariants({ variant: "secondary" })));
  });

  it("does not submit a surrounding form by default", () => {
    const { button } = mount({ fileType: "word" });
    expect(button.type).toBe("button");
  });

  it("calls onClick when enabled", () => {
    const onClick = vi.fn();
    const { button } = mount({ fileType: "excel", onClick });
    act(() => button.click());
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not call onClick when disabled", () => {
    const onClick = vi.fn();
    const { button } = mount({ fileType: "powerpoint", disabled: true, onClick });
    expect(button.disabled).toBe(true);
    act(() => button.click());
    expect(onClick).not.toHaveBeenCalled();
  });

  it("still accepts a custom label (the default is only a default)", () => {
    const { button } = mount({ fileType: "word", label: "Open in Word" });
    expect(button.textContent).toBe("Open in Word");
  });
});
