import { describe, expect, it } from "vitest";
import {
  addTechnician,
  applySuggestedSlot,
  contactFromText,
  removeTechnician,
  sanitizeProposal,
  type TechnicianInfo,
} from "./proposal";
import { DEFAULT_WORK_HOURS, type BusyRow } from "./schedule";
import type {
  ExtractedFields,
  OrderProposal,
  ProposalConflict,
  ProposalTechnician,
  SubmittedProposal,
} from "./schemas";

// Friday 27 Nov 2026, 15:00 in Ljubljana (UTC+1).
const NOW = new Date("2026-11-27T14:00:00Z");
const TEXT = "AC not cooling at Ana Novak, Prešernova 5, Ljubljana. Call 041 234 567. Monday at 10.";

const technicians: TechnicianInfo[] = [{ id: "a", name: "Marko Horvat", specializations: ["Air conditioning"] }];

const extracted: ExtractedFields = {
  job_title: "AC not cooling",
  client_name: "Ana Novak",
  client_address: "Prešernova 5, Ljubljana",
  contact_number: "+386 40 999 888",
  description: "The unit runs but does not cool.",
  priority: null,
  category: "breakdown",
  date: "2026-11-30",
  time: "10:00",
  minutes: 100,
  technician_count: null,
  technician_names: [],
  required_skills: ["Air conditioning"],
  checklist: [" Check the filter ", ""],
};

const answer: SubmittedProposal = {
  date: "2026-11-30",
  time: "10:00",
  technicians: [
    { technician_id: "ghost", reason: "Made up." },
    { technician_id: "a", reason: "AC specialist, free." },
  ],
  alternatives: [],
  suggested_slot: null,
  summary: "Marko fits.",
};

describe("sanitizeProposal", () => {
  it("drops a made-up contact number and unknown technicians, and snaps the duration", () => {
    const { proposal } = sanitizeProposal({
      text: TEXT,
      extracted,
      submitted: answer,
      technicians,
      busy: [],
      hours: DEFAULT_WORK_HOURS,
      fixedTechnicianId: null,
      now: NOW,
    });

    expect(proposal.fields.contact_number).toBe("");
    expect(contactFromText("041 234 567", TEXT)).toBe("041 234 567");
    expect(proposal.technicians.map((technician) => technician.id)).toEqual(["a"]);
    expect(proposal.fields.minutes).toBe(105);
    expect(proposal.fields.priority).toBe("normal");
    expect(proposal.fields.checklist).toEqual(["Check the filter"]);
  });

  it("keeps the given time, drops a busy technician and offers the nearest free slot instead", () => {
    const busy: BusyRow[] = [
      // Monday 30 Nov, 09:30–11:00 in Ljubljana.
      {
        technician_id: "a",
        order_code: "WO-00007",
        job_title: "Boiler service",
        start: "2026-11-30T08:30:00Z",
        end: "2026-11-30T10:00:00Z",
        confirmation: "accepted",
      },
    ];
    const { proposal } = sanitizeProposal({
      text: TEXT,
      extracted: { ...extracted, minutes: 60 },
      submitted: {
        ...answer,
        time: "13:00",
        technicians: [{ technician_id: "a", reason: "AC specialist." }],
        // Free, but not the nearest: the agent's time is not taken at its word.
        suggested_slot: { date: "2026-11-30", time: "15:00", technicians: [{ technician_id: "a", reason: "Free." }] },
      },
      technicians,
      busy,
      hours: DEFAULT_WORK_HOURS,
      fixedTechnicianId: null,
      now: NOW,
    });

    expect(proposal.fields.time).toBe("10:00");
    expect(proposal.technicians).toEqual([]);
    // 11:00 is 1 h after 10:00; 08:30, which ends as the busy order starts, is 1.5 h before.
    expect(proposal.suggestedSlot?.time).toBe("11:00");

    const moved = applySuggestedSlot({ ...proposal, steps: [] });
    expect(moved.fields.time).toBe("11:00");
    expect(moved.technicians.map((technician) => technician.id)).toEqual(["a"]);
  });
});

describe("adding and removing technicians", () => {
  const person = (id: string): ProposalTechnician => ({ id, name: id, specializations: [], reason: "", bookedMinutes: 0 });
  const overlap = (technicianId: string): ProposalConflict => ({
    technicianId,
    technicianName: technicianId,
    orderCode: `WO-${technicianId}`,
    jobTitle: "Boiler service",
    start: "2026-11-30T09:00:00Z",
    end: "2026-11-30T10:00:00Z",
  });
  const ids = (list: ProposalTechnician[]) => list.map((technician) => technician.id);
  const base: OrderProposal = {
    fields: {
      job_title: "AC not cooling",
      client_name: "Ana Novak",
      client_address: "Prešernova 5, Ljubljana",
      contact_number: "041 234 567",
      description: "",
      priority: "normal",
      category: "breakdown",
      date: "2026-11-30",
      time: "10:00",
      minutes: 60,
      checklist: [],
    },
    technicians: [person("a")],
    alternatives: [person("b"), person("c")],
    conflicts: [],
    suggestedSlot: null,
    summary: "",
    steps: [],
    fixedTechnicianId: null,
  };

  it("addTechnician moves the alternative to the end of the technicians and keeps the order", () => {
    const added = addTechnician(base, 1);
    expect(ids(added.technicians)).toEqual(["a", "c"]);
    expect(ids(added.alternatives)).toEqual(["b"]);
    expect(ids(addTechnician(added, 0).technicians)).toEqual(["a", "c", "b"]);
    expect(addTechnician(base, 5)).toBe(base);
  });

  it("removeTechnician returns the technician to the alternatives, and keeps the last and the fixed one", () => {
    const two: OrderProposal = {
      ...base,
      technicians: [person("a"), person("b")],
      alternatives: [person("c")],
      conflicts: [overlap("a"), overlap("b")],
    };
    const removed = removeTechnician(two, "b");
    expect(ids(removed.technicians)).toEqual(["a"]);
    expect(ids(removed.alternatives)).toEqual(["b", "c"]);
    expect(removed.conflicts.map((conflict) => conflict.technicianId)).toEqual(["a"]);

    expect(removeTechnician(removed, "a")).toBe(removed);
    const fixed = { ...two, fixedTechnicianId: "a" };
    expect(removeTechnician(fixed, "a")).toBe(fixed);
  });
});
