import { describe, expect, it } from "vitest";
import { compareWithYesterday } from "./dashboard";

describe("compareWithYesterday", () => {
  it("reads a rise as good when higher is better", () => {
    expect(compareWithYesterday(18, 13, "higher")).toEqual({ percent: 38, direction: "up", tone: "good" });
    expect(compareWithYesterday(0, 3, "higher")).toEqual({ percent: 100, direction: "down", tone: "bad" });
  });

  it("reads a fall as good when lower is better", () => {
    expect(compareWithYesterday(6300, 7200, "lower")).toEqual({ percent: 13, direction: "down", tone: "good" });
    expect(compareWithYesterday(7200, 6300, "lower")).toEqual({ percent: 14, direction: "up", tone: "bad" });
    expect(compareWithYesterday(6301, 6300, "lower")).toEqual({ percent: 0, direction: "same", tone: "neutral" });
  });

  it("has nothing to compare without a value today, or with none or zero yesterday", () => {
    expect(compareWithYesterday(4, 0, "higher")).toBeNull();
    expect(compareWithYesterday(4, null, "higher")).toBeNull();
    expect(compareWithYesterday(null, 3600, "lower")).toBeNull();
  });
});
