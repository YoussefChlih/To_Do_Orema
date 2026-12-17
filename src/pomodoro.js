import { completeFocus, updateFocus } from "./study.js";
const modes = ["تركيز", "استراحة قصيرة", "استراحة طويلة"];
const defaults = () => ({
  minutes: [25, 5, 15],
  phase: 0,
  round: 0,
  left: 1500,
  end: 0,
});
let state = defaults(),
  key = "",
  sound;
function save() {
  updateFocus(state.phase === 0 ? state.end : 0);
  if (key) localStorage.setItem(key, JSON.stringify(state));
}
export function bindTimer(id) {
  cancelChime();
  key = id ? "orema-focus-" + id : "";
  state = defaults();
  if (key)
    try {
      const old = JSON.parse(localStorage.getItem(key));
      if (
        old?.minutes?.length === 3 &&
        old.minutes.every((n) => Number.isInteger(n) && n > 0 && n <= 120) &&
        modes[old.phase] &&
        Number.isFinite(old.left) &&
        Number.isFinite(old.end)
      )
        state = old;
    } catch {}
  tick();
  updateFocus(state.phase === 0 ? state.end : 0);
  if (state.end) arm();
}
let notes = [],
  scheduledFor = 0;
function cancelChime() {
  for (const note of notes)
    try {
      note.stop();
    } catch {}
  notes = [];
  scheduledFor = 0;
}
function chime(delay = 0) {
  if (!sound || sound.state !== "running") return;
  const start = sound.currentTime + delay;
  notes = [659, 784, 988, 1319, 659, 784, 988, 1319].map((frequency, i) => {
    const tone = sound.createOscillator(),
      level = sound.createGain(),
      at = start + i * 0.24 + (i >= 4 ? 0.45 : 0);
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.22, at + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.95);
    tone.connect(level).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 1);
    return tone;
  });
  scheduledFor = state.end;
}
async function arm() {
  if (!key || !state.end) return;
  try {
    sound ??= new AudioContext();
    if (sound.state !== "running") await sound.resume();
    if (state.end && scheduledFor !== state.end) {
      cancelChime();
      chime(Math.max(0, (state.end - Date.now()) / 1000));
    }
  } catch {}
}
document.addEventListener("pointerdown", () => {
  if (state.end && sound?.state !== "running") arm();
});
function setMode(index) {
  if (state.end > Date.now()) cancelChime();
  state.phase = index;
  state.end = 0;
  state.left = state.minutes[index] * 60;
  save();
  draw();
}
function draw() {
  const root = document.querySelector("#timer");
  if (!root) return;
  root.classList.toggle("running", !!state.end);
  const time = [Math.floor(state.left / 60), state.left % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  root.querySelector("time").textContent = time;
  root
    .querySelector(".dial")
    .style.setProperty(
      "--progress",
      (state.left / (state.minutes[state.phase] * 60)) * 360 + "deg",
    );
  root.querySelector("[data-clock=play]").textContent = state.end
    ? "إيقاف مؤقت"
    : state.left === state.minutes[state.phase] * 60
      ? "ابدأ"
      : "متابعة";
  root.querySelector(".laps").textContent =
    "جلسات التركيز المكتملة: " + state.round;
  root
    .querySelectorAll("[data-mode]")
    .forEach((b, i) =>
      b.setAttribute("aria-pressed", String(state.phase === i)),
    );
  root
    .querySelector("time")
    .setAttribute("aria-label", modes[state.phase] + " " + time);
}
function tick() {
  if (!key) return;
  if (state.end) {
    state.left = Math.max(0, Math.ceil((state.end - Date.now()) / 1000));
    if (!state.left) {
      if (scheduledFor !== state.end) chime();
      const focus = state.phase === 0;
      if (focus) {
        state.round++;
        completeFocus(state.end, state.minutes[0]);
      }
      setMode(focus ? (state.round % 4 === 0 ? 2 : 1) : 0);

      const text = focus
        ? "أحسنت! حان وقت الاستراحة"
        : "انتهت الاستراحة، هل نبدأ جلسة جديدة؟";
      const note =
        document.querySelector("#clockNote") ||
        document.querySelector("#toast");
      if (note) {
        note.textContent = text;
        setTimeout(() => {
          if (note.textContent === text) note.textContent = "";
        }, 6000);
      }
    }
  }
  draw();
}
setInterval(() => {
  if (
    state.end &&
    (state.end <= Date.now() ||
      (!document.hidden &&
        Math.ceil((state.end - Date.now()) / 1000) !== state.left))
  )
    tick();
}, 500);
document.addEventListener("visibilitychange", tick);
// Keep other tabs from renewing a session that was paused or reset elsewhere.
window.addEventListener("storage", (event) => {
  if (key && event.key === key) bindTimer(key.slice("orema-focus-".length));
});
const illustration = `<svg class="mascot" aria-hidden="true" viewBox="0 0 200 92">
<g class="kitty" stroke="#793c56" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
<path d="M48 79Q39 62 50 45L50 14Q54 9 80 28Q101 23 121 28L145 12Q151 11 149 45Q162 66 151 80Z" fill="#fff6eb"/>
<path d="M58 36V24L70 32M130 32L141 24V37" stroke="none" fill="#f7a7b4"/>
<g fill="#f9acbd" stroke="none"><ellipse cx="66" cy="63" rx="9" ry="5"/><ellipse cx="134" cy="63" rx="9" ry="5"/></g>
<path d="M70 51q6 8 12 0m36 0q6 8 12 0M91 61q4 7 9 1 5 6 9-1" fill="none"/>
<path d="M128 28Q103 7 111 37Q119 42 128 34Q151 49 147 23Q143 17 128 28Z" fill="#ed7898"/><circle cx="128" cy="31" r="5" fill="#ffd98c"/>
<g fill="#fff6eb"><ellipse cx="67" cy="79" rx="14" ry="9"/><ellipse cx="132" cy="79" rx="14" ry="9"/></g>
<path d="M24 54Q1 35 23 40Q39 27 24 54M172 38Q155 21 172 25Q188 13 172 38" fill="#fc9cb3" stroke="none"/></g>
<g class="summit"><circle cx="103" cy="45" r="37" fill="#ffbd50"/><path d="M4 81L53 28 84 56 131 13 196 81Z" fill="#408671"/><path d="M53 28L31 52 54 44 66 54 71 44M131 13L93 48 125 38 137 46 148 31" fill="#f6fffe"/><path d="M10 82L76 47 125 72 165 45 197 82Z" fill="#124c41"/><path d="M11 82H195" stroke="#edac37" stroke-width="3"/></g></svg>`;
const landscape = `<svg aria-hidden="true" class="range" viewBox="0 0 540 285" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="horizon" x2="0" y2="1"><stop stop-color="#123e40"/><stop offset=".54" stop-color="#467c71"/><stop offset=".83" stop-color="#efbc76"/></linearGradient>
<path id="pine" d="M0 0l-6 16h3l-6 12h5l-8 14H12l-8-14h5L3 16h3Z"/></defs>
<path fill="url(#horizon)" d="M0 0H540V285H0Z"/>
<g fill="#ffce71"><circle cx="409" cy="134" r="46" opacity=".1"/><circle cx="409" cy="134" r="34" opacity=".2"/><circle cx="409" cy="134" r="24"/></g>
<path d="M0 159L78 114 168 172 239 120 355 158 485 109 540 152V285H0" fill="#86a28a"/>
<path d="M0 126L106 71 147 126 176 107 287 205 348 158 379 186 468 100 540 146V285H0" fill="#2a6261"/>
<path d="M0 126L106 71 66 128 58 115 19 143M468 100L437 171 424 151 379 186" fill="#549084"/>
<path d="M106 71L60 95 81 92 72 110 102 87 125 109 122 94M468 100L438 129 462 118 459 131 474 115 508 126" fill="#ffebbe"/>
<path fill="#1a4b48" d="M0 129L97 166 181 144 321 226 477 152 540 166V285H0"/>
<path fill="#0c3435" d="M0 159Q234 253 330 222T540 160V285H0"/>
<g fill="#0c3435">${Array.from({ length: 53 }, (_, i) => '<use href="#pine" transform="translate(' + (i * 10 + 5) + " " + (157 + 59 * Math.sin((i / 52) * Math.PI) - ((i * 7) % 29)) + ") scale(" + (0.62 + ((i * 11) % 17) / 20) + ')"/>').join("")}</g>
<g fill="#fff1bc">${Array.from({ length: 25 }, (_, i) => '<circle cx="' + ((i * 143) % 538) + '" cy="' + ((i * 37) % 94) + '" r="' + (0.6 + (i % 3) * 0.28) + '"/>').join("")}</g></svg>`;
export function timerView() {
  return `<section id="timer" class="card panel"><h1>مؤقت التركيز</h1><button class="jumpRoom">قاعة الدراسة · من يدرس الآن؟ ↓</button>
 <div class="choices">${modes.map((m, i) => '<button data-mode="' + i + '">' + m + "</button>").join("")}</div>
 <div class="clockArt">${landscape}${illustration}<div class="dial"><time dir="ltr" role="timer"></time></div></div>
 <p class="laps"></p><div id="clockNote" role="status"></div>
 <div class="clockActions"><button class="primary" data-clock="play"></button><button data-clock="reset">إعادة الضبط</button></div>
 <details><summary>تخصيص المدة بالدقائق</summary><div class="choices">${modes.map((m, i) => "<label>" + m + '<input type="number" required min="1" max="120" value="' + state.minutes[i] + '"></label>').join("")}</div><button class="wide" data-clock="apply">حفظ وإعادة ضبط المؤقت</button></details>
 <small>استراحة طويلة بعد كل 4 جلسات. اترك الصفحة مفتوحة لسماع التنبيه.</small></section>`;
}
export function mountTimer() {
  const root = document.querySelector("#timer");
  if (!root) return;
  tick();
  root.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("jumpRoom"))
      return document.getElementById("classroom").scrollIntoView();
    const { mode, clock } = b.dataset;
    if (mode !== undefined) {
      if (+mode !== state.phase) setMode(+mode);
      return;
    }
    if (clock === "apply") {
      const fields = [...root.querySelectorAll("input")];
      if (fields.some((input) => !input.reportValidity())) return;
      state.minutes = fields.map((x) => +x.value);
      root.querySelector("details").open = false;
    }
    if (clock === "play") {
      if (state.end) {
        tick();
        if (state.end) cancelChime();
        state.end = 0;
      } else {
        state.end = Date.now() + state.left * 1000;
        arm();
      }
      save();
      draw();
    } else setMode(state.phase);
  };
}
