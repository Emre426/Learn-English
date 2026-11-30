export const OPTION_KEYS = ["A", "B", "C", "D"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export interface Question {
  id: number;
  question: string;
  options: Record<OptionKey, string>;
  correct: OptionKey;
  explanation: string;
}

/** Longer model output is refused: parsing untrusted text should have a bound. */
export const MAX_RESPONSE_CHARS = 1_000_000;

export interface ParsedQuestionSet {
  questions: Question[];
  /** Reading/cloze passage; empty string when the model gave none. */
  passage: string;
  /** Human-readable reasons for everything that was dropped or looks wrong. */
  issues: string[];
}

function extractObject(raw: string): unknown {
  const text = raw.trim();
  try {
    return JSON.parse(text);
  } catch {
    // The model may wrap JSON in prose or code fences: take the outermost braces.
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first === -1 || last <= first) return null;
    try {
      return JSON.parse(text.slice(first, last + 1));
    } catch {
      return null;
    }
  }
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Validate a model-generated multiple-choice question set.
 * Invalid questions are dropped (never repaired by guessing) and reported in
 * `issues`; ids are renumbered from 1. Never throws on bad model output.
 */
export function parseQuestionSet(raw: string, options: { expectedCount?: number } = {}): ParsedQuestionSet {
  const issues: string[] = [];
  if (typeof raw !== "string") return { questions: [], passage: "", issues: ["Response is not text."] };
  if (raw.length > MAX_RESPONSE_CHARS) {
    return { questions: [], passage: "", issues: [`Response is longer than ${MAX_RESPONSE_CHARS} characters.`] };
  }
  const data = extractObject(raw);
  if (!data || typeof data !== "object") {
    return { questions: [], passage: "", issues: ["Response is not valid JSON."] };
  }
  const obj = data as Record<string, unknown>;
  const list = Array.isArray(obj.questions) ? obj.questions : [];
  if (!Array.isArray(obj.questions)) issues.push('Missing "questions" array.');

  const questions: Question[] = [];
  list.forEach((item, i) => {
    const label = `Question ${i + 1}`;
    if (!item || typeof item !== "object") return void issues.push(`${label}: not an object.`);
    const q = item as Record<string, unknown>;
    const text = asString(q.question);
    if (!text) return void issues.push(`${label}: empty question text.`);

    const rawOptions = (q.options && typeof q.options === "object" ? q.options : {}) as Record<string, unknown>;
    const opts = {} as Record<OptionKey, string>;
    for (const key of OPTION_KEYS) opts[key] = asString(rawOptions[key]);
    const extra = Object.keys(rawOptions).filter((k) => !(OPTION_KEYS as readonly string[]).includes(k));
    if (extra.length) issues.push(`${label}: ignored extra options ${extra.join(", ")}.`);
    if (OPTION_KEYS.some((k) => !opts[k])) return void issues.push(`${label}: needs non-empty options A-D.`);
    if (new Set(OPTION_KEYS.map((k) => opts[k].toLowerCase())).size < OPTION_KEYS.length) {
      return void issues.push(`${label}: duplicate options.`);
    }

    const correct = asString(q.correct).toUpperCase();
    if (!(OPTION_KEYS as readonly string[]).includes(correct)) {
      return void issues.push(`${label}: "correct" must be one of A, B, C, D.`);
    }

    questions.push({
      id: questions.length + 1,
      question: text,
      options: opts,
      correct: correct as OptionKey,
      explanation: asString(q.explanation),
    });
  });

  const expected = options.expectedCount;
  if (expected !== undefined && questions.length !== expected) {
    issues.push(`Expected ${expected} valid questions, got ${questions.length}.`);
  }
  return { questions, passage: asString(obj.passage), issues };
}

export interface AnswerBalance {
  counts: Record<OptionKey, number>;
  /** True when one letter holds more than half of the answers (only judged from 4 questions up). */
  skewed: boolean;
}

/** How the correct answers are spread over A-D. Models tend to favour one letter. */
export function answerBalance(questions: readonly Pick<Question, "correct">[]): AnswerBalance {
  const counts: Record<OptionKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const q of questions) counts[q.correct]++;
  const max = Math.max(...Object.values(counts));
  return { counts, skewed: questions.length >= 4 && max > questions.length / 2 };
}
