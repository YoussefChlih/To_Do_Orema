import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (n) => "00000000-0000-4000-8000-00000000000" + n;
const as = (n) =>
  db.exec(
    "reset role;set role authenticated;set request.jwt.claim.sub='" +
      id(n) +
      "'",
  );
let day;
const rpc = async (op = "state", args = {}) =>
  (
    await db.query("select public.daily_app($1,$2) as data", [
      op,
      JSON.stringify({ day, ...args }),
    ])
  ).rows[0].data;
try {
  await db.exec(
    "create role authenticated;create role anon;create schema auth;grant usage on schema auth to authenticated;create table auth.users(id uuid primary key,raw_user_meta_data jsonb,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;",
  );
  await db.exec(readFileSync("supabase/migrations/001_orema.sql", "utf8"));
  const migration = readFileSync("supabase/migrations/002_daily.sql", "utf8");
  const ownerEmail = migration.match(/lower\(email\)='([^']+)'/)[1];
  for (let i = 1; i <= 4; i++)
    await db.query("insert into auth.users values($1,'{}',$2,now())", [
      id(i),
      i === 1 ? ownerEmail : i + "@test.invalid",
    ]);
  await db.exec(migration);
  await db.exec(readFileSync("supabase/migrations/003_ranking.sql", "utf8"));

  const today = "(now() at time zone 'Africa/Casablanca')::date";
  const history = async (offset = 1) =>
    (
      await db.query(
        "select public.ranking_history(" + today + "-$1::int) as scores",
        [offset],
      )
    ).rows[0].scores;
  await db.exec(
    "insert into orema_private.checks(day,person,task) select " +
      today +
      "-1,id,1 from public.profiles",
  );
  await db.exec(readFileSync("supabase/migrations/004_history.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/005_feedback.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/006_replies.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/007_activity.sql", "utf8"));
  await db.query(
    "update auth.users set raw_user_meta_data=jsonb_build_object('gender','female') where id=$1",
    [id(4)],
  );
  const stats = async (seconds = null) =>
    (await db.query("select public.active_time($1)", [seconds])).rows[0]
      .active_time;
  const thread = async (mine, target = null, reply = null) =>
    (
      await db.query("select public.feedback_thread($1,null,$2,$3)", [
        mine,
        target,
        reply,
      ])
    ).rows[0].feedback_thread;
  const box = async (message = null, id = null) =>
    (await db.query("select public.feedback_box($1,$2)", [message, id])).rows[0]
      .feedback_box;
  await db.exec("set role anon");
  await assert.rejects(box());
  await assert.rejects(stats());
  await assert.rejects(history());
  await assert.rejects(rpc());
  await as(1);
  const first = await rpc();
  day = first.day;
  assert.equal(first.tasks.length, 9);
  assert.equal(first.role, "superadmin");
  await rpc("role", { id: id(2), role: "admin" });
  await rpc("check", { id: 1, done: true });
  await rpc("check", { id: 3, done: true });
  await assert.rejects(box("hidden"));
  await as(3);
  assert.deepEqual((await rpc()).board, []);
  await assert.rejects(box());
  await assert.rejects(box("   "));
  assert.equal(await box("test"), true);
  await assert.rejects(box(null, 1));
  await assert.rejects(thread(false));
  await assert.rejects(thread(true, 1, "x"));
  assert.equal((await thread(true))[0].body, "test");

  await assert.rejects(history());
  await assert.rejects(db.exec("select * from orema_private.daily_scores"));
  for (const sql of [
    "select * from orema_private.checks",
    "update user_roles set role='admin'",
    "select * from messages",
    "select * from profiles",
    "insert into messages(body) values('x')",
    "insert into tasks(title) values('x')",
  ])
    await assert.rejects(db.exec(sql), (e) => e.code === "42501");
  await assert.rejects(rpc("create", { title: "x" }));
  await assert.rejects(rpc("check", { id: 1, day: "2001-01-01", done: true }));
  for (const ref of [null, "47:1-39", "115:1-1", "2:5-2"])
    await assert.rejects(rpc("check", { id: 2, ref, done: true }));
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await rpc("check", { id: 2, ref: "47:9-21", done: true })).board[0]
        .points,
      10,
    );
  await as(4);
  assert.deepEqual(await thread(true), []);
  await assert.rejects(stats());
  await assert.rejects(stats(31));
  await assert.rejects(db.exec("select * from orema_private.activity"));
  await stats(20);
  await stats(20);
  const another = await rpc();
  assert.equal(another.people, null);
  assert.ok(another.board[0].name);
  assert.equal(another.board.length, 1);
  await assert.rejects(box());
  assert.equal(another.board[0].email, undefined);
  assert(!JSON.stringify(another).includes("47:9-21"));
  assert.equal((await rpc("check", { id: 1, done: true })).board[1].place, 1);
  await as(2);
  assert.equal((await history()).length, 3);
  assert.equal((await rpc()).board.length, 2);
  assert.equal((await box())[0].body, "test");
  await assert.rejects(thread(false, 1, "  "));
  await assert.rejects(stats());
  assert.equal((await thread(false))[0].email, null);
  await thread(false, 1, "reply");
  await as(3);
  assert.equal((await thread(true))[0].answer, "reply");
  await as(4);
  assert.deepEqual(await thread(true), []);
  await box("other");
  await as(2);
  await box(null, 1);
  assert.deepEqual(await history(2), []);
  await assert.rejects(history(0));
  assert(
    (await history()).every(
      (x) => x.place === 1 && x.points === 10 && x.name && !x.email,
    ),
  );

  assert.equal((await rpc()).people.length, 2);
  for (const r of (await rpc()).board) {
    assert.ok(r.name);
    assert.equal(r.email, undefined);
  }
  await assert.rejects(rpc("role", { id: id(3), role: "admin" }));
  const task = (await rpc("create", { title: "عمل" })).tasks.at(-1);
  await rpc("check", { id: task.id, done: true });
  await rpc("edit", { id: task.id, title: "نشاط" });
  assert.equal((await rpc("remove", { id: task.id })).tasks.length, 9);
  await as(1);

  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/008_feedback_history.sql", "utf8"),
  );
  await as(1);
  assert.deepEqual(
    (await thread(false))[1].replies.map((x) => x.body),
    ["reply"],
  );
  await thread(false, 1, "other");
  await as(2);
  await thread(false, 1, "admin followup");
  await assert.rejects(thread(false, 1, "  "));
  await assert.rejects(thread(false, 1, "x".repeat(1501)));
  await as(3);
  const saved = await thread(true);
  assert.equal(saved.length, 1);
  assert.deepEqual(
    saved[0].replies.map((r) => r.body),
    ["reply", "other", "admin followup"],
  );
  await assert.rejects(thread(false, 1, "no"));
  await assert.rejects(thread(true, 2, "no"));
  await assert.rejects(db.exec("select * from orema_private.feedback"));
  await as(4);
  assert.equal((await thread(true))[0].replies.length, 0);
  await as(1);

  const users = await stats();
  assert.equal(users.length, 3);
  assert.equal(users[0].gender, "female");
  assert.equal(users[0].today, 20);
  assert.equal(users[0].total, 20);
  assert.equal((await thread(false))[0].email, "4@test.invalid");
  await thread(false, 2, "reply2");
  assert.equal((await box())[0].done, true);
  await as(4);
  const mine = await thread(true);
  assert.equal(mine[0].email, null);
  assert.equal(mine[0].answer, "reply2");
  assert(!JSON.stringify(mine).includes(ownerEmail));
  await as(1);
  await rpc("check", { id: 1, done: false });
  await rpc("check", { id: 3, done: false });
  assert.equal((await rpc()).people.length, 3);
  assert.deepEqual((await rpc()).board.map((r) => r.email).sort(), [
    "3@test.invalid",
    "4@test.invalid",
  ]);
  await rpc("remove", { id: 1 });
  assert.equal((await history()).length, 4);
  assert((await history()).every((x) => x.email && x.points === 10));
  await rpc("role", { id: id(2), role: "member" });
  await as(2);
  await assert.rejects(rpc("remove", { id: 1 }));
  await assert.rejects(history());
  await db.exec("reset role");
  assert.equal(
    (
      await db.query(
        "select sum(points) total from orema_private.daily_scores where day=" +
          today,
      )
    ).rows[0].total,
    10,
  );
  await db.exec(readFileSync("supabase/migrations/009_study.sql", "utf8"));
  const study = async (n, action = "room", left = 0) =>
    (
      await db.query(
        "select public.study($1,$1,$2,$3,date_trunc('hour',now()),25) as x",
        [id(n), action, left],
      )
    ).rows[0].x;
  await as(1);
  assert.deepEqual(await study(1), []);
  await as(2);
  await study(2, "ping", 900);
  await study(2, "finish");
  await study(2, "finish");
  assert.equal((await study(2, "stats")).total, 25);
  await as(3);
  await assert.rejects(study(2, "stats"));
  assert.equal((await study(3, "stats")).total, 0);
  const room = await study(3);
  assert.equal(room.length, 2);
  assert(room[1].focusing);
  assert.deepEqual(Object.keys(room[1]).sort(), ["focusing", "mine", "name"]);
  await assert.rejects(db.query("select * from orema_private.study_log"));
  await db.exec("reset role");
  await db.exec(readFileSync("supabase/migrations/010_reminders.sql", "utf8"));
  await as(3);
  const local = async (args = {}, op = "state") =>
    (
      await db.query(
        "select public.daily_local($1,$2,(now() at time zone 'UTC')::date) as x",
        [op, JSON.stringify({ day, ...args })],
      )
    ).rows[0].x;
  const q = (await local()).tasks.find((t) => t.reading);
  const finish = {
    id: q.id,
    done: true,
    ref: "1:1-7",
    refs: ["1:1-7", "2:1-9"],
    eighth_index: 1,
  };
  await local({ id: q.id, done: false }, "check");
  const result = await local(finish, "check");
  assert.equal(result.eighth_index, 2);
  assert.equal(result.readings[q.id].refs.length, 2);
  await assert.rejects(local(finish, "check"), /already_read/);
  assert.equal((await local()).eighth_index, 2);
  await as(4);
  assert.equal((await local()).eighth_index, 1);
  await assert.rejects(db.query("select * from orema_private.readings"));
  await db.exec("reset role");
  await db.query(
    "insert into orema_private.readings select $1,(now() at time zone 'UTC')::date-i,$2,true,null,i from generate_series(1,479)i",
    [id(4), q.id],
  );
  await as(4);
  assert.equal((await local()).eighth_index, 480);
  await local({ id: q.id, done: false }, "check");
  assert.equal(
    (await local({ ...finish, eighth_index: 480 }, "check")).eighth_index,
    1,
  );
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/011_private_comments.sql", "utf8"),
  );
  const comment = (target, body) =>
    db.query("select public.feedback_comment($1,$2)", [target, body]);
  const totals = async () =>
    (await db.query("select public.my_task_stats() as stats")).rows[0].stats;
  await db.exec("set role anon");
  await assert.rejects(comment(1, "forbidden"));
  await assert.rejects(totals());
  await as(3);
  await assert.rejects(comment(2, "forbidden"));
  await assert.rejects(comment(1, "    "));
  await comment(1, "my follow-up");
  assert.equal((await thread(true))[0].replies.at(-1).author, "member");
  await as(4);
  assert.equal(
    JSON.stringify(await thread(true)).includes("my follow-up"),
    false,
  );
  await assert.rejects(comment(1, "forbidden"));
  await as(1);
  await thread(false, 1, "new answer");
  await as(3);
  assert.deepEqual(
    (await thread(true))[0].replies.slice(-2).map((r) => r.body),
    ["my follow-up", "new answer"],
  );
  const prior = await totals();
  await db.exec("reset role");
  await db.query(
    "insert into orema_private.daily_scores values((" + today + ")-10,$1,70)",
    [id(3)],
  );
  await db.query(
    "insert into orema_private.checks values((" + today + ")-10,$1,8,null)",
    [id(3)],
  );
  await as(3);
  assert.equal((await totals()).total, prior.total + 70);
  assert.equal((await rpc()).tasks.find((t) => t.id === 8).done, false);
  await assert.rejects(
    local({ day: "2001-01-01", id: 8, done: true }, "check"),
    /stale_day/,
  );
  await as(4);
  assert(!JSON.stringify(await thread(true)).includes("new answer"));

  await db.exec("reset role");
  const clockMigration = readFileSync(
    "supabase/migrations/012_clock_room.sql",
    "utf8",
  );
  await db.exec(clockMigration);
  await db.exec(
    readFileSync("supabase/migrations/013_profile_week.sql", "utf8"),
  );
  await db.exec(clockMigration);
  for (const date of ["2026-02-22", "2026-12-16"]) {
    const result = await db.query(
      "select orema_private.score_day(($1::date + t) at time zone 'Africa/Casablanca')::text as day from (values(time '00:00'),(time '00:59:59'),(time '01:00')) v(t)",
      [date],
    );
    assert.deepEqual(
      result.rows.map((x) => x.day),
      [
        date.slice(0, 8) + (Number(date.slice(-2)) - 1),
        date.slice(0, 8) + (Number(date.slice(-2)) - 1),
        date,
      ],
    );
  }
  await as(4);
  assert.equal((await study(4))[0].avatar, "female");
  await study(4, "leave");
  await as(3);
  assert(!(await study(3)).some((r) => r.avatar === "female"));
  await db.exec(
    "reset role;update orema_private.study_presence set seen=now()-interval '36 seconds'",
  );
  await as(2);
  assert.equal((await study(2)).length, 1);
  await db.exec("reset role");
  const upgrade = readFileSync(
    "supabase/migrations/014_focus_feedback.sql",
    "utf8",
  );
  await db.exec(upgrade);
  await db.exec(upgrade);
  const personalRows = async (n) =>
    (await db.query("select public.my_feedback($1) x", [id(n)])).rows[0].x;
  const hasSent = async (n) =>
    (
      await db.query(
        "select public.feedback_sent_today($1,now()-interval '1 hour',now()+interval '1 hour') x",
        [id(n)],
      )
    ).rows[0].x;
  await db.exec("set role anon");
  await assert.rejects(personalRows(2));
  await as(3);
  assert(await hasSent(3));
  assert(
    (await personalRows(3)).some((x) =>
      x.replies.some((r) => r.body === "my follow-up"),
    ),
  );
  await study(3, "ping", 1200);
  await db.exec(
    "reset role;update orema_private.study_presence set seen=now()-interval '5 minutes'",
  );
  await as(4);
  assert((await study(4)).some((x) => !x.mine && x.focusing));
  await assert.rejects(personalRows(3));
  await assert.rejects(hasSent(3));
  await assert.rejects(thread(false));
  await assert.rejects(box());
  await assert.rejects(comment(1, "blocked"));
  await assert.rejects(db.query("select * from orema_private.feedback"));
  assert((await personalRows(4)).every((x) => x.sender === id(4)));
  assert(!JSON.stringify(await personalRows(4)).includes("my follow-up"));
  await as(1);
  await thread(false, 1, "staff reply");
  await as(3);
  assert((await personalRows(3)).some((x) => x.answer === "staff reply"));
  await db.exec(
    "reset role;update orema_private.study_presence set focus_until=now()-interval '1 second',seen=now()-interval '5 minutes'",
  );
  await as(4);
  assert.equal((await study(4)).length, 1);
  // Advance only the isolated database clock. Production keeps the real time.
  const simulate = async (time) => {
    await db.exec(
      "reset role;create or replace function orema_private.score_day(at_time timestamptz) returns date language sql stable strict set search_path='' as $body$select (timestamp '2030-01-02 " +
        time +
        "' - interval '1 hour')::date$body$",
    );
  };
  await simulate("00:59:59");
  await as(3);
  day = (await rpc()).day;
  assert.equal(day, "2030-01-01");
  const activeTask = (await rpc()).tasks.find((t) => !t.reading);
  await rpc("check", { id: activeTask.id, done: true });
  const points = (await totals()).total;
  const historyWeek = (await totals()).week;
  assert.equal(historyWeek.length, 7);
  assert.deepEqual(historyWeek.at(-1), { date: "2030-01-01", points: 10 });
  await simulate("01:00");
  await as(3);
  assert.equal((await rpc()).day, "2030-01-02");
  assert((await rpc()).tasks.every((t) => !t.done));
  assert.equal((await totals()).total, points);
  assert.deepEqual((await totals()).week.at(-1), {
    date: "2030-01-02",
    points: 0,
  });
  assert.equal((await totals()).week.at(-2).points, 10);
  await as(1);
  assert.equal(
    (await db.query("select public.ranking_history('2030-01-01') x")).rows[0]
      .x[0].points,
    10,
  );
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/015_feedback_delete.sql", "utf8"),
  );
  const removeFeedback = async () =>
    (await db.query("select public.delete_feedback(1) ok")).rows[0].ok;
  await db.exec("set role anon");
  await assert.rejects(removeFeedback());
  for (const n of [2, 3, 4]) {
    await as(n);
    await assert.rejects(removeFeedback(), (e) => e.code === "42501");
  }
  await as(1);
  const initial = await thread(false);
  assert.equal(await removeFeedback(), true);
  assert.equal(await removeFeedback(), false);
  assert.deepEqual(
    await thread(false),
    initial.filter((r) => r.id !== 1),
  );
  await as(3);
  assert(!(await personalRows(3)).some((r) => r.id === 1));
  await db.exec("reset role");
  await db.exec(
    readFileSync("supabase/migrations/016_dashboard.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/017_personal_tasks.sql", "utf8"),
  );
  await db.exec(
    readFileSync("supabase/migrations/20261220_lifetime_member_stats.sql", "utf8"),
  );
  const lifetime = async (subject = null) =>
    (await db.query("select public.admin_lifetime_member_stats($1) x", [subject]))
      .rows[0].x;
  await db.query(
    "insert into orema_private.checks(day,person,task,passage) values ('2000-01-01',$1,$2,'47:9-21')",
    [id(3), q.id],
  );
  await db.exec("set role anon");
  await assert.rejects(lifetime(), (error) => error.code === "42501");
  for (const n of [2, 3, 4]) {
    await as(n);
    await assert.rejects(lifetime(), (error) => error.code === "42501");
    await assert.rejects(lifetime(id(3)), (error) => error.code === "42501");
  }
  await as(3);
  await db.query("select public.personal_tasks(operation => 'add', task_title => $1)", [
    "Lifetime private task",
  ]);
  await as(1);
  const candidates = await lifetime();
  assert(!candidates.some((candidate) => candidate.id === id(1)));
  assert(candidates.find((candidate) => candidate.id === id(3)).points >= 70);
  assert.equal(await lifetime(id(1)), null);
  const giftDetails = await lifetime(id(3));
  assert(giftDetails.readings.some((reading) => reading.day === "2000-01-01" && reading.ref === "47:9-21"));
  assert(giftDetails.tasks.some((task) => task.title === "Lifetime private task"));
  assert(!(await lifetime(id(4))).tasks.some((task) => task.title === "Lifetime private task"));
  await db.exec("reset role");
  const cleanup = readFileSync(
    "supabase/maintenance/review_legacy.sql",
    "utf8",
  );
  const preview = async () => (await db.query(cleanup)).rows;
  const report = await preview();
  assert.equal(report.length, 9);
  assert.match(
    report.find((x) => x.candidate === "messages").outcome,
    /^keep group/,
  );
  assert.match(
    report.find((x) => x.candidate === "tasks").outcome,
    /^empty group/,
  );
  const applyScript = readFileSync(
    "supabase/maintenance/apply_legacy.sql",
    "utf8",
  );
  await db.exec(applyScript);
  await db.exec(
    "select * from public.tasks;insert into public.daily_reviews(user_id) select id from public.profiles limit 1",
  );
  const applyCleanup = applyScript.replace(
    "constant boolean := false",
    "constant boolean := true",
  );
  await db.exec(applyCleanup);
  await db.exec(applyCleanup);
  const after = await preview();
  assert.equal(
    after.find((x) => x.candidate === "tasks").outcome,
    "already absent",
  );
  assert.match(
    after.find((x) => x.candidate === "daily_reviews").outcome,
    /^keep group/,
  );
  assert.equal(
    (await db.query("select to_regclass('public.tasks') x")).rows[0].x,
    null,
  );
  assert.equal(
    (await db.query("select * from public.daily_reviews")).rows.length,
    1,
  );
  await db.exec(
    "select * from public.channels;select * from public.preferences",
  );
  await as(1);
  assert.equal((await thread(false)).length, initial.length - 1);
  await as(3);
  assert((await rpc()).tasks.length);
  // Verify signup and a populated ranking after retiring legacy tables.
  await db.exec("reset role");
  for (let n = 5; n <= 27; n++) {
    await db.query("insert into auth.users values($1,'{}',$2,now())", [
      "00000000-0000-4000-8000-" + String(n).padStart(12, "0"),
      n + "@test.invalid",
    ]);
  }
  await db.exec(
    "insert into orema_private.checks(day,person,task) select orema_private.score_day(now()),id," +
      Number(activeTask.id) +
      " from public.profiles on conflict do nothing",
  );
  await as(1);
  const started = performance.now();
  const populated = await rpc();
  console.log(
    "Local daily_app with 27 accounts (ms)",
    Math.round(performance.now() - started),
  );
  assert.equal(populated.people.length, 26);
  assert.equal(populated.board.length, 27);
  await as(3);
  assert.equal((await rpc()).board.length, 26);
  console.log("Daily permissions, privacy, scoring and admin tests OK");
} finally {
  await db.close();
}
