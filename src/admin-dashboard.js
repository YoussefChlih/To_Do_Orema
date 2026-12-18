import { db, unwrap } from "./services/supabase/client.js";
import { drawFocus } from "./focus-chart.js";
import "./admin-dashboard.css";

const labels = {
  overview: "نظرة عامة",
  users: "المستخدمون",
  tasks: "المهام",
  focus: "التركيز",
  feedback: "الملاحظات",
  audit: "سجل الإجراءات",
};
const events = {
  role: "تغيير الدور",
  task_insert: "إضافة مهمة",
  task_update: "تعديل مهمة",
  feedback_delete: "حذف ملاحظة",
  feedback_reply: "رد على ملاحظة",
  feedback_resolve: "معالجة ملاحظة",
};
const role = (value) =>
  ({ admin: "مشرف", member: "عضو", superadmin: "المشرف الأعلى" })[value] || "—";
const safe = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const when = (value) =>
  value
    ? new Date(value).toLocaleString("ar-MA-u-nu-latn", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const minutes = (value) => Math.round(Number(value || 0) * 10) / 10;
let dispose;
export function clearDashboard() {
  dispose?.();
  dispose = undefined;
}

export function mountDashboard(root) {
  clearDashboard();
  let selected = "overview",
    period = 30,
    revision = 0,
    offset = 0,
    search = "",
    chart;
  dispose = () => {
    revision++;
    chart?.destroy();
  };
  root.innerHTML = `<div class="ownerGrid"><aside class="ownerNav">
    <strong>منظمة التجديد الطلابي</strong><small>فرع الرباط · المشرف الأعلى</small>
    <nav aria-label="أقسام لوحة الإدارة">${Object.entries(labels)
      .map(([key, title]) => `<button data-section="${key}">${title}</button>`)
      .join("")}</nav>
    </aside><section class="ownerPanel"><div class="line ownerHeading"><h1>لوحة الإدارة</h1>
    <label>الفترة <select aria-label="الفترة"><option value="7">7 أيام</option><option value="30" selected>30 يومًا</option><option value="90">90 يومًا</option></select></label></div>
    <section class="ownerContent" aria-live="polite"></section></section></div>`;
  const content = root.querySelector(".ownerContent");
  const controls = root.querySelectorAll("[data-section]");
  const metric = (name, value) =>
    `<div class="card ownerMetric"><span>${name}</span><strong>${safe(value)}</strong></div>`;
  const table = (
    headers,
    rows,
  ) => `<div class="ownerTable"><table><thead><tr>${headers.map((v) => `<th scope="col">${v}</th>`).join("")}</tr></thead><tbody>
     ${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${headers.length}">لا توجد نتائج</td></tr>`}</tbody></table></div>`;
  const query = (section, subject = null) =>
    unwrap(
      db.rpc("admin_dashboard", {
        section,
        period,
        subject,
        search,
        page_offset: offset,
      }),
    );
  const draw = (title, days, key) => {
    if (!days.length) return;
    const host = content.querySelector(".ownerTrend");
    host.innerHTML = `<h2>${title}</h2><div class="ownerPlot"><canvas role="img" aria-label="${title}"></canvas></div>
      <details><summary>عرض البيانات</summary>${table(
        ["التاريخ", title],
        days.map((v) => [safe(v.date), safe(v[key])]),
      )}</details>`;
    chart = drawFocus(
      host.querySelector("canvas"),
      days.map((v) => ({ date: v.date, minutes: Number(v[key]) })),
      title,
    );
  };
  function searchForm(count) {
    return `<form class="ownerSearch" method="post" action="/"><label>بحث<input type="search" name="q" maxlength="100" value="${safe(search)}"></label><button>بحث</button></form>
      <div class="line"><button data-offset="-25" ${offset === 0 ? "disabled" : ""}>السابق</button><button data-offset="25" ${count < 25 ? "disabled" : ""}>التالي</button></div>`;
  }
  async function load(subject) {
    const version = ++revision;
    chart?.destroy();
    chart = undefined;
    controls.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.section === selected),
      ),
    );
    content.innerHTML = "<p>جارٍ التحميل…</p>";
    try {
      const section = subject
        ? "person"
        : selected === "focus" || selected === "feedback"
          ? "overview"
          : selected;
      const [data, threads] = await Promise.all([
        query(section, subject),
        selected === "feedback"
          ? unwrap(db.rpc("feedback_thread", { mine: false }))
          : null,
      ]);
      if (version !== revision || !root.isConnected) return;
      if (subject) {
        if (!data) {
          content.textContent = "المستخدم غير متاح";
          return;
        }
        content.innerHTML = `<button data-section="users">العودة إلى المستخدمين</button><h2>${safe(data.name)}</h2>
          <p><bdi>${safe(data.email)}</bdi> · ${role(data.role)} · التسجيل ${when(data.joined)} · ${data.gender === "female" ? "امرأة" : data.gender === "male" ? "رجل" : "—"}</p>
          <div class="ownerMetrics">${metric("دقائق النشاط التقريبية", minutes(data.seconds / 60))}${metric(
            "جلسات التركيز",
            data.focus.reduce((n, v) => n + Number(v.sessions), 0),
          )}${metric(
            "دقائق التركيز",
            data.focus.reduce((n, v) => n + Number(v.minutes), 0),
          )}${metric("الملاحظات", data.feedback)}</div>
          <button type="button" data-act="staffTasks-${safe(subject)}">المهام الشخصية والإحصاءات</button><div class="ownerTrend"></div><h2>نقاط المهام</h2>${table(
            ["التاريخ", "النقاط"],
            data.tasks.map((v) => [safe(v.date), safe(v.points)]),
          )}`;
        draw("دقائق التركيز", data.focus, "minutes");
      } else if (selected === "overview" || selected === "focus") {
        content.innerHTML = `<div class="ownerMetrics">${metric("إجمالي المستخدمين", data.users)}${metric("النشطون اليوم", data.active)}
          ${metric("ساعات التركيز في الفترة", minutes(data.days.reduce((n, v) => n + Number(v.minutes), 0) / 60))}${metric("ملاحظات بانتظار المعالجة", data.pending)}</div><div class="ownerTrend"></div>`;
        draw(
          selected === "focus"
            ? "دقائق التركيز اليومية"
            : "المستخدمون النشطون يوميًا",
          data.days,
          selected === "focus" ? "minutes" : "active",
        );
      } else if (selected === "users") {
        content.innerHTML =
          searchForm(data.length) +
          table(
            ["الاسم والبريد", "الدور", "آخر نشاط"],
            data.map((v) => [
              `<button class="link" data-person="${safe(v.id)}">${safe(v.name)}</button><small dir="ltr">${safe(v.email)}</small>`,
              role(v.role),
              when(v.seen),
            ]),
          );
      } else if (selected === "tasks") {
        content.innerHTML =
          `<button data-act="dashboardTasks">إدارة المهام والأدوار</button><button data-act="board">سجل الترتيب</button>` +
          table(
            ["المهمة", "الحالة", "مرات الإنجاز", "عدد المشاركين"],
            data.map((v) => [
              safe(v.title),
              v.active ? "نشطة" : "مؤرشفة",
              safe(v.completions),
              safe(v.members),
            ]),
          );
      } else if (selected === "feedback") {
        content.innerHTML =
          `<div class="ownerMetrics">${metric("بانتظار المعالجة", data.pending)}</div><button class="primary" data-act="inbox">فتح صندوق الملاحظات والردود</button>` +
          table(
            ["المرسل", "الملاحظة", "أُرسلت", "الحالة"],
            threads.map((v) => [
              safe(v.name),
              safe(String(v.body).slice(0, 120)),
              when(v.sent),
              v.done ? "تمت المعالجة" : "بانتظار المعالجة",
            ]),
          );
      } else {
        content.innerHTML =
          "<p>سجل التغييرات الإدارية منذ تفعيل اللوحة</p>" +
          searchForm(data.length) +
          table(
            ["الوقت", "المنفّذ", "الإجراء", "التفاصيل"],
            data.map((v) => [
              when(v.occurred_at),
              safe(v.actor),
              events[v.action] || safe(v.action),
              v.changes
                ? `${role(v.changes.from)} ← ${role(v.changes.to)}`
                : safe(v.target),
            ]),
          );
      }
    } catch {
      if (version === revision && root.isConnected)
        content.innerHTML =
          "<p>تعذّر تحميل البيانات. تحقّق من الصلاحيات وتحديث قاعدة البيانات.</p><button data-retry>إعادة المحاولة</button>";
    }
  }
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { section, person, offset: step, retry } = button.dataset;
    if (section) {
      selected = section;
      search = "";
      offset = 0;
      load();
    } else if (person) load(person);
    else if (step) {
      offset += Number(step);
      load();
    } else if (retry !== undefined) load();
  });
  root.addEventListener("submit", (event) => {
    if (!event.target.matches(".ownerSearch")) return;
    event.preventDefault();
    search = String(new FormData(event.target).get("q") || "").trim();
    offset = 0;
    load();
  });
  root.querySelector("select").onchange = (event) => {
    period = Number(event.target.value);
    offset = 0;
    load();
  };
  load();
}
