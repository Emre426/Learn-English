export interface Level {
  level: number;
  title: string;
  /** Minimum total XP needed to be at this level. */
  minXp: number;
}

export const defaultLevels: readonly Level[] = [
  { level: 1, title: "Novice", minXp: 0 },
  { level: 2, title: "Apprentice", minXp: 200 },
  { level: 3, title: "Student", minXp: 500 },
  { level: 4, title: "Scholar", minXp: 1000 },
  { level: 5, title: "Specialist", minXp: 2000 },
  { level: 6, title: "Expert", minXp: 3500 },
  { level: 7, title: "Master", minXp: 5500 },
  { level: 8, title: "Grandmaster", minXp: 8000 },
  { level: 9, title: "Legend", minXp: 12000 },
  { level: 10, title: "Prodigy", minXp: 18000 },
];

export interface LevelInfo {
  current: Level;
  next: Level | null;
  totalXp: number;
  xpInLevel: number;
  xpForNext: number;
  /** 0-100, whole number, rounded down so 100 appears only at the top level. */
  progress: number;
}

/**
 * Resolve the level for a total XP value.
 * `levels` must be non-empty and sorted by ascending `minXp`; the first entry's
 * `minXp` must be 0. Negative or non-finite XP counts as 0.
 */
export function getLevelInfo(totalXp: number, levels: readonly Level[] = defaultLevels): LevelInfo {
  const first = levels[0];
  if (!first) throw new Error("levels must not be empty");
  if (first.minXp !== 0) throw new Error("the first level must start at minXp 0");
  for (let i = 1; i < levels.length; i++) {
    if ((levels[i] as Level).minXp <= (levels[i - 1] as Level).minXp) {
      throw new Error("levels must be sorted by strictly ascending minXp");
    }
  }

  const xp = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;
  let idx = 0;
  for (let i = levels.length - 1; i >= 0; i--) {
    if (xp >= (levels[i] as Level).minXp) {
      idx = i;
      break;
    }
  }
  const current = levels[idx] as Level;
  const next = levels[idx + 1] ?? null;
  const xpInLevel = xp - current.minXp;
  const xpForNext = next ? next.minXp - current.minXp : 0;
  const progress = next ? Math.min(100, Math.floor((xpInLevel / xpForNext) * 100)) : 100;
  return { current, next, totalXp: xp, xpInLevel, xpForNext, progress };
}
