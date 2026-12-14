import { APICallError, LoadAPIKeyError } from "ai";
import { describe, expect, it } from "vitest";
import { COOLDOWN_MS, orderModels, shouldTryNextModel } from "./fallback";
import { parseModelList } from "./model";

function apiError(statusCode: number) {
  return new APICallError({ message: `HTTP ${statusCode}`, url: "https://example.test", requestBodyValues: {}, statusCode });
}

describe("shouldTryNextModel", () => {
  it("moves on when the model is busy, gone, slow, or rejects the request, but not when the key fails", () => {
    expect(shouldTryNextModel(apiError(503))).toBe(true);
    expect(shouldTryNextModel(apiError(429))).toBe(true);
    expect(shouldTryNextModel(apiError(404))).toBe(true);
    expect(shouldTryNextModel(apiError(400))).toBe(true);
    expect(shouldTryNextModel(new DOMException("The operation was aborted due to timeout", "TimeoutError"))).toBe(true);
    expect(shouldTryNextModel(apiError(401))).toBe(false);
    expect(shouldTryNextModel(apiError(403))).toBe(false);
    expect(shouldTryNextModel(new LoadAPIKeyError({ message: "No key" }))).toBe(false);
    expect(shouldTryNextModel(new Error("Could not load the technicians"))).toBe(false);
  });
});

describe("orderModels", () => {
  const ids = ["a", "b", "c", "d"];
  const now = 1_000_000;

  it("moves models that failed recently to the end and keeps the list order", () => {
    const failures = new Map([
      ["a", now - 1_000],
      ["c", now - 5_000],
      ["d", now - COOLDOWN_MS - 1],
    ]);
    expect(orderModels(ids, failures, now)).toEqual(["b", "d", "a", "c"]);
  });

  it("still tries every model when all failed recently", () => {
    const failures = new Map(ids.map((id) => [id, now - 1_000]));
    expect(orderModels(ids, failures, now)).toEqual(ids);
  });
});

describe("parseModelList", () => {
  it("trims the ids and drops blanks and repeats", () => {
    expect(parseModelList(" gemini-a , ,gemini-b,gemini-a,")).toEqual(["gemini-a", "gemini-b"]);
    expect(parseModelList(undefined)).toEqual([]);
  });
});
