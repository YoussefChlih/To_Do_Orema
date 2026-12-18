import { db, unwrap } from "./services/supabase/client.js";
import "./personal-tasks.css";

const safe = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const date = new Intl.DateTimeFormat("ar-MA-u-nu-latn", {
  dateStyle: "medium",
  timeZone: "Africa/Casablanca",
});
const stats = (data) => `<dl class="personalMetrics">
  ${[
    ["بانتظار الإنجاز", data.pending],
    ["أُنجزت اليوم", data.today],
    ["آخر 7 أيام", data.week],
    ["إجمالي الإنجاز", data.completed],
  ]
    .map(
      ([label, value]) =>
        `<div><dt>${label}</dt><dd>${Number(value)}</dd></div>`,
    )
    .join("")}
</dl>`;
const request = (args = {}) => unwrap(db.rpc("personal_tasks", args));

function checklist(items) {
  return `<ul class="personalList">${items
    .map(
      (task) => `<li data-task="${safe(task.id)}">
    <button type="button" class="personalCheck" data-personal="check" aria-pressed="${Boolean(task.completed_at)}">
      <span aria-hidden="true">${task.completed_at ? "✓" : ""}</span><bdi>${safe(task.title)}</bdi>
    </button>
    ${task.completed_at ? `<small>أُنجزت في ${date.format(new Date(task.completed_at))}</small>` : ""}
    <div class="personalActions">
      <button type="button" class="link" data-personal="edit" aria-label="تعديل ${safe(task.title)}">تعديل</button>
      <button type="button" class="link" data-personal="delete" aria-label="حذف ${safe(task.title)}">حذف</button>
    </div>
  </li>`,
    )
    .join("")}</ul>`;
}

export async function showPersonalStats(host) {
  host.textContent = "جارٍ تحميل إحصاءات مهامك…";
  try {
    const data = await request();
    if (!host.isConnected) return;
    host.innerHTML = `${stats(data)}<h3>المهام المنجزة مؤخرًا</h3>
      <ul class="personalHistory">${
        data.items
          .filter((task) => task.completed_at)
          .slice(-10)
          .reverse()
          .map(
            (task) =>
              `<li><bdi>${safe(task.title)}</bdi><small>${date.format(new Date(task.completed_at))}</small></li>`,
          )
          .join("") || "<li>لا توجد مهام شخصية منجزة بعد.</li>"
      }</ul>`;
  } catch {
    if (!host.isConnected) return;
    host.innerHTML =
      '<p>تعذّر تحميل الإحصاءات.</p><button type="button">إعادة المحاولة</button>';
    host.querySelector("button").onclick = () => showPersonalStats(host);
  }
}

export function mountPersonalTasks(host) {
  let data,
    editing = null,
    busy = false;
  host.innerHTML = `<div class="personalHeader"><h2>مهامي الشخصية</h2><small>يمكن للمشرفين الاطّلاع على مهامك وإحصاءاتك.</small></div>
    <form method="post" action="/" class="personalForm">
      <label for="personalTitle">عنوان المهمة</label>
      <div><input id="personalTitle" name="title" required maxlength="120" placeholder="مثال: مراجعة المحاضرة">
      <button class="primary" type="submit">إضافة</button>
      <button type="button" data-personal="cancel" hidden>إلغاء</button></div>
    </form>
    <p class="personalStatus" role="status"></p>
    <div class="personalItems"></div>`;
  const form = host.querySelector("form");
  const input = form.elements.title;
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector("[data-personal=cancel]");
  const output = host.querySelector(".personalItems");
  const status = host.querySelector(".personalStatus");
  const setEditing = (task) => {
    editing = task?.id ?? null;
    input.value = task?.title ?? "";
    submit.textContent = task ? "حفظ" : "إضافة";
    cancel.hidden = !task;
  };
  async function load(args, after) {
    if (busy) return;
    busy = true;
    submit.disabled = true;
    status.textContent = args ? "جارٍ الحفظ…" : "جارٍ التحميل…";
    try {
      const result = await request(args);
      if (!host.isConnected) return;
      data = result;
      const pending = data.items.filter((task) => !task.completed_at);
      const completed = data.items
        .filter((task) => task.completed_at)
        .reverse();
      const expanded = output.querySelector("details")?.open;
      output.innerHTML =
        (pending.length ? checklist(pending) : "<p>لا توجد مهام معلّقة.</p>") +
        (completed.length
          ? `<details ${expanded ? "open" : ""}><summary>المهام المنجزة (${completed.length})</summary>${checklist(completed)}</details>`
          : "");
      status.textContent = args ? "تم الحفظ." : "";
      after?.();
    } catch {
      if (!host.isConnected) return;
      status.textContent = "تعذّر إتمام العملية. حاول مجددًا.";
      if (!data)
        output.innerHTML =
          '<button type="button" data-personal="retry">إعادة المحاولة</button>';
    } finally {
      busy = false;
      submit.disabled = !data;
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!data || busy) return;
    const title = input.value.trim();
    if (!title) {
      status.textContent = "اكتب عنوان المهمة أولًا.";
      input.focus();
      return;
    }
    const args = editing
      ? { operation: "edit", task_id: editing }
      : { operation: "add" };
    load({ ...args, task_title: title }, () => {
      setEditing(null);
      input.focus();
    });
  };
  host.onclick = (event) => {
    const button = event.target.closest("[data-personal]");
    if (!button || busy) return;
    const action = button.dataset.personal;
    if (action === "retry") return load();
    if (action === "cancel") {
      setEditing(null);
      input.focus();
      return;
    }
    const task = data?.items.find(
      (item) => item.id === button.closest("[data-task]")?.dataset.task,
    );
    if (!task) return;
    if (action === "edit") {
      setEditing(task);
      input.focus();
      return;
    }
    if (
      action === "delete" &&
      !window.confirm("هل تريد حذف هذه المهمة من قائمتك وإحصاءاتك؟")
    )
      return;
    load(
      {
        operation: action,
        task_id: task.id,
        ...(action === "check" ? { done: !task.completed_at } : {}),
      },
      () => {
        if (editing === task.id && action === "delete") setEditing(null);
        const next = [...output.querySelectorAll("[data-task]")].find(
          (row) => row.dataset.task === task.id,
        );
        const control = next?.querySelector(".personalCheck");
        if (control?.getClientRects().length) control.focus();
        else input.focus();
      },
    );
  };
  load();
}

export async function showStaffPersonalTasks(host, subject) {
  if (subject) {
    await renderStaffReport(host, subject);
    return;
  }
  try {
    const people = await unwrap(db.rpc("staff_personal_tasks"));
    if (!host.isConnected) return;
    host.innerHTML = `<label>المستخدم
      <select><option value="">اختر مستخدمًا</option>
      ${people.map((user) => `<option value="${safe(user.id)}">${safe(user.name)} · ${user.role === "member" ? "عضو" : "مشرف"} · ${safe(user.id.slice(0, 8))}</option>`).join("")}
      </select></label><section aria-live="polite"></section>`;
    const result = host.querySelector("section");
    host.querySelector("select").onchange = (event) => {
      // Replacing the result node invalidates any earlier request.
      const next = result.cloneNode(false);
      host.querySelector("section").replaceWith(next);
      if (event.target.value) renderStaffReport(next, event.target.value);
    };
  } catch {
    if (host.isConnected) host.textContent = "تعذّر تحميل المستخدمين.";
  }
}

async function renderStaffReport(host, subject) {
  host.textContent = "جارٍ تحميل المهام والإحصاءات…";
  try {
    const data = await unwrap(db.rpc("staff_personal_tasks", { subject }));
    if (!host.isConnected) return;
    host.innerHTML =
      stats(data) +
      `<ul class="personalHistory">${
        data.items
          .map(
            (task) =>
              `<li><bdi>${safe(task.title)}</bdi><small>${task.completed_at ? "أُنجزت في " + date.format(new Date(task.completed_at)) : "بانتظار الإنجاز"}</small></li>`,
          )
          .join("") || "<li>لا توجد مهام شخصية.</li>"
      }</ul>`;
  } catch {
    if (host.isConnected) host.textContent = "تعذّر تحميل المهام والإحصاءات.";
  }
}
