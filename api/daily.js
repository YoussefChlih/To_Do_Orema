import { GoogleGenAI } from "@google/genai";
import { convert } from "html-to-text";
import { parsePassage } from "../src/passage.js";

const instruction =
  "أنت مساعد إسلامي متخصص في تدبر القرآن الكريم. اعتمد حصرياً على نص التفسير المرفق (تفسير السعدي) للآيات المحددة دون إضافة أي معلومات أو أحكام من خارج النص. استخرج للمستخدم بأسلوب مؤثر وواضح وباللغة العربية الفصحى: 1. المعنى الإجمالي للآيات. 2. أهم الدروس والعبر والمواعظ المستفادة في نقاط عملية مختصرة. 3. فائدة إيمانية أو دعاء مستنبط من السياق.";
const cache = new Map(),
  quotas = new Map();
function cached(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const job = fn().catch((err) => {
    cache.delete(key);
    throw err;
  });
  cache.set(key, job);
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  return job;
}
function fail(status, message) {
  throw Object.assign(new Error(message), { statusCode: status });
}
async function json(url, options = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), ...options });
  if (!r.ok) {
    if (r.status === 401 || r.status === 403)
      fail(401, "يرجى تسجيل الدخول من جديد");
    throw Error("upstream");
  }
  return r.json();
}
export async function dailyHadith(gender) {
  const day = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Africa/Casablanca",
  });
  const { hadiths } = await cached("hadith:" + day, async () => {
    return json(
      "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nawawi.json",
    );
  });
  const ids = [1, 3, 5, 6, 7, 9, 10, 13, 15, 16, 17, 20, 21, 22, 23, 24, 26];
  const number =
    ids[
      (Math.floor(Date.parse(day) / 86400000) + (gender === "female" ? 8 : 0)) %
        ids.length
    ];
  const text = hadiths
    .find((h) => Number(h.hadithnumber) === number)
    ?.text?.trim();
  if (!text || !/[ء-ي]/.test(text)) throw Error("hadith");
  return { day, number, text, source: "الأربعون النووية" };
}
export async function tafsir({ id, start, end }) {
  const parts = [],
    deadline = AbortSignal.timeout(28000);
  let next = start;
  async function worker() {
    while (next <= end) {
      const n = next++,
        ref = id + ":" + n;
      const { tafsir: t } = await json(
        "https://api.quran.com/api/v4/tafsirs/91/by_ayah/" + ref,
        { signal: AbortSignal.any([deadline, AbortSignal.timeout(7500)]) },
      );
      if (Number(t?.resource_id) !== 91 || !t.verses?.[ref] || !t.text)
        throw Error("source");
      const text = convert(t.text, {
        wordwrap: false,
        selectors: [
          { selector: "a", options: { ignoreHref: true } },
          { selector: "img", format: "skip" },
        ],
      }).trim();
      if (!/[ء-ي]/.test(text)) throw Error("empty");
      parts[n - start] = text;
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(5, end - start + 1) }, worker),
  );
  return [...new Set(parts)].join("\n\n");
}
function reflect(range, uid) {
  return cached(range.ref, async () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey)
      fail(503, "خدمة التدبر غير مفعّلة حاليًا. يمكنك العودة إلى وردك لاحقًا.");
    const now = Date.now();
    for (const [id, v] of quotas) if (now > v.until) quotas.delete(id);
    if (!quotas.has(uid)) quotas.set(uid, { until: now + 60000, n: 0 });
    if (++quotas.get(uid).n > 4)
      fail(429, "محاولات كثيرة. أعد المحاولة بعد دقيقة.");
    const source = await tafsir(range);
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000 } });
    const answer = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: range.ref + "\n" + source,
      config: {
        systemInstruction: instruction,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(23000),
      },
    });
    if (
      !answer.text?.match(/[ء-ي]/) ||
      answer.candidates?.[0]?.finishReason !== "STOP"
    )
      throw Error("incomplete");
    return { ref: range.ref, text: answer.text };
  });
}
async function body(req) {
  if (req.body !== undefined)
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  req.setEncoding("utf8");
  let s = "";
  for await (const buf of req) {
    s += buf;
    if (s.length > 1024) fail(413, "النص طويل جدًا");
  }
  return JSON.parse(s);
}
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (!["GET", "POST"].includes(req.method)) fail(405, "طلب غير صالح");
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) fail(401, "سجّل الدخول أولًا");
    const user = await json(
      process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/user",
      {
        headers: {
          authorization,
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        },
      },
    );
    if (!user.id || user.is_anonymous) fail(401, "سجّل الدخول أولًا");
    if (req.method === "GET")
      return res.end(
        JSON.stringify(await dailyHadith(user.user_metadata?.gender)),
      );
    let range;
    try {
      const value = (await body(req))?.passage;
      if (typeof value !== "string" || value.length > 100)
        fail(400, "أدخل السورة والآيات");
      range = parsePassage(value);
    } catch (e) {
      fail(400, e instanceof SyntaxError ? "طلب غير صالح" : e.message);
    }
    res.end(JSON.stringify(await reflect(range, user.id)));
  } catch (e) {
    res.statusCode = e.statusCode || 502;
    res.end(
      JSON.stringify({
        error: e.statusCode
          ? e.message
          : "تعذّر الوصول إلى المصدر في الوقت المحدد. أعد المحاولة لاحقًا.",
      }),
    );
  }
}
