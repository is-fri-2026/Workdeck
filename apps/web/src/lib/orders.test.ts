import { describe, expect, it } from "vitest";
import { orderEditPlan, orderPermissions, type CurrentOrder } from "./orders";
import type { OrderFormValues } from "./schemas/work-order";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const TECH = "33333333-3333-4333-8333-333333333333";

const current: CurrentOrder = {
  job_title: "Fix boiler",
  client_name: "Novak d.o.o.",
  client_address: "Slovenska 1",
  contact_number: "031 123 456",
  description: null,
  priority: "normal",
  category: "service",
  scheduled_start: "2026-11-12T08:00:00+00:00", // 09:00 in Ljubljana
  estimated_minutes: 60,
  technician_ids: [TECH],
  checklist: [
    { id: ID_A, label: "Check pressure" },
    { id: ID_B, label: "Test" },
  ],
};

const same: OrderFormValues = {
  job_title: "Fix boiler",
  client_name: "Novak d.o.o.",
  client_address: "Slovenska 1",
  contact_number: "031 123 456",
  description: "",
  priority: "normal",
  category: "service",
  date: "2026-11-12",
  time: "09:00",
  minutes: 60,
  technician_ids: [TECH],
  checklist: [
    { id: ID_A, label: "Check pressure" },
    { id: ID_B, label: "Test" },
  ],
};

describe("orderPermissions", () => {
  it("allows cancelling and changing technicians only before work starts", () => {
    expect(orderPermissions("scheduled")).toEqual({ canEdit: true, canEditTechnicians: true, canCancel: true });
    expect(orderPermissions("in_progress")).toEqual({ canEdit: true, canEditTechnicians: false, canCancel: false });
    expect(orderPermissions("completed").canEdit).toBe(false);
    expect(orderPermissions("cancelled").canEdit).toBe(false);
  });
});

describe("orderEditPlan", () => {
  it("finds nothing to save when nothing changed, in Ljubljana time", () => {
    expect(orderEditPlan(current, same)).toEqual({ details: false, technicians: false, checklist: false });
  });

  it("reports only the parts that changed", () => {
    expect(orderEditPlan(current, { ...same, time: "10:00" })).toEqual({
      details: true,
      technicians: false,
      checklist: false,
    });
    expect(orderEditPlan(current, { ...same, technician_ids: [] }).technicians).toBe(true);
  });

  it("sees a reorder, a rename, a new item, and ignores blank rows", () => {
    const [a, b] = same.checklist;
    expect(orderEditPlan(current, { ...same, checklist: [b, a] }).checklist).toBe(true);
    expect(orderEditPlan(current, { ...same, checklist: [a, { id: ID_B, label: "Retest" }] }).checklist).toBe(true);
    expect(orderEditPlan(current, { ...same, checklist: [a, b, { id: null, label: "More" }] }).checklist).toBe(true);
    expect(orderEditPlan(current, { ...same, checklist: [a, b, { id: null, label: "  " }] }).checklist).toBe(false);
  });
});
