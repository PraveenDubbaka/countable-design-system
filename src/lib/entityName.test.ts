import { describe, expect, it } from "vitest";
import { entityLinesFor } from "@/lib/entityName";

// Shipping Line (the seeded client SL001) has the operating name "Shipping Line" and the choice "Both".
describe("entityLinesFor", () => {
  it("follows the client's own choice when no choice is passed", () => {
    expect(entityLinesFor("Shipping Line Inc.", undefined)).toEqual({ line1: "Shipping Line Inc.", line2: "Operating as Shipping Line" });
  });

  it("uses a choice that is passed instead (the letter's Client + Operating Name element fixes it to both)", () => {
    expect(entityLinesFor("Shipping Line Inc.", undefined, "both")).toEqual({ line1: "Shipping Line Inc.", line2: "Operating as Shipping Line" });
    expect(entityLinesFor("Shipping Line Inc.", undefined, "legal")).toEqual({ line1: "Shipping Line Inc." });
    expect(entityLinesFor("Shipping Line Inc.", undefined, "operating")).toEqual({ line1: "Shipping Line" });
  });

  it("shows the legal name alone for a client with no operating name, whatever the choice", () => {
    expect(entityLinesFor("Nobody Stored Ltd.", undefined, "both")).toEqual({ line1: "Nobody Stored Ltd." });
    expect(entityLinesFor("Nobody Stored Ltd.", undefined, "operating")).toEqual({ line1: "Nobody Stored Ltd." });
  });
});
