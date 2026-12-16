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
  if (key) localStorage.setItem(key, JSON.stringify(state));
}
export function bindTimer(id) {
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
}
function chime() {
  if (!sound) return;
  for (const [i, f] of [523, 659, 784].entries()) {
    const osc = sound.createOscillator(),
      volume = sound.createGain(),
      at = sound.currentTime + i * 0.14;
    osc.frequency.value = f;
    volume.gain.setValueAtTime(0.08, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.55);
    osc.connect(volume).connect(sound.destination);
    osc.start(at);
    osc.stop(at + 0.56);
  }
}
function setMode(index) {
  state.phase = index;
  state.end = 0;
  state.left = state.minutes[index] * 60;
  save();
  draw();
}
function draw() {
  const root = document.querySelector("#timer");
  if (!root) return;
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
      const focus = state.phase === 0;
      if (focus) state.round++;
      setMode(focus ? (state.round % 4 === 0 ? 2 : 1) : 0);
      chime();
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
  if (state.end) tick();
}, 500);
document.addEventListener("visibilitychange", tick);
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
export function timerView() {
  return `<section id="timer" class="card panel"><h1>مؤقت التركيز</h1>
 <div class="choices">${modes.map((m, i) => '<button data-mode="' + i + '">' + m + "</button>").join("")}</div>
 <div class="clockArt">${illustration}<div class="dial"><time dir="ltr" role="timer"></time></div></div>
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
        state.end = 0;
      } else {
        try {
          sound ??= new AudioContext();
          sound.resume();
        } catch {}
        state.end = Date.now() + state.left * 1000;
      }
      save();
      draw();
    } else setMode(state.phase);
  };
}
