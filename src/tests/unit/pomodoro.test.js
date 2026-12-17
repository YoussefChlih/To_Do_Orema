import { it, expect, vi } from "vitest";
vi.mock("../../study.js", () => ({
  completeFocus: vi.fn(),
  updateFocus: vi.fn(),
}));
it("schedules an audible sequence for completion, cancelling it on pause", async () => {
  vi.useFakeTimers();
  const starts = [],
    stops = [];
  let click;
  const node = {
    classList: { toggle() {} },
    style: { setProperty() {} },
    setAttribute() {},
    querySelector() {
      return this;
    },
    querySelectorAll() {
      return [];
    },
    set onclick(fn) {
      click = () =>
        fn({
          target: {
            closest: () => ({
              classList: { contains: () => false },
              dataset: { clock: "play" },
            }),
          },
        });
    },
  };
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", {
    addEventListener() {},
    querySelector: () => node,
  });
  vi.stubGlobal("localStorage", { getItem() {}, setItem() {} });
  vi.stubGlobal(
    "AudioContext",
    class {
      state = "running";
      currentTime = 0;
      createOscillator() {
        return {
          frequency: {},
          connect: (x) => x,
          start: (t) => starts.push(t),
          stop: (t) => stops.push(t),
        };
      }
      createGain() {
        return {
          connect() {},
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        };
      }
    },
  );
  try {
    const { bindTimer, mountTimer } = await import("../../pomodoro.js");
    bindTimer("user");
    mountTimer();
    click();
    expect(starts).toHaveLength(8);
    expect(starts[0]).toBe(1500);
    vi.advanceTimersByTime(10000);
    click();
    expect(stops.filter((t) => t === undefined)).toHaveLength(8);
    click();
    expect(starts[8]).toBe(1490);
    document.hidden = true;
    vi.advanceTimersByTime(1490000);
    expect(starts).toHaveLength(16);
    expect(
      (await import("../../study.js")).completeFocus,
    ).toHaveBeenCalledExactlyOnceWith(Date.now(), 25);
    expect(node.textContent).toContain("1");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
