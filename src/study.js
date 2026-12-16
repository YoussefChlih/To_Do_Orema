import { db } from "./services/supabase/client.js";
import "./study.css";
let account = "",
  until = 0,
  offset = 0,
  version = 0,
  waiting = false;
const device_id =
  crypto.randomUUID?.() ??
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    (crypto.getRandomValues(new Uint8Array(1))[0] % 16).toString(16),
  );
const $ = (id) => document.getElementById(id);
const key = () => "study-outbox-" + account;
const pending = () => JSON.parse(localStorage.getItem(key()) || "[]");
async function call(action, args = {}) {
  const expected = account;
  const { data, error } = await db.rpc("study", {
    expected,
    device_id,
    action,
    ...args,
  });
  if (error || account !== expected) throw Error("study");
  return data;
}
export function studyUser(id) {
  account = id;
  until = 0;
  offset = 0;
  version++;
  waiting = false;
}
export function updateFocus(end) {
  until = end;
  if (account) setTimeout(refresh, 0);
}
export function completeFocus(finished, duration_min) {
  if (!account) return;
  localStorage.setItem(
    key(),
    JSON.stringify([
      ...pending(),
      { finished: new Date(finished).toISOString(), duration_min },
    ]),
  );
}
async function flush() {
  if (waiting || !account) return;
  const id = account;
  waiting = true;
  try {
    for (const item of pending()) {
      await call("finish", item);
      if (id !== account) return;
      localStorage.setItem(
        key(),
        JSON.stringify(pending().filter((x) => x.finished !== item.finished)),
      );
    }
  } catch {
  } finally {
    if (id === account) waiting = false;
  }
}
export async function refresh() {
  if (!account) return;
  flush();
  const el = $("classroom"),
    v = ++version;
  const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  if (document.hidden && !remaining && !el) return;
  try {
    const room = el && !document.hidden;
    const [people, art] = await Promise.all([
      call(room ? "room" : "ping", { remaining }),
      room ? import("./classroom.js") : null,
    ]);
    if (art && el === $("classroom") && v === version && Array.isArray(people))
      draw(el, people, art);
  } catch {
    if (el && v === version) {
      delete el.dataset.view;
      el.textContent = "تعذّر تحديث الحضور. ستتم إعادة المحاولة تلقائيًا.";
    }
  }
}
setInterval(() => {
  if (!document.hidden || until > Date.now()) refresh();
}, 20000);
document.addEventListener("visibilitychange", refresh);
window.addEventListener("online", refresh);
export function roomView() {
  return '<section id="classroom" class="card panel">جارٍ تحميل القاعة…</section>';
}
function draw(el, people, art) {
  const { scene, capacity } = art;
  const pink = document.documentElement.dataset.style === "flower";
  if (offset >= people.length) offset = 0;
  const rows = people.slice(offset, offset + capacity);
  const signature = JSON.stringify([offset, people, pink]);
  if (el.dataset.view === signature) return;
  const markup = `<div class="roomHead"><strong>قاعة الدراسة</strong><small><bdi dir="ltr">${rows.length} / ${capacity}</bdi> مقعدًا</small><small>${people.length} متصل · ${people.filter((p) => p.focusing).length} في تركيز</small></div>
<div class="roomFrame"><div class="diorama">${scene(rows, pink)}</div><button aria-pressed="${el.classList.contains("zoomed")}" aria-label="تكبير أو تصغير القاعة" class="zoomRoom">⛶</button></div>
${people.length > capacity ? `<div class="roomHead"><button data-step="-${capacity}" ${offset ? "" : "disabled"}>السابقة</button>قاعة ${offset / capacity + 1} من ${Math.ceil(people.length / capacity)}<button data-step="${capacity}" ${offset + capacity >= people.length ? "disabled" : ""}>التالية</button></div>` : ""}
<div class="roster">${rows.map((p) => `<div class="${p.focusing ? "studying" : ""}"><bdi></bdi><small>${p.focusing ? "في تركيز" : "متصل"}</small></div>`).join("") || "لا أحد في القاعة حاليًا"}</div>`;
  el.dataset.view = signature;
  el.innerHTML = markup;
  el.querySelectorAll(".roster bdi").forEach(
    (x, i) => (x.textContent = rows[i].mine ? "أنت" : rows[i].name),
  );
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.step) {
      offset += Number(b.dataset.step);
      draw(el, people, art);
    } else
      b.setAttribute("aria-pressed", String(el.classList.toggle("zoomed")));
  };
}
const fmt = (n) =>
  n >= 60
    ? Math.floor(n / 60) + " س " + (n % 60 ? (n % 60) + " د" : "")
    : n + " د";
export async function profileStats() {
  const el = $("studyStats");
  if (!el || !account) return;
  try {
    await flush();
    const { day, total, longest, sessions, days } = await call("stats");
    if (el !== $("studyStats")) return;
    const date = new Date(day + "T12:00:00Z");
    const shift = (i) =>
      new Date(+date + i * 86400000).toISOString().slice(0, 10);
    let streak = 0;
    for (let i = days[day] ? 0 : -1; days[shift(i)]; i--) streak++;
    const today = (date.getUTCDay() + 6) % 7;
    const week = Array.from(
      { length: 7 },
      (_, i) => days[shift(i - today)] || 0,
    );
    const max = Math.max(30, Math.ceil(Math.max(...week) / 30) * 30);
    const x = (i) => 34 + i * 44,
      y = (i) => 100 - (week[i] * 78) / max;
    const xp = total % 150;
    const activeDays = Object.keys(days).sort();
    let bestRun = 0,
      run = 0,
      last;
    for (const d of activeDays) {
      const stamp = Date.parse(d);
      run = stamp - last === 86400000 ? run + 1 : 1;
      bestRun = Math.max(bestRun, run);
      last = stamp;
    }
    const thisMonth = activeDays
      .filter((d) => d.startsWith(day.slice(0, 7)))
      .reduce((sum, d) => sum + days[d], 0);
    const previousWeek = Array.from(
      { length: 7 },
      (_, i) => days[shift(i - today - 7)] || 0,
    ).reduce((a, b) => a + b, 0);
    const metrics = [
      ["تركيز اليوم", fmt(days[day] || 0)],
      ["هذا الشهر", fmt(thisMonth)],
      ["الأسبوع الماضي", fmt(previousWeek)],
      ["متوسط الجلسة", fmt(sessions ? Math.round(total / sessions) : 0)],
      ["أيام النشاط", activeDays.length],
      ["أطول سلسلة", bestRun + " يوم"],
    ];

    el.innerHTML = `<div class="level"><strong>✦ المستوى ${1 + Math.floor(total / 150)}</strong> · ${sessions} جلسات مكتملة<progress value="${xp}" max="150"></progress>${total} نقطة تركيز · تبقّى ${150 - xp} للمستوى التالي</div>
<div class="summary"><div>🔥<b>${streak}</b>أيام متتالية</div><div>📚<b>${fmt(total)}</b>وقت التركيز</div><div>⏰<b>${fmt(longest)}</b>أطول جلسة</div></div>
<div class="roomHead"><strong>هذا الأسبوع</strong><small>${fmt(week.reduce((a, b) => a + b, 0))}</small></div>
<svg viewBox="0 0 324 135" role="img" aria-label="دقائق التركيز من الإثنين إلى الأحد" direction="ltr">
${[0, 1, 2, 3].map((i) => `<path d="M28 ${100 - i * 26}h282" stroke="var(--border)"/><text x="13" y="${104 - i * 26}">${(max * i) / 3}</text>`).join("")}
<polyline points="${week
      .slice(0, today + 1)
      .map((_, i) => x(i) + "," + y(i))
      .join(
        " ",
      )}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>
${["إث", "ث", "أر", "خ", "ج", "س", "أح"].map((d, i) => `<text x="${x(i)}" y="124">${d}</text>${i <= today ? `<circle cx="${x(i)}" cy="${y(i)}" r="5" fill="${i === today ? "var(--primary)" : "var(--surface)"}" stroke="var(--ink)" stroke-width="2"/><text x="${x(i)}" y="${y(i) - 10}">${week[i]}</text>` : ""}`).join("")}</svg>
<div class="focusMetrics">${metrics.map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join("")}</div>
<small>دقائق الجلسات المكتملة · نقطة لكل دقيقة، منفصلة عن ترتيب المهام.</small>${pending().length ? "<p>بعض الجلسات بانتظار المزامنة</p>" : ""}`;
  } catch {
    el.textContent = "تعذّر تحميل إحصائيات التركيز.";
  }
}
