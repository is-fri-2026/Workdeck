import { describe, expect, it } from "vitest";
import { mergeSpecializations } from "./specializations";

describe("mergeSpecializations", () => {
  it("deduplicates by lower case and keeps most common spelling", () => {
    const result = mergeSpecializations(["HVAC", "hvac", "HVAC", "Plumbing"]);
    expect(result).toEqual(["HVAC", "Plumbing"]);
  });

  it("breaks a tie with alphabetical order", () => {
    const result = mergeSpecializations(["Welding", "welding"]);
    expect(result).toEqual(["Welding"]);
  });

  it("returns an empty array when given no input", () => {
    expect(mergeSpecializations([])).toEqual([]);
  });

  it("sorts alphabetically case-insensitive", () => {
    const result = mergeSpecializations(["plumbing", "Electrical", "HVAC"]);
    expect(result).toEqual(["Electrical", "HVAC", "plumbing"]);
  });
});
