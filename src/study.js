import { showFocus, focusReport, weekView } from "./profile.js";
import { db } from "./services/supabase/client.js";
import "./study.css";
let account = "",
  until = 0,
  offset = 0,
  version = 0,
  waiting = false;
const device_id =
  sessionStorage.getItem("orema-study-tab") ??
  crypto.randomUUID?.() ??
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    (crypto.getRandomValues(new Uint8Array(1))[0] % 16).toString(16),
  );
sessionStorage.setItem("orema-study-tab", device_id);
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
let statsCache;
function studyStats() {
  if (!statsCache || statsCache.until <= Date.now()) {
    const request = call("stats").catch((e) => {
      if (statsCache?.request === request) statsCache = null;
      throw e;
    });
    statsCache = { request, until: Date.now() + 30000 };
  }
  return statsCache.request;
}
export function studyUser(id) {
  statsCache = null;
  confirmedEnd = 0;
  account = id;
  until = 0;
  offset = 0;
  version++;
  waiting = false;
}
export function updateFocus(end) {
  until = end;
  // Let the initial checklist request start before registering idle presence.
  if (account) {
    const current = version;
    setTimeout(
      () => {
        if (version === current && until === end) refresh();
      },
      end || pending().length || $("classroom") ? 0 : 1200,
    );
  }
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
      statsCache = null;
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
export function leaveRoom() {
  if (!account) return;
  version++;
  call("leave").catch(() => {});
}
export async function refresh() {
  if (!account) return;
  flush();
  const el = $("classroom"),
    v = ++version;
  const deadline = until;
  const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  if (document.hidden && !remaining) return leaveRoom();
  try {
    const room = el && !document.hidden;
    const [people, art] = await Promise.all([
      call(room ? "room" : "ping", { remaining }),
      room ? import("./classroom.js") : null,
    ]);
    if (v === version) confirmedEnd = deadline;
    if (art && el === $("classroom") && v === version && Array.isArray(people))
      draw(el, people, art);
  } catch {
    if (el && v === version) {
      delete el.dataset.view;
      el.textContent = "تعذّر تحديث الحضور. ستتم إعادة المحاولة تلقائيًا.";
    }
  }
}
// A hidden tab only needs to send a deadline once. Keep retrying if offline.
let confirmedEnd = 0;
setInterval(() => {
  if (!document.hidden || (until > Date.now() && confirmedEnd !== until))
    refresh();
}, 22000);
document.addEventListener("visibilitychange", refresh);
window.addEventListener("online", refresh);
export function roomView() {
  return '<section id="classroom" class="card panel">جارٍ تحميل القاعة…</section>';
}
function draw(el, people, art) {
  const { seat, capacity } = art;
  const pink = document.documentElement.dataset.style === "flower";
  if (offset >= people.length) offset = 0;
  const rows = people.slice(offset, offset + capacity);
  const signature = JSON.stringify([offset, people, pink]);
  if (el.dataset.view === signature) return;
  const markup = `<div class="roomHead"><strong>قاعة الدراسة</strong><small>${people.length} متصل · ${people.filter((p) => p.focusing).length} في تركيز</small></div>
  <div class="roomFrame roster">${rows.map((p, i) => '<div class="' + (p.focusing ? "studying" : "") + '">' + seat(p, offset + i) + "<bdi></bdi><small>" + (p.focusing ? "في تركيز" : "متصل") + "</small></div>").join("") || "<p>لا أحد في القاعة حاليًا</p>"}</div>
  ${people.length > capacity ? '<div class="roomHead"><button data-step="-6" ' + (offset ? "" : "disabled") + '>السابق</button><bdi dir="ltr">' + (offset / capacity + 1) + " / " + Math.ceil(people.length / capacity) + '</bdi><button data-step="6" ' + (offset + capacity >= people.length ? "disabled" : "") + ">التالي</button></div>" : ""}`;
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
    }
  };
}
export async function recapFocus(el) {
  const expected = account;
  if (!expected) return;
  try {
    await flush();
    if (!el.isConnected || account !== expected) return;
    const { day, days } = await studyStats();
    if (el.isConnected && account === expected)
      el.textContent = " · " + Number(days[day] || 0) + " د تركيز";
  } catch {
    // Keep the task recap available if focus history is offline.
  }
}
export async function fallbackWeek(el) {
  try {
    const stats = await studyStats();
    if (el.isConnected)
      weekView(
        el,
        focusReport(stats, 7).values.map((v) => ({
          date: v.date,
          value: v.minutes,
        })),
        "دقائق التركيز",
      );
  } catch {
    el.hidden = true;
  }
}
export async function profileStats() {
  const el = $("studyStats");
  if (!el || !account) return;
  const expected = account;
  el.textContent = "جارٍ تحميل إحصائيات التركيز…";
  try {
    await flush();
    if (expected !== account || el !== $("studyStats")) return;
    const stats = await studyStats();
    if (el === $("studyStats")) showFocus(el, stats, pending().length);
  } catch {
    el.innerHTML =
      'تعذّر تحميل إحصائيات التركيز. <button type="button">إعادة المحاولة</button>';
    el.querySelector("button").onclick = profileStats;
  }
}
