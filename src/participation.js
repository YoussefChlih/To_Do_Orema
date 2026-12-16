export function participation(rows, people, taskCount) {
  const active = rows.filter((r) => r.today > 0);
  const today = active.reduce((n, r) => n + Number(r.today), 0);
  const scores = people
    .filter((p) => p.role === "member" || p.role === "admin")
    .map((p) => Number(p.points) || 0);
  const full = taskCount * 10;
  const percent = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "—");
  const groups = ["member", "admin"].map((role) => {
    const group = rows.filter((r) => r.role === role);
    return {
      role,
      total: group.length,
      active: group.filter((r) => r.today > 0).length,
    };
  });
  return {
    active: active.length,
    rate: percent(active.length, rows.length),
    today,
    mean: active.length ? Math.round(today / active.length) : 0,
    returning: active.filter((r) => r.days > 1).length,
    complete: full ? scores.filter((n) => n >= full).length : 0,
    started: scores.filter((n) => n > 0).length,
    completion: percent(
      scores.reduce((n, p) => n + Math.min(full, Math.max(0, p)), 0),
      scores.length * full,
    ),
    groups,
  };
}
