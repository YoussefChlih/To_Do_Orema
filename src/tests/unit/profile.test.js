import { it, expect } from "vitest";
import { focusReport, dailyAward, experience } from "../../profile.js";
it("compares equal periods across a year boundary and keeps yesterday's streak", () => {
  const report = focusReport(
    {
      day: "2026-01-02",
      days: { "2025-12-26": 50, "2025-12-31": 40, "2026-01-01": 30 },
    },
    7,
  );
  expect(report).toMatchObject({
    active: 2,
    month: 30,
    total: 70,
    prior: 50,
    streak: 2,
    record: 2,
    best: { date: "2025-12-31", minutes: 40 },
  });
  expect(report.values[6].minutes).toBe(0);
});
it("shows no activity for new accounts", () => {
  expect(focusReport({ day: "2026-03-01", days: {} }, 30)).toMatchObject({
    active: 0,
    record: 0,
    streak: 0,
    total: 0,
    prior: 0,
  });
});
it("keeps the longest streak after missing days and excludes older sessions", () => {
  const report = focusReport(
    {
      day: "2026-03-31",
      days: {
        "2026-01-01": 70,
        "2026-03-01": 20,
        "2026-03-02": 10,
        "2026-03-03": 10,
      },
    },
    30,
  );
  expect(report).toMatchObject({
    record: 3,
    streak: 0,
    month: 40,
    prior: 20,
    total: 20,
    best: { date: "2026-03-03" },
  });
});

it("derives XP and daily awards from saved results", () => {
  expect(experience(0)).toEqual({ level: 1, progress: 0, remaining: 150 });
  expect(experience(150)).toEqual({ level: 2, progress: 0, remaining: 150 });
  expect(dailyAward(0, 0)[0]).toBe("target");
  expect(dailyAward(4, 9)[0]).toBe("award");
  expect(dailyAward(5, 9)[0]).toBe("flame");
  expect(dailyAward(9, 9)[0]).toBe("trophy");
});
