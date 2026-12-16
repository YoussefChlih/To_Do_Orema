const clock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Casablanca",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
export function scoreDay(now = new Date(), cutoffHour = 1) {
  const { year, month, day, hour } = Object.fromEntries(
    clock.formatToParts(now).map((p) => [p.type, p.value]),
  );
  return new Date(Date.UTC(+year, +month - 1, +day - (+hour < cutoffHour ? 1 : 0)))
    .toISOString()
    .slice(0, 10);
}
