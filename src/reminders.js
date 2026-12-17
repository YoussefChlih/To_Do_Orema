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
const volumes = new Map();
export async function loadWarsh(index) {
  if (!Number.isInteger(index) || index < 1 || index > 480)
    throw Error("index");
  const hizb = Math.ceil(index / 8);
  if (!volumes.has(hizb)) {
    const job = Promise.all([
      fetch("/data/warsh-v3/" + hizb + ".json", {
        signal: AbortSignal.timeout(8000),
      }).then((r) => {
        if (!r.ok) throw Error("volume");
        return r.json();
      }),
      document.fonts.load("28px Warsh").then((fonts) => {
        if (!fonts.length) throw Error("font");
      }),
    ]).catch((e) => {
      volumes.delete(hizb);
      throw e;
    });
    volumes.set(hizb, job);
    if (volumes.size > 3) volumes.delete(volumes.keys().next().value);
  }
  const [{ basmala, parts }] = await volumes.get(hizb);
  const groups = parts[(index - 1) % 8];
  if (
    !groups?.length ||
    groups.some((g) => !g.lines?.length || parsePassage(g.ref).id !== g.s)
  )
    throw Error("volume");
  return { groups, basmala };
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
        const index = state.eighth_index;
        const { groups, basmala } = await loadWarsh(index);
        if (!root.isConnected || !dialog.open) return;
        refs = groups.map((g) => g.ref);
        root.innerHTML =
          `<small>ورش عن نافع · الحزب ${Math.ceil(index / 8)} · الثمن ${((index - 1) % 8) + 1} من 8</small>
        <div class="textSize"><button type="button" aria-label="تصغير الخط">−</button><span>حجم الخط</span><button type="button" aria-label="تكبير الخط">+</button></div>` +
          groups
            .map(
              (g) =>
                `<h3>سورة ${chapters[g.s - 1][0]}</h3>${g.basmala ? `<p class="basmala">${escape(basmala)}</p>` : ""}<p lang="ar">${g.lines.map((v) => `<span class="ayah${!v.a ? " basmala" : ""}">${escape(v.text)}</span>${v.a && !v.continues ? `\u00a0<bdi dir="ltr">${v.a}</bdi>` : ""}`).join(" ")}</p>`,
            )
            .join("") +
          "<small>مصحف المدينة النبوية برواية ورش · مجمع الملك فهد. تُعرض الفوائد بحسب ترقيم الآيات المقابلة في تفسير السعدي.</small>";
        let size = Number(localStorage.getItem("orema-warsh-size")) || 28;
        const buttons = root.querySelectorAll(".textSize button");
        function resize(change) {
          size = Math.max(22, Math.min(42, size + change));
          root.style.setProperty("--reader-size", size + "px");
          buttons[0].disabled = size <= 22;
          buttons[1].disabled = size >= 42;
          if (change) localStorage.setItem("orema-warsh-size", size);
        }
        resize(0);
        buttons[0].onclick = () => resize(-2);
        buttons[1].onclick = () => resize(2);
        api(refs[0]).catch(() => {});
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
  if (type === "quran") loadWarsh(options.state.eighth_index).catch(() => {});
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
