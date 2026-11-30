import { describe, expect, it } from "vitest";
import { calculateXp, defaultLevels, getLevelInfo } from "../src/index.js";

describe("getLevelInfo", () => {
  it("starts at level 1 with zero progress", () => {
    const info = getLevelInfo(0);
    expect(info.current.level).toBe(1);
    expect(info.next?.level).toBe(2);
    expect(info.progress).toBe(0);
  });

  it("moves up exactly at the threshold", () => {
    expect(getLevelInfo(199).current.level).toBe(1);
    expect(getLevelInfo(200).current.level).toBe(2);
    expect(getLevelInfo(200).xpInLevel).toBe(0);
  });

  it("computes progress inside a level", () => {
    // level 2 = 200..499, so 350 is halfway
    expect(getLevelInfo(350).progress).toBe(50);
  });

  it("caps at the top level", () => {
    const info = getLevelInfo(10_000_000);
    expect(info.current.level).toBe(defaultLevels.length);
    expect(info.next).toBeNull();
    expect(info.progress).toBe(100);
  });

  it("treats negative, NaN and fractional XP safely", () => {
    expect(getLevelInfo(-50).totalXp).toBe(0);
    expect(getLevelInfo(Number.NaN).current.level).toBe(1);
    expect(getLevelInfo(200.9).totalXp).toBe(200);
  });

  it("accepts custom levels and rejects unsorted ones", () => {
    const custom = [
      { level: 1, title: "a", minXp: 0 },
      { level: 2, title: "b", minXp: 10 },
    ];
    expect(getLevelInfo(10, custom).current.title).toBe("b");
    expect(() => getLevelInfo(1, [])).toThrow();
    expect(() => getLevelInfo(1, [custom[0]!, { level: 3, title: "c", minXp: 50 }, { level: 2, title: "b", minXp: 20 }])).toThrow(/ascending/);
  });
});

describe("calculateXp", () => {
  it("adds the success percentage to the base", () => {
    expect(calculateXp("grammar_passed", { percentage: 80 })).toBe(180);
    expect(calculateXp("exam_complete", { correct: 8, total: 10 })).toBe(130);
  });

  it("clamps the percentage to 0-100", () => {
    expect(calculateXp("grammar_passed", { percentage: 250 })).toBe(200);
    expect(calculateXp("grammar_passed", { percentage: -5 })).toBe(100);
  });

  it("gives the flat reward and ignores the percentage when not requested", () => {
    expect(calculateXp("pomodoro", { percentage: 99 })).toBe(25);
  });

  it("uses the score for score-based actions and never goes negative", () => {
    expect(calculateXp("timed_game_complete", { score: 420 })).toBe(420);
    expect(calculateXp("timed_game_complete", { score: -3 })).toBe(0);
    expect(calculateXp("timed_game_complete")).toBe(0);
  });

  it("returns 0 for unknown actions and handles total = 0", () => {
    expect(calculateXp("nope")).toBe(0);
    expect(calculateXp("vocab_session", { correct: 0, total: 0 })).toBe(40);
  });

  it("accepts custom rules", () => {
    expect(calculateXp("x", { percentage: 10 }, { x: { base: 5, addPercent: true } })).toBe(15);
  });
});
