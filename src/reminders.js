import { chapters, parsePassage } from "./passage.js";
import "./reminders.css";
const labels = {
  morning: "أذكار الصباح",
  evening: "أذكار المساء",
  quran: "الورد اليومي",
};
export function localDay(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function windows(now = new Date()) {
  const h = now.getHours();
  return h >= 6 && h < 9
    ? ["morning"]
    : h === 23
      ? ["evening", "quran"]
      : h >= 18
        ? ["evening"]
        : [];
}
function kind(t) {
  return t.reading
    ? "quran"
    : Object.keys(labels).find(
        (k) => k !== "quran" && labels[k] === t.title.trim(),
      );
}
export function reconcile(state) {
  if (!state.readings) return state;
  for (const task of state.tasks) {
    if (!kind(task)) continue;
    const log = state.readings[task.id];
    // Only the score day's server checks determine the task list.
    task.reminderDone = log
      ? log.done
      : state.day === state.localDay && task.done;
    task.advanced = log?.advanced;
    if (task.done && task.ref && log?.refs?.[0] === task.ref) {
      task.refs = log.refs.filter((ref) => {
        try {
          return parsePassage(ref).ref === ref;
        } catch {
          return false;
        }
      });
    }
  }
  return state;
}
// Bouazzi lacks Quranic annotation glyphs and crowds stacked signs such as madd.
// Keep the entire verse in one shaping font without changing its source text.
export function needsQuranFont(text) {
  return /[^\s\u060c\u061b\u061f\u0621-\u063a\u0640-\u0652\u0660-\u066a\u066d-\u0671]/u.test(
    text,
  );
}
export function splitQuarter(verses, index) {
  if (
    !Number.isInteger(index) ||
    index < 1 ||
    index > 480 ||
    !Array.isArray(verses) ||
    verses.length < 2
  )
    throw Error("invalid");
  const cut = Math.ceil(verses.length / 2);
  const part = index % 2 ? verses.slice(0, cut) : verses.slice(cut);
  const groups = [];
  for (const { s, a, text } of part) {
    if (
      !Number.isInteger(s) ||
      !Number.isInteger(a) ||
      typeof text !== "string" ||
      !/[ء-ي]/.test(text)
    )
      throw Error("invalid");
    const previous = groups.at(-1);
    if (
      previous &&
      (s === previous.s
        ? a !== previous.end + 1
        : s !== previous.s + 1 ||
          a !== 1 ||
          previous.end !== chapters[previous.s - 1][3])
    )
      throw Error("invalid");
    parsePassage(s + ":" + a);
    if (groups.at(-1)?.s !== s) groups.push({ s, start: a, lines: [] });
    const g = groups.at(-1);
    g.end = a;
    g.lines.push({ text, a });
  }
  return groups.map((g) => ({ ...g, ref: g.s + ":" + g.start + "-" + g.end }));
}
let adhkar;
async function loadAdhkar() {
  if (!adhkar) {
    const res = await fetch("/data/adhkar.json", { mode: "same-origin" });
    if (!res.ok) throw Error();
    adhkar = await res.json();
  }
  return adhkar;
}
export function reader(
  { state, open, api, save, escape, dialog, lessons },
  task,
  type,
) {
  const q = type === "quran",
    day = localDay();
  const finish = async (button, refs) => {
    if (day !== localDay() || !button.isConnected || button.disabled) return;
    button.disabled = true;
    try {
      const ok = await save("check", {
        id: task.id,
        done: true,
        ...(refs
          ? { ref: refs[0], refs, eighth_index: state.eighth_index }
          : {}),
      });
      if (ok && dialog.open && dialog.contains(button)) {
        if (q) lessons({ id: task.id, ref: refs[0], refs });
        else dialog.close();
      }
    } finally {
      button.disabled = false;
    }
  };
  async function show() {
    open(
      q ? "ورد اليوم · ثُمن حزب" : labels[type],
      '<section dir="rtl" class="reader" aria-live="polite">جارٍ التحميل…</section>',
    );
    dialog.scrollTop = 0;
    const root = dialog.querySelector(".reader");
    try {
      let refs;
      if (q) {
        root.classList.add("maghribi");
        root.classList.toggle(
          "amiri",
          localStorage.getItem("orema-quran-font") === "amiri",
        );
        const index = state.eighth_index;
        const groups = splitQuarter(
          await api(null, Math.ceil(index / 2)),
          index,
        );
        refs = groups.map((g) => g.ref);
        root.innerHTML =
          "<small>الثمن التقريبي " +
          index +
          " من 480 · بحسب عدد الآيات</small><button type='button' class='scriptToggle' aria-pressed='false'>توحيد الخط بالأميري</button>" +
          groups
            .map(
              (g) =>
                "<h3>سورة " +
                chapters[g.s - 1][0] +
                "</h3><p>" +
                g.lines
                  .map(
                    (v) =>
                      `<span class="ayah${needsQuranFont(v.text) ? " quranMarks" : ""}" lang="ar">${escape(v.text)}</span>\u00a0<bdi dir="ltr">${v.a}</bdi>`,
                  )
                  .join(" ") +
                "</p>",
            )
            .join("");
        const toggle = root.querySelector(".scriptToggle");
        toggle.setAttribute(
          "aria-pressed",
          String(root.classList.contains("amiri")),
        );
        toggle.onclick = () => {
          const amiri = root.classList.toggle("amiri");
          toggle.setAttribute("aria-pressed", String(amiri));
          localStorage.setItem(
            "orema-quran-font",
            amiri ? "amiri" : "maghribi",
          );
        };
      } else {
        const list = (await loadAdhkar())[type];
        root.innerHTML = list
          .map(
            (x, i) =>
              "<article><small>" +
              (i + 1) +
              " / " +
              list.length +
              " · التكرار " +
              x.التكرار +
              "</small><p>" +
              escape(x.text) +
              "</p><small>" +
              escape(x.الفضل) +
              "</small><div><button data-count>عدّ · 0 / " +
              x.التكرار +
              '</button><label><input type="checkbox"> قرأت الذكر</label></div></article>',
          )
          .join("");
        root.querySelectorAll("article").forEach((row, i) => {
          const counter = row.querySelector("button"),
            box = row.querySelector("input"),
            max = list[i].التكرار;
          let count = 0;
          const update = (n) => {
            count = n;
            box.checked = counter.disabled = n === max;
            row.classList.toggle("recited", box.checked);
            if (
              box.checked &&
              !root.querySelector("article input:not(:checked)")
            )
              finish(root.querySelector("[data-finish]"));
            counter.textContent =
              (box.checked ? "تمّ" : "عدّ") + " · " + n + " / " + max;
          };
          counter.onclick = () => update(count + 1);
          box.onchange = () => update(box.checked ? max : 0);
        });
      }
      root.insertAdjacentHTML(
        "beforeend",
        '<button class="wide primary" data-finish>أتممت القراءة</button>',
      );
      root.querySelector("[data-finish]").onclick = (e) =>
        finish(e.currentTarget, refs);
    } catch {
      root.innerHTML =
        'تعذّر تحميل النص. لم يُسجّل أي إنجاز.<button class="wide">إعادة المحاولة</button>';
      root.querySelector("button").onclick = show;
    }
  }
  return { finish, show };
}
function question(type) {
  return (
    "هل قرأت " + (type === "quran" ? "وردك القرآني" : labels[type]) + " اليوم؟"
  );
}
function choices(options, task, type, card) {
  const { finish, show } = reader(options, task, type);
  const buttons = document.createElement("div");
  buttons.innerHTML =
    '<button type="button">نعم</button><button type="button">لا</button>';
  card.append(buttons);
  const [yes, no] = buttons.children;
  yes.onclick = () => (type === "quran" ? options.reading(task) : finish(yes));
  no.onclick = show;
}
export function askReading(options, task) {
  const type = kind(task);
  if (!type || task.done) return false;
  if (type === "quran" && task.advanced) {
    options.reading(task);
    return true;
  }
  options.open(question(type), '<div class="reminder taskPrompt"></div>');
  const card = options.dialog.querySelector(".taskPrompt");
  choices(options, task, type, card);
  card.querySelector("button").focus();
  return true;
}
export function reminders(options) {
  const { state } = options;
  const host = document.getElementById("reminders");
  if (!host || (state.localDay && state.localDay !== localDay())) return;
  for (const type of windows()) {
    const task = state.tasks.find((t) => kind(t) === type);
    if (!task || (task.reminderDone ?? task.done) || task.advanced) continue;
    const card = document.createElement("article");
    card.className = "reminder";
    card.dataset.reminder = type;
    const title = document.createElement("strong");
    title.textContent = question(type);
    card.append(title);
    choices(options, task, type, card);
    host.append(card);
  }
}
