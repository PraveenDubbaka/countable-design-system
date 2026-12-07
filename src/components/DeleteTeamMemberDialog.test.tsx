import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EyeOff } from "lucide-react";
import { DeleteTeamMemberDialog } from "./DeleteTeamMemberDialog";
import type { ReassignGroup, ReassignOption } from "@/lib/teamAssignments";

// React's act() only works with this flag set (Testing Library normally sets it).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no ResizeObserver, and Radix's Checkbox measures itself with one.
beforeAll(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

const OPTIONS: ReassignOption[] = [{ value: "ava", label: "Ava", role: "Partner" }, { value: "ben", label: "Ben" }];
const CLIENTS: ReassignGroup = { id: "clients", title: "Clients", items: [{ id: "c1", label: "Acme Ltd", detail: "C-1" }] };
const ENGAGEMENTS: ReassignGroup = {
  id: "engagements",
  title: "Engagements",
  items: [{ id: "E-1", label: "E-1", detail: "Acme Ltd" }, { id: "E-2", label: "E-2", detail: "Birch Inc" }],
};

const CANNOT_UNDO = "This action cannot be undone";
const DELETE_QUESTION = "Are you sure you want to delete this user?";

const mounted: { root: Root; container: HTMLElement }[] = [];

function mount(props: Partial<ComponentProps<typeof DeleteTeamMemberDialog>> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(
    <DeleteTeamMemberDialog open onOpenChange={() => {}} groups={[]} options={OPTIONS} onConfirm={() => {}} {...props} />,
  ));
  mounted.push({ root, container });
}

afterEach(() => {
  while (mounted.length) {
    const { root, container } = mounted.pop()!;
    act(() => root.unmount());
    container.remove();
  }
});

// The dialog is rendered in a portal, so everything is read from the document.
const tabTitles = () => Array.from(document.querySelectorAll('[role="tab"]')).map(t => t.textContent?.trim());
const selectTexts = () => Array.from(document.querySelectorAll('button[role="combobox"]')).map(s => s.textContent?.trim());
const paragraphs = () => Array.from(document.querySelectorAll("p")).map(p => p.textContent?.trim());
const buttonNamed = (name: string) => Array.from(document.querySelectorAll("button")).find(b => b.textContent?.trim() === name);
const click = (el: Element | null | undefined) => {
  if (!el) throw new Error("element not found");
  act(() => (el as HTMLElement).click());
};

describe("DeleteTeamMemberDialog, reassign step", () => {
  it("defaults to the Clients / Team members / Engagements tabs and 'Select member' on every select (what Teams relies on)", () => {
    mount({ groups: [CLIENTS, ENGAGEMENTS] });
    // A tab with nothing in it is still listed, empty.
    expect(tabTitles()).toEqual(["Clients (1)", "Team members (0)", "Engagements (2)"]);
    // The bulk bar's select, then one per row of the tab it opens on (Clients, one row).
    expect(selectTexts()).toEqual(["Select member", "Select member"]);
  });

  it("defaults: Apply with nobody picked says 'Select a member first'", () => {
    mount({ groups: [CLIENTS] });
    click(document.querySelector('button[role="checkbox"][aria-label="Select Acme Ltd"]'));
    click(buttonNamed("Apply"));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Select a member first");
  });

  it("tabs: only the tabs passed in are listed", () => {
    mount({ groups: [ENGAGEMENTS], tabs: [{ id: "engagements", title: "Engagements" }] });
    expect(tabTitles()).toEqual(["Engagements (2)"]);
  });

  it("selectPlaceholder: it is on the bulk select and on every row's select, and the bulk error follows it", () => {
    mount({ groups: [ENGAGEMENTS], tabs: [{ id: "engagements", title: "Engagements" }], selectPlaceholder: "Select role" });
    expect(selectTexts()).toEqual(["Select role", "Select role", "Select role"]);
    click(document.querySelector('button[role="checkbox"][aria-label="Select E-1"]'));
    click(buttonNamed("Apply"));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Select a role first");
  });
});

describe("DeleteTeamMemberDialog, confirm step", () => {
  it("defaults: the Delete User wording, with both Delete lines around the warnings", () => {
    mount();
    expect(paragraphs()).toContain(CANNOT_UNDO);
    expect(paragraphs()).toContain(DELETE_QUESTION);
    expect(paragraphs()).toContain("This user will lose all Luka history and interactions.");
  });

  it("deleteNotes={false}: the warnings stay, both Delete lines go", () => {
    mount({
      title: "Hide Role",
      question: 'Are you sure you want to hide "Admin"?',
      warnings: ["New teams won't be offered this role.", "Engagements reassigned above will use the role you picked."],
      confirmLabel: "Hide",
      icon: EyeOff,
      deleteNotes: false,
    });
    expect(paragraphs()).toContain("New teams won't be offered this role.");
    expect(paragraphs()).toContain("Engagements reassigned above will use the role you picked.");
    expect(paragraphs()).toContain('Are you sure you want to hide "Admin"?');
    expect(paragraphs()).not.toContain(CANNOT_UNDO);
    expect(paragraphs()).not.toContain(DELETE_QUESTION);
    expect(buttonNamed("Hide")).toBeTruthy();
  });

  it("warnings={[]} (Remove Access): neither Delete line, with or without deleteNotes", () => {
    mount({ warnings: [] });
    expect(paragraphs()).not.toContain(CANNOT_UNDO);
    expect(paragraphs()).not.toContain(DELETE_QUESTION);
  });

  it("with nothing to reassign the confirm button is enabled and hands back no choices", () => {
    const onConfirm = vi.fn();
    mount({ confirmLabel: "Hide", deleteNotes: false, onConfirm });
    expect(buttonNamed("Hide")?.hasAttribute("disabled")).toBe(false);
    click(buttonNamed("Hide"));
    expect(onConfirm).toHaveBeenCalledWith({});
  });
});
