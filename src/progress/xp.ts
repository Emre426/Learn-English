/**
 * An XP rule is either "base + success percentage" or "the score itself".
 * Example: base 100 and an 80% result gives 180 XP.
 */
export type XpRule = { base: number; addPercent: true } | { base: number; addPercent?: false } | { fromScore: true };

export type XpRules = Record<string, XpRule>;

export const defaultXpRules: XpRules = {
  exam_complete: { base: 50, addPercent: true },
  grammar_passed: { base: 100, addPercent: true },
  grammar_attempted: { base: 30, addPercent: true },
  vocab_session: { base: 40, addPercent: true },
  pomodoro: { base: 25 },
  timed_game_complete: { fromScore: true },
};

export interface XpInput {
  /** 0-100. Takes precedence over correct/total. */
  percentage?: number;
  correct?: number;
  total?: number;
  /** Used by `fromScore` rules. */
  score?: number;
}

function percentOf(input: XpInput): number {
  const raw =
    input.percentage ?? (input.total && input.total > 0 ? ((input.correct ?? 0) / input.total) * 100 : 0);
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

/** XP for an action. Unknown actions earn 0. Result is a non-negative integer. */
export function calculateXp(action: string, input: XpInput = {}, rules: XpRules = defaultXpRules): number {
  const rule = Object.hasOwn(rules, action) ? rules[action] : undefined;
  if (!rule) return 0;
  if ("fromScore" in rule) {
    const s = input.score ?? 0;
    return Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  }
  return Math.max(0, Math.floor(rule.base + (rule.addPercent ? percentOf(input) : 0)));
}
