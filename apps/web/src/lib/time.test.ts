import { describe, expect, it } from "vitest";
import { dayRange, formatDuration, monthRange, sameTimeYesterday, weekRange, zonedDateTimeToIso } from "./time";

describe("dayRange", () => {
  it("returns a half-open day in Ljubljana time (CEST)", () => {
    const result = dayRange(new Date("2026-06-15T10:30:00Z"));
    expect(new Date(result.from).getTime()).toBe(new Date("2026-06-15T00:00:00+02:00").getTime());
    expect(new Date(result.to).getTime()).toBe(new Date("2026-06-16T00:00:00+02:00").getTime());
  });

  it("returns a half-open day in Ljubljana time (CET)", () => {
    const result = dayRange(new Date("2026-01-10T12:00:00Z"));
    expect(new Date(result.from).getTime()).toBe(new Date("2026-01-10T00:00:00+01:00").getTime());
    expect(new Date(result.to).getTime()).toBe(new Date("2026-01-11T00:00:00+01:00").getTime());
  });
});

describe("zonedDateTimeToIso", () => {
  it("applies the offset on each side of the 2026-10-25 DST change", () => {
    expect(zonedDateTimeToIso("2026-10-24", "12:00")).toBe("2026-10-24T10:00:00.000Z");
    expect(zonedDateTimeToIso("2026-10-25", "12:00")).toBe("2026-10-25T11:00:00.000Z");
  });
});

describe("weekRange", () => {
  it("starts on Monday and spans the DST change as a 169-hour week", () => {
    const result = weekRange(new Date("2026-10-22T10:00:00Z"));
    expect(result.monday).toBe("2026-10-19");
    expect(result.from).toBe("2026-10-18T22:00:00.000Z");
    expect(result.to).toBe("2026-10-25T23:00:00.000Z");
  });
});

describe("monthRange", () => {
  it("covers October 2026 from CEST midnight to CET midnight", () => {
    const result = monthRange(new Date("2026-10-15T10:00:00Z"));
    expect(result.from).toBe("2026-09-30T22:00:00.000Z");
    expect(result.to).toBe("2026-10-31T23:00:00.000Z");
  });
});

describe("sameTimeYesterday", () => {
  it("keeps the Ljubljana clock time across the 2026-03-29 DST change, 23 hours back", () => {
    // 12:00 CEST on 29 March is 12:00 CET on 28 March, not 11:00.
    expect(sameTimeYesterday(new Date("2026-03-29T10:00:00Z")).toISOString()).toBe("2026-03-28T11:00:00.000Z");
    expect(sameTimeYesterday(new Date("2026-11-12T13:30:00Z")).toISOString()).toBe("2026-11-11T13:30:00.000Z");
  });
});

describe("formatDuration", () => {
  it("writes hours and minutes", () => {
    expect(formatDuration(45_000)).toBe("12 h 30 min");
    expect(formatDuration(7_200)).toBe("2 h");
    expect(formatDuration(2_700)).toBe("45 min");
    expect(formatDuration(0)).toBe("0 min");
  });
});
