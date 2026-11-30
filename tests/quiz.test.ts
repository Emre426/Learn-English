import { describe, expect, it } from "vitest";
import {
  answerBalance,
  parseQuestionSet,
  shuffle,
  shuffleAllOptions,
  shuffleOptions,
  type Question,
} from "../src/index.js";

/** Small deterministic generator (mulberry32) so tests do not depend on Math.random. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("shuffle", () => {
  it("returns a permutation and leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input, seeded(1));
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(out).not.toEqual(input);
  });

  it("is deterministic for the same seed and handles tiny arrays", () => {
    expect(shuffle([1, 2, 3, 4], seeded(7))).toEqual(shuffle([1, 2, 3, 4], seeded(7)));
    expect(shuffle([], seeded(1))).toEqual([]);
    expect(shuffle([9], seeded(1))).toEqual([9]);
  });
});

const base = {
  id: 1,
  question: "Pick one",
  options: { A: "alpha", B: "beta", C: "gamma", D: "delta" },
  correct: "B",
  explanation: "because",
};

describe("shuffleOptions", () => {
  it("keeps the correct answer text correct after shuffling", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = shuffleOptions(base, seeded(seed));
      expect(q.options[q.correct as keyof typeof q.options]).toBe("beta");
      expect(Object.keys(q.options)).toEqual(["A", "B", "C", "D"]);
      expect(Object.values(q.options).sort()).toEqual(["alpha", "beta", "delta", "gamma"]);
    }
  });

  it("moves the answer around over many shuffles", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) seen.add(shuffleOptions(base, seeded(seed)).correct);
    expect(seen.size).toBe(4);
  });

  it("returns malformed questions unchanged and keeps extra fields", () => {
    const bad = { ...base, correct: "Z" };
    expect(shuffleOptions(bad)).toBe(bad);
    expect(shuffleOptions(base, seeded(3)).explanation).toBe("because");
    expect(shuffleAllOptions([base, base], seeded(2))).toHaveLength(2);
  });
});

const good = (n: number, correct = "A") => ({
  id: n,
  question: `Q${n}?`,
  options: { A: `a${n}`, B: `b${n}`, C: `c${n}`, D: `d${n}` },
  correct,
  explanation: "why",
});

describe("parseQuestionSet", () => {
  it("accepts a valid set and renumbers ids", () => {
    const r = parseQuestionSet(JSON.stringify({ questions: [good(7), good(9, "d")], passage: " text " }), {
      expectedCount: 2,
    });
    expect(r.issues).toEqual([]);
    expect(r.questions.map((q) => q.id)).toEqual([1, 2]);
    expect(r.questions[1]?.correct).toBe("D");
    expect(r.passage).toBe("text");
  });

  it("extracts JSON wrapped in prose or code fences", () => {
    const raw = "Sure!\n```json\n" + JSON.stringify({ questions: [good(1)] }) + "\n```\nHope it helps";
    expect(parseQuestionSet(raw).questions).toHaveLength(1);
  });

  it("drops bad questions with a reason instead of guessing", () => {
    const r = parseQuestionSet(
      JSON.stringify({
        questions: [
          good(1),
          { ...good(2), question: "  " },
          { ...good(3), correct: "E" },
          { ...good(4), options: { A: "x", B: "x", C: "y", D: "z" } },
          { ...good(5), options: { A: "x", B: "y", C: "z" } },
          null,
        ],
      }),
      { expectedCount: 6 },
    );
    expect(r.questions).toHaveLength(1);
    expect(r.issues.some((i) => i.includes("Question 2"))).toBe(true);
    expect(r.issues.some((i) => i.includes("Question 3"))).toBe(true);
    expect(r.issues.some((i) => i.includes("duplicate"))).toBe(true);
    expect(r.issues.some((i) => i.includes("Expected 6"))).toBe(true);
  });

  it("never throws on garbage", () => {
    for (const raw of ["", "not json", "{", "[1,2]", '{"questions": "x"}', "null"]) {
      const r = parseQuestionSet(raw);
      expect(r.questions).toEqual([]);
      expect(r.issues.length).toBeGreaterThan(0);
    }
  });
});

describe("answerBalance", () => {
  const qs = (letters: string): Pick<Question, "correct">[] =>
    [...letters].map((c) => ({ correct: c as Question["correct"] }));

  it("counts and flags a skewed set", () => {
    expect(answerBalance(qs("AAAAB")).skewed).toBe(true);
    expect(answerBalance(qs("ABCD")).skewed).toBe(false);
    expect(answerBalance(qs("ABCD")).counts).toEqual({ A: 1, B: 1, C: 1, D: 1 });
  });

  it("does not judge very small sets", () => {
    expect(answerBalance(qs("AAA")).skewed).toBe(false);
    expect(answerBalance([]).skewed).toBe(false);
  });
});
