import { db, unwrap } from "./services/supabase/client.js";
import { drawFocus } from "./focus-chart.js";
import { chapters } from "./passage.js";
import "./admin-dashboard.css";
import { summarizeReadings } from "./lifetime-readings.js";

const labels = {
  overview: "نظرة عامة",
  users: "المستخدمون",
  lifetime: "الترتيب التراكمي",
  cumulative: "الإحصائيات التراكمية",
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
    cumulativeSort = "points",
    cumulativePeople = [],
    cumulativePerson,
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
  const periodControl = root.querySelector(".ownerHeading select");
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
  function showCumulativePeople() {
    const sorted = [...cumulativePeople].sort(
      (left, right) => right[cumulativeSort] - left[cumulativeSort],
    );
    content.innerHTML = `<h2>الإحصائيات منذ بداية التسجيل</h2>
      <label>الترتيب حسب <select data-cumulative-sort>
        <option value="points" ${cumulativeSort === "points" ? "selected" : ""}>مجموع النقاط</option>
        <option value="active_days" ${cumulativeSort === "active_days" ? "selected" : ""}>أيام النشاط</option>
      </select></label>${table(
        ["المستخدم", "مجموع النقاط", "المهام اليومية المكتملة", "أيام النشاط"],
        sorted.map((person) => [
          `<button class="link" data-cumulative-person="${safe(person.id)}">${safe(person.name)}</button><small dir="ltr">${safe(person.email)}</small>`,
          safe(person.points),
          safe(person.daily_completed),
          safe(person.active_days),
        ]),
      )}`;
  }
  function showCumulativePerson(person, data) {
    const back = '<button data-cumulative-back>العودة إلى المقارنة</button>';
    if (!data) {
      content.innerHTML = `${back}<p>المستخدم غير متاح</p>`;
      return;
    }
    content.innerHTML = `${back}<h2>${safe(person.name)}</h2>
      <p><bdi>${safe(person.email)}</bdi> · ${role(person.role)}</p>
      <div class="ownerMetrics">${metric("مجموع النقاط", person.points)}${metric("المهام اليومية المكتملة", person.daily_completed)}${metric("أيام النشاط", person.active_days)}</div>
      <h3>السور المسجّلة</h3>${table(
        ["السورة", "مرات القراءة", "نطاق الآيات وعددها"],
        data.surahs.map((surah) => [
          safe(chapters[surah.surah - 1]?.[0] ?? surah.surah),
          safe(surah.readings),
          surah.ranges.length
            ? surah.ranges.map((range) => `<div><bdi>${safe(range.first_verse)}–${safe(range.last_verse)}</bdi> · ${safe(range.verses)} آية · ${safe(range.readings)} قراءة</div>`).join("")
            : "غير مسجّل",
        ]),
      )}<h3>المهام الشخصية</h3>
      <div class="ownerMetrics">${metric("المكتملة", data.personal.completed)}${metric("المعلّقة", data.personal.pending)}</div>
      ${table(
        ["العنوان", "الحالة", "تاريخ الإنجاز"],
        data.personal.items.map((task) => [
          safe(task.title),
          task.completed_at ? "مكتملة" : "معلّقة",
          when(task.completed_at),
        ]),
      )}`;
  }
  function showLifetime(host) {
    let ranked;
    let request = 0;

    async function loadReport(subject = null) {
      const version = ++request;
      host.innerHTML = "<p>جارٍ تحميل السجل التراكمي…</p>";
      try {
        const data = subject || !ranked
          ? await unwrap(db.rpc("admin_lifetime_member_stats", { subject }))
          : ranked;
        if (version !== request || !host.isConnected) return;

        if (!subject) {
          ranked = data;
          host.innerHTML = `<h2>الترتيب التراكمي</h2>
            <p>الترتيب حسب نقاط المهام اليومية منذ بداية السجل. يتشارك المتعادلون المركز نفسه.</p>
            ${table(["المركز", "المستخدم", "الدور", "إجمالي النقاط", "أيام تسجيل النقاط"],
              ranked.map((row) => [
                safe(row.place ?? "—"),
                `<button type="button" class="link" data-lifetime-person="${safe(row.id)}">${safe(row.name)}</button>`,
                role(row.role),
                safe(row.points),
                safe(row.scored_days),
              ]),
            )}`;
          return;
        }

        const back = '<button type="button" data-lifetime-back>العودة إلى الترتيب</button>';
        if (!data) {
          host.innerHTML = back + "<p>المستخدم غير متاح.</p>";
          return;
        }

        const reading = summarizeReadings(data.readings);
        const points = data.scores.reduce((sum, row) => sum + Number(row.points), 0);
        const completed = data.tasks.filter((task) => task.completed_at).length;
        host.innerHTML = `${back}<h2>${safe(data.name)}</h2>
          <div class="ownerMetrics">${metric("إجمالي النقاط", points)}
            ${metric("أيام القراءة المسجّلة", reading.days)}
            ${metric("أثمان أحزاب مسجّلة", reading.eighths)}
            ${metric("المهام الشخصية المنجزة", completed + " / " + data.tasks.length)}</div>
          <h3>السور المقروءة</h3>
          <p>يُحسب تكرار الآيات في السجلات المختلفة ضمن المجموع.</p>
          ${table(["السورة", "مرات القراءة المسجّلة", "مجموع الآيات في المقاطع"],
            reading.surahs.map((row) => [safe(row.name), safe(row.readings), safe(row.verses)]),
          )}
          <h3>المهام الشخصية</h3>
          ${table(["المهمة", "تاريخ الإنشاء", "الحالة"],
            data.tasks.map((task) => [
              safe(task.title),
              safe(when(task.created_at)),
              task.completed_at ? "أُنجزت في " + safe(when(task.completed_at)) : "معلّقة",
            ]),
          )}
          <details><summary>سجل النقاط حسب اليوم</summary>
            ${table(["التاريخ", "النقاط"], data.scores.map((row) => [safe(row.day), safe(row.points)]))}
          </details>`;
      } catch {
        if (version !== request || !host.isConnected) return;
        host.innerHTML = '<p>تعذّر تحميل السجل التراكمي.</p><button type="button" data-lifetime-retry>إعادة المحاولة</button>';
        host.querySelector("[data-lifetime-retry]").onclick = () => loadReport(subject);
      }
    }

    host.onclick = (event) => {
      const button = event.target.closest("button");
      if (button?.dataset.lifetimePerson) loadReport(button.dataset.lifetimePerson);
      if (button?.hasAttribute("data-lifetime-back")) loadReport();
    };
    loadReport();
  }

  async function load(subject) {
    const version = ++revision;
    chart?.destroy();
    chart = undefined;
    periodControl.closest("label").hidden = selected === "cumulative";
    controls.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.section === selected),
      ),
    );
    const periodLabel = root.querySelector(".ownerHeading label");
    if (periodLabel) periodLabel.hidden = selected === "lifetime";
    if (selected === "lifetime") {
      const host = document.createElement("section");
      content.replaceChildren(host);
      showLifetime(host);
      return;
    }
    content.innerHTML = "<p>جارٍ التحميل…</p>";
    try {
      if (selected === "cumulative") {
        const person = cumulativePerson;
        const data = await unwrap(db.rpc("cumulative_statistics", {
          subject: person?.id ?? null,
        }));
        if (version !== revision || !root.isConnected) return;
        if (person) showCumulativePerson(person, data);
        else {
          cumulativePeople = data;
          showCumulativePeople();
        }
        return;
      }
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
          <button type="button" data-act="staffTasks-${safe(subject)}">إحصاءات المستخدم</button><div class="ownerTrend"></div><h2>نقاط المهام</h2>${table(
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
    const { section, person, offset: step, retry, cumulativePerson: personId, cumulativeBack } = button.dataset;
    if (section) {
      selected = section;
      search = "";
      offset = 0;
      cumulativePerson = undefined;
      load();
    } else if (personId) {
      cumulativePerson = cumulativePeople.find((entry) => entry.id === personId);
      load();
    } else if (cumulativeBack !== undefined) {
      cumulativePerson = undefined;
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
  content.addEventListener("change", (event) => {
    if (!event.target.matches("[data-cumulative-sort]")) return;
    cumulativeSort = event.target.value;
    showCumulativePeople();
    content.querySelector("[data-cumulative-sort]").focus();
  });
  periodControl.onchange = (event) => {
    period = Number(event.target.value);
    offset = 0;
    load();
  };
  load();
}
