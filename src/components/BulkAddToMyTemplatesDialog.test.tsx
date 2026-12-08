import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { BulkAddToMyTemplatesDialog } from "./BulkAddToMyTemplatesDialog";
import type { MyEngagementTemplate, TemplateView } from "@/lib/engagementTemplatesData";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// React's act() only works with this flag set (Testing Library normally sets it).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no ResizeObserver (Radix measures with one) and no scrollIntoView (the folder list scrolls its selected item into view).
beforeAll(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  Element.prototype.scrollIntoView = () => {};
});

const view = (id: string, title: string): TemplateView => ({ id, title, sections: [{ name: "Client Onboarding", rows: [] }] });

// Two leaves can open ONE shared view (the Consulting Canada / United States leaves do), so two selected ids can resolve to the same
// name. The Sidebar hands the dialog each view titled with its leaf's name; here the titles are what matter.
const CONSULTING = view("consulting", "Consulting");
const COMPILATION = view("comp4200", "Compilation (Corporation)");
const VIEWS: Record<string, TemplateView> = {
  "consulting-ca": CONSULTING,
  "consulting-us": CONSULTING,
  "consulting-lower": view("consulting-lower", "consulting"),
  "compilation-ca": COMPILATION,
};

const MESSAGE = "One or more engagement template with the same name already exists in the selected folder.";

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(ids: string[]) {
  const onOpenChange = vi.fn();
  const onSuccess = vi.fn();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(
    <BulkAddToMyTemplatesDialog
      open
      onOpenChange={onOpenChange}
      onSuccess={onSuccess}
      variant="engagement"
      selectedTemplates={ids.map(id => ({ id, name: VIEWS[id]?.title ?? id }))}
      getChecklistData={() => null}
      getTemplateViewData={id => VIEWS[id] ?? null}
    />,
  ));
  mounted.push({ root, container });
  return { onOpenChange, onSuccess };
}

const savedEvents = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  window.addEventListener("engagementTemplateSaved", savedEvents);
});

afterEach(() => {
  window.removeEventListener("engagementTemplateSaved", savedEvents);
  while (mounted.length) {
    const { root, container } = mounted.pop()!;
    act(() => root.unmount());
    container.remove();
  }
});

// The dialog is rendered in a portal, so everything is read from the document.
const buttonNamed = (name: string) => Array.from(document.querySelectorAll("button")).find(b => b.textContent?.trim() === name);
const click = (el: Element | null | undefined) => {
  if (!el) throw new Error("element not found");
  act(() => (el as HTMLElement).click());
};
const typeInto = (input: HTMLInputElement, value: string) => {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const optionNames = () => Array.from(document.querySelectorAll('[role="option"]')).map(o => o.textContent?.trim());
// A key press on the select opens its list (a plain click needs pointer events jsdom does not have).
const openFolderList = () => act(() => {
  const select = document.querySelector('button[role="combobox"]') as HTMLElement;
  select.focus();
  select.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
});

function addToNewFolder(name: string) {
  click(document.getElementById("new"));
  typeInto(document.querySelector('input[placeholder="Enter folder name"]') as HTMLInputElement, name);
  click(buttonNamed("Add"));
}

const saved = (): MyEngagementTemplate[] => JSON.parse(localStorage.getItem("myEngagementTemplates") ?? "[]");

describe("BulkAddToMyTemplatesDialog, engagement variant: names within the selection", () => {
  it("refuses a selection where two templates resolve to the same name, and adds nothing", () => {
    const { onOpenChange, onSuccess } = mount(["consulting-ca", "consulting-us"]);
    addToNewFolder("Ontario");

    expect(toast.error).toHaveBeenCalledWith(MESSAGE);
    expect(localStorage.getItem("myEngagementTemplates")).toBeNull();
    expect(savedEvents).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    // The dialog stays open so the selection can be changed.
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("compares names the way the folder check does, ignoring case", () => {
    mount(["consulting-ca", "consulting-lower"]);
    addToNewFolder("Ontario");

    expect(toast.error).toHaveBeenCalledWith(MESSAGE);
    expect(saved()).toEqual([]);
  });

  it("does not create the new folder when it refuses", () => {
    mount(["consulting-ca", "consulting-us"]);
    addToNewFolder("Phantom folder");

    click(document.getElementById("existing"));
    openFolderList();
    expect(optionNames()).toContain("Compilation Checklists");
    expect(optionNames()).not.toContain("Phantom folder");
  });

  it("adds every template when the names differ", () => {
    const { onOpenChange, onSuccess } = mount(["compilation-ca", "consulting-us"]);
    addToNewFolder("Ontario");

    expect(toast.error).not.toHaveBeenCalled();
    expect(saved().map(t => t.name)).toEqual(["Compilation (Corporation)", "Consulting"]);
    expect(saved().every(t => t.folderName === "Ontario")).toBe(true);
    expect(savedEvents).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalledWith("Engagement templates copied successfully");
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("still adds one template on its own (what the + My Templates button on a template page sends)", () => {
    mount(["consulting-ca"]);
    addToNewFolder("Ontario");

    expect(toast.error).not.toHaveBeenCalled();
    expect(saved().map(t => t.name)).toEqual(["Consulting"]);
    expect(toast.success).toHaveBeenCalledWith("Engagement template copied successfully");
  });

  it("leaves the folder check alone: a name already saved in the chosen folder is still refused", () => {
    const stored: MyEngagementTemplate = {
      id: "my-eng-1",
      name: "Consulting",
      folderId: "5",
      folderName: "Compilation Checklists",
      sections: [],
      createdAt: "2026-12-08T00:00:00.000Z",
      updatedAt: "2026-12-08T00:00:00.000Z",
    };
    localStorage.setItem("myEngagementTemplates", JSON.stringify([stored]));
    mount(["consulting-ca"]);
    openFolderList();
    click(Array.from(document.querySelectorAll('[role="option"]')).find(o => o.textContent?.trim() === "Compilation Checklists"));
    click(buttonNamed("Add"));

    expect(toast.error).toHaveBeenCalledWith(MESSAGE);
    expect(saved()).toEqual([stored]);
  });
});
