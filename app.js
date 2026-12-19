import {
  badge,
  drawProgress,
  metrics,
  dailyAward,
  showRewards,
  experience,
  weekView,
  clearChart,
} from "./src/profile.js";
import "./src/profile.css";
import { scoreDay } from "./src/score-day.js";
import { examAdvice } from "./src/exam-advice.js";
import { showArabicDay } from "./src/arabic-day.js";
import { participation } from "./src/participation.js";
import {
  localDay,
  windows,
  reader,
  reminders,
  askReading,
  reconcile,
} from "./src/reminders.js";
import {
  leaveRoom,
  roomView,
  profileStats,
  recapFocus,
  fallbackWeek,
  refresh,
  studyUser,
} from "./src/study.js";
import { flowerIcons } from "./src/flower-icons.js";
import { classicIcon } from "./src/classic-icons.js";
import { observeActivity, duration } from "./src/activity.js";
import { timerView, mountTimer, bindTimer } from "./src/pomodoro.js";
import "@fontsource-variable/vazirmatn";
import "./style.css";
import "./src/access.css";
import "./src/rabat.css";
import {
  createElement,
  Sunrise,
  Sun,
  Moon,
  BookOpen,
  BookOpenText,
  GraduationCap,
  Sunset,
  Stars,
  MoonStar,
  ListChecks,
  CircleUserRound,
  Timer,
  MessageSquare,
  Bell,
  Trophy,
  ShieldCheck,
  Check,
  Plus,
  Pencil,
  Trash2,
  LogOut,
  Flower2,
  Mountain,
  Medal,
  X,
  Sparkles,
  CalendarDays,
  Quote,
  Star,
  LockKeyhole,
  RefreshCw,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  Flame,
  Award,
  Target,
} from "lucide";
import { db, unwrap } from "./src/services/supabase/client.js";
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signOutLocal,
  checkGoogleProvider,
  sendPasswordReset,
  updatePassword,
} from "./src/services/supabase/auth.js";
import { chapters, parsePassage, suggest } from "./src/passage.js";
import { injectSpeedInsights } from "@vercel/speed-insights";

if (import.meta.env.PROD) {
  injectSpeedInsights({
    // Orema has one public route. Never report OAuth or recovery parameters.
    route: "/",
    beforeSend: (event) => ({
      ...event,
      url: location.origin + "/",
      route: "/",
    }),
  });
}

const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  nav = $("nav"),
  root = document.documentElement;
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const symbols = {
  Sunrise,
  Sun,
  Moon,
  BookOpen,
  BookOpenText,
  GraduationCap,
  Sunset,
  Stars,
  MoonStar,
  ListChecks,
  CircleUserRound,
  Timer,
  MessageSquare,
  Bell,
  Trophy,
  ShieldCheck,
  Check,
  Plus,
  Pencil,
  Trash2,
  LogOut,
  Flower2,
  Mountain,
  Medal,
  X,
  Sparkles,
  CalendarDays,
  Quote,
  Star,
  LockKeyhole,
  RefreshCw,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  Flame,
  Award,
  Target,
};
const rendered = new Map();
function icon(name) {
  if (root.dataset.style === "flower" && flowerIcons[name])
    return flowerIcons[name];
  if (!rendered.has(name)) {
    const key = name.replace(/(^|-)([a-z0-9])/g, (_, prefix, c) =>
      c.toUpperCase(),
    );
    rendered.set(
      name,
      createElement(symbols[key], { "aria-hidden": "true" }).outerHTML,
    );
  }
  return rendered.get(name);
}
const numberFormat = new Intl.NumberFormat("ar-EG-u-nu-latn");
const num = (n) => numberFormat.format(n);
const btn = (act, text, ico = "", cl = "") =>
  `<button type="button" class="${cl}" data-act="${act}" aria-label="${text}">${ico ? (root.dataset.style === "classic" && ["tasks", "focus", "board", "admin"].includes(act) ? classicIcon(act) : icon(ico)) : ""}${cl.includes("round") ? "" : text}</button>`;
let data,
  page = "tasks",
  busy = false,
  google = false,
  hadith,
  account = "",
  epoch = 0,
  notice,
  mode = "login";
const staff = () => ["admin", "superadmin"].includes(data?.role);
const owner = () => data?.role === "superadmin";
const dashboardPath = () => location.pathname.replace(/\/$/, "") === "/admin";
let dashboardCleanup;
function releaseDashboard() {
  dashboardCleanup?.();
  dashboardCleanup = undefined;
}
window.addEventListener("popstate", () => {
  if (!data) return;
  page = dashboardPath() && owner() ? "dashboard" : "tasks";
  render();
});
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  clearTimeout(notice);
  notice = setTimeout(() => (el.textContent = ""), 4500);
}
let user, choice;
const digits = (value) =>
  String(value).replace(/[٠-٩۰-۹]/g, (c) => c.charCodeAt(0) % 16);
let notificationCheck = 0,
  notificationRequest = 0,
  notificationUnread = 0;
function updateNotificationBadge() {
  const button = $('[data-act="feedbackNotifications"]');
  if (!button) return;
  button.innerHTML =
    icon("bell") +
    (notificationUnread
      ? `<span class="notificationCount">${num(notificationUnread)}</span>`
      : "");
  button.setAttribute(
    "aria-label",
    "الإشعارات · " + num(notificationUnread) + " غير مقروءة",
  );
}
async function loadFeedbackNotifications(markRead = null, host = null) {
  if (!account || (!host && Date.now() < notificationCheck)) return;
  notificationCheck = Date.now() + 60000;
  const version = epoch,
    request = ++notificationRequest;
  try {
    const result = await unwrap(
      db.rpc("feedback_notifications", {
        mark_read: markRead,
        include_items: Boolean(host),
      }),
    );
    if (version !== epoch || request !== notificationRequest) return;
    notificationUnread = result.unread;
    updateNotificationBadge();
    if (!host?.isConnected || !modal.open) return;
    host.innerHTML =
      (result.unread
        ? btn("readNotifications", "تحديد الكل كمقروء", "", "link")
        : "") +
      (result.items.length
        ? '<ul class="personalHistory">' +
          result.items
            .map(
              (item) =>
                "<li><div><strong>" +
                (item.kind === "reply"
                  ? "ردّ جديد على ملاحظتك"
                  : "تمّت معالجة ملاحظتك") +
                "</strong><br><small>" +
                esc(stamp(item.created_at)) +
                "</small></div>" +
                (item.read_at
                  ? ""
                  : btn(
                      "readNotification-" + item.id,
                      "تحديد كمقروء",
                      "check",
                      "link",
                    )) +
                "</li>",
            )
            .join("") +
          "</ul>"
        : "<p>لا توجد إشعارات بعد.</p>") +
      btn("mine", "عرض ملاحظاتي والردود", "message-square", "wide");
  } catch {
    if (version === epoch && host?.isConnected)
      host.textContent = "تعذّر تحميل الإشعارات. حاول مجددًا.";
  }
}
function tools() {
  root.dataset.theme = localStorage.theme || "light";
  root.dataset.style =
    (user?.user_metadata?.gender || choice) === "female" ? "flower" : "classic";
  const dark = root.dataset.theme === "dark";
  $("#tools").innerHTML =
    btn(
      "theme",
      dark ? "الوضع النهاري" : "الوضع الليلي",
      dark ? "sun" : "moon",
      "round",
    ) +
    (account ? btn("feedbackNotifications", "الإشعارات", "", "round") : "") +
    (account && !data
      ? btn("profile", "ملفي الشخصي", "circle-user-round", "round")
      : "");
  updateNotificationBadge();
}
modal.addEventListener("close", () => {
  if (!modal.open) clearChart();
});
function open(title, content) {
  clearChart();
  modal.innerHTML = `<div class="line"><h2 id="modalTitle">${title}</h2>${btn("close", "إغلاق", "x", "round")}</div>${content}<p class="error" role="alert"></p>`;
  if (!modal.open) modal.showModal();
  modal.querySelector("input")?.focus();
}
function stylePicker() {
  return (
    '<fieldset class="gender"><legend>الجنس</legend><div class="styles">' +
    [
      ["male", "رجل", "mountain"],
      ["female", "امرأة", "flower-2"],
    ]
      .map(
        ([key, title, i]) =>
          '<label><input required type="radio" name="gender" value="' +
          key +
          '">' +
          icon(i) +
          title +
          "</label>",
      )
      .join("") +
    "</div></fieldset>"
  );
}
document.addEventListener("change", (e) => {
  if (e.target.name !== "gender") return;
  choice = e.target.value;
  tools();
});
function profile() {
  const rank = data?.board.find((r) => r.mine);
  const name =
    data?.name ||
    user.user_metadata?.name ||
    user.user_metadata?.full_name ||
    "عضو";
  const role = owner() ? "المشرف العام" : staff() ? "مشرف" : "عضو";
  const list = data?.tasks || [],
    left = list.filter((t) => !t.done);
  const count = list.length - left.length;
  const percent = list.length ? Math.round((100 * count) / list.length) : 0;
  const overview = list.length
    ? `<section class="taskOverview">
    <div class="dailyRing"><canvas aria-hidden="true"></canvas><bdi>${percent}%</bdi>${count ? `<span class="ringStar" style="--angle:${percent * 3.6}deg">${icon("star")}</span>` : ""}</div>
    <div><h3>إنجاز اليوم</h3><p>${count} من ${list.length} مهام</p>
    ${left.length ? btn("resumeTasks", "إكمال مهامي", "arrow-left", "resume") : "<b>أتممت مهام اليوم</b>"}</div></section>`
    : "";
  open(
    "ملفي الشخصي",
    `<div class="personalReport">
  <div class="profileArt"><div class="brandMark">منظمة التجديد الطلابي – فرع الرباط</div><h3 dir="auto">${esc(name)}</h3><div id="xp"></div></div>
  <div class="profileBody">
  <div class="profileSwitch" role="group" aria-label="أقسام الملف الشخصي">
    <button type="button" data-panel="today" aria-pressed="true">إنجازي</button>
    <button type="button" data-panel="personal" aria-pressed="false">مهامي الخاصة</button>
    <button type="button" data-panel="focus" aria-pressed="false">التركيز</button>
    <button type="button" data-panel="account" aria-pressed="false">حسابي</button>
  </div>
  <div id="todayPanel"><div id="checkinSlot"></div>
  ${overview}
  <section id="week"></section>
  <section id="rewards"></section>
  <details class="history"><summary>سجلّ المهام</summary><p>نقاط اليوم <b>${count * 10}</b> · الترتيب <b>${rank?.place || "—"}</b></p>
  ${left.length ? `<details class="remaining"><summary>المهام المتبقية (${left.length})</summary><ul>${left.map((t) => "<li>" + esc(t.title) + "</li>").join("")}</ul></details>` : ""}
  <section id="myScores">جارٍ تحميل النقاط…</section><small>يبدأ يوم جديد للمهام الساعة 01:00 بتوقيت المغرب.</small></details>
  </div>
  <section id="personalPanel" hidden><div id="personalStats"></div></section>
  <section id="focusPanel" hidden><div id="studyStats"></div></section>
  <section id="accountPanel" hidden><b>${role}</b><h4>البريد الإلكتروني</h4><bdi dir="ltr">${esc(user.email)}</bdi>
  ${canWriteJournal() ? btn("journal", "كيف كان يومك؟", "calendar-days", "wide") : ""}
  ${data && !owner() ? btn("feedback", "إرسال ملاحظة", "", "wide") + btn("mine", "ملاحظاتي والردود", "", "wide") + "<small>تُسجَّل مدة النشاط التقريبية للإدارة العامة، وتتوقف عند مغادرة الصفحة أو بعد دقيقة من الخمول.</small>" : ""}
  ${btn("out", "تسجيل الخروج", "", "wide")}
  </section></div><div class="profileNav" role="navigation" aria-label="التنقل">${navigation("profile")}</div></div>`,
  );
  modal.scrollTop = 0;
  displayCheckIn();
  const switches = modal.querySelectorAll("[data-panel]");
  for (const button of switches) {
    button.onclick = () => {
      for (const option of switches) {
        const selected = option === button;
        option.setAttribute("aria-pressed", String(selected));
        $("#" + option.dataset.panel + "Panel").hidden = !selected;
      }
      modal.scrollTop = 0;
      if (button.dataset.panel === "personal") {
        const host = $("#personalStats");
        import("./src/personal-tasks.js")
          .then(({ showPersonalStats }) => {
            if (host.isConnected) showPersonalStats(host);
          })
          .catch(() => {
            if (host.isConnected) host.textContent = "تعذّر تحميل الإحصاءات.";
          });
      }
      if (button.dataset.panel === "focus" && !$("#studyStats").hasChildNodes())
        profileStats();
    };
  }
  if (list.length) drawProgress($("#todayPanel canvas"), count, list.length);

  const historic = $("#myScores");
  async function loadScores() {
    historic.textContent = "جارٍ تحميل النقاط…";
    try {
      const stats = await unwrap(db.rpc("my_task_stats"));
      if (!historic.isConnected) return;
      if (!Number.isFinite(stats?.total)) throw Error("scores");
      const { level, progress } = experience(stats.total);
      $("#xp").innerHTML =
        `<div>المستوى ${level}</div><progress dir="ltr" max="150" value="${progress}" aria-label="التقدم في المستوى"></progress><bdi dir="ltr">${progress} / 150 XP</bdi>`;
      showRewards($("#rewards"), stats);
      const week = $("#week");
      if (
        Array.isArray(stats.week) &&
        stats.week.length === 7 &&
        stats.week.every(
          (v) =>
            Number.isFinite(v.points) && /^\d{4}-\d{2}-\d{2}$/.test(v.date),
        )
      ) {
        weekView(
          week,
          stats.week.map((v) => ({ date: v.date, value: v.points })),
          "النقاط",
        );
      } else fallbackWeek(week);
      historic.innerHTML = `<div class="profileGrid">${metrics([
        ["مجموع النقاط", num(stats.total)],
        ["أفضل يوم", num(stats.best)],
        ["أيام الإنجاز", num(stats.days)],
      ])}</div>
      ${stats.days ? `<p>متوسط النقاط في أيام الإنجاز <b>${num(Math.round(stats.total / stats.days))}</b></p>` : "<p>سجّل أول إنجاز لتبدأ متابعة نقاطك.</p>"}`;
    } catch {
      historic.innerHTML =
        'تعذّر تحميل النقاط. <button type="button">إعادة المحاولة</button>';
      historic.querySelector("button").onclick = loadScores;
    }
  }
  loadScores();
}
function completeProfile() {
  main.innerHTML =
    '<form method="post" action="/" id="complete" class="card panel"><h2>إكمال الملف الشخصي</h2><p>اختر مرة واحدة لتخصيص مظهر حسابك.</p>' +
    stylePicker() +
    '<button class="wide primary">متابعة إلى مهامي</button><div role="alert" class="error"></div></form>';
}
function auth(next = "login") {
  mode = next;
  choice = null;
  tools();
  nav.innerHTML = "";
  const signup = mode === "signup",
    reset = mode === "reset",
    change = mode === "change";
  const heading = signup
    ? "أنشئ حسابك"
    : reset
      ? "استعادة كلمة المرور"
      : change
        ? "كلمة مرور جديدة"
        : "أهلًا بعودتك";
  main.innerHTML = `<section class="access card">
 <div class="welcome"><span>فرع الرباط</span><h1>منظمة التجديد الطلابي</h1><p>وردك ومهامك وجلسات تركيزك في مكان واحد</p></div>
 <form method="post" action="/" id="auth" aria-labelledby="accessTitle">
 ${reset || change ? "" : `<div class="tabs" role="group" aria-label="الحساب"><button type="button" data-act="login" aria-pressed="${!signup}">دخول</button><button type="button" data-act="signup" aria-pressed="${signup}">حساب جديد</button></div>`}
 <h2 id="accessTitle" tabindex="-1">${heading}</h2>
 ${reset ? "<p>سنرسل رابط تغيير كلمة المرور إلى بريدك الإلكتروني.</p>" : ""}
 ${signup ? '<label>الاسم<span class="entry">' + icon("circle-user-round") + '<input name="name" required maxlength="60" autocomplete="name"></span></label>' + stylePicker() : ""}
 ${change ? "" : '<label>البريد الإلكتروني<span class="entry">' + icon("mail") + '<input type="email" id="authEmail" required dir="ltr" autocomplete="email" placeholder="name@example.com"></span></label>'}
 ${reset ? "" : `<label for="authPassword">كلمة المرور${signup || change ? " (6 أحرف على الأقل)" : ""}</label><div class="entry">${icon("lock-keyhole")}<input type="password" dir="ltr" id="authPassword" required minlength="6" autocomplete="${signup || change ? "new-password" : "current-password"}">${btn("reveal", "إظهار كلمة المرور", "eye", "round")}</div>`}
 ${mode === "login" ? btn("reset", "نسيت كلمة المرور؟", "", "link") : ""}
 <button class="primary wide">${signup ? "إنشاء حساب" : reset ? "إرسال رابط التغيير" : change ? "حفظ كلمة المرور" : "تسجيل الدخول"} ${icon("arrow-left")}</button>
 ${reset ? btn("login", "العودة للدخول", "", "wide") : ""}
 ${!reset && !change ? btn("google", "المتابعة عبر جوجل", "", "wide google" + (google ? "" : " hidden")) : ""}
 <div role="alert" class="error"></div>
 </form></section>`;
}
const lessonRequests = new Map();
function api(passage) {
  if (!passage) return requestDaily();
  if (!lessonRequests.has(passage)) {
    const job = requestDaily(passage)
      .then((r) => {
        if (
          r.ref !== passage ||
          !r.meaning ||
          !r.action ||
          !r.benefits?.length ||
          !r.reflections?.length
        )
          throw Error("invalid");
        return r;
      })
      .catch((e) => {
        if (lessonRequests.get(passage) === job) lessonRequests.delete(passage);
        throw e;
      });
    lessonRequests.set(passage, job);
    if (lessonRequests.size > 24)
      lessonRequests.delete(lessonRequests.keys().next().value);
  }
  return lessonRequests.get(passage);
}
async function requestDaily(passage) {
  const session = (await db.auth.getSession()).data.session;
  if (!session) throw Error("سجّل الدخول من جديد");
  const r = await fetch("/api/daily", {
    method: passage ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    body: passage ? JSON.stringify({ passage }) : undefined,
    signal: AbortSignal.timeout(passage ? 40000 : 10000),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
function quote() {
  const area = $("#quote");
  if (!area) return;
  area.innerHTML =
    icon("quote") +
    "<h3>حديث اليوم</h3>" +
    (hadith === false
      ? btn("retry", "إعادة تحميل الحديث", "refresh-cw", "link")
      : hadith
        ? `<p>${esc(digits(hadith.text))}</p><small>الأربعون النووية · الحديث ${num(hadith.number)}</small>`
        : "<p>جارٍ التحميل…</p>");
}
let quoteDay,
  quoteRequest = 0;
async function fetchQuote() {
  quoteDay = scoreDay(new Date(), 0);
  const sequence = ++quoteRequest;
  const day = data.day,
    version = epoch;
  try {
    const cacheKey =
      "orema-quote-" + account + "-" + user.user_metadata?.gender;
    let cached;
    try {
      cached = JSON.parse(sessionStorage.getItem(cacheKey));
    } catch {}
    const hit =
      cached?.day === quoteDay &&
      typeof cached.value?.text === "string" &&
      Number.isInteger(cached.value.number);
    const next = hit ? cached.value : await api();
    if (sequence !== quoteRequest || version !== epoch || data?.day !== day)
      return;
    hadith = next;
    if (!hit) {
      try {
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({ day: quoteDay, value: next }),
        );
      } catch {}
    }
  } catch {
    if (sequence !== quoteRequest || version !== epoch || data?.day !== day)
      return;
    hadith = false;
  }
  if (data?.day === day) quote();
}
// Cancel stale reads before writes so taps do not wait for a refresh.
let backgroundRead;
function cancelRead() {
  if (!backgroundRead) return;
  backgroundRead.abort();
  backgroundRead = null;
  main.removeAttribute("aria-busy");
}
async function sync(op = "state", args = {}) {
  if (busy) return false;
  const reading =
    op === "state" &&
    data &&
    data.day === scoreDay() &&
    data.localDay === localDay();
  if (reading && backgroundRead) return false;
  cancelRead();
  const controller = reading ? new AbortController() : null;
  backgroundRead = controller;
  busy = !reading;
  const ver = epoch,
    old = data?.day;
  main.setAttribute("aria-busy", "true");
  try {
    const request = db.rpc("daily_local", {
      local_day: localDay(),
      op,
      args: { day: old, ...args },
    });
    const next = await unwrap(
      controller ? request.abortSignal(controller.signal) : request,
    );
    if (epoch !== ver || controller?.signal.aborted) return false;
    if (data?.localDay !== next.localDay) modal.close();
    const previous = data;
    data = reconcile(next);
    if (old !== data.day) {
      lastMinute = undefined;
      hadith = null;
      if (!modal.querySelector(".reader")) modal.close();
      fetchQuote();
    }
    if (dashboardPath()) {
      if (owner()) page = "dashboard";
      else {
        history.replaceState(null, "", "/");
        page = "tasks";
      }
    } else if (
      (!staff() && page === "admin") ||
      (page === "dashboard" && !owner())
    )
      page = "tasks";
    if (
      page === "tasks" &&
      previous?.day === data.day &&
      previous.role === data.role &&
      $(".dashboard") &&
      previous.tasks.length === data.tasks.length &&
      previous.tasks.every((t, i) => t.id === data.tasks[i].id)
    ) {
      let changed = false;
      data.tasks.forEach((t, i) => {
        if (JSON.stringify(t) === JSON.stringify(previous.tasks[i])) return;
        changed = true;
        const node = $('[data-act="task-' + t.id + '"]')?.closest(".row");
        if (node) node.outerHTML = row(t);
      });
      if (changed) {
        const count = data.tasks.filter((t) => t.done).length;
        $(".scene h1").firstChild.nodeValue = num(count * 10) + " ";
        $(".scene .track div").style.width =
          (count / data.tasks.length) * 100 + "%";
        $(".scene p").textContent = progressLabel(count, data.tasks.length);
      }
      mountReminders();
      displayCheckIn();
    } else if (
      !controller ||
      previous.role !== data.role ||
      previous.day !== data.day ||
      (page === "board" &&
        (($("#rankDay")?.value !== undefined &&
          $("#rankDay").value !== data.day) ||
          JSON.stringify(previous.board) !== JSON.stringify(data.board) ||
          !$("#ranks .rank"))) ||
      (page === "admin" &&
        (JSON.stringify(previous.people) !== JSON.stringify(data.people) ||
          JSON.stringify(previous.tasks) !== JSON.stringify(data.tasks))) ||
      page === "tasks"
    )
      render();
    return true;
  } catch (e) {
    if (epoch !== ver || controller?.signal.aborted) return false;
    const msg =
      e.message === "already_read"
        ? "تم تسجيل الورد بالفعل"
        : e.message === "stale_day"
          ? "بدأ يوم جديد، حدّث القائمة"
          : e.code === "23505"
            ? "هذه المهمة موجودة بالفعل"
            : e.code === "PGRST202"
              ? "قاعدة بيانات المهام اليومية غير مفعّلة بعد."
              : "تعذّر حفظ التغييرات أو تحميل البيانات. تحقّق من الاتصال والصلاحيات.";
    if (!data)
      main.innerHTML =
        '<section class="card"><p>' +
        msg +
        "</p>" +
        btn("refresh", "إعادة المحاولة") +
        "</section>";
    else if (modal.open) modal.querySelector(".error").textContent = msg;
    else toast(msg);
    if (e.message === "stale_day" || e.message === "already_read") {
      modal.close();
      setTimeout(() => sync(), 0);
    }
  } finally {
    if (epoch === ver && !controller?.signal.aborted) {
      backgroundRead = null;
      busy = false;
      main.removeAttribute("aria-busy");
    }
  }
}
const tasksByTitle = {
  "صلاة الفجر جماعة": "sunrise",
  "الورد اليومي": "book-open",
  "أذكار الصباح": "sun",
  المطالعة: "book-open-text",
  "المراجعة الدراسية": "graduation-cap",
  "الصلوات الخمس في وقتها": "stars",
  "أذكار المساء": "sunset",
  "الشفع والوتر": "moon-star",
  "قيام الليل": "moon",
};
function row(t) {
  const ico = t.reading ? "book-open" : tasksByTitle[t.title.trim()] || "star";
  return `<div class="row ${t.done ? "done" : ""}">
 <button class="task" data-act="task-${t.id}" role="checkbox" aria-checked="${t.done}">
 <span class="tile hue${t.id % 5}">${root.dataset.style === "classic" ? classicIcon(t.reading ? "الورد اليومي" : t.title.trim()) : icon(ico)}</span>
 <span>${esc(t.title)}${t.ref ? `<small>${(t.refs || [t.ref]).map((r) => esc(chapters[parsePassage(r).id - 1][0]) + " · <bdi>" + esc(r.split(":")[1]) + "</bdi>").join("، ")}</small>` : ""}</span>
 ${t.reading && !t.done ? '<small class="tag">تسجيل الورد</small>' : ""}
 <span class="circle">${t.done ? icon("check") : ""}</span></button>
 ${t.ref ? btn("read-" + t.id, "فوائد وتدبّرات", "book-open", "link") : ""}</div>`;
}
function progressLabel(n, total) {
  return n === total && n
    ? "اكتملت مهام اليوم، أحسنت!"
    : num(n) + " من " + num(total) + " مهام مكتملة";
}
function tasks() {
  const total = data.tasks.length,
    n = data.tasks.filter((t) => t.done).length;
  const date = new Date(data.day + "T12:00:00Z").toLocaleDateString(
    "ar-EG-u-nu-latn",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Africa/Casablanca",
    },
  );
  return `<div class="dashboard">
 <section class="scene"><span>${icon("calendar-days")}${date}</span><h1>${num(n * 10)} <small>نقطة اليوم</small></h1>
 <div class="track"><div style="width:${total ? (n / total) * 100 : 0}%"></div></div>
 <p>${progressLabel(n, total)}</p></section>
 <section class="list"><div id="recapSlot"></div><div id="reminders" dir="rtl"></div><div id="arabicDaySlot"></div>${examAdvice}<details id="personalChecklist" class="card personalTasks"><summary>مهامي الشخصية</summary><div></div></details><div class="line"><h2>مهامي اليوم</h2><small>${icon("star")} 10 نقاط لكل مهمة</small></div>
 <div class="card rows">${data.tasks.map(row).join("") || "<p>لم تُضف مهام بعد</p>"}</div></section>
 <aside id="quote" class="card"></aside></div>`;
}

function rankingRows(rows) {
  return (
    rows
      .map(
        (
          r,
        ) => `<div class="line rank ${r.mine ? "mine" : ""}"><span class="badge b${r.place}">${r.place <= 3 ? icon("medal") : ""}${num(r.place)}</span>
 <b>${r.name ? esc(r.name) + (r.mine ? " (أنت)" : "") : r.mine ? "أنت" : "مشارك " + num(r.alias)}${owner() && r.email ? '<small dir="ltr">' + esc(r.email) + "</small>" : ""}</b><strong>${num(r.points)} نقطة</strong></div>`,
      )
      .join("") || "<p>لا توجد نقاط مسجّلة في هذا اليوم.</p>"
  );
}
function shiftDay(day, n) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
function board() {
  return (
    '<section class="panel"><h1 id="rankTitle">ترتيب اليوم</h1>' +
    (staff()
      ? '<div class="archive">' +
        btn("previous", "السابق") +
        '<input aria-label="تاريخ الترتيب" id="rankDay" type="date" lang="en" dir="ltr" max="' +
        data.day +
        '" value="' +
        data.day +
        '">' +
        btn("next", "التالي") +
        btn("today", "اليوم", "", "active") +
        "</div>"
      : "") +
    "<p>" +
    icon("lock-keyhole") +
    (owner()
      ? "تظهر لك الأسماء والبريد الإلكتروني."
      : staff()
        ? "تظهر لك أسماء المشاركين."
        : "تظهر أسماء المشاركين ونقاط اليوم فقط.") +
    ' يتجدّد الترتيب الساعة 01:00 بتوقيت المغرب.</p><div class="card rows" id="ranks" aria-live="polite">' +
    rankingRows(data.board) +
    "</div></section>"
  );
}
let requestId = 0;
async function loadDay(day) {
  const input = $("#rankDay"),
    target = $("#ranks");
  if (!staff() || !input) return;
  cancelRead();
  const version = ++requestId;
  if (!day || day > data.day || day < "0001-01-01") day = data.day;
  input.value = day;
  $("#rankTitle").textContent =
    day === data.day ? "ترتيب اليوم" : "سجل الترتيب · " + day;
  $("button[data-act=next]").disabled = day === data.day;
  if (day === data.day) {
    target.innerHTML = rankingRows(data.board);
    return sync();
  }
  target.innerHTML = "<p>جارٍ تحميل الترتيب…</p>";
  try {
    const rows = await unwrap(db.rpc("ranking_history", { requested: day }));
    if (version !== requestId || !target.isConnected) return;
    target.innerHTML = rankingRows(rows);
  } catch {
    if (version === requestId && target.isConnected)
      target.innerHTML =
        "<p>تعذّر تحميل سجل الترتيب.</p>" +
        btn("reloadDay", "إعادة المحاولة", "", "wide");
  }
}
document.addEventListener("change", (e) => {
  if (e.target.id === "rankDay") loadDay(e.target.value);
});
function sendFeedback() {
  open(
    "ملاحظاتك",
    '<form method="post" action="/" id="feedback"><label>ما الذي تقترح تحسينه؟<textarea required name="body" rows="5" maxlength="1500" placeholder="اقتراح، مشكلة أو ملاحظة…"></textarea></label><small>يصل نص الرسالة واسمك إلى المشرفين والمشرف العام فقط.</small><button class="primary wide">إرسال الملاحظة</button></form>',
  );
  $("#feedback textarea").focus();
}
let cursor = null,
  personal = false,
  inboxVersion = 0;
function stamp(date) {
  return new Date(date).toLocaleString("ar-MA-u-nu-latn", {
    timeZone: "Africa/Casablanca",
  });
}
function feedbackCard(m) {
  const replies =
    m.replies ?? (m.answer ? [{ body: m.answer, sent: m.answered_at }] : []);
  const answers = replies
    .map(
      (r) =>
        `<div class="answer"><strong>${r.author === "member" ? (personal ? "تعليقي" : "تعليق صاحب الملاحظة") : "ردّ الإدارة"}</strong><small>${stamp(r.sent)}</small><p>${esc(r.body)}</p></div>`,
    )
    .join("");
  const canReply = staff() && !personal && !m.own;
  const canComment = personal && m.own === true;
  const form =
    canReply || canComment
      ? `<form method="post" action="/" class="${canComment ? "comment" : "reply"}" data-id="${m.id}" hidden>
 <label>${canComment ? "تعليقي" : "ردّ الإدارة"}<textarea rows="3" name="reply" maxlength="1500" required placeholder="اكتب رسالتك هنا…"></textarea></label>
 <small>${canComment ? "سيظهر تعليقك للمشرفين في هذه المحادثة فقط." : "سيصل الرد إلى صاحب الملاحظة باسم الإدارة."}</small>
 <button class="primary wide">${canComment ? "إرسال التعليق" : "إرسال الرد"}</button><div role="alert" class="error"></div></form>`
      : "";
  return `<article data-thread="${m.id}"><strong>${personal ? "ملاحظتي" : esc(m.name)}</strong><small>${stamp(m.sent)}</small>
 ${owner() && !personal && m.email ? '<small dir="ltr">' + esc(m.email) + "</small>" : ""}
 <p>${esc(m.body)}</p>${answers}
 ${m.done ? "<small>تمت المعالجة</small>" : personal ? "<small>قيد المراجعة</small>" : ""}
 ${canComment ? btn("comment-" + m.id, "إضافة تعليق", "message-square", "wide") : canReply ? btn("respond-" + m.id, replies.length ? "إضافة ردّ آخر" : "ردّ برسالة", "message-square", "wide response") : ""}
 ${form}
 ${owner() && !personal ? btn("removeFeedback-" + m.id, "حذف الملاحظة", "trash-2", "link") : ""}
 ${!personal && !m.done ? btn("resolve-" + m.id, "تحديد كمعالَجة", "check", "link") : ""}</article>`;
}
async function inbox(before = null, mine = false, resolve = null) {
  if (!mine && !staff()) return;
  const version = ++inboxVersion,
    expected = account;
  cursor = before;
  personal = mine;
  open(
    mine ? "ملاحظاتي والردود" : "صندوق الملاحظات",
    '<div id="box" aria-live="polite">جارٍ التحميل…</div>',
  );
  const el = $("#box");
  const first = mine ? "mine" : "inbox";
  try {
    if (resolve) await unwrap(db.rpc("feedback_box", { resolve_id: resolve }));
    const items = await unwrap(
      mine
        ? db.rpc("my_feedback", { expected, before_id: before })
        : db.rpc("feedback_thread", { mine: false, before_id: before }),
    );
    if (!el.isConnected || !modal.open || version !== inboxVersion) return;
    if (expected !== account || (!mine && !staff())) return;
    const visible = mine
      ? items.filter((m) => m.own === true && m.sender === expected)
      : items;
    el.innerHTML =
      (visible.map(feedbackCard).join("") || "<p>لا توجد ملاحظات هنا.</p>") +
      (items.length === 20
        ? btn("older-" + items.at(-1).id, "الأقدم", "", "wide")
        : "") +
      (before ? btn(first, "العودة إلى الأحدث", "", "wide") : "");
  } catch {
    el.innerHTML =
      "<p>تعذّر تحميل الملاحظات.</p>" + btn(first, "إعادة المحاولة", "", "wide");
  }
}
async function activityReport() {
  if (!owner()) return;
  open(
    "نشاط المنصة",
    '<div id="activity" aria-live="polite">جارٍ التحميل…</div>',
  );
  const target = $("#activity");
  try {
    const rows = await unwrap(db.rpc("active_time", {}));
    if (!target.isConnected || !owner()) return;
    const gender = (x) =>
      x.gender === "female"
        ? "امرأة"
        : x.gender === "male"
          ? "رجل"
          : "غير محدد";
    const stats = participation(rows, data.people, data.tasks.length);
    const metrics = [
      ["الحسابات", rows.length],
      ["نشط اليوم", stats.active],
      ["المشرفون", rows.filter((x) => x.role === "admin").length],
      ["النساء", rows.filter((x) => x.gender === "female").length],
      ["الرجال", rows.filter((x) => x.gender === "male").length],
      ["غير محدد", rows.filter((x) => !x.gender).length],
      ["نسبة النشاط", stats.rate],
      ["إجمالي وقت اليوم", duration(stats.today)],
      ["متوسط وقت النشطين", duration(stats.mean)],
      ["عائدون اليوم", stats.returning],
      ["بدأوا المهام", stats.started],
      ["أتموا كل المهام", stats.complete],
    ];
    target.innerHTML =
      '<div class="metrics">' +
      metrics
        .map(([label, n]) => "<div><b>" + n + "</b>" + label + "</div>")
        .join("") +
      '</div><section class="engagement"><h3>المشاركة اليوم</h3>' +
      stats.groups
        .map(
          (g) =>
            "<label>" +
            (g.role === "admin" ? "المشرفون النشطون" : "الأعضاء النشطون") +
            " · " +
            g.active +
            " من " +
            g.total +
            '<progress max="' +
            (g.total || 1) +
            '" value="' +
            g.active +
            '"></progress></label>',
        )
        .join("") +
      "<label>إنجاز المهام · " +
      stats.completion +
      '<progress max="100" value="' +
      (parseInt(stats.completion) || 0) +
      '"></progress></label></section><small>تشمل الحسابات المفعّلة للأعضاء والمشرفين. الوقت تقديري منذ بدء القياس ويتوقف بعد دقيقة من الخمول.</small><label>البحث بالاسم أو البريد<input type="search" autocomplete="off"></label><div id="activityList"></div>';
    const filter = () => {
      const query = target.querySelector("input").value.trim().toLowerCase();
      target.querySelector("#activityList").innerHTML =
        rows
          .filter((x) => (x.name + " " + x.email).toLowerCase().includes(query))
          .map(
            (x) =>
              `<article><strong>${esc(x.name)}</strong> · ${gender(x)} · ${x.role === "admin" ? "مشرف" : "عضو"}<small dir="ltr">${esc(x.email)}</small><div class="summary"><div>اليوم<b>${duration(x.today)}</b></div><div>الإجمالي<b>${duration(x.total)}</b></div><div>أيام النشاط<b>${x.days}</b></div></div><small>آخر نشاط: ${x.last_seen ? stamp(x.last_seen) : "لا يوجد بعد"}</small></article>`,
          )
          .join("") || "<p>لا توجد نتائج</p>";
    };
    let frame;
    target.querySelector("input").oninput = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (target.isConnected) filter();
      });
    };
    filter();
  } catch {
    target.textContent = "تعذّر تحميل الإحصائيات.";
  }
}
function admin() {
  const people = data.people;
  return `<section class="panel">${owner() ? btn("dashboard", "لوحة الإدارة", "shield-check", "primary wide") : ""}${btn("inbox", "صندوق الملاحظات", "message-square", "wide")}${btn("staffTasks", "إحصاءات المستخدمين", "list-checks", "wide")}${owner() ? btn("activity", "نشاط المنصة", "calendar-days", "wide") : ""}<div class="line"><h2>إدارة المهام</h2>${btn("add", "مهمة جديدة", "plus", "primary")}</div>
 <div class="card rows">${data.tasks.map((t) => `<div class="line manage"><b>${esc(t.title)}</b>${btn("edit-" + t.id, "تعديل", "pencil", "round")}${btn("remove-" + t.id, "حذف", "trash-2", "round")}</div>`).join("")}</div>
 <h2>إحصائيات اليوم</h2>
 ${(owner() ? ["admin", "member"] : ["member"])
   .map((role) => {
     const group = people.filter((p) => p.role === role);
     return `<h3>${role === "admin" ? "المشرفون" : "الأعضاء"} · ${num(group.length)}</h3>
 <p>سجّل ${num(group.filter((p) => p.points).length)} منهم نقاطًا اليوم</p>
 <div class="card rows">${group
   .map(
     (
       p,
     ) => `<div class="line manage"><b>${esc(p.name)}<small dir="ltr">${esc(p.email)}</small></b><strong>${num(p.points)} ن</strong>
 ${owner() ? btn("role-" + p.id, p.role === "admin" ? "سحب الإشراف" : "تعيين مشرف", "", "link") : ""}</div>`,
   )
   .join("")}</div>`;
   })
   .join("")}</section>`;
}
function navigation(active) {
  return [
    ["tasks", "مهامي", "list-checks"],
    ["focus", "تركيز", "timer"],
    ["board", "الترتيب", "trophy"],
    ...(staff() ? [["admin", "الإدارة", "shield-check"]] : []),
    ["profile", "ملفي", "circle-user-round"],
  ]
    .map(([k, t, i]) => btn(k, t, i, k === active ? "active" : ""))
    .join("");
}
function render() {
  loadFeedbackNotifications();
  releaseDashboard();
  nav.innerHTML = navigation(page === "dashboard" ? "admin" : page);
  if (page === "dashboard" && owner()) {
    main.innerHTML =
      '<section id="ownerDashboard" dir="rtl"><p>جارٍ تحميل لوحة الإدارة…</p></section>';
    const host = $("#ownerDashboard"),
      version = epoch;
    import("./src/admin-dashboard.js")
      .then(({ mountDashboard, clearDashboard }) => {
        if (version !== epoch || !host.isConnected || !owner()) return;
        mountDashboard(host);
        dashboardCleanup = clearDashboard;
      })
      .catch(() => {
        if (host.isConnected) host.textContent = "تعذّر تحميل لوحة الإدارة.";
      });
    return;
  }
  $("#tools [data-act=profile]")?.remove();
  main.innerHTML =
    page === "tasks"
      ? tasks()
      : page === "board"
        ? board()
        : page === "focus"
          ? timerView() + roomView()
          : admin();
  showArabicDay($("#arabicDaySlot"));
  const personalChecklist = $("#personalChecklist");
  if (personalChecklist)
    personalChecklist.ontoggle = async () => {
      if (!personalChecklist.open || personalChecklist.dataset.loaded) return;
      personalChecklist.dataset.loaded = "true";
      const host = personalChecklist.lastElementChild;
      host.textContent = "جارٍ التحميل…";
      try {
        const { mountPersonalTasks } = await import("./src/personal-tasks.js");
        if (host.isConnected) mountPersonalTasks(host);
      } catch {
        delete personalChecklist.dataset.loaded;
        if (host.isConnected)
          host.textContent = "تعذّر تحميل القائمة. أغلق القسم وافتحه مجددًا.";
      }
    };
  mountTimer();
  mountReminders();
  displayCheckIn();
  if (page === "focus") refresh();
  if ($("#rankDay")) $("button[data-act=next]").disabled = true;
  quote();
}
function reading(task) {
  open(
    "ماذا قرأت اليوم؟",
    `<form method="post" action="/" id="reading" data-id="${task.id}">
 <label>السورة والآيات<input id="passage" dir="auto" name="passage" required maxlength="100" autocomplete="off" value="${esc(task.ref)}" placeholder="محمد 9-21"></label>
 <div id="suggest" aria-live="polite"></div>
 <p>مثال: سورة محمد 9-21 أو <bdi>47:9-21</bdi></p>
 <button class="wide primary">حفظ الورد وعرض الفوائد</button>
 ${!task.done && !task.advanced ? btn("eighth-" + task.id, "لم أقرأ بعد، أريد قراءة ثُمن حزب", "", "wide") : ""}</form>`,
  );
  $("#passage").oninput = () => {
    $("#suggest").innerHTML = suggest($("#passage").value)
      .map((i) =>
        btn(
          "chapter-" + i,
          num(i) +
            " · " +
            chapters[i - 1][0] +
            " (" +
            num(chapters[i - 1][3]) +
            " آية)",
          "",
          "wide",
        ),
      )
      .join("");
    modal.querySelector(".error").textContent = "";
  };
}
async function lessons(t) {
  const passages = (t.refs?.length ? t.refs : [t.ref]).map(parsePassage);
  const label = ({ id, start, end }) =>
    "سورة " +
    chapters[id - 1][0] +
    " · " +
    (start === end ? start : start + "–" + end);
  const picker =
    passages.length > 1
      ? '<label>اختر السورة والآيات<select id="tafsirPassage">' +
        passages
          .map(
            (p, i) =>
              '<option value="' + i + '">' + esc(label(p)) + "</option>",
          )
          .join("") +
        "</select></label>"
      : "<h3>" + esc(label(passages[0])) + "</h3>";
  open(
    "فوائد وتدبّرات",
    (t.refs?.length
      ? "<small>أرقام الآيات المقابلة في تفسير السعدي بترقيم حفص</small>"
      : "") +
      picker +
      '<div id="tafsirBody"></div>' +
      btn("changeRef-" + t.id, "تعديل الورد", "pencil", "wide"),
  );
  modal.scrollTop = 0;
  const container = $("#tafsirBody"),
    selector = $("#tafsirPassage");
  async function load() {
    const { ref, id, start } = passages[selector?.selectedIndex ?? 0];
    container.innerHTML =
      '<div id="answer" aria-live="polite">جارٍ تحميل الفوائد والتدبّرات…</div>' +
      '<button type="button" class="link" hidden>إعادة المحاولة</button>' +
      '<small><a href="https://quran.com/ar/' +
      id +
      "/" +
      start +
      '/tafsirs/91" target="_blank" rel="noreferrer">للمراجعة · تفسير السعدي</a></small>';
    const answer = container.querySelector("#answer"),
      retry = container.querySelector("button");
    retry.onclick = load;
    try {
      const result = await api(ref);
      if (!answer.isConnected) return;
      const line = (s) => esc(digits(s));
      const points = (items) =>
        "<ul>" +
        items.map((s) => "<li>" + line(s) + "</li>").join("") +
        "</ul>";
      if (
        result.ref !== ref ||
        !result.meaning ||
        !result.action ||
        !result.benefits?.length ||
        !result.reflections?.length
      )
        throw Error("invalid");
      answer.innerHTML =
        "<h4>المعنى باختصار</h4><p>" +
        line(result.meaning) +
        "</p><h4>فوائد</h4>" +
        points(result.benefits) +
        "<h4>تدبّرات</h4>" +
        points(result.reflections) +
        '<section class="practice"><h4>تطبيق اليوم</h4><p>' +
        line(result.action) +
        "</p></section>";
    } catch (e) {
      answer.textContent = /^[ء-ي]/.test(e.message)
        ? e.message
        : "تعذّر تحميل الفوائد حاليًا. وردك محفوظ.";
      retry.hidden = false;
    }
  }
  if (selector) selector.onchange = load;
  await load();
}
document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-act]");
  if (!button) return;
  const action = button.dataset.act,
    [a, ...rest] = action.split("-"),
    id = rest.join("-");
  const t = data?.tasks.find((x) => x.id === Number(id));
  if (a === "close") return modal.close();
  if (a === "reveal") {
    const field = $("#authPassword");
    const reveal = field.type === "password";
    field.type = reveal ? "text" : "password";
    button.setAttribute(
      "aria-label",
      reveal ? "إخفاء كلمة المرور" : "إظهار كلمة المرور",
    );
    button.innerHTML = icon(reveal ? "eye-off" : "eye");
    return;
  }
  if (a === "theme") {
    localStorage.theme = root.dataset.theme === "dark" ? "light" : "dark";
    return tools();
  }
  if (a === "journal") return journal();
  if (a === "skipJournal" && canCheckIn()) {
    localStorage.setItem(checkinKey() + "-later", localDay());
    return displayCheckIn();
  }
  if (a === "feedback" && !owner()) return sendFeedback();
  if (
    (a === "respond" && staff() && !personal) ||
    (a === "comment" && personal)
  ) {
    const form = button
      .closest("article")
      .querySelector(personal ? ".comment" : ".reply");
    form.hidden = !form.hidden;
    button.setAttribute("aria-expanded", String(!form.hidden));
    if (!form.hidden) form.querySelector("textarea").focus();
    return;
  }
  if (a === "feedbackNotifications") {
    open(
      "الإشعارات",
      '<div id="feedbackNotifications" aria-live="polite">جارٍ التحميل…</div>',
    );
    return loadFeedbackNotifications(null, $("#feedbackNotifications"));
  }
  if (a === "readNotifications" || a === "readNotification") {
    const host = $("#feedbackNotifications");
    if (!host) return;
    button.disabled = true;
    return loadFeedbackNotifications(a === "readNotifications" ? 0 : id, host);
  }
  if (a === "mine") return inbox(null, true);
  if (a === "activity") return activityReport();
  if (a === "dashboardTasks" && owner()) {
    history.pushState(null, "", "/");
    page = "admin";
    return render();
  }
  if (a === "dashboard" && owner()) {
    history.pushState(null, "", "/admin");
    page = "dashboard";
    return render();
  }
  if (a === "staffTasks" && staff()) {
    open(
      "إحصاءات المستخدمين",
      '<div id="staffPersonalReport" aria-live="polite">جارٍ التحميل…</div>',
    );
    const host = $("#staffPersonalReport");
    import("./src/staff-task-stats.js")
      .then(({ showStaffPersonalTasks }) => {
        if (host.isConnected && staff())
          showStaffPersonalTasks(host, id || null);
      })
      .catch(() => {
        if (host.isConnected) host.textContent = "تعذّر تحميل التقرير.";
      });
    return;
  }
  if (a === "inbox") return inbox();
  if (a === "older") return inbox(+id, personal);
  if (a === "removeFeedback" && owner() && !personal) {
    if (
      !window.confirm(
        "حذف هذه الملاحظة وكل التعليقات والردود المرتبطة بها نهائيًا؟ لا يمكن التراجع عن الحذف.",
      )
    )
      return;
    const version = inboxVersion,
      session = epoch;
    button.disabled = true;
    try {
      const deleted = await unwrap(db.rpc("delete_feedback", { target: id }));
      if (
        version !== inboxVersion ||
        epoch !== session ||
        !button.isConnected ||
        !modal.open
      )
        return;
      button.closest("[data-thread]").remove();
      if (!$("#box [data-thread]")) await inbox();
      if (epoch === session)
        toast(deleted ? "تم حذف الملاحظة وردودها" : "الملاحظة غير موجودة");
    } catch {
      if (button.isConnected) {
        button.disabled = false;
        modal.querySelector(".error").textContent =
          "تعذّر حذف الملاحظة. تحقّق من صلاحياتك وحاول مجددًا.";
      }
    }
    return;
  }
  if (a === "resolve") return inbox(cursor, false, +id);
  if (a === "resumeTasks") {
    modal.close();
    if (page !== "tasks") {
      page = "tasks";
      render();
    }
    const first = $(".task[aria-checked=false]");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
    return;
  }
  if (button.closest(".profileNav")) {
    if (a === "profile") {
      modal.scrollTop = 0;
      return;
    }
    modal.close();
  }
  if (a === "profile") return profile();
  if (a === "out") {
    modal.close();
    try {
      leaveRoom();
      await signOutLocal();
    } catch {
      toast("تعذّر تسجيل الخروج");
    }
    return;
  }
  if (["login", "signup", "reset"].includes(a)) {
    auth(a);
    return $("#accessTitle").focus();
  }
  if (a === "google") {
    try {
      await signInWithGoogle();
    } catch {
      toast("تعذّر الاتصال بجوجل");
    }
    return;
  }
  if (busy) return toast("جارٍ الحفظ، انتظر لحظة");
  if (
    staff() &&
    $("#rankDay") &&
    ["today", "previous", "next", "reloadDay"].includes(a)
  ) {
    const d = $("#rankDay").value || data.day;
    return loadDay(
      a === "today"
        ? data.day
        : shiftDay(d, a === "previous" ? -1 : a === "next" ? 1 : 0),
    );
  }
  if (a === "refresh") return sync();
  if (a === "retry") return fetchQuote();
  if (["tasks", "board", "admin", "focus"].includes(a)) {
    if (dashboardPath()) history.pushState(null, "", "/");
    if (a === "focus") cancelRead();
    if (page !== a) {
      page = a;
      render();
    }
    window.scrollTo(0, 0);
    if (page === "focus") {
      showStudyDua();
      return;
    }
    return sync();
  }
  if (a === "task" && rollover()) return sync();
  if (a === "task") {
    if (askReading(readerOptions(), t)) return;
    // Show the tap immediately. The server remains authoritative for points.
    const wrapper = button.closest(".row");
    const mark = button.querySelector(".circle");
    function preview(done) {
      wrapper.classList.toggle("done", done);
      button.setAttribute("aria-checked", String(done));
      mark.innerHTML = done ? icon("check") : "";
    }
    button.setAttribute("aria-busy", "true");
    preview(!t.done);
    try {
      if ((await sync("check", { id: t.id, done: !t.done })) && !modal.open)
        $('button[data-act="' + action + '"]')?.focus({ preventScroll: true });
    } finally {
      if (button.isConnected)
        preview(data?.tasks.find((x) => x.id === t.id)?.done ?? t.done);
      button.removeAttribute("aria-busy");
    }
    return;
  }
  if (a === "chapter") {
    const input = $("#passage");
    input.value = chapters[id - 1][0] + " ";
    $("#suggest").textContent =
      "عدد الآيات: " + num(chapters[id - 1][3]) + " · اكتب رقم الآية أو النطاق";
    input.focus();
    return;
  }
  if (a === "eighth" && t?.reading && !t.done && !t.advanced)
    return reader(readerOptions(), t, "quran").show();
  if (a === "read") return lessons(t);
  if (a === "changeRef") return reading(t);
  if (a === "edit" || a === "add")
    return open(
      t ? "تعديل المهمة" : "مهمة جديدة",
      `<form method="post" action="/" id="manage" data-id="${id}"><label>اسم المهمة<input required maxlength="80" name="title" value="${esc(t?.title)}"></label><p>${t?.reading ? "سيظل إدخال السورة والآيات مطلوبًا." : "ستظهر المهمة للجميع كل يوم."}</p><button class="primary wide">حفظ</button></form>`,
    );
  if (a === "remove")
    return open(
      "حذف المهمة؟",
      "<p>" +
        esc(t.title) +
        " · ستُحذف من قائمة الجميع ولن تُحتسب نقاطها اليوم.</p>" +
        btn("delete-" + id, "تأكيد الحذف", "", "primary wide"),
    );
  if (a === "delete" && (await sync("remove", { id }))) modal.close();
  if (a === "role") {
    const p = data.people.find((x) => x.id === id);
    return open(
      p.role === "admin" ? "سحب الإشراف؟" : "تعيين مشرف؟",
      "<p>" +
        esc(p.name) +
        "<br>" +
        esc(p.email) +
        "</p>" +
        (p.role === "admin"
          ? ""
          : "<p>تحقّق من هوية صاحب الحساب قبل منحه الإشراف، فقد يكون البريد غير موثّق.</p>") +
        btn("confirm-" + id, "تأكيد", "", "primary wide"),
    );
  }
  if (
    a === "confirm" &&
    (await sync("role", {
      id,
      role:
        data.people.find((x) => x.id === id).role === "admin"
          ? "member"
          : "admin",
    }))
  )
    modal.close();
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    values = Object.fromEntries(new FormData(f)),
    id = Number(f.dataset.id),
    submit = f.querySelector("button:not([type])");
  if (f.id === "auth") {
    values.email = f.querySelector("#authEmail")?.value.trim();
    values.password = f.querySelector("#authPassword")?.value;
  }
  if (!submit || submit.disabled) return;
  submit.disabled = true;
  try {
    if (f.classList.contains("comment")) {
      if (!personal || !modal.open || !f.isConnected) return;
      const error = f.querySelector(".error");
      const message = values.reply.trim();
      if (!message) return (error.textContent = "اكتب تعليقك أولًا");
      try {
        await unwrap(db.rpc("feedback_comment", { target: id, message }));
        if (f.isConnected && modal.open && personal) {
          await inbox(cursor, true);
          toast("تم حفظ التعليق");
        }
      } catch (e) {
        error.textContent =
          e.message === "slow_down"
            ? "انتظر دقيقة قبل الإرسال مجددًا."
            : "تعذّر حفظ التعليق، حاول مجددًا.";
      }
      return;
    }
    if (f.classList.contains("reply")) {
      const err = f.querySelector(".error");
      if (!values.reply.trim()) return (err.textContent = "اكتب الرد أولًا");
      try {
        await unwrap(
          db.rpc("feedback_thread", {
            mine: false,
            before_id: cursor,
            target: id,
            reply: values.reply.trim(),
          }),
        );
        if (f.isConnected && modal.open) {
          await inbox(cursor);
          modal
            .querySelector('[data-thread="' + id + '"] .answer:last-of-type')
            ?.scrollIntoView({ block: "nearest" });
          toast("تم إرسال الرد");
        }
      } catch (e) {
        err.textContent =
          e.message === "reply_unavailable"
            ? "هذه الملاحظة غير متاحة للرد. حدّث الصندوق."
            : "تعذّر الإرسال. أعد المحاولة.";
      }
      return;
    }
    if (f.id === "journal" || f.id === "feedback") {
      const isJournal = f.id === "journal";
      if (isJournal) {
        if (!canWriteJournal() || f.dataset.day !== localDay()) {
          modal.close();
          displayCheckIn();
          return;
        }
        const dayNote = values.dayNote.trim(),
          appNote = values.appNote.trim();
        values.body =
          values.mood || dayNote || appNote
            ? [
                "وقفة نهاية اليوم · " + f.dataset.day,
                values.mood && "شعوري: " + values.mood,
                dayNote && "يومي: " + dayNote,
                appNote && "رأيي في التطبيق: " + appNote,
              ]
                .filter(Boolean)
                .join("\n")
            : "";
      }
      const key = checkinKey(),
        version = epoch;
      const error = modal.querySelector(".error");
      if (!values.body.trim()) return (error.textContent = "اكتب ملاحظتك أولًا");
      try {
        await unwrap(db.rpc("feedback_box", { message: values.body.trim() }));
        if (version !== epoch) return;
        localStorage.setItem(key + "-sent", localDay());
        if (isJournal) {
          localStorage.setItem(key, f.dataset.day);
          displayCheckIn();
        }
        if (f.isConnected && modal.open) {
          await inbox(null, true);
          const box = $("#box");
          if (box)
            box.insertAdjacentHTML(
              "afterbegin",
              '<strong role="status">تم حفظ ملاحظتك وإرسالها.</strong>',
            );
        }
      } catch (e) {
        error.textContent =
          e.message === "slow_down"
            ? "انتظر دقيقة قبل الإرسال مجددًا."
            : "تعذّر الإرسال، حاول مرة أخرى.";
      }
      return;
    }
    if (f.id === "complete") {
      const result = await unwrap(
        db.auth.updateUser({ data: { gender: values.gender } }),
      );
      user = result.user;
      tools();
      await sync();
    } else if (f.id === "auth") {
      if (mode === "reset") {
        await sendPasswordReset(values.email);
        auth();
        toast("تحقّق من بريدك لتغيير كلمة المرور");
      } else if (mode === "change") {
        await updatePassword(values.password);
        if (!["male", "female"].includes(user.user_metadata?.gender))
          return completeProfile();
        await sync();
      } else if (mode === "signup") {
        if (!values.name.trim())
          return (f.querySelector(".error").textContent = "أدخل اسمك");
        const result = await signUpWithEmail(values);
        if (!result.session) {
          auth();
          $(".error").textContent =
            "افتح رسالة التأكيد في بريدك ثم سجّل الدخول.";
        }
      } else await signInWithEmail(values);
    } else if (f.id === "reading") {
      const { ref } = parsePassage(values.passage);
      api(ref).catch(() => {});
      if (await sync("check", { id, ref, done: true })) {
        if (f.isConnected && modal.open) lessons({ id, ref });
      }
    } else if (
      f.id === "manage" &&
      (await sync(id ? "edit" : "create", { title: values.title.trim(), id }))
    )
      modal.close();
  } catch (err) {
    const target =
      f.id !== "reading" && f.id !== "manage"
        ? f.querySelector(".error")
        : modal.querySelector(".error");
    if (target)
      target.textContent =
        f.id === "reading"
          ? err.message
          : err.status === 429
            ? "محاولات كثيرة. أعد المحاولة لاحقًا."
            : err.code === "email_not_confirmed"
              ? "أكّد بريدك الإلكتروني أولًا."
              : "تعذّر إتمام الطلب. تحقّق من البيانات والاتصال.";
  } finally {
    submit.disabled = false;
  }
});
tools();
let googleCheck;
function loadProviders() {
  googleCheck ??= checkGoogleProvider().then((enabled) => {
    google = enabled;
    if (enabled) $(".google")?.classList.remove("hidden");
  });
}
const track = observeActivity((seconds) => {
  if (data && !owner())
    db.rpc("active_time", { elapsed: seconds }).then(
      () => {},
      () => {},
    );
});
db.auth.onAuthStateChange((evt, session) => {
  user = session?.user;
  choice = null;
  if (evt !== "PASSWORD_RECOVERY" && session?.user.id === account) return;
  releaseDashboard();
  cancelRead();
  inboxVersion++;
  personal = false;
  cursor = null;
  busy = false;
  modal.close();
  modal.replaceChildren();
  nav.replaceChildren();
  epoch++;
  lessonRequests.clear();
  $("#nightDua")?.remove();
  account = session?.user.id || "";
  notificationCheck = 0;
  notificationUnread = 0;
  studyUser(account);
  bindTimer(account);
  track(account);
  data = null;
  page = "tasks";
  hadith = null;
  modal.close();
  tools();
  if (evt === "PASSWORD_RECOVERY") return auth("change");
  if (!account) {
    loadProviders();
    return auth();
  }
  if (!["male", "female"].includes(user.user_metadata?.gender))
    return completeProfile();
  main.textContent = "جارٍ تحميل مهامك…";
  const ver = epoch;
  setTimeout(() => {
    if (ver === epoch) sync();
  }, 0);
});
function rollover() {
  if (!data || data.day === scoreDay()) return false;
  // Never keep yesterday's checkboxes on screen during a slow or failed reload.
  data = null;
  hadith = null;
  modal.close();
  modal.replaceChildren();
  nav.replaceChildren();
  page = "tasks";
  main.textContent = "جارٍ تحميل مهام اليوم…";
  return true;
}
let currentWindow = "",
  nextRefresh = 0;
function checkinKey() {
  return "orema-checkin-" + account;
}
function canCheckIn() {
  return (
    canWriteJournal() &&
    new Date().getHours() >= 19 &&
    localStorage.getItem(checkinKey() + "-later") !== localDay()
  );
}
function canWriteJournal() {
  return (
    data?.role === "member" &&
    data.localDay === localDay() &&
    localStorage.getItem(checkinKey()) !== localDay()
  );
}
function eveningRecap() {
  const slot = $("#recapSlot");
  if (!slot) return;
  const tasks = data?.tasks || [];
  const visible =
    new Date().getHours() >= 19 && tasks.length && data.localDay === localDay();
  const count = tasks.filter((t) => t.done).length;
  const key = visible ? count + "/" + tasks.length : "";
  if ((slot.dataset.key || "") === key) return;
  slot.dataset.key = key;
  const focus = slot.querySelector(".recapFocus");
  const [symbol, label] = dailyAward(count, tasks.length);
  slot.innerHTML = visible
    ? `<button class="recap" type="button" data-act="profile"><i>${badge(symbol)}</i><span>حصيلة اليوم · ${label}<small><bdi dir="ltr">${count * 10} XP</bdi><span class="recapFocus"></span></small><small>عرض إحصائياتي وشاراتي</small></span>${icon("arrow-left")}</button>`
    : "";
  if (visible) {
    const target = slot.querySelector(".recapFocus");
    if (focus) target.replaceWith(focus);
    else recapFocus(target);
  }
}
let checkingDay = false;
async function remindMember() {
  const eligible = () =>
    canCheckIn() &&
    !modal.open &&
    !document.hidden &&
    !$("#timer.running") &&
    !document.activeElement?.matches("input, textarea, [contenteditable]") &&
    localStorage.getItem(checkinKey() + "-prompt") !== localDay() &&
    localStorage.getItem(checkinKey() + "-sent") !== localDay();
  if (checkingDay || !eligible()) return;
  const version = epoch,
    day = localDay(),
    start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  checkingDay = true;
  try {
    const sent = await unwrap(
      db.rpc("feedback_sent_today", {
        expected: account,
        day_start: start.toISOString(),
        day_end: end.toISOString(),
      }),
    );
    if (version !== epoch || day !== localDay()) return;
    if (sent === true) {
      localStorage.setItem(checkinKey() + "-sent", day);
      $("#checkinSlot")?.replaceChildren();
    }
    if (sent !== false || !eligible()) return;
    journal();
    localStorage.setItem(checkinKey() + "-prompt", day);
  } catch {
    // Retry on the next minute without interrupting the current screen.
  } finally {
    checkingDay = false;
  }
}
function displayCheckIn() {
  nightDua();
  remindMember();
  eveningRecap();
  const host = $("#checkinSlot");
  if (!host) return;
  const visible =
    canCheckIn() && localStorage.getItem(checkinKey() + "-sent") !== localDay();
  if (visible === !!host.firstElementChild) return;
  host.innerHTML = visible
    ? `<article class="eveningCard"><strong>كيف كان يومك؟</strong><p>ما الذي أسعدك اليوم؟ كيف يمكننا تحسين التطبيق؟</p><div><button class="primary" data-act="journal">شاركنا يومك</button><button class="link" data-act="skipJournal">لاحقًا</button></div></article>`
    : "";
}
function journal() {
  if (!canWriteJournal()) return;
  open(
    "كيف كان يومك؟",
    `<form method="post" action="/" id="journal" data-day="${localDay()}">
 <fieldset><legend>شعورك اليوم</legend><div class="mood">${["متعب", "عادي", "جيد", "رائع"].map((m) => `<label><input type="radio" name="mood" value="${m}">${m}</label>`).join("")}</div></fieldset>
 <label>ماذا بقي في ذاكرتك من اليوم؟<textarea name="dayNote" rows="3" maxlength="700" placeholder="إنجاز صغير أو تحدٍّ واجهته…"></textarea></label>
 <label>كيف يمكننا تحسين التطبيق؟<textarea name="appNote" rows="3" maxlength="700" placeholder="أخبرنا بما أعجبك أو بما تودّ تغييره…"></textarea></label>
 <small>يكفي اختيار شعور أو كتابة ملاحظة.</small>
 <button class="wide primary">إرسال للمشرفين</button></form>`,
  );
  modal.scrollTop = 0;
}
function readerOptions() {
  return {
    state: data,
    open,
    api,
    save: sync,
    escape: esc,
    dialog: modal,
    reading,
    lessons,
  };
}
function mountReminders() {
  const host = $("#reminders");
  if (!host) return;
  host.replaceChildren();
  currentWindow = windows().join();
  reminders(readerOptions());
}
// General supplications inspired by https://www.twinkl.ae/blog/studying-prayers-ar
// The two daily reminders are independent, including when study begins after 23:00.
function showStudyDua() {
  const day = localDay(),
    key = "orema-dua-" + account;
  if (!account || localStorage.getItem(key) === day) return;
  open(
    "دعاء قبل المذاكرة",
    `<div class="studyDua" dir="rtl">
      <strong>﴿رَبِّ زِدْنِي عِلْمًا﴾</strong>
      <small>سورة طه · 114</small>
      <p>اللهمّ بارك لي في وقتي، واشرح صدري للفهم، وارزقني علمًا نافعًا وعملًا صالحًا.</p>
      ${btn("close", "بسم الله، أبدأ المذاكرة", "", "primary wide")}
    </div>`,
  );
  localStorage.setItem(key, day);
}
function nightDua() {
  const day = localDay(),
    key = "orema-night-dua-" + account;
  const current = $("#nightDua");
  if (
    !account ||
    !data ||
    new Date().getHours() !== 23 ||
    (current && current.dataset.day !== day)
  ) {
    current?.remove();
    return;
  }
  if (
    current ||
    document.hidden ||
    modal.open ||
    localStorage.getItem(key) === day
  )
    return;
  const card = document.createElement("aside");
  card.id = "nightDua";
  card.className = "studyDua card";
  card.dataset.day = day;
  card.setAttribute("role", "status");
  card.innerHTML = `<div class="line"><strong>دعاء ختام اليوم</strong>
    <button type="button" class="round" aria-label="إغلاق دعاء ختام اليوم">${icon("x")}</button></div>
    <p>اللهمّ لك الحمد على ما علّمتني، ثبّت في قلبي ما تعلّمتُ اليوم، وذكّرني به حين أحتاج إليه، وانفعني به.</p>`;
  card.querySelector("button").onclick = () => card.remove();
  document.body.append(card);
  localStorage.setItem(key, day);
  setTimeout(() => card.remove(), 30000);
}
modal.addEventListener("close", nightDua);
function refreshDay() {
  if (!document.hidden && !(modal.open && $("#feedbackNotifications")))
    loadFeedbackNotifications();
  if (!document.hidden) showArabicDay($("#arabicDaySlot"));
  if (!document.hidden && data && quoteDay !== scoreDay(new Date(), 0)) {
    hadith = null;
    quote();
    fetchQuote();
  }
  if (!document.hidden && !busy && rollover()) {
    sync();
    return;
  }
  if (!document.hidden) displayCheckIn();
  if (
    !document.hidden &&
    data &&
    !busy &&
    page === "tasks" &&
    windows().join() !== currentWindow
  )
    mountReminders();

  if (
    !document.hidden &&
    data &&
    !busy &&
    Date.now() >= nextRefresh &&
    localDay() !== data.localDay
  ) {
    nextRefresh = Date.now() + 15000;
    sync();
  }
}
// Clock-dependent UI only changes at minute boundaries. Keep the inexpensive
// tick for devices returning from sleep and for changes to the system clock.
let lastMinute;
setInterval(() => {
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== lastMinute && !document.hidden && !busy) {
    lastMinute = minute;
    refreshDay();
  }
}, 1000);
document.addEventListener("visibilitychange", refreshDay);
window.addEventListener("pageshow", refreshDay);
window.addEventListener("focus", refreshDay);
window.addEventListener("online", () => {
  if (
    account &&
    !data &&
    mode !== "change" &&
    main.querySelector('[data-act="refresh"]')
  )
    sync();
  else refreshDay();
});
