export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface StudyBlock {
  start: Date;
  end: Date;
  minutes: number;
}

/**
 * Split a daily goal into blocks of about `maxChunk` minutes, as even as
 * possible, each rounded up to a multiple of `roundTo` (so a block can exceed
 * `maxChunk` by up to roundTo - 1 minutes).
 * 30 -> [30]   90 -> [30,30,30]   100 -> [35,35,35]   120 -> [40,40,40]
 */
export function splitIntoChunks(totalMinutes: number, maxChunk = 40, roundTo = 5): number[] {
  if (!Number.isFinite(maxChunk) || maxChunk < 1) throw new RangeError("maxChunk must be >= 1");
  if (!Number.isFinite(roundTo) || roundTo < 1) throw new RangeError("roundTo must be >= 1");
  if (!(totalMinutes > 0) || !Number.isFinite(totalMinutes)) return [];
  const up = (m: number) => Math.ceil(m / roundTo) * roundTo;
  if (totalMinutes <= maxChunk) return [up(totalMinutes)];
  const n = Math.ceil(totalMinutes / maxChunk);
  const base = Math.floor(totalMinutes / n);
  const rem = totalMinutes % n;
  return Array.from({ length: n }, (_, i) => up(base + (i < rem ? 1 : 0)));
}

/** Sort windows and merge the ones that overlap or touch. Invalid (end <= start) windows are dropped. */
export function mergeWindows(windows: readonly TimeWindow[]): TimeWindow[] {
  const sorted = windows
    .filter((w) => w.end.getTime() > w.start.getTime())
    .map((w) => ({ start: new Date(w.start), end: new Date(w.end) }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: TimeWindow[] = [];
  for (const w of sorted) {
    const last = out[out.length - 1];
    if (last && w.start.getTime() <= last.end.getTime()) {
      if (w.end.getTime() > last.end.getTime()) last.end = w.end;
    } else {
      out.push(w);
    }
  }
  return out;
}

/**
 * The preferred study window of one day, e.g. 9 to 22. If `endHour` is not after
 * `startHour` the window runs past midnight into the next day (e.g. 20 to 2).
 * Equal hours give a 24-hour window. Uses the machine's local time (on a daylight-saving
 * change day the window can be an hour shorter or longer).
 */
export function hourWindow(day: Date, startHour: number, endHour: number): TimeWindow {
  if (![startHour, endHour].every((h) => Number.isInteger(h) && h >= 0 && h <= 24)) {
    throw new RangeError("hours must be whole numbers from 0 to 24");
  }
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), startHour, 0, 0, 0);
  const endDayOffset = endHour > startHour ? 0 : 1;
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + endDayOffset, endHour, 0, 0, 0);
  return { start, end };
}

export interface PlaceOptions {
  /** Free time (calendar gaps). Overlaps are merged. */
  windows: readonly TimeWindow[];
  /** Block lengths in minutes, placed in the given order. */
  chunks: readonly number[];
  /** Pause between blocks, also across windows. Default 10. */
  breakMinutes?: number;
  /** Never place anything before this moment (typically "now"). */
  notBefore?: Date;
}

export interface PlaceResult {
  blocks: StudyBlock[];
  /** Chunk lengths that did not fit in any window, in order. */
  unplaced: number[];
}

/** Greedy first-fit: fill each free window in time order, keeping the chunk order. */
export function placeChunks(options: PlaceOptions): PlaceResult {
  const { chunks, breakMinutes = 10, notBefore } = options;
  if (!Number.isFinite(breakMinutes) || breakMinutes < 0) throw new RangeError("breakMinutes must be >= 0");
  if (chunks.some((c) => !Number.isFinite(c) || c <= 0)) throw new RangeError("chunks must be positive numbers");
  if (notBefore && Number.isNaN(notBefore.getTime())) throw new RangeError("notBefore is an invalid Date");

  const windows = mergeWindows(options.windows);
  const blocks: StudyBlock[] = [];
  let idx = 0;
  let earliest = notBefore ? notBefore.getTime() : -Infinity; // also carries the break across windows

  for (const w of windows) {
    if (idx >= chunks.length) break;
    let cursor = Math.max(w.start.getTime(), earliest);
    while (idx < chunks.length) {
      const minutes = chunks[idx] as number;
      const end = cursor + minutes * 60_000;
      if (end > w.end.getTime()) break;
      blocks.push({ start: new Date(cursor), end: new Date(end), minutes });
      idx++;
      cursor = end + breakMinutes * 60_000;
      earliest = cursor;
    }
  }
  return { blocks, unplaced: chunks.slice(idx) };
}
