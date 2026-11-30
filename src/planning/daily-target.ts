import { isDayKey } from "../progress/streak.js";

export interface DailyTargetInput {
  /** Total items to learn (words, phrases, topics...). */
  total: number;
  /** Items already learned. */
  done: number;
  /**
   * Exam day: a "YYYY-MM-DD" string (preferred) or a Date; null/undefined if not set.
   * A Date is read in the machine's local time, so `new Date("2026-06-11")` (UTC midnight)
   * can fall on the previous day in the Americas. Pass a string or `new Date(y, m, d)`.
   */
  examDate?: Date | string | null;
  /** Days before the exam kept free for mock exams and review. */
  bufferDays: number;
  /** Upper limit for one day's target. Default: no limit. */
  maxPerDay?: number;
  /**
   * Days (counted back from the exam) not used for new material once inside the
   * buffer, e.g. 1 keeps the final day for review. Default 0.
   */
  reserveDays?: number;
  now?: Date;
}

export interface DailyTargetResult {
  dailyTarget: number;
  remaining: number;
  /** Days over which `remaining` is spread. */
  daysAvailable: number;
  completed: boolean;
  /** True when no more days than the buffer remain, so the buffer is eaten into. */
  inBuffer: boolean;
  examPassed: boolean;
  /** No exam date given: no target can be computed. */
  needsExamDate: boolean;
  /** True when `maxPerDay` lowered the target (the exam may not be reachable at this pace). */
  capped: boolean;
}

const DAY_MS = 86_400_000;

/** Whole calendar days since epoch for a date's *calendar* day. Strings are strict YYYY-MM-DD; Dates use local fields. */
function calendarDay(value: Date | string): number {
  if (typeof value === "string") {
    if (!isDayKey(value)) throw new RangeError(`Invalid date (expected YYYY-MM-DD): ${value}`);
    const [y, m, d] = value.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d) / DAY_MS;
  }
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) throw new RangeError("Invalid Date");
  return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / DAY_MS;
}

/**
 * Spread the remaining items over the days left before the exam. The target
 * corrects itself: skip a day and tomorrow's number goes up.
 *
 * Note: the target keeps rising as the last pre-buffer days run out (on the final
 * day before the buffer it equals the whole backlog), then drops once the buffer
 * is entered. Use `maxPerDay` and `capped` to surface "this pace is not reachable".
 * Throws RangeError on invalid input instead of returning NaN.
 */
export function dailyTarget(input: DailyTargetInput): DailyTargetResult {
  const { total, done, bufferDays, maxPerDay = Infinity, reserveDays = 0, examDate } = input;
  const now = input.now ?? new Date();
  if (!Number.isFinite(total) || !Number.isFinite(done) || total < 0 || done < 0) {
    throw new RangeError("total and done must be non-negative finite numbers");
  }
  if (!Number.isFinite(bufferDays) || bufferDays < 0) throw new RangeError("bufferDays must be >= 0");
  if (!Number.isFinite(reserveDays) || reserveDays < 0) throw new RangeError("reserveDays must be >= 0");
  if (!(maxPerDay >= 1)) throw new RangeError("maxPerDay must be >= 1");
  const remaining = Math.max(0, Math.floor(total) - Math.floor(done));
  const base = {
    remaining,
    daysAvailable: 0,
    completed: false,
    inBuffer: false,
    examPassed: false,
    needsExamDate: false,
    capped: false,
    dailyTarget: 0,
  };

  if (remaining === 0) return { ...base, completed: true };
  if (examDate === null || examDate === undefined || examDate === "") return { ...base, needsExamDate: true };

  const daysUntilExam = calendarDay(examDate) - calendarDay(now);
  if (daysUntilExam <= 0) return { ...base, examPassed: true };

  const learningDays = daysUntilExam - bufferDays;
  const inBuffer = learningDays <= 0;
  const daysAvailable = inBuffer ? Math.max(1, daysUntilExam - reserveDays) : learningDays;
  const wanted = Math.ceil(remaining / daysAvailable);
  const dailyTargetValue = Math.min(wanted, maxPerDay);
  return {
    ...base,
    dailyTarget: dailyTargetValue,
    daysAvailable,
    inBuffer,
    capped: dailyTargetValue < wanted,
  };
}
