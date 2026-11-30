export interface StreakState {
  streak: number;
  /** Calendar day (YYYY-MM-DD, in the chosen time zone) of the last counted activity. */
  lastDay: string | null;
}

export type StreakChange = "unchanged" | "extended" | "started" | "reset";

/** YYYY-MM-DD for `date` in `timeZone` (an IANA name such as "Europe/Istanbul"). */
export function dayKey(date: Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** The calendar day before a YYYY-MM-DD key. Pure date arithmetic, independent of the machine's zone. */
export function previousDayKey(key: string): string {
  if (!isDayKey(key)) throw new Error(`Invalid day key: ${key}`);
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d - 1); // setUTCFullYear avoids the 2-digit-year (19xx) mapping of Date.UTC
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar day written as YYYY-MM-DD (rejects 2026-02-30 and 2026-3-1). */
export function isDayKey(key: unknown): key is string {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return date.toISOString().slice(0, 10) === key;
}

/**
 * Record activity "now" and return the new streak.
 * - same day: unchanged
 * - the day after `lastDay`: extended
 * - first activity ever, or an unreadable `lastDay`: started (streak 1)
 * - a gap of one or more days: reset to 1
 * - `lastDay` in the future (clock skew): unchanged, never lowers an existing streak
 *
 * Comparing day keys (not 24-hour differences) means 23:50 and 00:10 count as
 * consecutive days even though they are only 20 minutes apart.
 */
export function advanceStreak(
  state: StreakState,
  now: Date,
  timeZone = "UTC",
): StreakState & { change: StreakChange } {
  const today = dayKey(now, timeZone);
  const last = state.lastDay;

  if (last === null || !isDayKey(last)) return { streak: 1, lastDay: today, change: "started" };
  if (last === today) return { ...state, change: "unchanged" };
  if (last > today) return { ...state, change: "unchanged" };
  if (last === previousDayKey(today)) return { streak: state.streak + 1, lastDay: today, change: "extended" };
  return { streak: 1, lastDay: today, change: "reset" };
}
