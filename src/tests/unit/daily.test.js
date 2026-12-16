import { it, expect, vi, afterEach } from "vitest";
import { parsePassage, chapters, suggest } from "../../passage.js";
import handler, { dailyHadith } from "../../../api/daily.js";
const generate = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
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
it("authenticates, strips markup, sends only source text and coalesces repeated requests", async () => {
  vi.stubEnv("GEMINI_API_KEY", "fake");
  const f = vi.fn(async (url) => {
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
  generate.mockResolvedValue({
    text: "العبر",
    candidates: [{ finishReason: "STOP" }],
  });
  expect((await request("47:9", "")).statusCode).toBe(401);
  expect((await request("47:99")).statusCode).toBe(400);
  const results = await Promise.all([request("47:9-10"), request("محمد ٩-١٠")]);
  expect(results[1].value.text).toBe("العبر");
  expect(generate).toHaveBeenCalledTimes(1);
  expect(generate.mock.calls[0][0].contents).toBe(
    "47:9-10\nتفسير 47:9\n\nتفسير 47:10",
  );
  expect(
    f.mock.calls.filter(([url]) => url.includes("/tafsirs/91/")),
  ).toHaveLength(2);
});
it("does not generate on a missing source, times out gracefully", async () => {
  vi.stubEnv("GEMINI_API_KEY", "fake");
  vi.stubGlobal("fetch", async (url) => {
    if (url.endsWith("/user")) return Response.json({ id: "test" });
    throw new DOMException("timeout", "TimeoutError");
  });
  expect((await request("47:11")).statusCode).toBe(502);
  vi.stubEnv("GEMINI_API_KEY", "");
  expect((await request("47:11")).statusCode).toBe(503);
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
