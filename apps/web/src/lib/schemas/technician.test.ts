import { describe, expect, it } from "vitest";
import { addTechnicianSchema, toTechnicianPayload } from "./technician";

describe("addTechnicianSchema", () => {
  const valid = {
    full_name: "Ana Novak",
    email: "ana@example.com",
    phone: "+386 40 123 456",
    specializations: ["HVAC"],
  };

  it("accepts valid input", () => {
    expect(addTechnicianSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects empty specializations", () => {
    expect(addTechnicianSchema.safeParse({ ...valid, specializations: [] }).success).toBe(false);
  });

  it("rejects more than 3 specializations", () => {
    const specs = ["A", "B", "C", "D"];
    expect(addTechnicianSchema.safeParse({ ...valid, specializations: specs }).success).toBe(false);
  });

  it("rejects case-insensitive duplicate specializations", () => {
    const specs = ["HVAC", "hvac"];
    expect(addTechnicianSchema.safeParse({ ...valid, specializations: specs }).success).toBe(false);
  });
});

describe("toTechnicianPayload", () => {
  it("normalizes and sets the role", () => {
    const payload = toTechnicianPayload({
      full_name: "  Ana Novak  ",
      email: " Ana@Example.COM ",
      phone: "+386 40-123-456",
      specializations: [" HVAC "],
    });
    expect(payload).toEqual({
      role: "technician",
      full_name: "Ana Novak",
      email: "ana@example.com",
      phone: "+38640123456",
      specializations: ["HVAC"],
    });
  });

  it("maps empty phone to null", () => {
    const payload = toTechnicianPayload({
      full_name: "Ana",
      email: "ana@x.com",
      phone: "",
      specializations: ["X"],
    });
    expect(payload.phone).toBeNull();
  });
});
