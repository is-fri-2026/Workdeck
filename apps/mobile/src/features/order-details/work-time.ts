// Personal work time (Tech.md 8.4). Pure: mirrors `private.personal_work_seconds`.
// Elapsed time from my start to `end`, minus the parts of my breaks that overlap it.
// An open break counts up to `end`. The value is always recomputed from server timestamps.

export type BreakInterval = { started_at: string; ended_at: string | null };

export function personalWorkSeconds(
  startedAt: string | null,
  end: Date | string | number,
  breaks: readonly BreakInterval[],
): number {
  if (!startedAt) return 0;
  const start = new Date(startedAt).getTime();
  const stop = new Date(end).getTime();
  if (!(stop > start)) return 0;

  let breakMs = 0;
  for (const b of breaks) {
    const from = Math.max(new Date(b.started_at).getTime(), start);
    const to = Math.min(b.ended_at ? new Date(b.ended_at).getTime() : stop, stop);
    if (to > from) breakMs += to - from;
  }
  return Math.max(0, Math.floor((stop - start - breakMs) / 1000));
}
