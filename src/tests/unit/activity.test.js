import { it, expect, vi } from "vitest";
import { observeActivity, duration } from "../../activity.js";
it("counts only focused and recently active intervals per account", () => {
  vi.useFakeTimers();
  const handlers = {},
    send = vi.fn(),
    events = {
      addEventListener: (k, fn) => {
        handlers[k] = fn;
      },
    };
  let focused = true;
  vi.stubGlobal("window", events);
  vi.stubGlobal("document", {
    ...events,
    hidden: false,
    hasFocus: () => focused,
  });
  try {
    const bind = observeActivity(send);
    bind("a");
    vi.advanceTimersByTime(120000);
    expect(send.mock.calls.flat()).toEqual([20, 20, 20]);
    handlers.keydown();
    vi.advanceTimersByTime(5000);
    focused = false;
    handlers.blur();
    vi.advanceTimersByTime(60000);
    expect(send.mock.calls.flat()).toEqual([20, 20, 20, 5]);
    bind("");
    focused = true;
    handlers.focus();
    vi.advanceTimersByTime(60000);
    expect(send).toHaveBeenCalledTimes(4);
    expect(duration(3660)).toBe("1 س 1 د");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
