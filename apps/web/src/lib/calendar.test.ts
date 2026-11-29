import { describe, expect, it } from "vitest";
import { blockExtent, layoutLanes, pointerToSlot, weekDropStart } from "./calendar";
import { formatTime } from "./time";

const at = (iso: string) => Date.parse(iso);

describe("layoutLanes", () => {
  it("stacks overlapping items and lets touching items share a lane", () => {
    const { lanes, count } = layoutLanes([
      { key: "a", start: at("2026-11-27T08:00:00Z"), end: at("2026-11-27T10:00:00Z") },
      { key: "b", start: at("2026-11-27T09:00:00Z"), end: at("2026-11-27T11:00:00Z") },
      { key: "c", start: at("2026-11-27T10:00:00Z"), end: at("2026-11-27T12:00:00Z") },
      { key: "d", start: at("2026-11-27T09:30:00Z"), end: at("2026-11-27T09:45:00Z") },
    ]);
    expect(Object.fromEntries(lanes)).toEqual({ a: 0, b: 1, c: 0, d: 2 });
    expect(count).toBe(3);
  });
});

describe("pointerToSlot", () => {
  it("snaps to 15 minutes and follows real time on the 23-hour day of 2026-03-29", () => {
    // 96 px per hour. 100 px is 62.5 min, which snaps to 01:00; 130 px is 81.25 min, to 01:15.
    const winterDay = "2026-01-15T23:00:00.000Z"; // 16 Jan 2026, 00:00 CET
    expect(pointerToSlot(100, 96, winterDay)).toBe("2026-01-16T00:00:00.000Z");
    expect(pointerToSlot(130, 96, winterDay)).toBe("2026-01-16T00:15:00.000Z");
    expect(pointerToSlot(-40, 96, winterDay)).toBe(winterDay);

    // 29 Mar 2026 starts at 00:00 CET. Three real hours later the clock reads 04:00 CEST.
    const dstDay = "2026-03-28T23:00:00.000Z";
    const slot = pointerToSlot(3 * 96, 96, dstDay);
    expect(slot).toBe("2026-03-29T02:00:00.000Z");
    expect(formatTime(slot)).toBe("04:00");
  });
});

describe("weekDropStart", () => {
  it("keeps the Ljubljana clock time when the week crosses a DST change", () => {
    // Fri 27 Mar 09:00 CET to Mon 30 Mar 09:00 CEST.
    expect(weekDropStart("2026-03-27T08:00:00.000Z", "2026-03-30")).toBe("2026-03-30T07:00:00.000Z");
    // Fri 23 Oct 14:30 CEST to Mon 26 Oct 14:30 CET.
    expect(weekDropStart("2026-10-23T12:30:00.000Z", "2026-10-26")).toBe("2026-10-26T13:30:00.000Z");
  });
});

describe("blockExtent", () => {
  it("gives the planned slot, then the actual work over it, growing to now until finished", () => {
    const planned = { scheduledStart: "2026-11-27T08:00:00Z", scheduledEnd: "2026-11-27T10:00:00Z" };
    const now = at("2026-11-27T09:00:00Z");

    const waiting = blockExtent({ ...planned, startedAt: null, finishedAt: null }, now);
    expect(waiting.actual).toBeNull();
    expect(waiting.outer).toEqual({ start: at(planned.scheduledStart), end: at(planned.scheduledEnd) });

    const working = blockExtent({ ...planned, startedAt: "2026-11-27T07:45:00Z", finishedAt: null }, now);
    expect(working.live).toBe(true);
    expect(working.actual).toEqual({ start: at("2026-11-27T07:45:00Z"), end: now });
    expect(working.outer).toEqual({ start: at("2026-11-27T07:45:00Z"), end: at(planned.scheduledEnd) });

    const finished = blockExtent(
      { ...planned, startedAt: "2026-11-27T08:10:00Z", finishedAt: "2026-11-27T10:40:00Z" },
      now,
    );
    expect(finished.live).toBe(false);
    expect(finished.outer).toEqual({ start: at(planned.scheduledStart), end: at("2026-11-27T10:40:00Z") });
  });
});
