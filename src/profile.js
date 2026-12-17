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
export function badge(symbol) {
  const position = { target: 0, award: 0, flame: 2, trophy: 3 };
  return (
    '<span class="pin" aria-hidden="true" style="--pin:' +
    position[symbol] +
    '"></span>'
  );
}
export function rewards(stats) {
  const goals = [
    ["البداية", stats.total, 10, "نقاط"],
    ["التميّز", stats.best, 70, "نقطة في يوم"],
    ["المثابرة", stats.days, 7, "أيام إنجاز"],
    ["الريادة", stats.total, 500, "نقطة"],
  ];
  return `<div class="line"><h3>شاراتي</h3><button type="button" class="link" aria-controls="awardRules" aria-expanded="false">عرض الكل</button></div>
 <div class="medals">${goals.map(([title, value, goal], i) => `<button type="button" data-pin="${i}" class="${value >= goal ? "won" : "locked"}" aria-label="${title}، ${value >= goal ? "مكتسبة" : "غير مكتسبة"}" aria-controls="awardRules"><span class="pin" style="--pin:${i}"></span></button>`).join("")}</div>
 <div id="awardRules" hidden>${goals.map(([title, value, goal, unit]) => `<div class="reportLine"><span>${title} · ${goal} ${unit}</span><b>${value >= goal ? "مكتسبة" : `<bdi>${value} / ${goal}</bdi>`}</b></div>`).join("")}
 <p>تكسب 10 نقاط خبرة لكل مهمة مكتملة، وتنتقل إلى المستوى التالي كل 150 نقطة. إلغاء الإنجاز يخصم نقاطه.</p></div>`;
}
export function showRewards(el, stats) {
  el.innerHTML = rewards(stats);
  const rules = el.querySelector("#awardRules"),
    toggle = el.querySelector(".link");
  const expand = (show, index) => {
    rules.hidden = !show;
    toggle.setAttribute("aria-expanded", String(show));
    toggle.textContent = show ? "إخفاء التفاصيل" : "عرض الكل";
    rules
      .querySelectorAll(".reportLine")
      .forEach((row, i) => row.classList.toggle("selected", i === index));
    if (show) rules.scrollIntoView({ block: "nearest" });
  };
  toggle.onclick = () => expand(rules.hidden);
  el.querySelectorAll("[data-pin]").forEach(
    (b, i) => (b.onclick = () => expand(true, i)),
  );
}
export function weekView(el, week, unit) {
  const peak = Math.max(1, ...week.map((v) => v.value));
  el.innerHTML = `<div class="line"><h3>نشاط الأسبوع</h3><small>${unit}</small></div><div class="weekBars" dir="ltr">${week.map(({ date, value }) => `<button type="button" aria-label="${date} · ${value} ${unit}" aria-pressed="false"><span style="--fill:${(value / peak) * 100}%"></span>${Number(date.slice(-2))}</button>`).join("")}</div>`;
  const buttons = el.querySelectorAll("button");
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        const active = b.getAttribute("aria-pressed") === "false";
        buttons.forEach((x) =>
          x.setAttribute("aria-pressed", String(active && b === x)),
        );
        el.querySelector("small").textContent = active
          ? dateLabel(week[i].date) + " · " + week[i].value + " " + unit
          : unit;
      }),
  );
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
