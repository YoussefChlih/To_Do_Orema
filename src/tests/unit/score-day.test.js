import { it, expect } from "vitest";
import { scoreDay } from "../../score-day.js";
it("resets at 01:00 in Casablanca, including Ramadan and year boundaries", () => {
  for (const [now, expected] of [
    ["2026-01-01T00:59:59+01:00", "2025-12-31"],
    ["2026-01-01T01:00:00+01:00", "2026-01-01"],
    ["2026-02-22T00:59:59Z", "2026-02-21"],
    ["2026-02-22T01:00:00Z", "2026-02-22"],
  ])
    expect(scoreDay(new Date(now))).toBe(expected);
});
