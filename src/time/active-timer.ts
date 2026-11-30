export interface ActiveTimerOptions {
  /** No activity for this long closes the current chunk. Default 5 minutes. */
  idleMs?: number;
  /** Clock in ms. Inject a fake one in tests. */
  now?: () => number;
}

export interface ActiveTimer {
  /** Begin a session (no-op if already running). */
  start(): void;
  /** Call on any user interaction (key, mouse, scroll, touch). */
  activity(): void;
  /** Call when the tab/app becomes hidden (true) or visible (false). */
  setHidden(hidden: boolean): void;
  /** End the session; returns active minutes. */
  stop(): number;
  /** Active minutes so far, without stopping. */
  elapsedMinutes(): number;
  isRunning(): boolean;
}

/**
 * Counts only time the learner is demonstrably active, as a sum of "chunks"
 * instead of one wall-clock difference. A chunk opens on start, on the first
 * interaction after an idle period, and when the tab becomes visible again; it
 * closes when the tab is hidden, when the idle limit passes, and on stop.
 * A forgotten open laptop therefore adds at most one idle period.
 *
 * If the clock jumps backwards (NTP, manual change) the open chunk is closed at the
 * last seen time and a new one starts, so already counted time is never lost.
 *
 * Framework-free and timer-free: idleness is evaluated lazily from the clock,
 * so there is nothing to leak or clean up.
 */
export function createActiveTimer(options: ActiveTimerOptions = {}): ActiveTimer {
  const idleMs = options.idleMs ?? 5 * 60_000;
  if (!Number.isFinite(idleMs) || idleMs <= 0) throw new RangeError("idleMs must be a positive number");
  const clock = options.now ?? Date.now;

  let running = false;
  let hidden = false; // tracked even while stopped, so a hidden tab at start() is not counted
  let accumulatedMs = 0;
  let chunkStart: number | null = null;
  let lastActivity = 0;
  let lastSeen = 0;

  /** Close the open chunk at `at`, but not later than lastActivity + idleMs. */
  function closeChunk(at: number): void {
    if (chunkStart === null) return;
    const end = Math.min(at, lastActivity + idleMs);
    accumulatedMs += Math.max(0, end - chunkStart);
    chunkStart = null;
  }

  /** Read the clock and bring state up to date (idle limit, backwards jumps). */
  function observe(): number {
    const now = clock();
    if (running && now < lastSeen) {
      closeChunk(lastSeen);
      if (!hidden) {
        chunkStart = now;
        lastActivity = now;
      }
    }
    if (running && chunkStart !== null && now - lastActivity > idleMs) closeChunk(now);
    lastSeen = now;
    return now;
  }

  return {
    start() {
      if (running) return;
      const now = clock();
      running = true;
      accumulatedMs = 0;
      lastActivity = now;
      lastSeen = now;
      chunkStart = hidden ? null : now;
    },
    activity() {
      if (!running) return;
      const now = observe();
      lastActivity = now;
      if (chunkStart === null && !hidden) chunkStart = now;
    },
    setHidden(value) {
      if (!running) {
        hidden = value;
        return;
      }
      if (value === hidden) return;
      const now = observe();
      if (value) {
        closeChunk(now);
      } else {
        // Coming back counts as activity: the learner is looking at the page again.
        lastActivity = now;
        chunkStart = now;
      }
      hidden = value;
    },
    stop() {
      if (!running) return 0;
      const now = observe();
      closeChunk(now);
      running = false;
      const minutes = accumulatedMs / 60_000;
      accumulatedMs = 0;
      return minutes;
    },
    elapsedMinutes() {
      if (!running) return 0;
      const now = observe();
      let ms = accumulatedMs;
      if (chunkStart !== null) ms += Math.max(0, Math.min(now, lastActivity + idleMs) - chunkStart);
      return ms / 60_000;
    },
    isRunning: () => running,
  };
}
