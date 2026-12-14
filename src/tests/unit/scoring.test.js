import { describe, it, expect } from 'vitest';
import {
  COMPETITIVE_WEIGHTS,
  computeCompetitiveScore,
  getLevelFromXp,
  getLeagueForScore,
  safeRatio,
} from '../../utils/scoring.js';

describe('scoring utilities', () => {
  it('weights sum to 1.0', () => {
    const sum = Object.values(COMPETITIVE_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 6);
  });

  it('guards against division by zero and NaN', () => {
    expect(safeRatio(10, 0)).toBe(0);
    expect(safeRatio(10, -5)).toBe(0);
    expect(safeRatio(Number.NaN, 10)).toBe(0);
    expect(safeRatio(20, 10)).toBe(1);
  });

  it('computes normalized competitive score between 0 and 100', () => {
    expect(computeCompetitiveScore()).toBe(0);

    const maxScore = computeCompetitiveScore({
      completedTasks: 10,
      plannedTasks: 10,
      focusMinutes: 600,
      targetFocusMinutes: 600,
      activeDays: 7,
      periodDays: 7,
      weightedDifficultyPoints: 150,
      maxDifficultyPoints: 150,
      onTimeTasks: 10,
    });
    expect(maxScore).toBe(100);

    const partial = computeCompetitiveScore({
      completedTasks: 5,
      plannedTasks: 10,
      focusMinutes: 300,
      targetFocusMinutes: 600,
      activeDays: 7,
      periodDays: 7,
      weightedDifficultyPoints: 75,
      maxDifficultyPoints: 150,
      onTimeTasks: 5,
    });
    expect(partial).toBe(65);
  });

  it('computes progressive level and league tiers', () => {
    expect(getLevelFromXp(0).level).toBe(1);
    expect(getLevelFromXp(50).level).toBe(2);
    expect(getLevelFromXp(200).level).toBe(3);

    expect(getLeagueForScore(0).id).toBe('bronze');
    expect(getLeagueForScore(55).id).toBe('gold');
    expect(getLeagueForScore(96).id).toBe('champion');
  });
});
