import { describe, expect, it } from "vitest";
import { dailyTarget, hourWindow, mergeWindows, placeChunks, splitIntoChunks } from "../src/index.js";

const now = new Date(2026, 5, 1, 12, 0, 0); // 1 June 2026, local

describe("dailyTarget", () => {
  it("spreads the remaining items over days before the buffer", () => {
    // exam in 40 days, 10-day buffer => 30 learning days; 3000 left => 100/day
    const r = dailyTarget({ total: 5000, done: 2000, examDate: "2026-07-11", bufferDays: 10, now });
    expect(r).toMatchObject({ dailyTarget: 100, daysAvailable: 30, remaining: 3000, inBuffer: false });
  });

  it("raises tomorrow's target after a slow day (self-correcting)", () => {
    const fast = dailyTarget({ total: 1000, done: 100, examDate: "2026-07-01", bufferDays: 0, now });
    const slow = dailyTarget({ total: 1000, done: 40, examDate: "2026-07-01", bufferDays: 0, now });
    expect(slow.dailyTarget).toBeGreaterThan(fast.dailyTarget);
  });

  it("caps the daily target and says so", () => {
    const r = dailyTarget({ total: 5000, done: 0, examDate: "2026-06-11", bufferDays: 0, maxPerDay: 50, now });
    expect(r.dailyTarget).toBe(50);
    expect(r.capped).toBe(true);
  });

  it("eats into the buffer when the exam is closer than the buffer", () => {
    const r = dailyTarget({ total: 100, done: 0, examDate: "2026-06-11", bufferDays: 15, now });
    expect(r).toMatchObject({ inBuffer: true, daysAvailable: 10, dailyTarget: 10 });
  });

  it("can reserve the last days for review while inside the buffer", () => {
    const r = dailyTarget({ total: 90, done: 0, examDate: "2026-06-11", bufferDays: 30, reserveDays: 1, now });
    expect(r).toMatchObject({ inBuffer: true, daysAvailable: 9, dailyTarget: 10 });
    const tiny = dailyTarget({ total: 5, done: 0, examDate: "2026-06-02", bufferDays: 30, reserveDays: 1, now });
    expect(tiny.daysAvailable).toBe(1);
  });

  it("handles done, missing exam date and exam in the past", () => {
    expect(dailyTarget({ total: 10, done: 10, examDate: "2026-07-01", bufferDays: 5, now }).completed).toBe(true);
    expect(dailyTarget({ total: 10, done: 15, bufferDays: 5, now }).completed).toBe(true);
    const none = dailyTarget({ total: 10, done: 0, examDate: null, bufferDays: 5, now });
    expect(none).toMatchObject({ needsExamDate: true, dailyTarget: 0, remaining: 10 });
    expect(dailyTarget({ total: 10, done: 0, examDate: "2026-05-30", bufferDays: 5, now }).examPassed).toBe(true);
    expect(dailyTarget({ total: 10, done: 0, examDate: "2026-06-01", bufferDays: 5, now }).examPassed).toBe(true);
  });

  it("accepts a Date exam day and rejects malformed strings", () => {
    const r = dailyTarget({ total: 30, done: 0, examDate: new Date(2026, 5, 11), bufferDays: 0, now });
    expect(r.dailyTarget).toBe(3);
    expect(() => dailyTarget({ total: 1, done: 0, examDate: "soon", bufferDays: 0, now })).toThrow(/Invalid date/);
  });
});

describe("splitIntoChunks", () => {
  it("matches the documented examples", () => {
    expect(splitIntoChunks(30)).toEqual([30]);
    expect(splitIntoChunks(60)).toEqual([30, 30]);
    expect(splitIntoChunks(90)).toEqual([30, 30, 30]);
    expect(splitIntoChunks(100)).toEqual([35, 35, 35]);
    expect(splitIntoChunks(120)).toEqual([40, 40, 40]);
  });

  it("rounds small goals up and ignores non-positive ones", () => {
    expect(splitIntoChunks(12)).toEqual([15]);
    expect(splitIntoChunks(0)).toEqual([]);
    expect(splitIntoChunks(-10)).toEqual([]);
    expect(splitIntoChunks(Number.NaN)).toEqual([]);
  });
});

describe("placeChunks", () => {
  const at = (h: number, m = 0) => new Date(2026, 5, 1, h, m);

  it("merges overlapping and touching windows, drops invalid ones", () => {
    const merged = mergeWindows([
      { start: at(14), end: at(16) },
      { start: at(9), end: at(11) },
      { start: at(10), end: at(12) },
      { start: at(12), end: at(13) },
      { start: at(20), end: at(19) },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ start: at(9), end: at(13) });
  });

  it("fits chunks with breaks and reports what did not fit", () => {
    const r = placeChunks({
      windows: [{ start: at(9), end: at(10) }],
      chunks: [30, 30, 30],
      breakMinutes: 10,
    });
    // 9:00-9:30, break, 9:40-10:10 does not fit -> only one block
    expect(r.blocks).toHaveLength(1);
    expect(r.blocks[0]).toMatchObject({ start: at(9), end: at(9, 30), minutes: 30 });
    expect(r.unplaced).toEqual([30, 30]);
  });

  it("sorts windows by time, continues in the next one and keeps chunk order", () => {
    const r = placeChunks({
      windows: [{ start: at(15), end: at(15, 30) }, { start: at(9), end: at(9, 40) }],
      chunks: [30, 35],
    });
    // given out of order; 9:00 comes first, the 35-minute chunk does not fit 15:00-15:30
    expect(r.blocks.map((b) => [b.start.getHours(), b.minutes])).toEqual([[9, 30]]);
    expect(r.unplaced).toEqual([35]);
    const r2 = placeChunks({
      windows: [{ start: at(9), end: at(9, 40) }, { start: at(15), end: at(16) }],
      chunks: [30, 35],
    });
    expect(r2.blocks.map((b) => b.start)).toEqual([at(9), at(15)]);
    expect(r2.unplaced).toEqual([]);
  });

  it("never places before notBefore", () => {
    const r = placeChunks({
      windows: [{ start: at(9), end: at(12) }],
      chunks: [30],
      notBefore: at(10, 15),
    });
    expect(r.blocks[0]?.start).toEqual(at(10, 15));
    const late = placeChunks({ windows: [{ start: at(9), end: at(10) }], chunks: [30], notBefore: at(9, 45) });
    expect(late.blocks).toHaveLength(0);
  });

  it("does not mutate its inputs", () => {
    const w = { start: at(9), end: at(11) };
    placeChunks({ windows: [w], chunks: [30] });
    expect(w).toEqual({ start: at(9), end: at(11) });
  });

  it("builds same-day and overnight hour windows", () => {
    const day = new Date(2026, 5, 1, 15, 0);
    const w = hourWindow(day, 9, 22);
    expect([w.start.getHours(), w.end.getHours(), w.end.getDate()]).toEqual([9, 22, 1]);
    const night = hourWindow(day, 20, 2);
    expect([night.start.getDate(), night.end.getDate(), night.end.getHours()]).toEqual([1, 2, 2]);
  });
});
