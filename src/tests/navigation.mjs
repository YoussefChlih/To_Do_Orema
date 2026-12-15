import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 760 },
    hasTouch: true,
  });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const profile = { id: "test" };
  const state = {
    role: "member",
    day: new Date().toLocaleDateString("sv-SE", {
      timeZone: "Africa/Casablanca",
    }),
    board: [],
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
  await p.route("**/rest/v1/**", (r) => {
    const { op, args } = r.request().postDataJSON();
    if (op === "check") Object.assign(state.tasks[args.id - 1], args);
    r.fulfill({ json: state });
  });
  await p.route("**/api/daily", (r) =>
    r.fulfill({ json: { number: 1, text: "نص تجريبي" } }),
  );
  await p.goto("http://127.0.0.1:4184/");
  const click = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .click();
  const shot = async (name) => {
    if (process.env.VISUAL) await p.screenshot({ path: "../" + name + ".png" });
  };
  await click("signup");
  await p.fill("[name=name]", "تجربة");
  await click("flower");
  assert.equal(await p.inputValue("[name=name]"), "تجربة");
  await click("classic");
  await click("login");
  await p.fill("[name=email]", "user@example.org");
  await p.fill("[name=password]", "password");
  await shot("login");
  await p.click("button.primary");
  await click("task-1");
  await p.waitForSelector(".done");
  assert.equal(await p.locator("[data-act=admin]").count(), 0);
  await shot("daily");
  await click("task-2");
  await p.setViewportSize({ width: 360, height: 400 });
  await p.fill("#passage", "محم");
  await click("chapter-47");
  await p.keyboard.type("9-39");
  await p.click("dialog .primary");
  await p.waitForSelector("dialog .error:not(:empty)");
  await p.fill("#passage", "سورة محمد 09-21");
  await p.click("dialog .primary");
  await p.waitForSelector("#answer");
  assert.equal(state.tasks[1].ref, "47:9-21");
  await click("close");
  await p.setViewportSize({ width: 320, height: 660 });
  await click("settings");
  await click("flower");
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
  state.role = "superadmin";
  state.people = [];
  await click("tasks");
  await click("admin");
  await click("add");
  await p.waitForSelector("#manage");
  assert.deepEqual(errors, []);
  console.log("Mobile and desktop smoke passed");
} finally {
  await b.close();
}
