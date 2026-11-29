/*
 * The dashboard's comparison with yesterday (A-42). Pure, so it is unit
 * tested in dashboard.test.ts.
 */

export type Trend = {
  /** Whole percent of change against yesterday, always zero or more. */
  percent: number;
  direction: "up" | "down" | "same";
  /** Whether the change is good news for this metric. */
  tone: "good" | "bad" | "neutral";
};

/**
 * Today's value against yesterday's at the same time. Returns null when there
 * is nothing to compare: no value today, or no value or zero yesterday.
 * `better` says which direction is good news, such as "lower" for a duration.
 */
export function compareWithYesterday(
  today: number | null,
  yesterday: number | null,
  better: "higher" | "lower",
): Trend | null {
  if (today === null || yesterday === null || yesterday === 0) return null;

  const percent = Math.round((Math.abs(today - yesterday) / yesterday) * 100);
  if (percent === 0) return { percent: 0, direction: "same", tone: "neutral" };

  const direction = today > yesterday ? "up" : "down";
  const good = (direction === "up") === (better === "higher");
  return { percent, direction, tone: good ? "good" : "bad" };
}
