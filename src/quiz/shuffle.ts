export type Rng = () => number;

/** Fisher-Yates (Durstenfeld). Returns a new array. `rng` returns [0, 1); inject a seeded one in tests. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1))); // clamp: an rng that returns 1 must not go out of range
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export interface ChoiceQuestion {
  options: Record<string, string>;
  /** Key of the correct option. */
  correct: string;
}

/**
 * Randomize the order of a question's options and re-point `correct` at the
 * moved answer. Keys are re-labelled in their original order (A, B, C, ...).
 * Questions whose `correct` is not one of the options are returned unchanged.
 */
export function shuffleOptions<Q extends ChoiceQuestion>(question: Q, rng: Rng = Math.random): Q {
  const keys = Object.keys(question.options);
  if (!keys.includes(question.correct)) return question;

  const moved = shuffle(Object.entries(question.options), rng);
  let correct = question.correct;
  const pairs: [string, string][] = moved.map(([oldKey, text], i) => {
    const newKey = keys[i] as string;
    if (oldKey === question.correct) correct = newKey;
    return [newKey, text];
  });
  return { ...question, options: Object.fromEntries(pairs), correct };
}

export function shuffleAllOptions<Q extends ChoiceQuestion>(questions: readonly Q[], rng: Rng = Math.random): Q[] {
  return questions.map((q) => shuffleOptions(q, rng));
}
