/**
 * Merges specialization filter options from the active technicians' profiles.
 * Spellings that differ only in letter case are merged: the most common spelling
 * wins, and the alphabetically first spelling breaks a tie (decision 59 default).
 */
export function mergeSpecializations(raw: string[]): string[] {
  const counts = new Map<string, Map<string, number>>();

  for (const value of raw) {
    const key = value.toLowerCase();
    const spellings = counts.get(key) ?? new Map<string, number>();
    spellings.set(value, (spellings.get(value) ?? 0) + 1);
    counts.set(key, spellings);
  }

  const labels: string[] = [];
  for (const spellings of counts.values()) {
    let best = "";
    let bestCount = -1;
    for (const [spelling, count] of spellings) {
      if (count > bestCount || (count === bestCount && spelling < best)) {
        best = spelling;
        bestCount = count;
      }
    }
    labels.push(best);
  }

  return labels.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}
