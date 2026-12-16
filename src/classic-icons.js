// Each drawing uses a 32-unit grid. The surrounding control provides its accessible label.
const accent = (d) => '<path stroke="var(--detail)" d="' + d + '"/>';
const path = (d) => '<path d="' + d + '"/>';
const beads =
  '<path stroke-dasharray=".3 3.8" stroke-width="3" d="M16 26A11 11 0 1 1 18 26"/>' +
  path("M16 26v4m-2 0 2-4 2 4");
const art = {
  "صلاة الفجر جماعة":
    path(
      "M3 27h26M5 27V12h4v15M4 12l3-6 3 6M7 6V3M13 27V16h14v11M13 16Q12 12 20 7Q28 12 27 16M20 7V4",
    ) + accent("M17 27v-5q3-5 6 0v5M14 19h12"),
  "الورد اليومي":
    path(
      "M3 6q8 0 13 4 5-4 13-4v13q-8 0-13 4-5-4-13-4zM16 10v13M7 28l18-6M25 28 7 22",
    ) + accent("M7 11l5 1m-5 3 5 1m9-8v7l2-2 2 1V7"),
  "أذكار الصباح":
    beads +
    accent(
      "M16 8v1m0 12v1M9 15h1m12 0h1M11 10l1 1m8 8 1 1m0-10-1 1m-8 8-1 1M20 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    ),
  المطالعة:
    path(
      "M26 5H10a5 5 0 0 0-5 5v13a4 4 0 0 0 4 4h17M5 23a4 4 0 0 1 4-4h17V5M24 19v8M10 23h11",
    ) + accent("M13 5v10l3-2 3 2V5"),
  "المراجعة الدراسية":
    path("M2 11 16 4l14 7-14 7zM7 14v8q9 7 18 0v-8") +
    accent("M16 11l12 5v7m-1 3 1-3 1 3"),
  "الصلوات الخمس في وقتها":
    path(
      "M28 16a12 12 0 1 1-24 0 12 12 0 1 1 24 0M16 4v2m12 10h-2M4 16h2m10 12v-2",
    ) + accent("M16 10v6l5 3"),
  "أذكار المساء": beads + accent("M16 9a6 6 0 1 0 6 7 6 6 0 0 1-6-7"),
  "الشفع والوتر":
    path(
      "M7 6h18v20H7zM8 3v3m4-3v3m4-3v3m4-3v3m4-3v3M8 26v3m4-3v3m4-3v3m4-3v3m4-3v3",
    ) + accent("M11 22v-7l5-5 5 5v7z"),
  "قيام الليل":
    path("M16 2v4M8 12l8-6 8 6-2 12H10zM7 12h18M8 27h16M11 24l-2 3m12-3 2 3") +
    accent("M16 15q-6 6 0 6t0-6M26 3v5m-2.5-2.5h5"),
  tasks:
    path("M11 6H6v22h20V6h-5M11 4h10v5H11zM17 15h5m-5 7h5") +
    accent("M9 14l2 2 3-4M9 21l2 2 3-4"),
  focus:
    path("M27 18a11 11 0 1 1-22 0 11 11 0 1 1 22 0M13 3h6m-3 0v4m8 3 3-3") +
    accent("M16 18v-7a7 7 0 0 1 7 7z"),
  board:
    path("M3 27V16h8v11m0 0V11h10v16m0-8h8v8H3") +
    accent("M16 2l1 2 3 .5-2 2 .5 2-2.5-1-2.5 1 .5-2-2-2 3-.5z"),
  admin:
    path("M16 3Q10 7 5 7v9q0 8 11 13 11-5 11-13V7q-5 0-11-4Z") +
    accent("M11 16l4 4 6-8"),
  extra: path("M16 3 28 10v13l-12 6-12-6V10z") + accent("M10 16l4 4 8-9"),
};
export function classicIcon(key) {
  return (
    '<svg class="classicIcon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    (Object.hasOwn(art, key) ? art[key] : art.extra) +
    "</svg>"
  );
}
