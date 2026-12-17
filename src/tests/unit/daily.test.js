import { it, expect, vi, afterEach } from "vitest";
import { parsePassage, chapters, suggest } from "../../passage.js";
import handler, { dailyHadith, tafsir } from "../../../api/daily.js";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("maps Arabic, phonetic and numeric references", () => {
  for (const name of [
    "سورة محمد 09-21",
    "47:9-21",
    "محمد ٩–٢١",
    "Mohammed 9-21",
    "Mouhammad 9-21",
    "Muhammad 9-21",
    "٤٧:٩-٢١",
  ])
    expect(parsePassage(name).ref).toBe("47:9-21");
  expect(suggest("محم")[0]).toBe(47);
  expect(suggest("baq")).toContain(2);
  expect(parsePassage("La vache 255").ref).toBe("2:255-255");
  for (const [i, [arabic, english, , count]] of chapters.entries()) {
    for (const name of [arabic, english])
      expect(parsePassage(name + " " + count).id).toBe(i + 1);
    expect(() => parsePassage(i + 1 + ":" + (count + 1))).toThrow();
  }
  for (const bad of ["47:21-9", "47:0", "115:1", "0:2", "محمد", "47:9-39"])
    expect(() => parsePassage(bad)).toThrow();
});
function request(passage, authorization = "Bearer mock") {
  const res = {
    statusCode: 200,
    setHeader() {},
    end(s) {
      this.value = JSON.parse(s);
    },
  };
  return handler(
    { method: "POST", body: { passage }, headers: { authorization } },
    res,
  ).then(() => res);
}
it("authenticates, strips markup, returns focused lessons and coalesces repeated requests", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  const summary = {
    meaning: "معنى موجز",
    benefits: ["فائدة محددة"],
    reflections: ["ماذا أفعل؟"],
    action: "تطبيق عملي",
  };
  const f = vi.fn(async (url, options) => {
    if (url.includes("generateContent")) {
      expect(options.headers["x-goog-api-key"]).toBe("test-key");
      expect(JSON.parse(options.body).contents[0].parts[0].text).toBe(
        "47:9-10\nتفسير 47:9\n\nتفسير 47:10",
      );
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: JSON.stringify(summary) }] },
          },
        ],
      });
    }
    if (url.endsWith("/user")) return Response.json({ id: "test" });
    const ref = url.split("/").pop();
    return Response.json({
      tafsir: {
        resource_id: 91,
        verses: { [ref]: {} },
        text: "<p>تفسير " + ref + "</p>",
      },
    });
  });
  vi.stubGlobal("fetch", f);
  expect((await request("47:9", "")).statusCode).toBe(401);
  expect((await request("47:99")).statusCode).toBe(400);
  const results = await Promise.all([request("47:9-10"), request("محمد ٩-١٠")]);
  expect(results[1].value).toEqual({ ref: "47:9-10", ...summary });
  expect(
    f.mock.calls.filter(([url]) => url.includes("generateContent")),
  ).toHaveLength(1);
  expect(results[0].value).toEqual(results[1].value);
  expect(
    f.mock.calls.filter(([url]) => url.includes("/tafsirs/91/")),
  ).toHaveLength(2);
});
it("handles timeouts without inventing a commentary", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubGlobal("fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ id: "test" });
    throw new DOMException("timeout", "TimeoutError");
  });
  expect((await request("47:11")).statusCode).toBe(502);
});
it("shares daily hadith", async () => {
  const f = vi.fn(async () =>
    Response.json({
      hadiths: Array.from({ length: 42 }, (_, i) => ({
        hadithnumber: i + 1,
        text: "تجربة",
      })),
    }),
  );
  vi.stubGlobal("fetch", f);
  const a = await dailyHadith("female"),
    b = await dailyHadith("male");
  expect(a).toEqual(await dailyHadith("female"));
  expect(b).toEqual(await dailyHadith("male"));
  expect(a.number).not.toBe(b.number);
  expect(f).toHaveBeenCalledTimes(1);
});

it("offers practical reflections for Muhammad 38 even if generation is offline", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubGlobal("fetch", async () => Response.json({ id: "sample" }));
  const response = await request("محمد 38");
  expect(response.value.benefits.length).toBe(2);
  expect(response.value.reflections[0]).toContain("؟");
  expect(response.value.action).toContain("وجبة");
  expect((await request("محمد 37")).statusCode).toBe(503);
});

it("rejects unstructured results and permits a retry for the same passage", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  let count = 0;
  vi.stubGlobal("fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ id: "other" });
    if (url.includes("tafsirs/91"))
      return Response.json({
        tafsir: { resource_id: 91, verses: { "2:3": {} }, text: "نص للتجربة" },
      });
    count++;
    const text = JSON.stringify({
      meaning: count === 1 ? "إليك تفسير مؤثر" : "خلاصة الآية",
      benefits: ["فائدة"],
      reflections: ["سؤال للتدبر؟"],
      action: "عمل اليوم",
    });
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
    });
  });
  expect((await request("2:3")).statusCode).toBe(502);
  expect((await request("2:3")).value.meaning).toBe("خلاصة الآية");
});

it("requests one tafsir page for a passage and selects only the requested keys", async () => {
  const f = vi.fn(async () =>
    Response.json({
      pagination: { current_page: 1 },
      tafsirs: [1, 2, 3, 4, 5].map((a) => ({
        resource_id: 91,
        verse_key: "18:" + a,
        text: "نص " + a,
      })),
    }),
  );
  vi.stubGlobal("fetch", f);
  expect(await tafsir({ id: 18, start: 2, end: 4 })).toBe(
    "نص 2\n\nنص 3\n\nنص 4",
  );
  expect(await tafsir({ id: 18, start: 1, end: 3 })).toContain("نص 1");
  expect(f).toHaveBeenCalledTimes(1);
});
