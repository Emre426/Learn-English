import { describe, expect, it } from "vitest";
import { createActiveTimer } from "../src/index.js";

const MIN = 60_000;

function setup(idleMs = 5 * MIN) {
  let t = 1_000_000;
  const timer = createActiveTimer({ idleMs, now: () => t });
  return { timer, advance: (ms: number) => void (t += ms) };
}

describe("createActiveTimer", () => {
  it("counts continuous activity", () => {
    const { timer, advance } = setup();
    timer.start();
    for (let i = 0; i < 6; i++) {
      advance(2 * MIN);
      timer.activity();
    }
    expect(timer.elapsedMinutes()).toBeCloseTo(12);
    expect(timer.stop()).toBeCloseTo(12);
    expect(timer.isRunning()).toBe(false);
  });

  it("counts at most one idle period for a forgotten session", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(60 * MIN);
    expect(timer.stop()).toBeCloseTo(5);
  });

  it("opens a new chunk on the first interaction after idle", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(2 * MIN);
    timer.activity(); // 2 min active
    advance(30 * MIN); // idle: counts until lastActivity + 5 min
    timer.activity(); // new chunk starts here
    advance(3 * MIN);
    // 2 + 5 + 3
    expect(timer.stop()).toBeCloseTo(10);
  });

  it("pauses while the tab is hidden and resumes when visible", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(3 * MIN);
    timer.setHidden(true);
    advance(20 * MIN);
    expect(timer.elapsedMinutes()).toBeCloseTo(3);
    timer.setHidden(false);
    advance(2 * MIN);
    expect(timer.stop()).toBeCloseTo(5);
  });

  it("can be peeked without stopping, and ignores calls when not running", () => {
    const { timer, advance } = setup();
    timer.activity();
    timer.setHidden(true);
    timer.setHidden(false); // visibility is remembered even while stopped
    expect(timer.stop()).toBe(0);
    expect(timer.elapsedMinutes()).toBe(0);
    timer.start();
    advance(MIN);
    expect(timer.elapsedMinutes()).toBeCloseTo(1);
    advance(MIN);
    expect(timer.elapsedMinutes()).toBeCloseTo(2);
    expect(timer.isRunning()).toBe(true);
  });

  it("start() twice does not reset, and a new session starts from zero", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(2 * MIN);
    timer.start();
    expect(timer.elapsedMinutes()).toBeCloseTo(2);
    timer.stop();
    timer.start();
    advance(MIN);
    expect(timer.stop()).toBeCloseTo(1);
  });

  it("does not count time while hidden even when idle passes", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(MIN);
    timer.setHidden(true);
    advance(60 * MIN);
    timer.setHidden(false);
    expect(timer.stop()).toBeCloseTo(1);
  });
});
