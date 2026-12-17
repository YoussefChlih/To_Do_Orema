import { parsePassage } from "../../passage.js";
import { it, expect, vi } from "vitest";
import { localDay, windows, splitQuarter, reconcile } from "../../reminders.js";
import { quarter } from "../../../api/daily.js";
import { readFileSync } from "node:fs";
const adhkar = JSON.parse(readFileSync("public/data/adhkar.json", "utf8"));
it("uses local calendar boundaries and simultaneous evening reminders", () => {
  for (const [h, m, expected] of [
    [5, 59, []],
    [6, 0, ["morning"]],
    [8, 59, ["morning"]],
    [9, 0, []],
    [17, 59, []],
    [18, 0, ["evening"]],
    [22, 59, ["evening"]],
    [23, 0, ["evening", "quran"]],
    [23, 59, ["evening", "quran"]],
    [0, 0, []],
  ]) {
    const now = new Date(2026, 0, 3, h, m);
    expect(windows(now)).toEqual(expected);
    expect(localDay(now)).toBe("2026-01-03");
  }
});
it("uses the local date log across the ranking midnight", () => {
  const tasks = [
    { reading: true, id: 2, done: false },
    { title: "أذكار المساء", id: 7, done: true },
  ];
  reconcile({
    day: "2026-01-04",
    localDay: "2026-01-03",
    tasks,
    readings: { 2: { done: true, refs: ["1:1-7"] } },
  });
  expect(tasks.map((x) => x.done)).toEqual([false, true]);
  expect(tasks.map((x) => x.reminderDone)).toEqual([true, false]);
});
it("keeps only morning and evening Arabic entries", () => {
  expect(adhkar.morning).toHaveLength(23);
  expect(adhkar.evening).toHaveLength(21);
  for (const x of [...adhkar.morning, ...adhkar.evening]) {
    expect(x.text).not.toMatch(/\[|\]|إذا أمسى|\)\)/);
    expect(x.التكرار).toBeGreaterThan(0);
    expect(x.الفضل).toContain("حصن المسلم");
  }
});
it("keeps all verses, including a surah boundary, in two consecutive halves", () => {
  const v = Array.from({ length: 5 }, (_, i) => ({
    s: i ? 2 : 1,
    a: i || 7,
    text: "اختبار",
  }));
  expect(splitQuarter(v, 479).map((x) => x.ref)).toEqual(["1:7-7", "2:1-2"]);
  expect(splitQuarter(v, 480)[0].ref).toBe("2:3-4");
  expect(() => splitQuarter([], 1)).toThrow();
});
it("uses the requested Uthmani quarter and falls back on network error", async () => {
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        data: {
          number: 1,
          edition: { identifier: "quran-uthmani" },
          ayahs: [1, 2].map((a) => ({
            surah: { number: 1 },
            numberInSurah: a,
            text: "اختبار",
          })),
        },
      }),
    )
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(
      Response.json({
        pagination: { total_records: 2 },
        verses: [5, 6].map((a) => ({
          verse_key: "114:" + a,
          verse_number: a,
          rub_el_hizb_number: 240,
          text_uthmani: "اختبار",
        })),
      }),
    );
  vi.stubGlobal("fetch", f);
  try {
    expect((await quarter(1))[0].a).toBe(1);
    expect(f.mock.calls[0][0]).toBe(
      "https://api.alquran.cloud/v1/hizbQuarter/1/quran-uthmani",
    );
    expect((await quarter(240))[1].s).toBe(114);
    expect(f.mock.calls[2][0]).toContain("/by_rub_el_hizb/240?");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("rejects gaps rather than logging unread ayahs", () => {
  const verses = [1, 3, 4, 5].map((a) => ({ s: 1, a, text: "اختبار" }));
  expect(() => splitQuarter(verses, 1)).toThrow();
});

it("covers all 480 Warsh divisions, with complete verse numbering and valid tafsir ranges", () => {
  let surah = 1,
    ayah = 0,
    completed = 0;
  for (let i = 1; i <= 60; i++) {
    const { parts } = JSON.parse(
      readFileSync("public/data/warsh-v3/" + i + ".json", "utf8"),
    );
    expect(parts).toHaveLength(8);
    for (const group of parts.flat()) {
      expect(parsePassage(group.ref).id).toBe(group.s);
      if (group.s !== surah) {
        expect(group.s).toBe(++surah);
        ayah = 0;
      }
      for (const line of group.lines) {
        if (!line.a) continue;
        if (line.a !== ayah + 1) throw Error(group.ref);
        if (!line.continues) {
          ayah++;
          completed++;
        }
      }
    }
  }
  expect([surah, ayah, completed]).toEqual([114, 6, 6214]);
});
