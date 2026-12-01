import { afterEach, describe, it, expect, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditButtonMicrosoft365, type EditButtonMicrosoft365Props } from "./edit-button-microsoft-365";
import { MICROSOFT_365_APPS, type Microsoft365FileType } from "@/data/microsoft365Icons";

// React's act() only works with this flag set (Testing Library normally sets it).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FILE_TYPES = Object.keys(MICROSOFT_365_APPS) as Microsoft365FileType[];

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
  it.each(FILE_TYPES)("%s: the visible label names the Microsoft 365 app", (fileType) => {
    const { button } = mount({ fileType });
    expect(button.textContent).toBe(`Edit in ${MICROSOFT_365_APPS[fileType].appName}`);
  });

  it.each(FILE_TYPES)(
    "%s: has one decorative icon slot (official file or placeholder) and no hand-drawn <svg>",
    (fileType) => {
      const { container } = mount({ fileType });
      const slots = container.querySelectorAll("img, [data-placeholder]");
      expect(slots).toHaveLength(1);
      expect(slots[0].getAttribute("aria-hidden")).toBe("true");
      // The official artwork must come from Microsoft's file, never from inline SVG.
      expect(container.querySelector("svg")).toBeNull();
    },
  );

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

  it("accepts a label override", () => {
    const { button } = mount({ fileType: "word", label: "Edit in Microsoft Word for the web" });
    expect(button.textContent).toBe("Edit in Microsoft Word for the web");
  });
});
