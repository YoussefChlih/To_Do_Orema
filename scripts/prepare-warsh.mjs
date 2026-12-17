import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parsePassage } from "../src/passage.js";
// Regenerate locally from quran-ws/quran-text, commit b2531d1d4066e48b77e5d5e1bdd773ba3e7ed800, data/mushaf.
const read = (key) =>
  JSON.parse(fs.readFileSync(process.argv[2] + "/" + key + ".json", "utf8"));
const w = read("warsh"),
  h = read("hafs");
assert.equal(
  createHash("sha256")
    .update(fs.readFileSync("public/" + w.font.file))
    .digest("hex"),
  w.font.sha256,
);
assert.equal(w.thumn_starts.length, 480);
assert.equal(w.ayah_starts.length, 6214);
// Convert compact word positions to the common 1-based Quran.ws word IDs.
function numbers(book) {
  const { missing, written_joined, total } = book.numbering;
  const rows = [];
  let n = 1;
  for (let i = 0; i < book.words.length; i++) {
    while (missing.includes(n)) n++;
    const joined = written_joined.find((j) => j.position === i);
    if (joined) assert.equal(joined.numbers[0], n);
    rows.push(n);
    n += joined?.numbers.length ?? 1;
  }
  assert.equal(n, total + 1);
  return [...rows, n];
}
const wn = numbers(w),
  hn = numbers(h);
const words = w.words.slice();
for (const [i, type] of w.marks) {
  const m = w.mark_types[type];
  words[i] = m.side === "before" ? m.sign + " " + words[i] : words[i] + m.sign;
}
const last = (starts, p) => starts.findLastIndex((x) => x <= p);
const hafsAyahs = h.ayah_starts.map((i) => hn[i]);
const result = w.thumn_starts.map((start, index) => {
  const end = w.thumn_starts[index + 1] ?? words.length;
  const groups = [];
  let pos = start;
  while (pos < end) {
    const si = last(w.surah_starts, pos);
    const surah = w.surahs[si];
    const stop = Math.min(end, w.surah_starts[si + 1] ?? words.length);
    const offset = h.surahs[si].first_ayah;
    const first = last(hafsAyahs, wn[pos]) - offset + 1;
    const final = last(hafsAyahs, wn[stop] - 1) - offset + 1;
    const ref = parsePassage(si + 1 + ":" + first + "-" + final).ref;
    const lines = [];
    while (pos < stop) {
      const ay = last(w.ayah_starts, pos);
      const next = w.ayah_starts[ay + 1] ?? words.length;
      const limit = Math.min(next, stop);
      lines.push({
        a: ay - surah.first_ayah + 1,
        text: words.slice(pos, limit).join(" "),
        continues: limit < next,
      });
      pos = limit;
    }
    groups.push({
      s: si + 1,
      ref,
      basmala:
        si > 0 &&
        surah.has_basmalah &&
        lines[0].a === 1 &&
        w.surah_starts[si] >= start,
      lines,
    });
  }
  return groups;
});
assert.equal(
  result
    .flat()
    .flatMap((g) => g.lines)
    .map((l) => l.text)
    .join(" "),
  words.join(" "),
);
const dir = "public/data/warsh-v3";
fs.mkdirSync(dir, { recursive: true });
for (let i = 0; i < 60; i++)
  fs.writeFileSync(
    dir + "/" + (i + 1) + ".json",
    JSON.stringify({
      basmala: result[0][0].lines[0].text,
      parts: result.slice(i * 8, i * 8 + 8),
    }),
  );
console.log(
  result[0].map((g) => g.ref),
  result.at(-1).map((g) => g.ref),
);
