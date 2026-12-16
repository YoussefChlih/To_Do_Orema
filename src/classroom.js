export const capacity = 45;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
export function scene(rows, pink) {
  const [wall, side, sky, floor, wood, accent, board] = pink
    ? [
        "#cb7fa3",
        "#935581",
        "#563771",
        "#dd9f89",
        "#96516a",
        "#ffafd3",
        "#773768",
      ]
    : [
        "#286365",
        "#16404a",
        "#102642",
        "#ab704d",
        "#653f33",
        "#6bb7ac",
        "#113e40",
      ];
  return `<svg viewBox="0 0 420 674" aria-hidden="true">
<defs>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${side}"/></linearGradient>
<radialGradient id="lamp"><stop stop-color="#fffab3"/><stop offset=".35" stop-color="#ffc24e" stop-opacity=".67"/><stop offset="1" stop-color="#ff9400" stop-opacity="0"/></radialGradient>
<pattern id="planks" width="78" height="26" patternUnits="userSpaceOnUse"><rect width="78" height="26" fill="${floor}"/><path d="M0 0H78M0 13H78M10 0V13M49 13V26" stroke="#49213a" opacity=".16"/></pattern>
<g id="window"><rect width="59" height="66" rx="27" fill="url(#night)" stroke="#ffda9a" stroke-width="4"/><path d="M11 24q6 2 12-8q-1 16-12 8" fill="#fff7bd"/><path d="M4 48L20 34 37 51 46 41 55 50Q28 80 4 48" fill="${wall}"/><path d="M29 0V66M0 32H59" stroke="#ffe2bd" stroke-width="3"/></g>
<g id="plant"><path fill="#195647" d="M0 2Q-34-10-22-22Q-10-24 0 2Q-13-41 4-37Q14-31 0 2Q15-30 24-15Q23-2 0 2"/><path d="M-13 0H13L9 19H-9Z" fill="#ffe0ba"/></g>
</defs>
<rect width="420" height="674" fill="url(#night)"/>
${repeat(43, (i) => `<circle cx="${(i * 127) % 420}" cy="${(i * 47) % 380}" r="${(i % 3) * 0.55 + 0.5}" fill="#fff6ca"/>`)}
<path fill="${wood}" d="M7 617L413 617V626L210 669 7 626Z"/>
<path fill="${side}" d="M7 617V122L82 30H338L413 122V617Z"/>
<path fill="${wall}" d="M82 30H338V122H82Z"/>
<path fill="url(#planks)" d="M82 122H338L413 617 210 660 7 617Z"/>
<path stroke="${wood}" stroke-width="5" fill="none" d="M7 617L82 122H338L413 617M7 122L82 30H338L413 122"/>
<use href="#window" x="90" y="44"/><use href="#window" x="271" y="44"/>
<rect x="156" y="53" width="108" height="54" fill="${board}" rx="6" stroke="#ffcb85" stroke-width="4"/>
<text x="210" y="78" fill="#fff6de" text-anchor="middle" font-size="14" font-weight="bold">${pink ? "حديقة الورد" : "رواق الأطلس"}</text>
<text x="210" y="96" fill="#ffe18b" text-anchor="middle" font-size="13">${pink ? "✿  ♡  ✿" : "✦  ☾  ✦"}</text>
<path d="M20 111Q210 -14 400 111" fill="none" stroke="#fff1d4"/>
${repeat(15, (i) => `<circle cx="${20 + (380 * i) / 14}" cy="${48 + 63 * ((i - 7) / 7) ** 2}" r="3" fill="${pink && i % 2 ? "#ffb5d8" : "#fff4ab"}"/>`)}
<use href="#plant" x="60" y="158"/><use href="#plant" x="360" y="158"/>
<g transform="translate(0 269)"><ellipse cx="210" cy="355" rx="85" ry="20" fill="${accent}" stroke="#ffdfaf" stroke-width="3"/>
<path d="M186 355h48m-24-12v24" stroke="#fff5cf" stroke-width="2"/><path d="M210 345l16 10-16 10-16-10Z" fill="${side}"/>
</g>
${repeat(capacity, (i) => {
  const row = Math.floor(i / 5),
    p = rows[i],
    color = (
      pink
        ? ["#ff99be", "#c5acfc", "#fdc168", "#e988a0"]
        : ["#4ca89c", "#719cd9", "#efac55", "#8aa961"]
    )[(i + row) % 4];
  return `<g data-seat="${i + 1}" transform="translate(${210 + (2 - (i % 5)) * (51 + row * 3.2)} ${161 + row * 43 + row * row * 1.16}) scale(${0.67 + row * 0.037})">
<ellipse cy="21" rx="35" ry="10" fill="#301021" opacity=".24"/>
<rect x="-15" y="-24" width="30" height="29" rx="6" fill="${side}"/>
<path d="M-26 5V23M26 5V23" stroke="#462c32" stroke-width="4"/>
${
  p
    ? `<rect x="-13" y="-20" width="26" height="25" rx="10" fill="${color}"/>
<circle cy="-28" r="18" fill="${pink ? color : "#422938"}"/>
<circle cy="-25" r="14" fill="${["#ffd3a3", "#bf7954", "#efac76"][i % 3]}"/>
${pink ? `<path d="M-15-25Q-7-27-3-37Q7-26 15-25Q16-46 0-45Q-16-46-15-25" fill="${color}"/><path d="M-13-40q-13-12-8 5l8-4q12 10 6-7Z" fill="#fff5d0"/>` : `<path d="M-15-24l7-9 8 3-2-5 16 9Q16-46 0-45Q-16-46-15-24" fill="#422938"/>`}
<path d="M-6-25v2m12-2v2m-9 5q3 2 6 0" stroke="#402433" stroke-linecap="round" stroke-width="2" fill="none"/>
<circle cx="16" cy="-42" r="6" stroke="#fff" stroke-width="2" fill="${p.focusing ? "#ffa91d" : "#1ac986"}"/>`
    : ""
}
<path fill="${wood}" d="M-32 6H32V13H-32Z"/><path fill="${p ? "#ffdaa1" : "#c68d64"}" d="M-25-8H25L32 7H-32Z"/>
${
  p
    ? `<path fill="#fffbee" d="M-11-6L0-4 11-6 15 4 0 6-15 4Z"/><path d="M0-4V6" stroke="#c38972"/><circle cx="17" r="4" fill="#ffcd97"/>
${p.focusing ? `<circle cx="-22" cy="-9" r="34" fill="url(#lamp)"/><path d="M-21 1v-10" stroke="#5a3631" stroke-width="2"/><path d="M-29-9l4-8h7l4 8" fill="#fff8ad"/>` : ""}`
    : ""
}
</g>`;
})}
</svg>`;
}
