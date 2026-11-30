import { describe, expect, it } from "vitest";
import {
  advanceStreak,
  dayKey,
  defaultAchievements,
  evaluateAchievements,
  newlyUnlocked,
  previousDayKey,
  type LearnerStats,
} from "../src/index.js";

const zero: LearnerStats = {
  streak: 0, totalXp: 0, topicsPassed: 0, wordsStudied: 0,
  examsCompleted: 0, bestExamPercent: 0, pomodoros: 0, timedGameBest: 0,
};

describe("achievements", () => {
  it("unlocks nothing for a brand-new learner", () => {
    const r = evaluateAchievements(defaultAchievements, zero);
    expect(r.unlocked).toHaveLength(0);
    expect(r.locked).toHaveLength(defaultAchievements.length);
  });

  it("unlocks by threshold, inclusive", () => {
    const r = evaluateAchievements(defaultAchievements, { ...zero, streak: 7, examsCompleted: 1 });
    expect(r.unlocked.map((a) => a.id).sort()).toEqual(["exam_first", "streak_3", "streak_7"]);
  });

  it("reports only what changed between two snapshots", () => {
    const fresh = newlyUnlocked(defaultAchievements, { ...zero, streak: 2 }, { ...zero, streak: 3 });
    expect(fresh.map((a) => a.id)).toEqual(["streak_3"]);
    expect(newlyUnlocked(defaultAchievements, { ...zero, streak: 3 }, { ...zero, streak: 3 })).toEqual([]);
  });

  it("has unique ids", () => {
    const ids = defaultAchievements.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("streak", () => {
  it("formats day keys in the requested time zone", () => {
    const d = new Date("2026-03-10T22:30:00Z");
    expect(dayKey(d, "UTC")).toBe("2026-03-10");
    expect(dayKey(d, "Europe/Istanbul")).toBe("2026-03-11"); // UTC+3
  });

  it("computes the previous day across month and year borders", () => {
    expect(previousDayKey("2026-03-01")).toBe("2026-02-28");
    expect(previousDayKey("2026-01-01")).toBe("2025-12-31");
    expect(previousDayKey("2028-03-01")).toBe("2028-02-29");
    expect(() => previousDayKey("nonsense")).toThrow();
  });

  it("starts a streak on first activity", () => {
    const r = advanceStreak({ streak: 0, lastDay: null }, new Date("2026-03-10T10:00:00Z"));
    expect(r).toMatchObject({ streak: 1, lastDay: "2026-03-10", change: "started" });
  });

  it("does not change on the same day", () => {
    const r = advanceStreak({ streak: 4, lastDay: "2026-03-10" }, new Date("2026-03-10T23:59:00Z"));
    expect(r).toMatchObject({ streak: 4, change: "unchanged" });
  });

  it("extends on the next calendar day, even 20 minutes later", () => {
    const r = advanceStreak({ streak: 4, lastDay: "2026-03-10" }, new Date("2026-03-11T00:10:00Z"));
    expect(r).toMatchObject({ streak: 5, lastDay: "2026-03-11", change: "extended" });
  });

  it("resets after a missed day", () => {
    const r = advanceStreak({ streak: 9, lastDay: "2026-03-10" }, new Date("2026-03-12T08:00:00Z"));
    expect(r).toMatchObject({ streak: 1, change: "reset" });
  });

  it("never lowers the streak when the stored day is in the future", () => {
    const r = advanceStreak({ streak: 6, lastDay: "2026-03-20" }, new Date("2026-03-10T08:00:00Z"));
    expect(r).toMatchObject({ streak: 6, lastDay: "2026-03-20", change: "unchanged" });
  });

  it("respects the time zone for day boundaries", () => {
    // 21:30 UTC on the 10th is already the 11th in Istanbul
    const r = advanceStreak({ streak: 2, lastDay: "2026-03-10" }, new Date("2026-03-10T21:30:00Z"), "Europe/Istanbul");
    expect(r).toMatchObject({ streak: 3, lastDay: "2026-03-11", change: "extended" });
  });
});
