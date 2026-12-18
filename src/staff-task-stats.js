import { db, unwrap } from "./services/supabase/client.js";
import { scoreDay } from "./score-day.js";
import "./personal-tasks.css";
import "./staff-task-stats.css";

const safe = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const date = new Intl.DateTimeFormat("ar-MA-u-nu-latn", {
  dateStyle: "medium",
  timeZone: "Africa/Casablanca",
});
const columns = {
  name: "المستخدم",
  completed: "المهام المنجزة",
  rate: "معدل الإنجاز",
  active_days: "أيام النشاط",
  streak: "أطول سلسلة",
};
const rate = (row) => (row.created ? row.cohort_done / row.created : -1);
const percentage = (row) =>
  row.created ? Math.round(rate(row) * 100) + "%" : "—";
const day = (value, offset) => {
  const stamp = new Date(value + "T12:00:00Z");
  stamp.setUTCDate(stamp.getUTCDate() + offset);
  return stamp.toISOString().slice(0, 10);
};

export function showStaffPersonalTasks(host, initialSubject) {
  let days = 30,
    selected = initialSubject,
    rows = [],
    sort = "active_days",
    descending = true,
    generation = 0,
    detailRequest = 0;
  host.className = "staffStats";
  host.innerHTML = `<div class="staffStatsFilters">
    <label>فترة العرض <select><option value="7">7 أيام</option><option value="30" selected>30 يومًا</option><option value="90">90 يومًا</option></select></label>
    <label>بحث بالاسم <input type="search" placeholder="اسم المستخدم" autocomplete="off"></label>
  </div><p>يوم النشاط هو يوم أُنجزت فيه مهمة واحدة على الأقل. معدل الإنجاز يحسب المهام المكتملة من أصل المهام المُنشأة خلال الفترة.</p>
  <div class="staffStatsGrid"><div class="staffStatsTable" aria-live="polite"></div><section class="staffStatsDetail" aria-live="polite"></section></div>`;
  const table = host.querySelector(".staffStatsTable");
  const detail = host.querySelector(".staffStatsDetail");
  const search = host.querySelector("input");
  const request = (subject = null) =>
    unwrap(db.rpc("staff_task_statistics", { days, subject }));
  function drawTable() {
    const term = search.value.trim().toLocaleLowerCase();
    const list = rows
      .filter((row) => row.name.toLocaleLowerCase().includes(term))
      .sort((a, b) => {
        const diff =
          sort === "name"
            ? a.name.localeCompare(b.name, "ar")
            : sort === "rate"
              ? rate(a) - rate(b)
              : Number(a[sort]) - Number(b[sort]);
        return (
          diff * (descending ? -1 : 1) ||
          Number(b.completed) - Number(a.completed) ||
          a.name.localeCompare(b.name, "ar")
        );
      });
    table.innerHTML = `<table><thead><tr>${Object.entries(columns)
      .map(
        ([key, label]) =>
          `<th scope="col" ${key === sort ? `aria-sort="${descending ? "descending" : "ascending"}"` : ""}><button type="button" data-sort="${key}">${label}${key === sort ? (descending ? " ↓" : " ↑") : ""}</button></th>`,
      )
      .join("")}</tr></thead>
      <tbody>${
        list
          .map(
            (row) => `<tr class="${row.id === selected ? "selected" : ""}">
       <td><button type="button" class="link" data-user="${safe(row.id)}" aria-pressed="${row.id === selected}"><bdi>${safe(row.name)}</bdi></button></td>
       <td>${Number(row.completed)}</td><td>${percentage(row)}</td><td>${Number(row.active_days)}</td><td>${Number(row.streak)}</td>
       </tr>`,
          )
          .join("") || '<tr><td colspan="5">لا توجد نتائج</td></tr>'
      }</tbody></table>`;
  }
  async function drawDetail(subject) {
    const version = ++detailRequest;
    const row = rows.find((item) => item.id === subject);
    if (!row) {
      detail.textContent = "اختر مستخدمًا لعرض التفاصيل.";
      return;
    }
    detail.textContent = "جارٍ تحميل تفاصيل المستخدم…";
    try {
      const data = await request(subject);
      if (!host.isConnected || version !== detailRequest) return;
      const activity = new Map(
        data.activity.map((entry) => [entry.day, Number(entry.count)]),
      );
      const today = scoreDay(new Date(), 0);
      const tiles = Array.from({ length: days }, (_, i) => {
        const key = day(today, i - days + 1),
          count = activity.get(key) || 0;
        return `<span data-level="${Math.min(3, count)}" title="${key} · ${count}"></span>`;
      }).join("");
      detail.innerHTML = `<h3 tabindex="-1"><bdi>${safe(row.name)}</bdi></h3>
        <dl class="personalMetrics">
          <div><dt>إنجازات الفترة</dt><dd>${Number(row.completed)}</dd></div>
          <div><dt>المكتملة من المُنشأة</dt><dd><bdi>${Number(row.cohort_done)} / ${Number(row.created)}</bdi></dd></div>
          <div><dt>أيام النشاط</dt><dd>${Number(row.active_days)}</dd></div>
          <div><dt>أطول سلسلة</dt><dd>${Number(row.streak)} يومًا</dd></div>
        </dl>
        <h4>نشاط الإنجاز خلال الفترة</h4><div class="staffHeatmap" aria-hidden="true">${tiles}</div>
        <details><summary>عرض النشاط حسب التاريخ</summary><ul>${data.activity.map((entry) => `<li><bdi>${safe(entry.day)}</bdi> · ${Number(entry.count)}</li>`).join("") || "<li>لا توجد إنجازات في الفترة.</li>"}</ul></details>
        <h4>سجل المهام · أحدث 100</h4>
        <ul class="personalHistory">${
          data.items
            .map(
              (task) => `<li><bdi>${safe(task.title)}</bdi><small>
          ${task.completed_at ? "أُنجزت في " + date.format(new Date(task.completed_at)) : "أُنشئت في " + date.format(new Date(task.created_at)) + " · معلّقة"}
        </small></li>`,
            )
            .join("") || "<li>لا توجد مهام في الفترة.</li>"
        }</ul>`;
    } catch {
      if (host.isConnected && version === detailRequest)
        detail.textContent = "تعذّر تحميل تفاصيل المستخدم.";
    }
  }
  async function load() {
    const version = ++generation;
    detailRequest++;
    rows = [];
    table.textContent = "جارٍ تحميل الإحصاءات…";
    detail.replaceChildren();
    try {
      const result = await request();
      if (!host.isConnected || version !== generation) return;
      rows = result;
      drawTable();
      drawDetail(selected);
    } catch {
      if (host.isConnected && version === generation) {
        table.innerHTML =
          '<p>تعذّر تحميل الإحصاءات.</p><button type="button">إعادة المحاولة</button>';
        table.querySelector("button").onclick = load;
      }
    }
  }
  host.querySelector("select").onchange = (event) => {
    days = Number(event.target.value);
    load();
  };
  search.oninput = () => {
    if (rows.length) drawTable();
  };
  table.onclick = (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.sort) {
      const key = button.dataset.sort;
      descending = sort === key ? !descending : key !== "name";
      sort = key;
      drawTable();
      table.querySelector(`[data-sort="${key}"]`).focus();
    } else if (button.dataset.user) {
      selected = button.dataset.user;
      drawTable();
      table.querySelector('[aria-pressed="true"]').focus();
      drawDetail(selected);
    }
  };
  load();
}
