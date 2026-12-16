// Original, self-contained artwork. No names or account identifiers go to avatar services.
export const capacity = 6;
export function seat(person, index) {
  const avatar = ["male", "female"].includes(person.avatar)
    ? person.avatar
    : "neutral";
  const cloth = [
    "#70b5a3",
    "#f6a678",
    "#a698e1",
    "#79b2dd",
    "#e58dac",
    "#e4b657",
  ][index % 6];
  const face = '<ellipse cx="50" cy="33" rx="17" ry="15" fill="#ffdcba"/>';
  const portrait =
    avatar === "female"
      ? '<path fill="' +
        cloth +
        '" d="M22 55Q26 45 27 26C29-4 71-4 73 26Q74 45 78 55L50 66Z"/>' +
        face +
        '<path d="M34 26Q50 22 55 14L67 27Q62 6 47 10Z" fill="' +
        cloth +
        '"/><path d="M29 42Q42 59 69 50Q59 58 43 58" fill="#fff" opacity=".4"/><circle cx="68" cy="45" r="3" fill="#ffe696"/>'
      : avatar === "male"
        ? face +
          '<path d="M33 35Q24 22 34 13L31 8L41 10Q51 1 64 10Q76 14 67 35L62 23Q52 29 46 21L36 26Z" fill="#493342"/><path d="M40 51L50 60L60 51" stroke="white" stroke-width="3" fill="none"/>'
        : face +
          '<path d="M30 29Q30 7 50 7Q70 7 70 29Z" fill="' +
          cloth +
          '"/><rect x="28" y="22" width="44" height="8" rx="4" fill="#fff2d7"/>';
  const eyes = person.focusing
    ? "M40 34q3 4 6 0m8 0q3 4 6 0"
    : "M43 33v3M57 33v3";
  return `<svg data-seat="${avatar}" aria-hidden="true" viewBox="0 0 100 86" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="50" cy="80" rx="41" ry="4" fill="#714661" opacity=".12"/>
  <rect x="18" y="29" width="64" height="42" rx="10" fill="#906143"/>
  <rect x="21" y="32" width="58" height="34" rx="8" fill="#d6a06e"/>
  <path fill="${cloth}" d="M26 67Q26 48 50 48Q74 48 74 67Z"/>
  ${portrait}
  <path d="${eyes}M48 40q2 2 4 0" fill="none" stroke="#402f39" stroke-width="2"/>
  <path d="M37 39h3M60 39h3" stroke="#ee9289" stroke-width="3"/>
  <path d="M15 67v12M85 67v12" stroke="#905e42" stroke-width="5"/>
  <path d="M11 57H89L95 68V72H5V68Z" fill="#b47a52"/><path d="M11 57H89L95 67H5Z" fill="#ffd095"/>
  <path d="M29 65L34 55Q42 52 50 56Q58 52 66 55L71 65Q61 63 50 66Q39 63 29 65" fill="#fffdf1" stroke="#977a71"/>
  <path d="M50 56v9M38 58h7M55 58h7" stroke="#cab9a5"/>
  <circle cx="30" cy="59" r="5" fill="#ffdcba"/><circle cx="70" cy="59" r="5" fill="#ffdcba"/>
  ${person.focusing ? '<path d="M73 48L64 61" stroke="#424569" stroke-width="3"/><path d="M83 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ffb126"/>' : ""}</svg>`;
}
