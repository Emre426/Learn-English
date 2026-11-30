export interface LearnerStats {
  streak: number;
  totalXp: number;
  topicsPassed: number;
  wordsStudied: number;
  examsCompleted: number;
  /** Best exam result, 0-100. */
  bestExamPercent: number;
  pomodoros: number;
  /** Best score in a timed game mode. */
  timedGameBest: number;
}

export interface Achievement<S> {
  id: string;
  title: string;
  description: string;
  category: string;
  check: (stats: S) => boolean;
}

function threshold(
  id: string,
  title: string,
  description: string,
  category: string,
  pick: (s: LearnerStats) => number,
  min: number,
): Achievement<LearnerStats> {
  return { id, title, description, category, check: (s) => pick(s) >= min };
}

export const defaultAchievements: readonly Achievement<LearnerStats>[] = [
  threshold("streak_3", "Streak Starter", "Reach a 3-day streak", "streak", (s) => s.streak, 3),
  threshold("streak_7", "Week Warrior", "Reach a 7-day streak", "streak", (s) => s.streak, 7),
  threshold("streak_30", "Month Master", "Reach a 30-day streak", "streak", (s) => s.streak, 30),
  threshold("xp_500", "Rising Star", "Earn 500 total XP", "xp", (s) => s.totalXp, 500),
  threshold("xp_5000", "XP Titan", "Earn 5,000 total XP", "xp", (s) => s.totalXp, 5000),
  threshold("topics_5", "Topic Rookie", "Pass 5 topics", "topics", (s) => s.topicsPassed, 5),
  threshold("topics_15", "Topic Guru", "Pass 15 topics", "topics", (s) => s.topicsPassed, 15),
  threshold("words_50", "Word Collector", "Study 50 words", "words", (s) => s.wordsStudied, 50),
  threshold("words_500", "Word Wizard", "Study 500 words", "words", (s) => s.wordsStudied, 500),
  threshold("exam_first", "First Steps", "Complete your first exam", "exam", (s) => s.examsCompleted, 1),
  threshold("exam_perfect", "Perfect Score", "Score 100% on an exam", "exam", (s) => s.bestExamPercent, 100),
  threshold("pomo_10", "Pomodoro Pro", "Complete 10 pomodoros", "focus", (s) => s.pomodoros, 10),
  threshold("timed_500", "Speed Demon", "Score 500+ in a timed game", "timed", (s) => s.timedGameBest, 500),
];

export interface AchievementResult<S> {
  unlocked: Achievement<S>[];
  locked: Achievement<S>[];
}

/** Split definitions into unlocked and locked for the given stats. */
export function evaluateAchievements<S>(defs: readonly Achievement<S>[], stats: S): AchievementResult<S> {
  const unlocked: Achievement<S>[] = [];
  const locked: Achievement<S>[] = [];
  for (const def of defs) (def.check(stats) ? unlocked : locked).push(def);
  return { unlocked, locked };
}

/** Achievements that became unlocked between two snapshots (for "you earned X" toasts). */
export function newlyUnlocked<S>(defs: readonly Achievement<S>[], before: S, after: S): Achievement<S>[] {
  return defs.filter((d) => !d.check(before) && d.check(after));
}
