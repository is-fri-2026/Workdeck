import { describe, expect, it } from "vitest";
import { conflictsAt, DEFAULT_WORK_HOURS, findFreeSlots, type BusyRow } from "./schedule";

// Friday 27 Nov 2026, 15:00 in Ljubljana (UTC+1).
const NOW = new Date("2026-11-27T14:00:00Z");

const busy: BusyRow[] = [
  // Monday 30 Nov, 08:00–10:00 in Ljubljana, not yet accepted.
  {
    technician_id: "a",
    order_code: "WO-00007",
    job_title: "Boiler service",
    start: "2026-11-30T07:00:00Z",
    end: "2026-11-30T09:00:00Z",
    confirmation: "pending",
  },
];

describe("conflictsAt", () => {
  it("counts an overlap with any open order, but not an appointment that only touches it", () => {
    expect(conflictsAt(busy, "a", "2026-11-30T08:30:00Z", 60).map((row) => row.order_code)).toEqual(["WO-00007"]);
    expect(conflictsAt(busy, "a", "2026-11-30T09:00:00Z", 60)).toEqual([]);
    expect(conflictsAt(busy, "a", "2026-11-30T06:00:00Z", 60)).toEqual([]);
    expect(conflictsAt(busy, "b", "2026-11-30T08:30:00Z", 60)).toEqual([]);
  });
});

describe("findFreeSlots", () => {
  it("skips the rest of today, the weekend and busy time, and ranks by a requested time", () => {
    const slots = findFreeSlots({
      busy,
      technicianIds: ["a"],
      minutes: 90,
      fromDate: "2026-11-27",
      now: NOW,
      hours: DEFAULT_WORK_HOURS,
      limit: 2,
    });
    // Friday 15:00 + 90 min passes 16:00, Saturday and Sunday are not working days,
    // and Monday is busy until 10:00.
    expect(slots).toEqual([
      { date: "2026-11-30", time: "10:00", technicianIds: ["a"] },
      { date: "2026-12-01", time: "08:00", technicianIds: ["a"] },
    ]);

    // Monday 12:00 is asked for and free, so it is the nearest, not the day's earliest 10:00.
    const near = (iso: string) =>
      findFreeSlots({
        busy,
        technicianIds: ["a"],
        minutes: 60,
        fromDate: "2026-11-30",
        now: NOW,
        hours: DEFAULT_WORK_HOURS,
        near: iso,
        limit: 2,
      });
    expect(near("2026-11-30T11:00:00Z")[0]).toEqual({ date: "2026-11-30", time: "12:00", technicianIds: ["a"] });
    // Monday 20:00 is after hours: the last start of Monday (15:00, 5 h before) beats Tuesday 08:00 (12 h after).
    expect(near("2026-11-30T19:00:00Z")).toEqual([
      { date: "2026-11-30", time: "15:00", technicianIds: ["a"] },
      { date: "2026-12-01", time: "08:00", technicianIds: ["a"] },
    ]);
  });
});
