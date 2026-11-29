/**
 * Temporary passwords for new and reset accounts (task 002, decision P-2).
 *
 * 12 characters from an alphabet without look-alikes (0 O o 1 l I), with at
 * least one lowercase letter, one uppercase letter, and one digit. It uses
 * crypto.getRandomValues with rejection sampling, so every character is
 * equally likely. The file has no imports, so Deno and Vitest both run it.
 *
 * A generated password is shown once and is never stored or logged.
 */

export const LOWERCASE = "abcdefghijkmnpqrstuvwxyz"; // without l and o
export const UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // without I and O
export const DIGITS = "23456789"; // without 0 and 1
export const ALPHABET = LOWERCASE + UPPERCASE + DIGITS;
export const TEMP_PASSWORD_LENGTH = 12;

// The largest multiple of the alphabet size that fits in a byte. Bytes at or
// above it are rejected, so the modulo below favors no character.
const BYTE_LIMIT = 256 - (256 % ALPHABET.length);

function randomCharacters(count: number): string {
  const bytes = new Uint8Array(count * 2);
  let result = "";
  while (result.length < count) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= BYTE_LIMIT) continue;
      result += ALPHABET[byte % ALPHABET.length];
      if (result.length === count) break;
    }
  }
  return result;
}

function hasEveryClass(password: string): boolean {
  return [LOWERCASE, UPPERCASE, DIGITS].every((set) =>
    Array.from(password).some((character) => set.includes(character)),
  );
}

/**
 * Draws whole candidates until one has every character class. Retrying the
 * whole password keeps the result uniform over all valid passwords.
 */
export function generateTempPassword(): string {
  for (;;) {
    const candidate = randomCharacters(TEMP_PASSWORD_LENGTH);
    if (hasEveryClass(candidate)) return candidate;
  }
}
