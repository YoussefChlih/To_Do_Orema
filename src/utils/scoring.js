/**
 * Normalized Competitive Score & Gamification Helpers.
 *
 * Weights:
 * - Goal completion: 30%
 * - Focus time: 25%
 * - Consistency (active days): 20%
 * - Task difficulty: 15%
 * - Deadline compliance: 10%
 */
export const COMPETITIVE_WEIGHTS = {
  goalCompletion: 0.30,
  focusTime: 0.25,
  consistency: 0.20,
  taskDifficulty: 0.15,
  deadlineCompliance: 0.10,
};

export const TASK_XP = {
  easy: 5,
  medium: 15,
  hard: 30,
  major: 50,
};

export const LEAGUES = [
  { id: 'bronze', name: 'Bronze', minScore: 0 },
  { id: 'silver', name: 'Silver', minScore: 30 },
  { id: 'gold', name: 'Gold', minScore: 50 },
  { id: 'platinum', name: 'Platinum', minScore: 70 },
  { id: 'diamond', name: 'Diamond', minScore: 85 },
  { id: 'champion', name: 'Champion', minScore: 95 },
];

export function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function safeRatio(numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return clamp01(numerator / denominator);
}

/**
 * Compute normalized 0..100 competitive score.
 */
export function computeCompetitiveScore({
  completedTasks = 0,
  plannedTasks = 0,
  focusMinutes = 0,
  targetFocusMinutes = 600,
  activeDays = 0,
  periodDays = 7,
  weightedDifficultyPoints = 0,
  maxDifficultyPoints = 150,
  onTimeTasks = 0,
} = {}) {
  const goalRatio = safeRatio(completedTasks, plannedTasks);
  const focusRatio = safeRatio(focusMinutes, targetFocusMinutes);
  const consistencyRatio = safeRatio(activeDays, periodDays);
  const difficultyRatio = safeRatio(weightedDifficultyPoints, maxDifficultyPoints);
  const deadlineRatio = completedTasks > 0 ? safeRatio(onTimeTasks, completedTasks) : 0;

  const total =
    goalRatio * COMPETITIVE_WEIGHTS.goalCompletion +
    focusRatio * COMPETITIVE_WEIGHTS.focusTime +
    consistencyRatio * COMPETITIVE_WEIGHTS.consistency +
    difficultyRatio * COMPETITIVE_WEIGHTS.taskDifficulty +
    deadlineRatio * COMPETITIVE_WEIGHTS.deadlineCompliance;

  return Math.round(total * 1000) / 10; // 0.0 to 100.0
}

export function getLevelFromXp(xp = 0) {
  const safeXp = Math.max(0, Number(xp) || 0);
  // Progressive curve: Level 1 = 0 XP, Level 2 = 100 XP, Level 3 = 250 XP, etc.
  const level = Math.floor(Math.sqrt(safeXp / 50)) + 1;
  const currentLevelFloor = Math.pow(level - 1, 2) * 50;
  const nextLevelXp = Math.pow(level, 2) * 50;
  const progress = safeRatio(safeXp - currentLevelFloor, nextLevelXp - currentLevelFloor);
  return { level, currentLevelFloor, nextLevelXp, progress };
}

export function getLeagueForScore(score = 0) {
  let matched = LEAGUES[0];
  for (const league of LEAGUES) {
    if (score >= league.minScore) matched = league;
  }
  return matched;
}
