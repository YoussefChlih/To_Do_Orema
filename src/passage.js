import chapters from "./chapters.json" with { type: "json" };
export { chapters };

const clean = (value) =>
  String(value)
    .trim()
    .replace(/[٠-٩۰-۹]/g, (c) => c.charCodeAt(0) % 16)
    .replace(/^(?:سورة|سوره|sourate|sura[h]?)\s+/i, "")
    .replace(/[–—−]/g, "-");
const key = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u065fـ]/g, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[’'\s-]/g, "")
    .replace(/ou/g, "u")
    .replace(/ch/g, "sh")
    .replace(/[eo]/g, (x) => (x === "e" ? "a" : "u"))
    .replace(/([a-z])\1+/g, "$1");
const aliases = {
  1: ["Fatiha"],
  2: ["baqara", "bakara"],
  3: ["al imran"],
  9: ["baraa"],
  12: ["Youssef"],
  17: ["بني إسرائيل"],
  18: ["kahf"],
  19: ["Meryem"],
  36: ["yassine"],
  47: ["Mohamed", "Mohammed"],
  55: ["rahmane"],
  67: ["moulk"],
  76: ["الدهر"],
  94: ["الانشراح", "Inshirah", "ouverture de la poitrine"],
  111: ["تبت"],
};
const names = chapters.map(([ar, en, fr], i) =>
  [
    ar,
    ar.replace(/^ال/, ""),
    en,
    en.replace(/^a[a-z]+-/i, ""),
    fr,
    ...(aliases[i + 1] || []),
  ].map(key),
);
export function suggest(input) {
  const q = key(
    clean(input)
      .split(":")[0]
      .replace(/(\D)\s+\d+.*$/, "$1")
      .trim(),
  );
  if (!q) return [];
  return names
    .map((n, i) => ({
      id: i + 1,
      match:
        n.includes(q) || String(i + 1) === q
          ? 2
          : n.some((x) => x.startsWith(q)) || String(i + 1).startsWith(q)
            ? 1
            : 0,
    }))
    .filter((x) => x.match)
    .sort((a, b) => b.match - a.match)
    .slice(0, 5)
    .map((x) => x.id);
}
export function parsePassage(input) {
  const m = clean(input).match(/^(.+?)(?:\s*:\s*|\s+)(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) throw Error("اكتب اسم السورة أو رقمها ثم الآيات، مثل محمد 9-21");
  const id = /^\d+$/.test(m[1])
    ? Number(m[1])
    : names.findIndex((list) => list.includes(key(m[1]))) + 1;
  if (key(m[1]) === key("L’ouverture"))
    throw Error("حدّد السورة برقمها: الفاتحة 1 أو الشرح 94");
  const chapter = chapters[id - 1];
  if (!chapter) throw Error("اختر سورة من القائمة أو اكتب رقمًا من 1 إلى 114");
  const start = Number(m[2]),
    end = Number(m[3] ?? m[2]);
  if (start < 1 || end < start || end > chapter[3])
    throw Error(
      "اختر الآيات بالترتيب من 1 إلى " + chapter[3] + " لسورة " + chapter[0],
    );
  return { id, start, end, ref: id + ":" + start + "-" + end };
}
