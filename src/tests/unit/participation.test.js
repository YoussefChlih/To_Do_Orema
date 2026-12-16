import { it, expect } from "vitest";
import { participation } from "../../participation.js";
it("handles no activity and no assigned tasks", () => {
  expect(participation([], [], 0)).toMatchObject({
    mean: 0,
    rate: "—",
    completion: "—",
    complete: 0,
  });
});
it("separates activity, returning users and task completion", () => {
  const rows = [
    { role: "member", today: 60, days: 1, points: 20 },
    { role: "member", today: 0, days: 4, points: 0 },
    { role: "admin", today: 120, days: 2, points: 10 },
  ];
  expect(participation(rows, rows, 2)).toMatchObject({
    today: 180,
    mean: 90,
    rate: "67%",
    returning: 1,
    started: 2,
    complete: 1,
    completion: "50%",
    groups: [
      { active: 1, total: 2 },
      { active: 1, total: 1 },
    ],
  });
});
