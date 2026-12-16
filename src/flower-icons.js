const rose = "#ff98b9",
  lilac = "#c3b1ff",
  butter = "#ffda83",
  mint = "#96e0cb",
  paper = "#fffaf2";
const path = (d, fill = "none") => '<path d="' + d + '" fill="' + fill + '"/>';
const dot = (x, y, r, fill) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const heart = path("M16 21C3 13 13 9 16 14C19 9 29 13 16 21Z", rose);
const twinkle = path(
  "M23 2L24.6 6L29 8L24.6 9.5L23 14L21.4 9.5L17 8L21.4 6Z",
  butter,
);
const bow =
  path("M16 6Q7 -1 9 10L16 8Q26 14 23 3Q20 2 16 6Z", rose) +
  dot(16, 7, 2, butter);
const cover = path("M6 6H24Q27 6 27 9V26H7Q4 26 4 23V9Q4 6 6 6Z", lilac);
const moon = path("M14 4A12.3 12.3 0 1 0 28 19Q11 23 14 4Z", butter);
const rays = path("M16 2V5M6 6L8 8M26 6L24 8M2 16H5M27 16H30");
const shapes = {
  sunrise:
    path("M4 28V10L7 5L10 10V28M12 28V17H28V28Z", paper) +
    path("M12 17Q11 12 20 6Q29 12 28 17Z", rose) +
    path("M17 28V23Q20 18 23 23V28M20 6V3M3 28H29", mint),
  "book-open":
    path("M2 9Q9 6 16 11Q23 6 30 9V26Q23 23 16 28Q9 23 2 26Z", mint) +
    path("M5 6Q11 5 16 9Q21 5 27 6V22Q21 21 16 25Q11 21 5 22ZM16 9V25", paper) +
    path("M21 6V15L23 13L25 15V6Z", rose),
  sun:
    rays +
    path("M16 27V30M6 26L8 24M26 26L24 24") +
    dot(16, 16, 9, butter) +
    path("M11 15Q12 17 13 15M19 15Q20 17 21 15M14 19Q16 21 18 19"),
  "book-open-text":
    cover +
    path("M27 22H8Q4 24 8 27H27ZM9 6V22", paper) +
    path("M14 12H22M14 16H20") +
    bow,
  "graduation-cap":
    path("M8 14V23Q16 29 24 23V14", rose) +
    path("M2 12L16 5L30 12L16 19Z", lilac) +
    path("M16 12L28 16V23") +
    dot(28, 24, 2, butter),
  stars:
    path("M4 26H28L25 7Q16 1 7 7Z", mint) +
    path(
      "M9 23L11 12L16 8L21 12L23 23ZM7 26V29M13 26V29M19 26V29M25 26V29",
      paper,
    ) +
    heart,
  sunset:
    rays + dot(16, 18, 9, rose) + path("M2 20H30M5 24H14M18 24H26M11 28H21"),
  "moon-star": moon + twinkle,
  moon: moon + path("M12 27Q8 21 15 20Q19 13 24 20Q32 19 29 27Z", paper),
  "list-checks":
    cover + path("M9 14L11 16L14 12M17 14H22M9 21L11 23L14 19M17 21H22") + bow,
  "circle-user-round":
    dot(16, 17, 12, paper) +
    dot(16, 14, 4, rose) +
    path("M8 25Q16 14 24 25Q16 33 8 25Z", lilac) +
    bow,
  timer:
    dot(16, 18, 11, rose) +
    dot(16, 18, 8, paper) +
    path("M16 13V18L20 20") +
    bow,
  trophy:
    path("M9 9H3Q3 18 12 18M23 9H29Q29 18 20 18M16 22V27M10 28H22") +
    path("M7 6H25Q25 22 16 22Q7 22 7 6Z", butter) +
    heart,
  "message-square":
    path(
      "M4 9Q4 5 9 5H23Q28 5 28 10V20Q28 24 23 24H13L6 29V24Q4 23 4 20Z",
      paper,
    ) + heart,
  "shield-check":
    path("M16 3L27 8Q27 24 16 29Q5 24 5 8Z", mint) + path("M11 15L15 19L21 12"),
};
export const flowerIcons = Object.fromEntries(
  Object.entries(shapes).map(([key, art]) => [
    key,
    '<svg class="petalIcon" viewBox="0 0 32 32" aria-hidden="true" stroke="#6b405d" stroke-linecap="round" stroke-linejoin="round">' +
      art +
      "</svg>",
  ]),
);
