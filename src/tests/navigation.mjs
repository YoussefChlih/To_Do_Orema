import { scoreDay } from "../score-day.js";
import { readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: process.env.TEST_DIST
    ? [
        "--disable-background-networking",
        "--host-resolver-rules=MAP * ~NOTFOUND",
      ]
    : [],
});
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 760 },
    hasTouch: true,
  });
  p.setDefaultTimeout(10000);
  if (process.env.TEST_DIST) {
    const policy = JSON.parse(readFileSync("vercel.json", "utf8"))
      .headers.find((rule) => rule.source === "/(.*)")
      .headers.find((h) => h.key === "Content-Security-Policy").value;
    assert.match(policy, /form-action 'none'(?:;|$)/);
    // The CI build uses a fictitious Supabase origin. All API calls are mocked.
    const headers = {
      "Content-Security-Policy": policy.replace(
        /https:\/\/[a-z0-9]+\.supabase\.co/,
        "$& https://orema.invalid",
      ),
    };
    const files = new Map(
      readdirSync("dist", { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => {
          const file = f.parentPath.replaceAll("\\", "/") + "/" + f.name;
          return [file.slice(4), file];
        }),
    );
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.href === "http://127.0.0.1:4184/_vercel/speed-insights/script.js") {
        return r.fulfill({
          contentType: "application/javascript",
          body: "window.insightsLoaded = true;",
        });
      }
      const file = files.get(
        ["/", "/admin"].includes(u.pathname) ? "/index.html" : u.pathname,
      );
      return u.origin === "http://127.0.0.1:4184" && file
        ? r.fulfill({ path: file, ...(u.pathname === "/" ? { headers } : {}) })
        : r.abort();
    });
  }

  // Keep the real wall clock from triggering the night card over unrelated flows.
  await p.addInitScript(() => {
    if (new Date().getHours() === 23) {
      const now = new Date();
      localStorage.setItem(
        "orema-night-dua-test",
        [
          now.getFullYear(),
          String(now.getMonth() + 1).padStart(2, "0"),
          String(now.getDate()).padStart(2, "0"),
        ].join("-"),
      );
    }
  });
  const personalItems = [];
  let dashboardRequests = 0;
  let deletedThread = false;
  let legacy = false,
    alreadySent = true;
  let notificationRead = false;
  const comments = [];
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const profile = {
    id: "test",
    email: "user@example.org",
    user_metadata: { name: "سلمى", gender: "female" },
  };
  const state = {
    role: "member",
    day: scoreDay(),
    board: [
      {
        mine: false,
        place: 1,
        alias: 2,
        points: 10,
        name: "أحمد",
        email: "someone@example.org",
      },
    ],
    tasks: [
      "صلاة الفجر جماعة",
      "الورد اليومي",
      "أذكار الصباح",
      "المطالعة",
      "المراجعة الدراسية",
      "الصلوات الخمس في وقتها",
      "أذكار المساء",
      "الشفع والوتر",
      "قيام الليل",
    ].map((title, i) => ({ title, id: i + 1, reading: i === 1, done: false })),
  };
  await p.route("**/auth/v1/**", (r) =>
    r.fulfill({
      json: r.request().url().includes("settings")
        ? { external: { google: false } }
        : {
            user: profile,
            access_token: "mock",
            refresh_token: "mock",
            token_type: "bearer",
            expires_in: 3600,
          },
    }),
  );
  const replies = [],
    messages = [];
  let largeRoom = false;
  await p.route("**/rest/v1/**", (r) => {
    if (r.request().url().endsWith("/study")) {
      const { action } = r.request().postDataJSON();
      return r.fulfill({
        json:
          action === "room"
            ? [
                "أنا",
                "ياسر",
                "مريم",
                "خالد",
                "أمينة",
                "عمر",
                "إيمان",
                "أنس",
                "آية",
              ]
                .concat(
                  largeRoom
                    ? Array.from({ length: 37 }, (_, i) => "طالب " + (10 + i))
                    : [],
                )
                .map((name, i) => ({
                  name,
                  mine: i === 0,
                  avatar: i % 2 ? "male" : "female",
                  focusing: i % 3 !== 0,
                }))
            : action === "stats"
              ? {
                  day: "2026-12-16",
                  total: 215,
                  longest: 60,
                  sessions: 7,
                  days: {
                    "2026-12-14": 50,
                    "2026-12-15": 15,
                    "2026-12-16": 90,
                  },
                }
              : true,
      });
    }
    if (r.request().url().endsWith("/active_time"))
      return r.fulfill({
        json: [
          {
            name: "مريم",
            gender: "female",
            email: "test@example.org",
            role: "member",
            today: 95,
            total: 5400,
            days: 3,
          },
        ],
      });
    if (r.request().url().endsWith("/ranking_history"))
      return r.fulfill({
        json: [
          { name: "سلمى", place: 1, points: 40, email: "history@test.invalid" },
        ],
      });
    if (r.request().url().endsWith("/feedback_comment")) {
      const { target, message } = r.request().postDataJSON();
      assert.equal(target, 1);
      comments.push({
        author: "member",
        body: message,
        sent: new Date().toISOString(),
      });
      return r.fulfill({ json: true });
    }
    if (r.request().url().endsWith("/my_task_stats"))
      return r.fulfill({
        json: {
          total: 130,
          best: 70,
          days: 2,
          week: legacy
            ? undefined
            : [0, 0, 0, 0, 0, 60, 70].map((points, i) => ({
                date: "2026-12-" + (10 + i),
                points,
              })),
        },
      });
    if (r.request().url().endsWith("/personal_tasks")) {
      const args = r.request().postDataJSON();
      if (args.operation === "add")
        personalItems.push({
          id: "demo",
          title: args.task_title,
          completed_at: null,
        });
      if (args.operation === "edit") personalItems[0].title = args.task_title;
      if (args.operation === "check")
        personalItems[0].completed_at = args.done
          ? "2026-12-17T10:00:00Z"
          : null;
      if (args.operation === "delete") personalItems.pop();
      const completed = personalItems.filter((t) => t.completed_at).length;
      return r.fulfill({
        json: {
          items: personalItems,
          pending: personalItems.length - completed,
          completed,
          week: completed,
          today: completed,
        },
      });
    }
    if (r.request().url().endsWith("/staff_task_statistics")) {
      assert.equal(state.role, "admin");
      const args = r.request().postDataJSON();
      return r.fulfill({
        json: args.subject
          ? {
              activity: [{ day: "2026-12-17", count: 3 }],
              items: [
                {
                  title: "Review chapter",
                  created_at: "2026-12-17T12:00Z",
                  completed_at: "2026-12-17T13:00Z",
                },
              ],
            }
          : [
              {
                id: "sample",
                name: "Sample member",
                role: "member",
                created: 4,
                cohort_done: 3,
                completed: 3,
                active_days: 1,
                streak: 1,
              },
            ],
      });
    }
    if (r.request().url().endsWith("/admin_dashboard")) {
      dashboardRequests++;
      assert.equal(state.role, "superadmin");
      return r.fulfill({
        json: {
          users: 27,
          active: 18,
          pending: 4,
          days: [{ date: "2026-12-17", active: 18, minutes: 60 }],
        },
      });
    }
    if (r.request().url().endsWith("/feedback_notifications")) {
      const args = r.request().postDataJSON();
      if (args.mark_read !== null) notificationRead = true;
      return r.fulfill({
        json: {
          unread: notificationRead ? 0 : 1,
          items: args.include_items
            ? [
                {
                  id: 1,
                  kind: "reply",
                  created_at: "2026-12-18T12:00:00Z",
                  read_at: notificationRead ? "2026-12-18T12:01:00Z" : null,
                },
              ]
            : [],
        },
      });
    }
    if (r.request().url().endsWith("/feedback_sent_today")) {
      assert.equal(r.request().postDataJSON().expected, profile.id);
      return r.fulfill({ json: alreadySent });
    }
    const personalView = r.request().url().endsWith("/my_feedback");
    if (personalView || r.request().url().endsWith("/feedback_thread")) {
      if (deletedThread && !personalView) return r.fulfill({ json: [] });
      const args = r.request().postDataJSON();
      if (personalView) {
        assert.equal(args.expected, profile.id);
        args.mine = true;
      }
      if (args.reply) {
        assert.equal(args.mine, false);
        assert.equal(args.target, 1);
        replies.push({ body: args.reply, sent: new Date().toISOString() });
      }
      return r.fulfill({
        json: [
          {
            id: 1,
            own: args.mine,
            sender: profile.id,
            name: "سلمى",
            sent: new Date().toISOString(),
            body: "اقتراح",
            email: "test@example.org",
            replies: args.mine
              ? [
                  { body: "شكرا لك", sent: new Date().toISOString() },
                  ...comments,
                ]
              : replies,
            answered_at: new Date().toISOString(),
            done: true,
          },
          ...(args.mine
            ? [{ id: 2, own: true, sender: "another", body: "foreign-comment" }]
            : []),
        ],
      });
    }
    if (r.request().url().endsWith("/delete_feedback")) {
      assert.equal(state.role, "superadmin");
      assert.equal(r.request().postDataJSON().target, "1");
      deletedThread = true;
      return r.fulfill({ json: true });
    }
    if (r.request().url().endsWith("/feedback_box")) {
      const body = r.request().postDataJSON();
      if (body.message) messages.push(body.message);
      return r.fulfill({
        json: body.message
          ? true
          : [
              {
                id: 1,
                name: "سلمى",
                sent: new Date().toISOString(),
                done: !!body.resolve_id,
                body: "اقتراح",
              },
            ],
      });
    }
    const { op, args, local_day } = r.request().postDataJSON();
    state.localDay = local_day;
    state.eighth_index = 1;
    if (op === "check") Object.assign(state.tasks[args.id - 1], args);
    r.fulfill({ json: state });
  });
  const lesson = (ref) => ({
    ref,
    meaning: "نص تجريبي " + ref,
    benefits: ["فائدة من الآيات"],
    reflections: ["ماذا أتعلم؟"],
    action: "خطوة عملية",
  });
  await p.route("**/api/daily", (r) =>
    r.fulfill({
      json:
        r.request().method() === "POST"
          ? lesson(r.request().postDataJSON().passage)
          : { number: 1, text: "نص تجريبي" },
    }),
  );
  const leaks = [];
  p.on("request", (r) => {
    if (
      new URL(r.url()).searchParams.has("password") &&
      !r.isNavigationRequest()
    )
      leaks.push(r.method());
  });
  await p.goto(
    "http://127.0.0.1:4184/?email=example%40example.invalid&password=dummy-only&keep=ok",
  );
  await p.waitForSelector("#authEmail");
  if (process.env.TEST_DIST) {
    await p.waitForFunction(() => window.insightsLoaded);
    const metric = await p.evaluate(() => {
      const filter = window.siq.find(([key]) => key === "beforeSend")[1];
      return filter({
        type: "vital",
        url: location.origin + "/?code=test#token",
        route: "/?code=test",
      });
    });
    assert.deepEqual(metric, {
      type: "vital",
      url: "http://127.0.0.1:4184/",
      route: "/",
    });
  }
  assert.equal(new URL(p.url()).search, "?keep=ok");
  assert.equal(await p.locator("#auth").getAttribute("method"), "post");
  await p.fill("#authEmail", "example@example.invalid");
  await p.fill("#authPassword", "dummy-only");
  assert.deepEqual(
    await p
      .locator("#auth")
      .evaluate((f) => Array.from(new FormData(f).keys())),
    [],
  );
  assert.equal(
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          document.addEventListener(
            "securitypolicyviolation",
            (e) => resolve(e.violatedDirective),
            { once: true },
          );
          HTMLFormElement.prototype.submit.call(
            document.querySelector("#auth"),
          );
        }),
    ),
    "form-action",
  );
  assert.equal(new URL(p.url()).search, "?keep=ok");
  assert.deepEqual(leaks, []);
  await p.goto("http://127.0.0.1:4184/");
  const click = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .click();
  const shot = async (name) => {
    if (process.env.VISUAL) await p.screenshot({ path: "../" + name + ".png" });
  };
  await p.waitForSelector("#auth");
  if (process.env.PROFILE_VISUAL) {
    await p.screenshot({ path: "../authLogin.png" });
    await p.setViewportSize({ width: 1280, height: 820 });
    await p.screenshot({ path: "../authWide.png" });
    await p.setViewportSize({ width: 360, height: 760 });
  }
  await click("reveal");
  assert.equal(await p.locator("#authPassword").getAttribute("type"), "text");
  await click("reveal");
  assert.equal(
    await p.locator("#authPassword").getAttribute("type"),
    "password",
  );
  await click("signup");
  await p.fill("[name=name]", "تجربة");
  assert.equal(await p.locator("[name=gender]:checked").count(), 0);
  await p.check("[value=male]");
  assert.equal(await p.locator("html").getAttribute("data-style"), "classic");
  await p.check("[value=female]");
  assert.equal(await p.inputValue("[name=name]"), "تجربة");
  const signup = p.waitForRequest((r) => r.url().includes("/auth/v1/signup"));
  await p.fill("#authEmail", "user@example.org");
  await p.fill("#authPassword", "password");
  if (process.env.PROFILE_VISUAL)
    await p.screenshot({ path: "../authSignup.png" });
  await shot("login");
  await p.click("button.primary");
  assert.equal((await signup).postDataJSON().data.gender, "female");
  await p.waitForSelector(".task");
  await p.waitForSelector(".notificationCount");
  await p.click("[data-act=feedbackNotifications]");
  await p.click("[data-act=readNotification-1]");
  await p.waitForSelector(".notificationCount", { state: "detached" });
  await p.click("dialog [data-act=close]");
  await p.reload();
  await p.waitForSelector(".task");
  assert.equal(await p.locator("[name=gender]").count(), 0);
  await p.setViewportSize({ width: 375, height: 812 });
  assert.equal(await p.locator(".task .petalIcon").count(), 9);
  assert.equal(await p.locator("nav .petalIcon").count(), 4);
  const untouched = await p.locator("[data-act=task-3]").elementHandle();
  await shot("girlsHome");
  // Keep a background request pending while the user checks a task.
  const started = Promise.withResolvers(),
    release = Promise.withResolvers();
  await p.route(
    "**/rest/v1/rpc/daily_local",
    async (r) => {
      started.resolve();
      await release.promise;
      await r.abort();
    },
    { times: 1 },
  );
  const refreshStarted = p.waitForRequest((r) =>
    r.url().endsWith("/daily_local"),
  );
  await click("tasks");
  await refreshStarted;
  await started.promise;
  const saveGate = Promise.withResolvers();
  await p.route(
    "**/rest/v1/rpc/daily_local",
    async (r) => {
      await saveGate.promise;
      await r.fallback();
    },
    { times: 1 },
  );
  await click("task-1");
  await p.waitForSelector('.done button[aria-busy="true"]');
  assert.equal(state.tasks[0].done, false);
  saveGate.resolve();
  release.resolve();
  await p.waitForSelector("main:not([aria-busy])");
  assert(await untouched.evaluate((node) => node.isConnected));
  assert.equal(
    await p
      .locator(".dashboard h1")
      .innerText()
      .then((s) => s.startsWith("10")),
    true,
  );
  assert.equal(await p.locator("[data-act=admin]").count(), 0);
  await shot("daily");
  await click("task-2");
  assert.equal(
    await p.locator("#modalTitle").innerText(),
    "هل قرأت وردك القرآني اليوم؟",
  );
  await p.locator(".taskPrompt button").first().click();
  await p.setViewportSize({ width: 360, height: 400 });
  await p.fill("#passage", "محم");
  await click("chapter-47");
  await p.keyboard.type("9-39");
  await p.click("dialog .primary");
  await p.waitForSelector("dialog .error:not(:empty)");
  await p.fill("#passage", "سورة محمد 09-21");
  await p.click("dialog .primary");
  await p.waitForSelector("#answer");
  await p.waitForSelector('#answer:has-text("نص تجريبي")');
  assert.equal(await p.locator("#answer h4").count(), 4);
  assert.equal(await p.locator("#modalTitle").innerText(), "فوائد وتدبّرات");
  assert.equal(state.tasks[1].ref, "47:9-21");
  await click("close");
  await p.setViewportSize({ width: 320, height: 660 });
  assert.equal(await p.locator("html").getAttribute("data-style"), "flower");
  assert(!/[٠-٩]/.test(await p.locator("main").innerText()));
  await click("profile");
  const panel = (name) => p.click("[data-panel=" + name + "]");
  await p.click(".history summary");
  await p.waitForSelector("#myScores:has-text('65')");
  await p.waitForSelector("#xp:has-text('130 / 150 XP')");
  assert.equal(await p.locator(".medals .won").count(), 2);
  assert(
    !/\p{Extended_Pictographic}/u.test(await p.locator("dialog").innerText()),
  );
  await p.locator(".remaining summary").click();
  assert.equal(await p.locator(".remaining li").count(), 7);
  await p.locator(".remaining summary").click();
  await p.click(".history summary");
  await p.locator("dialog").evaluate((e) => (e.scrollTop = 0));
  await p.waitForFunction(() =>
    document
      .querySelector(".dailyRing canvas")
      ?.getContext("2d")
      .getImageData(0, 0, 70, 70)
      .data.some(Boolean),
  );
  if (process.env.PROFILE_VISUAL)
    await p.locator("dialog").screenshot({ path: "../dailyProfile.png" });
  if (process.env.PROFILE_VISUAL) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator("dialog").evaluate((e) => (e.scrollTop = 0));
    await p.locator("dialog").screenshot({ path: "../girlProfile.png" });
    await p.setViewportSize({ width: 320, height: 660 });
  }
  await p.click(".weekBars button:last-child");
  await p.waitForSelector("#week small:has-text('70')");
  await p.click(".medals button");
  await p.waitForSelector("#awardRules .selected");
  const femaleMedal = await p
    .locator(".pin")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundPositionY);
  await panel("focus");
  await p.waitForSelector("#periodReport canvas[data-samples='7']");
  await p.locator("[data-period='30']").click();
  await p.waitForSelector("#periodReport canvas[data-samples='30']");
  assert(
    await p
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await p.locator("[data-period='7']").click();
  if (process.env.PROFILE_VISUAL) {
    await p.locator("dialog").evaluate((el) => (el.scrollTop = 0));
    await p.locator("dialog").screenshot({ path: "../profileNew.png" });
    await p
      .locator("#periodReport")
      .screenshot({ path: "../profileFocus.png" });
  }
  assert.equal(await p.locator("[name=gender]").count(), 0);
  await panel("account");
  assert((await p.locator("dialog").innerText()).includes(profile.email));
  await click("mine");
  await p.waitForSelector('.answer:has-text("شكرا لك")');
  assert.equal(await p.getByText("foreign-comment").count(), 0);
  await click("comment-1");
  await p.fill(".comment textarea", "متابعة");
  await p.click(".comment button");
  await p.waitForSelector('.answer:has-text("متابعة")');
  assert.equal(await p.locator(".reply").count(), 0);
  await click("close");
  await click("profile");
  await panel("account");
  await click("feedback");
  await p.fill("textarea", "اقتراح");
  await p.click("#feedback .primary");
  await p.waitForSelector('#box:has-text("تم حفظ ملاحظتك")');
  assert.equal(await p.locator(".response").count(), 0);
  await click("close");
  await click("focus");
  assert.match(await p.innerText("dialog[open] .studyDua"), /114/);
  await p.click(".studyDua .primary");
  await click("tasks");
  await click("focus");
  assert.equal(await p.locator("dialog[open] .studyDua").count(), 0);
  await p.setViewportSize({ width: 375, height: 812 });
  if (process.env.VISUAL)
    await p.waitForSelector("#toast", { state: "hidden" });
  await p.waitForSelector(".roster");
  assert.equal(await p.locator(".roster bdi").first().innerText(), "أنت");
  assert.equal(await p.locator(".studying").count(), 4);
  assert.equal(await p.locator("[data-seat]").count(), 6);
  assert.equal(await p.locator("[data-seat=female]").count(), 3);
  assert.equal(await p.locator("[data-seat=male]").count(), 3);
  await p.click(".jumpRoom");
  if (process.env.VISUAL)
    await p.locator("#classroom").screenshot({ path: "../compact.png" });
  await p.click('[data-step="6"]');
  assert.equal(await p.locator("[data-seat]").count(), 3);
  await click("profile");
  assert.equal(await p.locator("[data-act=logoutAll]").count(), 0);
  await panel("focus");
  await p.waitForSelector("#studyStats canvas[data-samples]");
  assert.equal(await p.locator(".focusMetrics>div").count(), 6);
  assert(
    (await p.locator("#studyStats canvas[data-samples]").boundingBox()).height >
      85,
  );
  if (process.env.VISUAL)
    await p.locator("#studyStats").screenshot({ path: "../statistics.png" });
  await click("close");
  await p.evaluate(() => window.scrollTo(0, 0));
  if (process.env.PROFILE_VISUAL)
    await p.screenshot({ path: "../newTimer.png" });
  await shot("pomoPink");
  await p.evaluate(() => (document.documentElement.dataset.style = "classic"));
  await p.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished)),
  );
  await shot("pomoGreen");
  await p.evaluate(() => (document.documentElement.dataset.style = "flower"));
  await p.setViewportSize({ width: 320, height: 660 });
  assert.equal(await p.locator("time").innerText(), "25:00");
  await p.click("[data-clock=play]");
  await p.waitForFunction(
    () => document.querySelector("time").textContent !== "25:00",
  );
  const ping = p.waitForRequest(
    (r) =>
      r.url().endsWith("/study") &&
      r.postDataJSON().action === "ping" &&
      r.postDataJSON().remaining > 0,
  );
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await ping;
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await p.locator("#timer.running").count(), 1);
  await p.click("[data-clock=play]");
  await p.click('[data-mode="2"]');
  assert.equal(await p.locator("time").innerText(), "15:00");
  await click("theme");
  await shot("flower");
  for (const width of [320, 375, 768, 1024, 1400]) {
    await p.setViewportSize({ width, height: 800 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await shot("wide");
  await click("board");
  await p.waitForSelector(".panel");
  assert((await p.locator(".rank").innerText()).includes("أحمد"));
  assert(!(await p.locator(".rank").innerText()).includes("@"));
  assert.equal(await p.locator("#rankDay").count(), 0);
  state.role = "admin";
  state.people = [];
  await click("tasks");
  await p.waitForSelector("[data-act=admin]");
  await click("board");
  await p.waitForSelector(".rank:has-text('أحمد')");
  assert(!(await p.locator(".rank").innerText()).includes("@"));
  await p.waitForSelector("main:not([aria-busy])");
  await click("previous");
  await p.waitForSelector(".rank:has-text('سلمى')");
  assert(!(await p.locator(".rank").innerText()).includes("@"));
  await click("today");
  await p.waitForSelector(".rank:has-text('أحمد')");
  await p.waitForSelector("main:not([aria-busy])");
  await click("admin");
  await click("staffTasks");
  await p.waitForSelector('.staffStatsTable td:has-text("75%")');
  await p.click("[data-sort=completed]");
  await p.click("[data-user=sample]");
  await p.waitForSelector('.staffStatsDetail li:has-text("Review chapter")');
  assert.equal(await p.locator(".staffHeatmap span").count(), 30);
  await p.selectOption(".staffStats select", "7");
  await p.waitForFunction(
    () => document.querySelectorAll(".staffHeatmap span").length === 7,
  );
  await click("close");
  await click("inbox");
  await p.waitForSelector("[data-thread]");
  assert.equal(await p.locator("[data-act=removeFeedback-1]").count(), 0);
  await click("respond-1");
  await p.fill(".reply textarea", "رد المشرف");
  await p.click(".reply .primary");
  await p.waitForSelector('.answer:has-text("رد المشرف")');
  await click("close");
  await click("inbox");
  await p.waitForSelector('.answer:has-text("رد المشرف")');
  assert(!(await p.locator("#box").innerText()).includes("@"));
  await click("close");
  state.role = "superadmin";
  state.people = [];
  await click("tasks");
  await p.waitForSelector("main:not([aria-busy])");
  await click("board");
  await p.waitForSelector(".rank:has-text('someone@example.org')");
  await p.waitForSelector("main:not([aria-busy])");
  await click("previous");
  await p.waitForSelector(".rank:has-text('history@test.invalid')");
  await click("admin");
  await click("activity");
  await p.waitForSelector("#activityList:has-text('مريم')");
  assert.equal(await p.locator(".engagement progress").count(), 3);
  assert.equal(
    await p.locator(".engagement progress").nth(0).getAttribute("value"),
    "1",
  );
  await p.setViewportSize({ width: 320, height: 690 });
  assert(
    await p
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await shot("activityOverview");
  await p.fill("#activity input", "unknown");
  await p.waitForSelector('#activityList:has-text("لا توجد نتائج")');
  await click("close");
  await click("inbox");
  await p.waitForSelector("#box:has-text('test@example.org')");
  await click("respond-1");
  await p.fill(".reply textarea", "شكرا لك");
  await p.click(".reply .primary");
  await p.waitForSelector('.answer:has-text("شكرا لك")');
  await p.waitForSelector('#box:has-text("تمت المعالجة")');
  p.once("dialog", (d) => d.dismiss());
  await click("removeFeedback-1");
  assert.equal(await p.locator("[data-thread]").count(), 1);
  p.once("dialog", (d) => d.accept());
  const removed = p.waitForResponse((r) =>
    r.url().endsWith("/delete_feedback"),
  );
  await click("removeFeedback-1");
  await removed;
  await p.waitForSelector('#box:has-text("لا توجد ملاحظات هنا")');
  await click("close");
  assert.equal(replies.length, 2);
  await click("add");
  await p.waitForSelector("#manage");
  await click("close");
  // Let Supabase manage its own storage, including auxiliary auth keys.
  await click("profile");
  await panel("account");
  await click("out");
  await p.waitForSelector("#authEmail");
  profile.user_metadata.gender = "male";
  state.role = "member";
  await p.setViewportSize({ width: 390, height: 844 });
  await p.fill("#authEmail", profile.email);
  await p.fill("#authPassword", "password");
  await p.click("#auth button.primary");
  await p.waitForSelector(".task");
  await p.reload();
  await p.waitForSelector(".task");
  assert.equal(await p.locator("html").getAttribute("data-style"), "classic");
  await click("tasks");
  if ((await p.locator("html").getAttribute("data-theme")) === "dark")
    await click("theme");
  await p.waitForSelector("main:not([aria-busy])");
  assert.equal(await p.locator(".task .classicIcon").count(), 9);
  await p.evaluate(() => document.fonts.ready);
  await shot("mensTasks");
  largeRoom = true;
  await click("focus");
  await p.waitForSelector(".roster");
  await p.click(".jumpRoom");
  if (process.env.VISUAL)
    await p.locator(".roomFrame").screenshot({ path: "../roomGreen.png" });
  assert.equal(await p.locator(".roster>div").count(), 6);
  await p.click('[data-step="6"]');
  assert.equal(await p.locator(".roster>div").count(), 6);
  await p.click('[data-step="-6"]');
  await click("tasks");
  await p.waitForSelector("main:not([aria-busy])");
  const at = async (h, minute = 15) => {
    const date = new Date();
    date.setHours(h, minute, 0, 0);
    state.day = scoreDay(date);
    await p.clock.setFixedTime(date);
  };
  await at(7);
  const morning = p.locator("[data-reminder=morning]");
  await p.waitForSelector("[data-reminder=morning]");
  assert.equal(
    await morning.locator("strong").innerText(),
    "هل قرأت أذكار الصباح اليوم؟",
  );
  assert.equal(await p.locator("[data-reminder=evening]").count(), 0);
  await morning.getByText("لا", { exact: true }).click();
  await p.waitForSelector(".reader article");
  assert.equal(await p.locator(".reader article").count(), 23);
  await p.locator("[data-count]").first().click();
  assert(await p.locator(".reader input").first().isChecked());
  await shot("morningReader");
  await p
    .locator(".reader article input:not(:checked)")
    .evaluateAll((boxes) => boxes.forEach((b) => b.click()));
  await p.waitForSelector("dialog", { state: "hidden" });
  assert(state.tasks[2].done);
  await p.reload();
  await p.waitForSelector(".task");
  assert.equal(await morning.count(), 0);
  await click("task-2");
  await p.waitForSelector("[data-act=task-2][aria-checked=false]");
  await at(18, 59);
  await p.waitForSelector("[data-reminder=evening]");
  assert.equal(
    await p.locator("[data-reminder=evening] strong").innerText(),
    "هل قرأت أذكار المساء اليوم؟",
  );
  assert.equal(await p.locator(".recap").count(), 0);
  await at(19, 0);
  await p.waitForSelector(".recapFocus:has-text('90 د')");
  if (process.env.PROFILE_VISUAL) await p.screenshot({ path: "../recap.png" });
  await p.click(".recap");
  await p.waitForSelector("#rewards .pin");
  if (process.env.PROFILE_VISUAL)
    await p.locator("dialog").screenshot({ path: "../boyProfile.png" });
  assert.notEqual(
    await p
      .locator(".pin")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundPositionY),
    femaleMedal,
  );
  await click("resumeTasks");
  await p.waitForSelector("dialog", { state: "hidden" });
  assert(await p.locator(".task[aria-checked=false]:focus").count());
  legacy = true;
  await click("profile");
  await p.waitForSelector('#week small:has-text("دقائق التركيز")');
  await p.click(".profileNav [data-act=tasks]");
  await p.waitForSelector("dialog", { state: "hidden" });
  legacy = false;
  await at(18, 59);
  await p.evaluate(() => {
    localStorage.removeItem("orema-checkin-test-sent");
    window.dispatchEvent(new Event("focus"));
  });
  assert.equal(await p.locator("#journal").count(), 0);
  alreadySent = false;
  await at(19, 0);
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.waitForSelector("#journal");
  await click("close");
  await at(22);
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(await p.locator("dialog[open] #journal").count(), 0);
  await click("profile");
  await p.waitForSelector(".eveningCard");
  await click("journal");
  await p.locator(".mood label").last().click();
  if (process.env.PROFILE_VISUAL)
    await p.locator("dialog").screenshot({ path: "../journal.png" });
  await p.fill("[name=dayNote]", "يوم مثمر");
  await p.fill("[name=appNote]", "اقتراح للقاعة");
  await shot("checkin");
  await p.click("#journal button");
  await p.waitForSelector('#box:has-text("تم حفظ ملاحظتك")');
  assert(
    messages.at(-1).includes("رائع") &&
      messages.at(-1).includes("يوم مثمر") &&
      messages.at(-1).includes("اقتراح للقاعة"),
  );
  await click("close");
  assert.equal(await p.locator(".eveningCard").count(), 0);
  await p.reload();
  await p.waitForSelector(".task");
  assert.equal(await p.locator(".eveningCard").count(), 0);
  await p.evaluate(() => {
    localStorage.removeItem("orema-checkin-test");
    localStorage.removeItem("orema-checkin-test-sent");
  });
  for (const role of ["admin", "superadmin"]) {
    state.role = role;
    await p.reload();
    await p.waitForSelector("[data-act=admin]");
    assert.equal(await p.locator(".eveningCard").count(), 0);
    await click("profile");
    await panel("focus");
    await p.click("#studyStats > details summary");
    await p.waitForSelector(".focusMetrics");
    await click("close");
  }
  state.role = "member";
  await p.reload();
  await click("profile");
  await p.waitForSelector(".eveningCard");
  await click("skipJournal");
  await p.reload();
  await p.waitForSelector(".task");
  assert.equal(await p.locator(".eveningCard").count(), 0);
  await at(22, 59);
  await p.evaluate(() => {
    localStorage.removeItem("orema-night-dua-test");
    window.dispatchEvent(new Event("focus"));
  });
  assert.equal(await p.locator("#nightDua").count(), 0);
  await at(23, 0);
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.waitForSelector("#nightDua");
  await p.click("#nightDua button");
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(await p.locator("#nightDua").count(), 0);
  await p.waitForSelector("[data-reminder=quran]");
  assert.equal(await p.locator("[data-reminder]").count(), 2);
  await shot("nightCards");
  await p
    .locator("[data-reminder=evening]")
    .getByText("نعم", { exact: true })
    .click();
  await p.waitForSelector("[data-reminder=evening]", { state: "detached" });
  await p.route("**/api/daily?quarter=*", (r) => r.abort());
  const quran = p.locator("[data-reminder=quran]");
  await quran.getByText("نعم", { exact: true }).click();
  await p.waitForSelector("#reading");
  await click("close");
  assert(!state.tasks[1].done);
  const startedReading = Date.now();
  let lessonCalls = 0;
  p.on("request", (req) => {
    if (
      req.method() === "POST" &&
      req.url().endsWith("/api/daily") &&
      req.postDataJSON().passage === "1:1-7"
    )
      lessonCalls++;
  });
  await quran.getByText("لا", { exact: true }).click();
  await p.waitForSelector("[data-finish]");
  console.log(
    "Local Warsh reader, milliseconds from click to text:",
    Date.now() - startedReading,
  );
  assert.equal(await p.locator(".maghribi bdi").count(), 22);
  assert(await p.evaluate(() => document.fonts.check("28px Warsh")));
  assert.equal(
    await p.locator(".ayah").first().textContent(),
    "بِسْمِ ࡴ۬للَّهِ ࡴ۬لرَّحْمَٰنِ ࡴ۬لرَّحِيمِ",
  );
  assert(
    await p.locator("dialog").evaluate((e) => e.scrollWidth <= e.clientWidth),
  );
  if (process.env.PROFILE_VISUAL)
    await p.locator("dialog").screenshot({ path: "../warsh.png" });
  await p.click(".textSize button:last-child");
  assert.equal(
    await p
      .locator(".ayah")
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize),
    "30px",
  );
  await p.click("[data-finish]");
  await p.waitForSelector("#answer .practice");
  assert.equal(await p.locator("#tafsirPassage option").count(), 2);
  assert.equal(await quran.count(), 0);
  await click("close");
  assert.deepEqual(state.tasks[1].refs, ["1:1-7", "2:1-16"]);
  let attempts = 0;
  await p.route("**/api/daily", (r) => {
    if (r.request().method() === "GET") return r.fallback();
    const ref = r.request().postDataJSON().passage;
    if (ref === "2:1-16" && !attempts++)
      return r.fulfill({ status: 502, json: { error: "تعذّر التحميل" } });
    return r.fulfill({ json: lesson(ref) });
  });
  await click("read-2");
  await p.waitForSelector('#answer:has-text("1:1-7")');
  assert.equal(lessonCalls, 1);
  await p.selectOption("#tafsirPassage", "1");
  await p.waitForSelector('#answer:has-text("تعذّر التحميل")');
  await p.click("#tafsirBody button");
  await p.waitForSelector('#answer:has-text("2:1-16")');
  assert.equal(
    await p.locator("#tafsirBody a").getAttribute("href"),
    "https://quran.com/ar/2/1/tafsirs/91",
  );
  await click("close");
  assert.equal(state.tasks[1].ref, "1:1-7");

  assert.equal(await p.locator("[data-reminder]").count(), 0);
  const tomorrow = new Date(state.day + "T12:00:00Z");
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  state.day = tomorrow.toLocaleDateString("sv-SE", {
    timeZone: "Africa/Casablanca",
  });
  state.tasks.forEach((t) =>
    Object.assign(t, { done: false, ref: null, refs: null }),
  );
  state.board = [];
  await p.clock.setFixedTime(tomorrow);
  await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  await p.waitForSelector("[data-act=task-1][aria-checked=false]");
  assert.equal(await p.locator(".task[aria-checked=true]").count(), 0);
  await click("profile");
  await p.click(".history summary");
  await p.waitForSelector('#myScores:has-text("130")');
  await click("close");
  await click("focus");
  await p.waitForSelector("dialog[open] .studyDua");
  await p.click(".studyDua .primary");
  await click("tasks");
  await p.click("#personalChecklist summary");
  await p.waitForSelector("#personalChecklist [type=submit]:enabled");
  await p.fill("#personalTitle", "مراجعة الفصل");
  await p.click("#personalChecklist [type=submit]");
  await p.click("[data-personal=edit]");
  await p.fill("#personalTitle", "مراجعة الفصل الأول");
  await p.click("#personalChecklist [type=submit]");
  await p.waitForSelector('.personalCheck:has-text("مراجعة الفصل الأول")');
  await p.click(".personalCheck");
  await p.waitForSelector("#personalChecklist details summary");
  await click("profile");
  await p.click("[data-panel=personal]");
  await p.waitForSelector('.personalHistory:has-text("مراجعة الفصل الأول")');
  assert.deepEqual(await p.locator(".personalMetrics dd").allTextContents(), [
    "0",
    "1",
    "1",
    "1",
  ]);
  await click("close");
  for (const role of ["member", "admin", "superadmin"]) {
    state.role = role;
    await p.goto("http://127.0.0.1:4184/admin");
    await p.waitForSelector(
      role === "superadmin" ? ".ownerTrend canvas[data-samples]" : ".task",
    );
    assert.equal(
      new URL(p.url()).pathname,
      role === "superadmin" ? "/admin" : "/",
    );
    assert.equal(dashboardRequests, role === "superadmin" ? 1 : 0);
  }
  assert.deepEqual(errors, []);
  console.log("Mobile and desktop smoke passed");
} finally {
  await b.close();
}
