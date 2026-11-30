import { describe, expect, it } from "vitest";
import {
  advanceStreak,
  calculateXp,
  createActiveTimer,
  dailyTarget,
  getLevelInfo,
  isDayKey,
  parseQuestionSet,
  placeChunks,
  previousDayKey,
  shuffle,
  shuffleOptions,
  splitIntoChunks,
} from "../src/index.js";

const MIN = 60_000;
function clock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => void (t += ms), set: (v: number) => void (t = v) };
}

describe("timer regressions (found in review)", () => {
  it("a tab hidden when the session ended does not poison the next session", () => {
    const c = clock();
    const timer = createActiveTimer({ now: c.now });
    timer.start();
    timer.setHidden(true);
    timer.stop();
    timer.setHidden(false);
    timer.start();
    for (let i = 0; i < 10; i++) {
      c.advance(MIN);
      timer.activity();
    }
    expect(timer.stop()).toBeCloseTo(10);
  });

  it("does not count a session started while the tab is hidden", () => {
    const c = clock();
    const timer = createActiveTimer({ now: c.now });
    timer.setHidden(true);
    timer.start();
    c.advance(4 * MIN);
    expect(timer.stop()).toBe(0);
  });

  it("keeps counted time when the clock jumps backwards", () => {
    const c = clock();
    const timer = createActiveTimer({ now: c.now });
    timer.start();
    for (let i = 0; i < 10; i++) {
      c.advance(MIN);
      timer.activity();
    }
    c.advance(-60 * MIN);
    timer.activity();
    expect(timer.elapsedMinutes()).toBeCloseTo(10);
    for (let i = 0; i < 3; i++) {
      c.advance(MIN);
      timer.activity();
    }
    expect(timer.stop()).toBeCloseTo(13);
  });

  it("rejects an unusable idle limit", () => {
    for (const idleMs of [0, -1, Number.NaN, Infinity]) {
      expect(() => createActiveTimer({ idleMs })).toThrow(RangeError);
    }
  });
});

describe("progress regressions", () => {
  it("returns 0 for prototype-key actions", () => {
    for (const a of ["toString", "constructor", "__proto__", "valueOf", "hasOwnProperty"]) {
      expect(calculateXp(a, { percentage: 50 })).toBe(0);
    }
  });

  it("returns whole XP even for fractional rule bases", () => {
    expect(calculateXp("x", { percentage: 10 }, { x: { base: 5.7, addPercent: true } })).toBe(15);
  });

  it("shows 100% progress only at the top level", () => {
    expect(getLevelInfo(199).progress).toBe(99);
    expect(getLevelInfo(17_999).progress).toBe(99);
    expect(getLevelInfo(18_000).progress).toBe(100);
  });

  it("requires the first level to start at 0", () => {
    expect(() => getLevelInfo(10, [{ level: 1, title: "a", minXp: 50 }])).toThrow(/minXp 0/);
  });

  it("restarts the streak when lastDay is unreadable instead of freezing", () => {
    const now = new Date("2026-03-10T10:00:00Z");
    expect(advanceStreak({ streak: 5, lastDay: "2026-3-10" }, now).change).toBe("started");
    expect(advanceStreak({ streak: 5, lastDay: "zzz" }, now).streak).toBe(1);
  });

  it("validates day keys strictly", () => {
    expect(isDayKey("2026-02-28")).toBe(true);
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-3-1")).toBe(false);
    expect(isDayKey(20260310)).toBe(false);
    expect(() => previousDayKey("2026-02-30")).toThrow();
    expect(previousDayKey("0099-03-01")).toBe("0099-02-28");
  });
});

describe("planning regressions", () => {
  const now = new Date(2026, 5, 1, 12);

  it("throws RangeError instead of returning NaN", () => {
    const ok = { total: 10, done: 0, examDate: "2026-06-11", bufferDays: 0, now };
    expect(() => dailyTarget({ ...ok, examDate: new Date("x") })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, now: new Date("x") })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, bufferDays: Number.NaN })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, bufferDays: -5 })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, total: Number.NaN })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, maxPerDay: 0 })).toThrow(RangeError);
  });

  it("rejects date strings with trailing junk or impossible days", () => {
    const ok = { total: 10, done: 0, bufferDays: 0, now };
    expect(() => dailyTarget({ ...ok, examDate: "2026-06-11junk" })).toThrow(RangeError);
    expect(() => dailyTarget({ ...ok, examDate: "2026-02-31" })).toThrow(RangeError);
  });

  it("keeps the break between blocks across windows", () => {
    const at = (h: number, m = 0) => new Date(2026, 5, 1, h, m);
    const r = placeChunks({
      windows: [{ start: at(9), end: at(9, 30) }, { start: at(9, 31), end: at(10, 30) }],
      chunks: [30, 30],
      breakMinutes: 10,
    });
    expect(r.blocks[1]?.start).toEqual(at(9, 40));
  });

  it("validates chunk, break and notBefore input", () => {
    const w = [{ start: new Date(2026, 5, 1, 9), end: new Date(2026, 5, 1, 12) }];
    expect(() => placeChunks({ windows: w, chunks: [-30] })).toThrow(RangeError);
    expect(() => placeChunks({ windows: w, chunks: [Number.NaN] })).toThrow(RangeError);
    expect(() => placeChunks({ windows: w, chunks: [30], breakMinutes: -1 })).toThrow(RangeError);
    expect(() => placeChunks({ windows: w, chunks: [30], notBefore: new Date("x") })).toThrow(RangeError);
  });

  it("splitIntoChunks validates its limits and never exceeds maxChunk by more than the rounding", () => {
    expect(() => splitIntoChunks(60, 0)).toThrow(RangeError);
    expect(() => splitIntoChunks(60, 40, 0)).toThrow(RangeError);
    expect(splitIntoChunks(Infinity)).toEqual([]);
    for (const total of [38, 41, 77, 80, 123, 200]) {
      for (const c of splitIntoChunks(total)) expect(c).toBeLessThanOrEqual(40 + 4);
    }
  });
});

describe("quiz regressions", () => {
  it("shuffle survives an rng that returns exactly 1", () => {
    expect(shuffle([1, 2, 3], () => 1).sort()).toEqual([1, 2, 3]);
  });

  it("shuffleOptions keeps the answer even with a __proto__ option key", () => {
    const options = JSON.parse('{"__proto__":"x","B":"y"}') as Record<string, string>;
    const q = shuffleOptions({ options, correct: "B" }, () => 0.99);
    expect(q.options[q.correct]).toBe("y");
  });

  it("reports extra options and refuses oversized or non-text input", () => {
    const q = { question: "q", options: { A: "a", B: "b", C: "c", D: "d", E: "e" }, correct: "A", explanation: "" };
    const r = parseQuestionSet(JSON.stringify({ questions: [q] }));
    expect(r.questions).toHaveLength(1);
    expect(r.issues.some((i) => i.includes("extra options E"))).toBe(true);
    expect(parseQuestionSet("x".repeat(1_000_001)).issues[0]).toMatch(/longer than/);
    expect(parseQuestionSet(undefined as unknown as string).questions).toEqual([]);
  });
});
