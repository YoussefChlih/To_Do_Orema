import { chapters, parsePassage } from "./passage.js";
import warshReferences from "./warsh-references.json" with { type: "json" };

export function summarizeReadings(readings) {
  const surahs = new Map();
  const readingDays = new Set();
  let eighths = 0;

  for (const reading of readings) {
    const indexed = warshReferences[Number(reading.eighth_index) - 1];
    const saved = Array.isArray(reading.refs) ? reading.refs.filter(
      (ref) => typeof ref === "string" && ref.trim(),
    ) : [];
    const matchingEighth = indexed && (!reading.ref || indexed[0] === reading.ref);
    const references = saved.length
      ? saved
      : matchingEighth
        ? indexed
        : [reading.ref];
    if (indexed) eighths++;
    readingDays.add(reading.day);

    const versesBySurah = new Map();
    for (const ref of references) {
      if (!ref) continue;
      let passage;
      try {
        passage = parsePassage(ref);
      } catch {
        continue;
      }
      const { id, start, end } = passage;
      if (!versesBySurah.has(id)) versesBySurah.set(id, new Set());
      const verses = versesBySurah.get(id);
      for (let verse = start; verse <= end; verse++) verses.add(verse);
    }

    for (const [id, verses] of versesBySurah) {
      if (!surahs.has(id))
        surahs.set(id, { id, name: chapters[id - 1][0], verses: 0, readings: 0 });
      const summary = surahs.get(id);
      summary.verses += verses.size;
      summary.readings++;
    }
  }

  return {
    days: readingDays.size,
    eighths,
    surahs: [...surahs.values()].sort((a, b) => a.id - b.id),
  };
}
