import { useSyncExternalStore } from "react";
import { page } from "./home";
import { getPrefs, subscribe } from "./preferences";

// Keep both readings in memory so closing the quick access menu doesn't
// interrupt the run. Only the test button starts a frame loop.
let results = {
  running: false,
  message: "",
  readings: {} as Record<string, string>,
};
const listeners = new Set<() => void>();
function listen(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const useResults = () => useSyncExternalStore(listen, () => results);
function update(patch: Partial<typeof results>) {
  results = { ...results, ...patch };
  listeners.forEach((fn) => fn());
}

let cancel: (() => void) | undefined;
export function stopTest() {
  cancel?.();
}

export function measureHome() {
  if (cancel) return;
  const { doc, path } = page();
  const view = doc.defaultView;
  const { enabled, coverStyle } = getPrefs();
  const label = enabled ? coverStyle : "Off";
  const home = doc.querySelector("[data-deckytide-home]");
  if (
    !view?.requestAnimationFrame ||
    enabled !== !!home ||
    (path && path !== "/" && !/^\/library\/home(?:\/|$)/.test(path))
  ) {
    update({ message: "Open Home and try again." });
    return;
  }

  const intervals: number[] = [];
  const begin = view.performance.now() + 3000;
  let previous: number | undefined;
  let frame: number;
  const timeout = window.setTimeout(
    () => finish("Test timed out. Stay on Home and retry."),
    16000,
  );
  const unsubscribe = subscribe(() => finish("Settings changed. Run again."));
  function finish(message: string, reading?: string) {
    window.clearTimeout(timeout);
    view?.cancelAnimationFrame(frame);
    unsubscribe();
    cancel = undefined;
    update({
      running: false,
      message,
      readings: reading
        ? { ...results.readings, [label]: reading }
        : results.readings,
    });
  }

  function tick(now: number) {
    if (now >= begin) {
      if (previous !== undefined) intervals.push(now - previous);
      previous = now;
    }
    if (now < begin + 10000) {
      frame = view!.requestAnimationFrame(tick);
      return;
    }
    const current = page();
    if (
      current.doc !== doc ||
      current.path !== path ||
      (home && !home.isConnected) ||
      intervals.length < 2
    ) {
      finish("Stay on Home and retry.");
      return;
    }
    intervals.sort((a, b) => a - b);
    const ms = (p: number) =>
      intervals[Math.ceil(intervals.length * p) - 1].toFixed(1);
    finish("", `${ms(0.5)} ms median · ${ms(0.95)} ms p95`);
  }
  cancel = () => finish("");
  frame = view.requestAnimationFrame(tick);
  update({
    running: true,
    message:
      "Close this panel now. Scroll through games for 10 seconds after a 3-second delay.",
  });
}
