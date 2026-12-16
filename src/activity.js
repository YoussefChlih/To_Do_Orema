// Only durations are sent. Ignore background tabs and stop counting after one idle minute.
export function observeActivity(send) {
  let id,
    start = 0,
    last = 0,
    remainder = 0;
  const visible = () => !document.hidden && document.hasFocus();
  function flush() {
    const now = Date.now();
    if (id && start) {
      const duration = Math.min(now, last + 60000) - start;
      if (duration > 0 && now - start < 60000) remainder += duration;
      const seconds = Math.min(30, Math.floor(remainder / 1000));
      if (seconds > 0) {
        send(seconds);
        remainder %= 1000;
      }
    }
    start = visible() && now - last < 60000 ? now : 0;
  }
  function wake() {
    if (!id || !visible()) return;
    const now = Date.now();
    if (now - last >= 60000) flush();
    last = now;
    if (!start) start = now;
  }
  for (const event of ["pointerdown", "keydown", "scroll", "focus"])
    window.addEventListener(event, wake, { passive: true, capture: true });
  window.addEventListener("blur", () => {
    flush();
    start = 0;
  });
  document.addEventListener("visibilitychange", () => {
    if (visible()) wake();
    else flush();
  });
  setInterval(flush, 20000);
  return (account) => {
    id = account;
    start = last = remainder = 0;
    wake();
  };
}
export function duration(seconds) {
  const h = Math.floor(seconds / 3600),
    m = Math.floor(seconds / 60) % 60;
  return h
    ? h + " س " + m + " د"
    : m
      ? m + " د " + (seconds % 60) + " ث"
      : seconds + " ث";
}
