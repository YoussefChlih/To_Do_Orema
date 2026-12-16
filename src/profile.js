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
export function dailyAward(done, total) {
  if (!done) return ["target", "بانتظار أول إنجاز"];
  if (done === total) return ["trophy", "يوم مكتمل"];
  if (done * 2 >= total) return ["flame", "نصف الطريق"];
  return ["award", "بداية موفّقة"];
}
export function experience(total) {
  return {
    level: Math.floor(total / 150) + 1,
    progress: total % 150,
    remaining: 150 - (total % 150),
  };
}
// The same milestones use a blossom or a shield frame, independent of XP.
export function badge(symbol, flower) {
  const motifs = {
    award: flower
      ? '<path fill="#ff93b5" d="M32 45C9 30 24 17 32 28C40 17 55 30 32 45Z"/>'
      : '<path fill="#86d5ac" d="M16 41L28 22L35 33L40 27L49 41Z"/><path d="M23 30L28 33L32 29"/>',
    flame: flower
      ? '<path fill="#d7a3f8" d="M32 31C10 8 14 36 23 34C13 46 32 48 32 34C32 48 51 46 41 34C50 36 54 8 32 31Z"/><path d="M32 39V29L28 25M32 29L36 25"/>'
      : '<path fill="#ffb547" d="M31 46Q13 44 25 26L27 33Q35 27 31 17Q56 40 31 46Z"/>',
    trophy:
      '<path d="M24 26H17Q17 36 26 36M40 26H47Q47 36 38 36M32 39V44M26 44H38"/><path fill="#ffcb57" d="M23 22H41Q41 39 32 39T23 22Z"/>',
    target: '<circle cx="32" cy="32" r="10"/><circle cx="32" cy="32" r="5"/>',
    level:
      '<path fill="#ffc966" d="M21 40L18 25L27 31L32 21L37 31L46 25L43 40Z"/><path d="M23 44H41"/>',
  };
  const frame = flower
    ? '<path fill="#ffb4d2" d="M22 12Q32 -5 42 12Q62 9 55 29Q70 43 49 48Q46 66 32 55Q18 66 15 48Q-6 43 9 29Q2 9 22 12Z"/>'
    : '<path fill="#6ac7a4" d="M32 3L56 13V32Q55 49 32 60Q9 49 8 32V13Z"/>';
  return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="${flower ? "#893958" : "#15493d"}" stroke-linecap="round" stroke-linejoin="round">${frame}<circle cx="32" cy="32" r="19" fill="#fff7dd"/>${motifs[symbol]}</svg>`;
}
export function rewards(stats, flower) {
  const { level, progress, remaining } = experience(stats.total);
  const goals = [
    ["award", "البداية", stats.total, 10, "نقاط"],
    ["flame", "المثابرة", stats.days, 7, "أيام إنجاز"],
    ["trophy", "التميّز", stats.best, 70, "نقطة في يوم"],
  ];
  return `<div class="levelCard"><div class="crest">${badge("level", flower)}</div>
 <div><h3>المستوى ${level} <bdi dir="ltr">${stats.total} XP</bdi></h3><progress aria-label="التقدّم في المستوى" max="150" value="${progress}"></progress><small>باقي ${remaining} نقطة للمستوى التالي</small></div></div>
 <div class="medals">${goals.map(([symbol, title, value, goal]) => `<div class="${value >= goal ? "won" : "locked"}">${badge(symbol, flower)}<b>${title}</b><small>${value >= goal ? "مكتسبة" : `<bdi>${value} / ${goal}</bdi>`}</small></div>`).join("")}</div>
 <details><summary>شروط الشارات والمستويات</summary><p>تكسب 10 نقاط خبرة لكل مهمة مكتملة، وتنتقل إلى المستوى التالي كل 150 نقطة. إلغاء الإنجاز يخصم نقاطه.</p>${goals.map(([, title, , goal, unit]) => `<div class="reportLine">${title}<b>${goal} ${unit}</b></div>`).join("")}</details>`;
}
let progressChart;
export async function drawProgress(canvas, done, total) {
  try {
    const { drawRing } = await import("./focus-chart.js");
    if (canvas.isConnected && canvas.closest("dialog")?.open)
      progressChart = drawRing(canvas, done, total);
  } catch {
    canvas.hidden = true;
  }
}
let activeChart;
export function clearChart() {
  progressChart?.destroy();
  progressChart = undefined;
  clearFocus();
}
function clearFocus() {
  activeChart?.destroy();
  activeChart = undefined;
}
async function plot(canvas, values) {
  clearFocus();
  if (!canvas) return;
  try {
    const { drawFocus } = await import("./focus-chart.js");
    if (canvas.isConnected && canvas.closest("dialog")?.open)
      activeChart = drawFocus(canvas, values);
  } catch {
    canvas.parentElement?.replaceWith(
      "تعذّر عرض الرسم. يمكنك الاطّلاع على تفاصيل الأيام أدناه.",
    );
  }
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
 <details><summary>سجلّ التركيز</summary>
 <div class="profileGrid focusMetrics">${metrics([
   ["إجمالي الوقت", duration(total)],
   ["جلسات مكتملة", sessions],
   ["متوسط الجلسة", sessions ? duration(Math.round(total / sessions)) : "—"],
   ["أطول جلسة", longest ? duration(longest) : "—"],
   ["أيام متتالية", report.streak],
   ["أطول سلسلة", report.record],
 ])}</div>
 <p>اليوم <b>${duration(Number(days[day] || 0))}</b> · هذا الشهر <b>${duration(report.month)}</b></p>
 <h4>المقارنة الأسبوعية</h4>
 <div class="reportLine">هذا الأسبوع منذ الإثنين<b>${duration(week(0))}</b></div>
 <div class="reportLine">الأسبوع الماضي كاملًا<b>${duration(week(7))}</b></div>
 </details>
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
 ${total ? '<div class="focusCanvas"><canvas role="img" aria-label="دقائق التركيز حسب اليوم من اليمين إلى اليسار"></canvas></div>' : '<p class="noSessions">أكمل جلسة تركيز لتظهر دقائقك هنا.</p>'}
 <div class="profileGrid">${metrics([
   ["أيام التركيز", active + " من " + n],
   ["متوسط اليوم", duration(Math.round(total / n))],
   ["أفضل يوم", total ? dateLabel(best.date) : "—"],
 ])}</div>
 <details><summary>تفاصيل الأيام بالدقائق</summary><p>المتوسط في أيام التركيز <b>${active ? duration(Math.round(total / active)) : "—"}</b> · أعلى مدة يومية <b>${duration(best.minutes)}</b></p>
 ${values
   .slice()
   .reverse()
   .map(
     (v) =>
       `<div class="reportLine"><span>${dateLabel(v.date)}</span><b>${v.minutes} د</b></div>`,
   )
   .join("")}</details>`;
    plot(el.querySelector("canvas"), values);
  }
  buttons.forEach((b) => (b.onclick = () => display(Number(b.dataset.period))));
  display(7);
}
