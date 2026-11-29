import { describe, expect, it } from "vitest";
import {
  ALPHABET,
  DIGITS,
  LOWERCASE,
  TEMP_PASSWORD_LENGTH,
  UPPERCASE,
  generateTempPassword,
} from "./temp-password.ts";

const RUNS = 2000;

describe("generateTempPassword", () => {
  it("returns 12 characters from the alphabet without look-alikes", () => {
    expect(ALPHABET).not.toMatch(/[0Oo1lI]/);
    expect(new Set(ALPHABET).size).toBe(ALPHABET.length);

    for (let run = 0; run < RUNS; run++) {
      const password = generateTempPassword();
      expect(password).toHaveLength(TEMP_PASSWORD_LENGTH);
      expect(Array.from(password).every((character) => ALPHABET.includes(character))).toBe(true);
    }
  });

  it("always has a lowercase letter, an uppercase letter, and a digit", () => {
    const has = (password: string, set: string) =>
      Array.from(password).some((character) => set.includes(character));

    for (let run = 0; run < RUNS; run++) {
      const password = generateTempPassword();
      expect(has(password, LOWERCASE)).toBe(true);
      expect(has(password, UPPERCASE)).toBe(true);
      expect(has(password, DIGITS)).toBe(true);
    }
  });
});
