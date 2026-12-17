import { convert } from "html-to-text";
import { parsePassage } from "../src/passage.js";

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
export function quarter(number) {
  if (!Number.isInteger(number) || number < 1 || number > 240)
    fail(400, "رقم الربع غير صالح");
  return cached("quarter:" + number, async () => {
    try {
      const { data } = await json(
        "https://api.alquran.cloud/v1/hizbQuarter/" + number + "/quran-uthmani",
        { signal: AbortSignal.timeout(5000) },
      );
      if (
        data.number !== number ||
        data.edition.identifier !== "quran-uthmani" ||
        data.ayahs.length < 2 ||
        data.ayahs.some(
          (v) => !v.surah?.number || !v.numberInSurah || !/[ء-ي]/.test(v.text),
        )
      )
        throw Error();
      return data.ayahs.map((v) => ({
        s: v.surah.number,
        a: v.numberInSurah,
        text: v.text,
      }));
    } catch {
      const { verses, pagination } = await json(
        "https://api.quran.com/api/v4/verses/by_rub_el_hizb/" +
          number +
          "?fields=text_uthmani&per_page=300",
      );
      if (
        pagination.total_records !== verses.length ||
        verses.length < 2 ||
        verses.some((v) => v.rub_el_hizb_number !== number)
      )
        throw Error();
      return verses.map((v) => ({
        s: Number(v.verse_key.split(":")[0]),
        a: v.verse_number,
        text: v.text_uthmani,
      }));
    }
  });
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
function cleanSource(html) {
  if (typeof html !== "string") throw Error("source");
  const text = convert(html, {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  }).trim();
  if (!/[ء-ي]/.test(text)) throw Error("empty");
  return text;
}
export async function tafsir({ id, start, end }) {
  const deadline = AbortSignal.timeout(12000);
  const parts = Array.from(
    { length: end - start + 1 },
    (_, i) => id + ":" + (start + i),
  );
  const found = new Map();
  if (parts.length > 2) {
    const size = 32,
      first = Math.floor((start - 1) / size),
      last = Math.floor((end - 1) / size);
    await Promise.allSettled(
      Array.from({ length: last - first + 1 }, async (_, i) => {
        const page = first + i + 1;
        const records = await cached("source:" + id + ":" + page, async () => {
          const data = await json(
            "https://api.quran.com/api/v4/tafsirs/91/by_chapter/" +
              id +
              "?fields=verse_key&per_page=" +
              size +
              "&page=" +
              page,
            { signal: AbortSignal.timeout(4500) },
          );
          if (!data.tafsirs?.length || data.pagination?.current_page !== page)
            throw Error("page");
          return data.tafsirs.filter((v) => Number(v.resource_id) === 91);
        });
        for (const row of records)
          if (parts.includes(row.verse_key) && row.text)
            found.set(row.verse_key, row.text);
      }),
    );
  }
  // Older API mirrors sometimes omit grouped entries. Resolve only missing keys.
  const missing = parts.filter((ref) => !found.has(ref));
  async function worker() {
    while (missing.length) {
      const ref = missing.shift();
      const text = await cached("verse:" + ref, async () => {
        const { tafsir: t } = await json(
          "https://api.quran.com/api/v4/tafsirs/91/by_ayah/" + ref,
          { signal: AbortSignal.any([deadline, AbortSignal.timeout(6000)]) },
        );
        if (Number(t?.resource_id) !== 91 || !t.verses?.[ref] || !t.text)
          throw Error("source");
        return t.text;
      });
      found.set(ref, text);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(5, missing.length) }, worker),
  );
  return [...new Set(parts.map((ref) => cleanSource(found.get(ref))))].join(
    "\n\n",
  );
}
// The client sends only a validated passage. Never send user identity or reading history.
const muhammad38 = {
  meaning:
    "يدعونا الله إلى الإنفاق في سبيله. وهو غنيّ عنّا، ونحن المحتاجون إليه. ومن يبخل يحرم نفسه خيرًا كثيرًا.",
  benefits: [
    "أثر العطاء يعود إلى صاحبه، حتى لو لم يرَ ثمرة إنفاقه فورًا.",
    "حين أمتنع عن البذل، قد أحفظ شيئًا من مالي وأفوّت على نفسي أجرًا أعظم.",
  ],
  reflections: [
    "متى يسهل عليّ دفع المال لمصلحة عاجلة، ويصعب عليّ بذل القليل في وجه من وجوه الخير؟",
    "كيف يتغيّر شعوري بالعطاء حين أتذكّر أنني المحتاج إلى فضل الله؟",
  ],
  action:
    "اختر اليوم حاجةً تعرفها، مثل ثمن وجبة لطالب محتاج، وساهم بما تيسّر لك ولو بجزء يسير.",
};
const instruction = `اكتب بالعربية الفصحى السهلة لقارئ يريد أن يعيش معاني الآيات في يومه. مصدر المعنى الوحيد هو نص تفسير السعدي المرفق للنطاق المحدد. التزم بالآيات المطلوبة ولو شمل التفسير آيات مجاورة.
meaning: خلاصة المعنى في جملة أو جملتين قصيرتين بأسلوبك، دون نسخ التفسير.
benefits: فائدة أو فائدتان محددتان من المعنى، توضّحان ما نتعلمه ولماذا يهمنا.
reflections: سؤال أو سؤالان بصيغة المتكلم للتأمل في موقف من الحياة، مرتبطان بخصوصية الآيات.
action: اقترح خطوة واحدة صغيرة قابلة للتنفيذ اليوم مع مثال ملموس. لا تنسب المثال إلى المفسّر.
لا تضف أحكامًا أو وعودًا أو أحاديث أو اقتباسات. لا تكتب مقدمة أو تحية أو عناوين أو ترقيمًا أو زخارف أو رموزًا تعبيرية. لا تكرر المعنى بين الحقول. اجعل كل نقطة في جملة قصيرة.`;
const line = { type: "string" };
const list = { type: "array", minItems: 1, maxItems: 2, items: line };
const schema = {
  type: "object",
  properties: {
    meaning: line,
    benefits: list,
    reflections: list,
    action: line,
  },
  required: ["meaning", "benefits", "reflections", "action"],
};
function sentence(s) {
  if (
    typeof s !== "string" ||
    s.length > 320 ||
    !/[ء-ي]/.test(s) ||
    /[<>{}#*]|https?:|\p{Extended_Pictographic}/u.test(s) ||
    /^(إليك|بالطبع|يسعدني|بصفتي)/.test(s.trim())
  )
    throw Error("invalid reflection");
  return s.trim();
}
function points(items) {
  if (!Array.isArray(items) || !items.length || items.length > 2)
    throw Error("invalid points");
  return items.map(sentence);
}
export async function reflect(range) {
  if (range.ref === "47:38-38") return muhammad38;
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) fail(503, "خدمة التدبّر غير متاحة حاليًا. يمكنك الرجوع إلى المصدر.");
  const source = await tafsir(range);
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      signal: AbortSignal.timeout(18000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [
          { role: "user", parts: [{ text: range.ref + "\n" + source }] },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
        },
      }),
    },
  );
  if (!response.ok) throw Error("reflection service " + response.status);
  const candidate = (await response.json()).candidates?.[0];
  if (candidate?.finishReason !== "STOP") throw Error("incomplete reflection");
  const result = JSON.parse(
    candidate.content.parts
      .filter((p) => !p.thought)
      .map((p) => p.text)
      .join(""),
  );
  return {
    meaning: sentence(result.meaning),
    benefits: points(result.benefits),
    reflections: points(result.reflections),
    action: sentence(result.action),
  };
}
function cachedLessons(range, uid) {
  return cached(range.ref, async () => {
    const now = Date.now();
    for (const [id, v] of quotas) if (now > v.until) quotas.delete(id);
    if (!quotas.has(uid)) quotas.set(uid, { until: now + 60000, n: 0 });
    if (++quotas.get(uid).n > 4)
      fail(429, "محاولات كثيرة. أعد المحاولة بعد دقيقة.");
    return { ref: range.ref, ...(await reflect(range)) };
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
    if (req.method === "GET" && req.url?.includes("?quarter="))
      return res.end(
        JSON.stringify(
          await quarter(
            Number(
              new URL(req.url, "https://orema.local").searchParams.get(
                "quarter",
              ),
            ),
          ),
        ),
      );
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
    res.end(JSON.stringify(await cachedLessons(range, user.id)));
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
