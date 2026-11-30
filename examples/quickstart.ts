// Offline demo. No network, no keys. Run: npm run example
import {
  advanceStreak,
  answerBalance,
  calculateXp,
  createActiveTimer,
  dailyTarget,
  defaultAchievements,
  evaluateAchievements,
  getLevelInfo,
  hourWindow,
  parseQuestionSet,
  placeChunks,
  shuffleAllOptions,
  splitIntoChunks,
} from "../src/index.js";

// 1) Progress: XP -> level
const xp = 1200 + calculateXp("grammar_passed", { correct: 9, total: 10 });
const level = getLevelInfo(xp);
console.log(`XP ${xp} -> level ${level.current.level} (${level.current.title}), ${level.progress}% to ${level.next?.title}`);

// 2) Streak across midnight
let state = { streak: 4, lastDay: "2026-03-10" as string | null };
const after = advanceStreak(state, new Date("2026-03-11T00:10:00Z"));
console.log(`Streak ${state.streak} -> ${after.streak} (${after.change})`);

// 3) Achievements
const stats = {
  streak: after.streak, totalXp: xp, topicsPassed: 6, wordsStudied: 80,
  examsCompleted: 1, bestExamPercent: 90, pomodoros: 3, timedGameBest: 0,
};
console.log("Unlocked:", evaluateAchievements(defaultAchievements, stats).unlocked.map((a) => a.title).join(", "));

// 4) Daily target that corrects itself
const t = dailyTarget({
  total: 3000, done: 800, examDate: "2026-09-01", bufferDays: 15, maxPerDay: 50,
  now: new Date(2026, 5, 1),
});
console.log(`Daily target: ${t.dailyTarget} items for ${t.daysAvailable} days${t.capped ? " (capped: pace is too slow)" : ""}`);

// 5) Put a 100-minute goal into the free gaps of a day
const day = new Date(2026, 5, 1);
const free = hourWindow(day, 18, 22);
const plan = placeChunks({ windows: [free], chunks: splitIntoChunks(100) });
for (const b of plan.blocks) {
  console.log(`  ${b.start.toTimeString().slice(0, 5)}-${b.end.toTimeString().slice(0, 5)} (${b.minutes} min)`);
}

// 6) Check and shuffle model-written questions
const modelOutput = JSON.stringify({
  questions: [
    { question: "She ___ to school every day.", options: { A: "go", B: "goes", C: "going", D: "gone" }, correct: "B", explanation: "Third person singular." },
    { question: "Pick the plural.", options: { A: "child", B: "children", C: "childs", D: "childes" }, correct: "B", explanation: "Irregular plural." },
  ],
});
const parsed = parseQuestionSet(modelOutput, { expectedCount: 2 });
console.log(`Questions: ${parsed.questions.length} valid, issues: ${parsed.issues.length}, skewed answers: ${answerBalance(parsed.questions).skewed}`);
console.log("Shuffled correct keys:", shuffleAllOptions(parsed.questions).map((q) => q.correct).join(","));

// 7) Active study time
let clock = 0;
const timer = createActiveTimer({ now: () => clock });
timer.start();
for (let i = 0; i < 6; i++) {
  clock += 2 * 60_000;
  timer.activity(); // learner clicks every 2 minutes for 12 minutes
}
clock += 90 * 60_000; // then the laptop is forgotten open for 90 minutes
console.log(`Active minutes (wall clock says 102): ${timer.stop().toFixed(0)}`);
