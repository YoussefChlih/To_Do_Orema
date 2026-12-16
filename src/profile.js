const DAY = 86400000;
const calendar = new Intl.DateTimeFormat("ar-MA-u-nu-latn", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
function dateLabel(day) {
  return calendar.format(Date.parse(day));
}
function duration(minutes) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return [h ? h + " س" : "", m || !h ? m + " د" : ""].filter(Boolean).join(" ");
}
export function focusReport({ day, days }, length) {
  const end = Date.parse(day);
  const shift = (i) => new Date(end + i * DAY).toISOString().slice(0, 10);
  const values = Array.from({ length }, (_, i) => {
    const date = shift(i - length + 1);
    return { date, minutes: Number(days[date] || 0) };
  });
  const total = values.reduce((sum, v) => sum + v.minutes, 0);
  const prior = values.reduce(
    (sum, _, i) => sum + Number(days[shift(i - 2 * length + 1)] || 0),
    0,
  );
  const active = values.filter((v) => v.minutes > 0).length;
  const best = values.reduce((a, b) => (a.minutes > b.minutes ? a : b));
  const history = Object.keys(days)
    .filter((d) => d <= day && days[d] > 0)
    .sort();
  let run = 0,
    record = 0,
    last,
    month = 0;
  for (const d of history) {
    const stamp = Date.parse(d);
    run = stamp - last === DAY ? run + 1 : 1;
    record = Math.max(record, run);
    if (d.startsWith(day.slice(0, 7))) month += Number(days[d]);
    last = stamp;
  }
  return {
    values,
    total,
    prior,
    active,
    best,
    record,
    month,
    streak: end - last <= DAY ? run : 0,
  };
}
export function metrics(rows) {
  return rows
    .map(
      ([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`,
    )
    .join("");
}
function plot(values) {
  const week = values.length === 7;
  const step = 308 / values.length;
  const width = step * (week ? 0.54 : 0.7);
  const peak = Math.max(...values.map((v) => v.minutes), 1);
  return `<svg viewBox="0 0 320 108" role="img" aria-label="دقائق التركيز اليومية من اليمين إلى اليسار">
 ${[30, 58, 86].map((y) => `<path d="M6 ${y}H314" stroke="var(--border)" stroke-dasharray="3 3"/>`).join("")}
 ${values
   .map(({ date, minutes }, i) => {
     const x = 314 - step * (i + 0.5),
       height = minutes ? Math.max(3, (minutes / peak) * 66) : 2;
     const color = !minutes
       ? "var(--border)"
       : minutes === peak
         ? "var(--ink)"
         : "color-mix(in srgb,var(--ink) 57%,var(--tint))";
     return `<rect x="${x - width / 2}" y="${86 - height}" width="${width}" height="${height}" rx="${week ? 5 : 2}" fill="${color}"><title>${dateLabel(date)} · ${duration(minutes)}</title></rect>
 ${week ? `<text x="${x}" y="${79 - height}">${minutes}</text>` : ""}
 ${week || i % 5 === 0 || i === 29 ? `<text x="${x}" y="102">${Number(date.slice(-2))}</text>` : ""}`;
   })
   .join("")}</svg>`;
}
export function showFocus(el, stats, unsaved) {
  const { days, day } = stats;
  const total = Number(stats.total),
    longest = Number(stats.longest),
    sessions = Number(stats.sessions);
  const shift = (i) =>
    new Date(Date.parse(day) + i * DAY).toISOString().slice(0, 10);
  const monday = (new Date(day).getUTCDay() + 6) % 7;
  const week = (offset) =>
    Array.from({ length: 7 }, (_, i) =>
      Number(days[shift(i - monday - offset)] || 0),
    ).reduce((a, b) => a + b, 0);
  const report = focusReport(stats, 7);
  el.innerHTML = `<div class="focusHead"><h3>وقت التركيز</h3><div role="group" aria-label="فترة المقارنة">${[7, 30].map((n) => `<button type="button" data-period="${n}" aria-pressed="${n === 7}">${n} ${n === 7 ? "أيام" : "يومًا"}</button>`).join("")}</div></div>
 <div id="periodReport"></div>
 <h4>سجلّ التركيز</h4>
 <div class="profileGrid focusMetrics">${metrics([
   ["إجمالي الوقت", duration(total)],
   ["جلسات مكتملة", sessions],
   ["متوسط الجلسة", sessions ? duration(Math.round(total / sessions)) : "—"],
   ["أطول جلسة", longest ? duration(longest) : "—"],
   ["أيام متتالية", report.streak],
   ["أطول سلسلة", report.record],
 ])}</div>
 <p>اليوم <b>${duration(Number(days[day] || 0))}</b> · هذا الشهر <b>${duration(report.month)}</b></p>
 <details><summary>المقارنة الأسبوعية ومستوى التركيز</summary>
 <div class="reportLine">هذا الأسبوع منذ الإثنين<b>${duration(week(0))}</b></div>
 <div class="reportLine">الأسبوع الماضي كاملًا<b>${duration(week(7))}</b></div>
 <p>المستوى ${1 + Math.floor(total / 150)} · تبقى ${150 - (total % 150)} دقيقة للمستوى التالي.</p></details>
 <small>تُحتسب الجلسات المكتملة فقط، حسب يوم انتهائها بتوقيت المغرب. وقت التركيز لا يغيّر ترتيب المهام.</small>
 ${unsaved ? "<p>بعض الجلسات بانتظار المزامنة.</p>" : ""}`;
  const buttons = el.querySelectorAll("[data-period]");
  function display(n) {
    const { values, total, prior, active, best } =
      n === 7 ? report : focusReport(stats, n);
    const delta = total - prior;
    const comparison = !prior
      ? total
        ? "لم تسجّل جلسات في الفترة السابقة"
        : "لا توجد جلسات في الفترتين"
      : !delta
        ? "نفس مدة الفترة السابقة"
        : (delta > 0 ? "زيادة قدرها " : "انخفاض قدره ") +
          duration(Math.abs(delta)) +
          " مقارنة بالفترة السابقة";
    for (const b of buttons)
      b.setAttribute("aria-pressed", String(Number(b.dataset.period) === n));
    el.querySelector("#periodReport").innerHTML =
      `<div aria-live="polite"><div class="periodTotal"><strong>${duration(total)}</strong> <small>${dateLabel(values[0].date)} – ${dateLabel(day)}</small></div>
 <p>${comparison}</p></div>
 ${total ? plot(values) : '<p class="noSessions">أكمل جلسة تركيز لتظهر دقائقك هنا.</p>'}
 <div class="profileGrid">${metrics([
   ["أيام التركيز", active + " من " + n],
   ["متوسط اليوم", duration(Math.round(total / n))],
   ["أفضل يوم", total ? dateLabel(best.date) : "—"],
 ])}</div>
 <details><summary>تفاصيل الأيام بالدقائق</summary>
 ${values
   .slice()
   .reverse()
   .map(
     (v) =>
       `<div class="reportLine"><span>${dateLabel(v.date)}</span><b>${v.minutes} د</b></div>`,
   )
   .join("")}</details>`;
  }
  buttons.forEach((b) => (b.onclick = () => display(Number(b.dataset.period))));
  display(7);
}
