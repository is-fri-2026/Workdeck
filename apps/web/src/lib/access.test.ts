import { describe, expect, it } from "vitest";
import { resolveWebAccess, type AccessProfile } from "./access";

function profile(overrides: Partial<AccessProfile>): AccessProfile {
  return {
    role: "system_admin",
    must_change_password: false,
    deactivated_at: null,
    ...overrides,
  };
}

describe("resolveWebAccess", () => {
  it("sends the administrator to /admin, and any temporary password to /change-password first", () => {
    expect(resolveWebAccess(profile({}))).toEqual({ allow: true, home: "/admin" });
    expect(resolveWebAccess(profile({ must_change_password: true }))).toEqual({
      allow: true,
      home: "/change-password",
    });
  });

  it("sends technicians to the Android app (AC-2), even with a temporary password", () => {
    for (const must_change_password of [false, true]) {
      expect(resolveWebAccess(profile({ role: "technician", must_change_password }))).toEqual({
        allow: false,
        reason: "technician",
      });
    }
  });

  it("blocks a deactivated account before checking its role", () => {
    const deactivatedAt = "2026-11-08T10:00:00+00:00";
    for (const role of ["system_admin", "manager", "technician"] as const) {
      expect(resolveWebAccess(profile({ role, deactivated_at: deactivatedAt }))).toEqual({
        allow: false,
        reason: "deactivated",
      });
    }
  });

  it("sends managers to /dashboard after the password change, and denies a missing profile", () => {
    expect(resolveWebAccess(profile({ role: "manager" }))).toEqual({
      allow: true,
      home: "/dashboard",
    });
    expect(resolveWebAccess(profile({ role: "manager", must_change_password: true }))).toEqual({
      allow: true,
      home: "/change-password",
    });
    expect(resolveWebAccess(null)).toEqual({ allow: false, reason: "not_available" });
  });
});
